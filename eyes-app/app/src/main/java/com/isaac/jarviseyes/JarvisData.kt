package com.isaac.jarviseyes

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Base64
import java.util.Locale
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject

/** The password, or the saved key made from it, does not open the Jarvis file. */
class WrongPassword : Exception("That password doesn't match your Jarvis page. Capitals count.")

/** Opens data.enc.json exactly the way the Jarvis page does. */
object JarvisLock {
  private const val SALT = "K2Spfx4TPkvvjM3aWOj9TQ=="
  private const val ROUNDS = 210_000

  /** Slow on purpose (about a second on a phone). Run it off the main thread and save the key, not the password. */
  fun deriveKey(password: String): ByteArray {
    val p = password.trim()
    if (p.isEmpty()) throw WrongPassword()
    val spec = PBEKeySpec(p.toCharArray(), Base64.getDecoder().decode(SALT), ROUNDS, 256)
    try {
      return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    } finally {
      spec.clearPassword()
    }
  }

  fun open(fileJson: String, key: ByteArray): JSONObject {
    val f = JSONObject(fileJson)
    val b64 = Base64.getDecoder()
    val c = Cipher.getInstance("AES/GCM/NoPadding")
    c.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, b64.decode(f.getString("iv"))))
    val plain = try { c.doFinal(b64.decode(f.getString("ct"))) } catch (e: AEADBadTagException) { throw WrongPassword() }
    return JSONObject(String(plain, Charsets.UTF_8))
  }
}

/** Answers questions about Isaac's own day from his Jarvis data, plus live ESPN scores and War Room bets. */
class JarvisData(private val get: suspend (url: String) -> String, private val now: () -> ZonedDateTime) {

  private enum class Topic { SCORES, BETS, WAR, SHOOT, TESTS, DUE, GYM, WEATHER, BRIEF }

  /** True only for questions clearly about his day. When in doubt it says no, so the photo answers instead. */
  fun wants(q: String): Boolean = topic(plain(q)) != null

  suspend fun answer(q: String, data: JSONObject?): String {
    val p = plain(q)
    val t = topic(p) ?: loose(p) ?: return "I can help with homework, tests, the gym, weather, your bets, games to shoot and your teams."
    val at = now().withZoneSameInstant(NY)
    val v = data?.let { View(it, at) }
    if (t == Topic.SCORES) return clean(scores(p, v, at))
    if (t == Topic.BETS) {
      attempt { bets(at) }?.let { return clean(it) }
      if (v == null || !v.on("war")) return "I can't reach your bets board right now. Try again in a minute."
      return clean("I can't reach your bets board, so this is saved. ${war(v)}")
    }
    if (v == null) return LOCKED
    return clean(
        when (t) {
          Topic.TESTS -> tests(p, v)
          Topic.DUE -> due(p, v)
          Topic.GYM -> gym(v)
          Topic.WEATHER -> weather(p, v)
          Topic.SHOOT -> shoot(p, v)
          Topic.WAR -> war(v)
          else -> brief(p, v)
        })
  }

  // ---- what is he asking? ----

  private fun topic(q: String): Topic? {
    if (q.isEmpty() || isAdd(q) || Regex("\\bmy score\\b").containsMatchIn(q) || NOT_MINE.containsMatchIn(q)) return null
    return when {
      SHOOT.any { it.containsMatchIn(q) } -> Topic.SHOOT
      BETS.any { it.containsMatchIn(q) } -> if (PAST_BETS.containsMatchIn(q)) Topic.WAR else Topic.BETS
      WAR_ROOM.containsMatchIn(q) -> Topic.WAR
      asksScore(q) -> Topic.SCORES
      TESTS.any { it.containsMatchIn(q) } && !STUDY.containsMatchIn(q) -> Topic.TESTS
      (DUE.any { it.containsMatchIn(q) } || asksClass(q)) && !STUDY.containsMatchIn(q) -> Topic.DUE
      GYM.any { it.containsMatchIn(q) } -> Topic.GYM
      WEATHER.any { it.containsMatchIn(q) } -> Topic.WEATHER
      BRIEF.any { it.containsMatchIn(q) } -> Topic.BRIEF
      else -> null
    }
  }

  /** Used only once something else has decided this is a Jarvis question, so single words are enough. */
  private fun loose(q: String): Topic? {
    fun has(words: String) = Regex("\\b($words)\\b").containsMatchIn(q)
    return when {
      q.isEmpty() || isAdd(q) -> null
      has("shoot|shooting") -> Topic.SHOOT
      has("bets?|parlays?") -> if (PAST_BETS.containsMatchIn(q)) Topic.WAR else Topic.BETS
      has("war rooms?") -> Topic.WAR
      teamsFor(q).isNotEmpty() || has("score") -> Topic.SCORES
      has("tests?|quiz|quizzes|exams?") -> Topic.TESTS
      classAsked(q) != null || has("due|homework|assignments?|school|schoology|classes") -> Topic.DUE
      has("gym|lift|lifting|workout") -> Topic.GYM
      has("weather|forecast|rain|snow|temperature|jacket|sunset") -> Topic.WEATHER
      has("brief|my day|today|tomorrow") -> Topic.BRIEF
      else -> null
    }
  }

  private fun asksScore(q: String): Boolean {
    if (Regex("^(whats |hows |check |give me )?(the |my |all the |all my |todays |tonights |latest )*scores?( today| tonight| right now| now)?$").matches(q)) return true
    if (GAMES_ON.any { it.containsMatchIn(q) }) return true
    if (Regex("\\bmy teams?\\b").containsMatchIn(q))
        return Regex("\\bmy teams\\b").containsMatchIn(q) && TEAM_CUE.containsMatchIn(q) || Regex("\\b(next game|today|tonight|tomorrow)\\b").containsMatchIn(q)
    val t = teamsFor(q)
    if (t.isEmpty() || t.size == TEAMS.size) return false
    if (TEAM_CUE.containsMatchIn(q)) return true
    return q.replace(Regex("\\b(browns|steelers|pittsburgh|cavs|cavaliers|blue jackets?|cbj|reds|ohio state|buckeyes|osu|cleveland|columbus|cincinnati|the|and|mens|womens|football|basketball|hoops|hockey|what about|how about)\\b"), "").isBlank()
  }

  private fun asksClass(q: String): Boolean {
    val c = classAsked(q) ?: return false
    val w = "(${c.ask.joinToString("|")})"
    return Regex("\\b(have|got|anything|something|whats|coming up|going on|happening|work|assignments?)\\b.*\\b(for|in) (my |ap )*$w( class)?( today| tonight| tomorrow| this week| next week)?$").containsMatchIn(q) ||
        Regex("\\bnext (in|for) (my |ap )*$w\\b|\\b(my|when is|whens) (ap )?$w class\\b").containsMatchIn(q)
  }

  // ---- the saved Jarvis data ----

  /** Reads one unlocked file. Only sections it lists as live count as real. */
  private class View(val d: JSONObject, val now: ZonedDateTime) {
    val today: LocalDate = now.toLocalDate()
    private val live = d.optJSONArray("live").strings().toSet()
    val made: ZonedDateTime? = instant(d.str("generatedAt"))

    fun on(k: String) = k in live
    fun obj(k: String): JSONObject? = if (on(k)) d.optJSONObject(k) else null

    /** Day counts are worked out from the real date, because "due today" in an old file is wrong tomorrow. */
    val school: List<Work>? by lazy {
      if (!on("school")) null
      else d.optJSONArray("school")?.objects()?.mapNotNull { x ->
        val at = instant(x.str("at")) ?: return@mapNotNull null
        if (x.str("st") == "Done") return@mapNotNull null
        val timed = Regex("\\d:\\d\\d").containsMatchIn(x.str("due"))
        Work(x.str("id"), title(x.str("t")), "${x.str("cls")} ${x.str("t")} ${x.str("note")}".lowercase(), at, timed,
            ChronoUnit.DAYS.between(today, at.toLocalDate()).toInt())
      }?.filter { it.days >= 0 }?.sortedBy { it.at }
    }

    /** Ends an answer with its age once it is over 90 minutes old. */
    fun aged(s: String, from: ZonedDateTime? = made): String {
      val m = from?.let { Duration.between(it, now).toMinutes() } ?: return "$s I can't tell how old that info is."
      if (m <= 90) return s
      return "$s That info is ${ago(m)} old."
    }
  }

  private class Work(val id: String, val t: String, val text: String, val at: ZonedDateTime, val timed: Boolean, val days: Int) {
    val due: String get() = dayName(days, at.toLocalDate()) + if (timed) " at ${clock(at)}" else ""
  }

  private fun due(q: String, v: View): String {
    val all = v.school ?: return off("School")
    val c = classAsked(q)
    val mine = if (c == null) all else all.filter { inClass(it, c) }
    if (c != null && mine.isEmpty()) return v.aged("I don't see anything labeled ${c.name}. Schoology doesn't send class names, so double check there.")
    val span = span(q, v.today)
    val noSchedule = if (Regex("\\b(what|which) classes\\b|\\bwhats? classes\\b|\\bclass schedule\\b|\\bmy classes\\b").containsMatchIn(q)) "I don't have your class schedule, just what's due. " else ""
    if (span == null && Regex("\\b(when|whens)\\b").containsMatchIn(q)) {
      val named = named(q, all)
      if (named.isNotEmpty()) return v.aged(named.take(3).joinToString("; ") { "${it.t} is due ${it.due}" } + ".")
    }
    if (span == null && c != null) return v.aged("${mine.size} coming up for ${c.name}: ${listed(mine) { "${it.t}, ${it.due}" }}.")
    val s = span ?: Span("this week", 0, 6)
    val hits = mine.filter { it.days in s.from..s.to }
    val forClass = if (c == null) "" else " for ${c.name}"
    if (hits.isEmpty()) return v.aged("${noSchedule}Nothing due ${s.label}$forClass.")
    return v.aged("$noSchedule${hits.size} due ${s.label}$forClass: ${listed(hits) { if (s.from == s.to) it.t else "${it.t}, ${it.due}" }}.")
  }

  private fun tests(q: String, v: View): String {
    val all = (v.school ?: return off("School")).filter { IS_TEST.containsMatchIn(it.t) }
    val c = classAsked(q)
    val s = span(q, v.today)
    val hits = all.filter { (c == null || inClass(it, c)) && (s == null || it.days in s.from..s.to) }
    val kind = if (c == null) "" else "${c.name} "
    val whenTxt = s?.let { " ${it.label}" }.orEmpty()
    if (hits.isEmpty()) {
      val tail = if (c != null) " Schoology doesn't send class names, so double check there." else ""
      return v.aged("I don't see any ${kind}tests or quizzes on the board$whenTxt.$tail")
    }
    if (Regex("\\b(next|when|whens)\\b").containsMatchIn(q)) {
      val x = (if (c == null) named(q, hits).firstOrNull() else null) ?: hits[0]
      return v.aged("${x.t} is ${x.due}.")
    }
    return v.aged("${hits.size} ${kind}coming up$whenTxt: ${listed(hits) { "${it.t}, ${it.due}" }}.")
  }

  /** Gym numbers come from their own feed a few times a day, so they carry their own age. */
  private fun gym(v: View): String {
    val g = v.obj("gym") ?: return off("Your gym")
    val at = listOfNotNull(v.made, instant(g.str("asOf"))).minOrNull()
    if (!g.has("done") || !g.has("goal")) return off("Your gym")
    val done = "${g.optInt("done")} of ${g.optInt("goal")} lifts"
    if (at != null && at.toLocalDate() != v.today)
        return v.aged("As of ${at.format(fmt("EEEE"))} you were at $done for that week, and I don't have today's plan yet.", at)
    val last = g.str("last").ifBlank { null }?.let { ", last one $it" }.orEmpty()
    val next = g.str("next").takeIf { it.isNotBlank() && !g.optBoolean("planToday") }?.let { ", next is ${longDay(it)}" }.orEmpty()
    val today = g.str("today").trim().trimEnd('.').ifBlank { null }?.let { "$it. " }.orEmpty()
    return v.aged("${today}You're at $done this week$last$next.", at)
  }

  private fun weather(q: String, v: View): String {
    val w = v.obj("weather") ?: return off("Weather")
    val days = w.optJSONArray("days")?.objects().orEmpty()
    val s = span(q, v.today) ?: Span("today", 0, 0)
    val date = v.today.plusDays(s.from.toLong())
    val d = days.firstOrNull { it.str("k") == date.format(fmt("yyyyMMdd")) }
    if (Regex("\\bsun ?set\\b").containsMatchIn(q)) {
      val t = d?.str("sunset").orEmpty()
      val at = runCatching { LocalTime.parse(t) }.getOrNull() ?: return v.aged("I don't have the sunset time ${s.label}.")
      return v.aged("Sunset ${s.label} is at ${clock(date.atTime(at).atZone(NY))}.")
    }
    val rain = d?.let { if (it.isNull("rain")) null else it.optInt("rain") }?.let { ", with ${if (it == 8 || it == 11 || it == 18 || it in 80..89) "an" else "a"} $it percent chance of rain or snow" }.orEmpty()
    val range = d?.let { "high of ${it.optInt("hi")}, low of ${it.optInt("lo")}$rain" }
    if (s.from > 0 || v.made?.toLocalDate() != v.today || w.isNull("t")) {
      if (range == null) return v.aged("I don't have the weather for ${s.label.removePrefix("on ")}.")
      return v.aged("Columbus ${s.label}: ${d.str("txt").lowercase()}, $range.")
    }
    val t = w.optInt("t")
    return v.aged("$t degrees and ${w.str("txt").lowercase()} in Columbus.${range?.let { " Today has a $it." }.orEmpty()}${if (t < 35) " Grab a jacket." else ""}")
  }

  private fun shoot(q: String, v: View): String {
    if (!v.on("threads")) return off("Your list of games to shoot")
    val games = v.d.optJSONObject("threads")?.optJSONArray("games") ?: return off("Your list of games to shoot")
    val s = span(q, v.today)
    val all = (0 until games.length()).mapNotNull { games.optJSONArray(it) }.filter { g ->
      val day = runCatching { LocalDate.parse(g.str(6)) }.getOrNull()
      if (day == null) s == null else ChronoUnit.DAYS.between(v.today, day).toInt().let { it >= 0 && (s == null || it in s.from..s.to) }
    }
    if (all.isEmpty()) return v.aged("I don't have any games to shoot on the board ${s?.label ?: "yet"}.")
    val best = all.firstOrNull { "top" in it.str(3).lowercase() } ?: all[0]
    val next = all.firstOrNull { it !== best }
    fun name(g: JSONArray) = "${title(g.str(1))}, ${longDay(g.str(0))}"
    val why = listOf(g(best, 2), best.str(3).takeIf { "credential" in it.lowercase() }.orEmpty()).filter { it.isNotBlank() }.joinToString(", ")
    return v.aged("Best one: ${name(best)}.${if (why.isBlank()) "" else " $why."}${next?.let { " After that, ${name(it)}." }.orEmpty()}")
  }

  private fun g(a: JSONArray, i: Int) = a.str(i).trim().trimEnd('.')

  private fun war(v: View): String {
    val w = v.obj("war") ?: return off("Your War Rooms")
    fun upDown(k: String) = w.optDouble(k).takeIf { !it.isNaN() }?.let { "${if (it >= 0) "up" else "down"} ${money(Math.abs(it))}" }
    val r = Regex("\\d+").findAll(w.str("yday")).map { it.value.toInt() }.toList()
    val rec = if (r.size >= 2) ", ${r[0]} ${if (r[0] == 1) "win" else "wins"} and ${r[1]} ${if (r[1] == 1) "loss" else "losses"}" else ""
    val day = v.made?.toLocalDate()?.minusDays(1)?.let { dayName(ChronoUnit.DAYS.between(v.today, it).toInt(), it) } ?: "the day before"
    val total = upDown("total")?.let { ", and $it on the season" }.orEmpty()
    val open = w.optInt("open")
    return v.aged("${upDown("ydayPL")?.let { "War Rooms were $it $day$rec. " }.orEmpty()}$open open ${if (open == 1) "bet" else "bets"}$total, all paper money.")
  }

  private fun brief(q: String, v: View): String {
    val s = span(q, v.today)
    if (s != null && s.to > 0) return ahead(s, v)
    val h = v.now.hour
    val hi = "Good ${if (h < 12) "morning" else if (h < 17) "afternoon" else "evening"}, Isaac"
    val work = v.school
    val hero = work?.let { all -> all.firstOrNull { it.id == v.d.optJSONObject("hero")?.str("id") } ?: all.firstOrNull { BIG.containsMatchIn(it.t) } ?: all.firstOrNull() }
    val first = when {
      work == null -> "$hi. School isn't connected yet."
      hero == null -> "$hi. Nothing from school is coming up."
      else -> "$hi. Next up is ${hero.t}, ${dayName(hero.days, hero.at.toLocalDate())}."
    }
    val gym = v.obj("gym")
    val gymAt = listOfNotNull(v.made, instant(gym?.str("asOf").orEmpty())).minOrNull()
    val also = mutableListOf<String>()
    if (gym != null && gym.optBoolean("planToday") && gymAt?.toLocalDate() == v.today) also += "gym today"
    work?.filter { it !== hero }?.take(3 - also.size)?.forEach { also += "${it.t}, ${dayName(it.days, it.at.toLocalDate())}" }
    val game = events(v, 0).firstOrNull { it.first == "game" }?.let { it.second }
    val second = when {
      also.isNotEmpty() -> " Also ${also.joinToString("; ")}${game?.let { "; and $it" }.orEmpty()}."
      game != null -> " Also $game."
      else -> ""
    }
    val sky = v.obj("weather")?.takeIf { v.made?.toLocalDate() == v.today && !it.isNull("t") }?.let { " It's ${it.optInt("t")} degrees and ${it.str("txt").lowercase()}." }.orEmpty()
    return v.aged(first + second + sky)
  }

  /** "What do I have tomorrow" and "this weekend". */
  private fun ahead(s: Span, v: View): String {
    if (!v.on("school") && !v.on("sports")) return off("School")
    val items = (s.from..s.to).flatMap { n ->
      val day = if (s.from == s.to) "" else ", ${dayName(n, v.today.plusDays(n.toLong()))}"
      v.school.orEmpty().filter { it.days == n }.map { "${it.t} due$day" } + events(v, n).map { it.second + day }
    }
    val gap = if (v.on("school")) "" else " School isn't connected yet."
    if (items.isEmpty()) return v.aged("Nothing on the board ${s.label}.$gap")
    return v.aged("${s.label.replaceFirstChar { it.uppercase() }}: ${listed(items, 4) { it }}.$gap")
  }

  /** Games, shoots and appointments on the 7 day board, [ahead] days from the real today. School comes from its own list. */
  private fun events(v: View, ahead: Int): List<Pair<String, String>> {
    val made = v.made?.toLocalDate() ?: return emptyList()
    val i = ChronoUnit.DAYS.between(made, v.today).toInt() + ahead
    val ev = v.d.optJSONArray("week")?.optJSONObject(i)?.optJSONArray("ev") ?: return emptyList()
    return (0 until ev.length()).mapNotNull { ev.optJSONArray(it) }.mapNotNull { e ->
      val kind = e.str(0)
      val real = when (kind) { "game" -> v.on("sports"); "shoot" -> v.on("threads"); "life" -> v.on("school") || v.on("inbox"); else -> false }
      if (!real) return@mapNotNull null
      val whenTxt = e.str(2).split("·")[0].trim()
      kind to (if (kind == "shoot") "shoot " else "") + title(e.str(1)) + if (Regex("^\\d").containsMatchIn(whenTxt)) " at $whenTxt" else ""
    }
  }

  // ---- live scores from ESPN (same behavior as glasses.js) ----

  private class Team(val name: String, val path: String, val id: String, val re: Regex? = null, val board: String = "", val osu: String = "")

  private class Game(val id: String, val at: ZonedDateTime, val state: String, val detail: String, val opp: String, val us: String?, val them: String?,
      val home: Boolean, val neutral: Boolean, val timeOk: Boolean, val tv: String) {
    val off: Boolean get() = Regex("postponed|cancel|suspend", RegexOption.IGNORE_CASE).containsMatchIn(detail)
  }

  private class Loaded(val t: Team, val live: Game?, val last: Game?, val next: Game?)

  private fun teamsFor(q: String): List<Team> {
    if (q.isEmpty() || isAdd(q) || Regex("\\b(bets?|betting|parlays?|shoot|shooting|war rooms?)\\b").containsMatchIn(q)) return emptyList()
    val hit = TEAMS.filter { it.re != null && it.re.containsMatchIn(q) }.toMutableList()
    fun has(w: String) = Regex("\\b($w)\\b").containsMatchIn(q)
    if (has("ohio state|buckeyes|osu") && !has("baseball|softball|volleyball|soccer|wrestling|lacrosse|track|golf|tennis")) {
      val women = has("womens?|girls")
      val kind = if (women && has("hockey")) "none" else if (women) "women" else if (has("football")) "football" else if (has("hockey")) "hockey" else if (has("basketball|hoops")) "basketball" else ""
      hit += TEAMS.filter { if (kind.isNotEmpty()) it.osu == kind else it.osu == "football" || it.osu == "basketball" }
    }
    if (hit.isEmpty() && (has("scores|my teams?") || Regex("^(whats the |the )?score$").matches(q))) return TEAMS
    return hit
  }

  private fun shape(ev: JSONObject, t: Team): Game? {
    val comp = ev.optJSONArray("competitions")?.optJSONObject(0) ?: return null
    val cs = comp.optJSONArray("competitors")?.objects() ?: return null
    if (cs.size < 2) return null
    fun id(c: JSONObject) = c.optJSONObject("team")?.str("id").orEmpty().ifEmpty { c.str("id") }
    val us = cs.firstOrNull { id(it) == t.id } ?: return null
    val them = cs.first { it !== us }
    val st = (comp.optJSONObject("status") ?: ev.optJSONObject("status"))?.optJSONObject("type") ?: JSONObject()
    fun score(c: JSONObject): String? {
      val s = c.opt("score")
      val x = if (s is JSONObject) s.opt("displayValue") else s
      return x?.takeIf { it != JSONObject.NULL }?.toString()?.ifEmpty { null }
    }
    val b = comp.optJSONArray("broadcasts")?.optJSONObject(0)
    val tv = b?.optJSONArray("names")?.str(0).orEmpty().ifEmpty { b?.optJSONObject("media")?.str("shortName").orEmpty() }
    val o = them.optJSONObject("team")
    val short = st.str("shortDetail")
    return Game(ev.str("id"), instant(ev.str("date")) ?: return null, st.str("state").ifEmpty { "pre" }, short.ifEmpty { st.str("detail") },
        listOf("shortDisplayName", "displayName", "location").firstNotNullOfOrNull { o?.str(it)?.ifEmpty { null } } ?: "their opponent",
        score(us), score(them), us.str("homeAway") == "home", comp.optBoolean("neutralSite"),
        !short.contains("TBD", true) && comp.optBoolean("timeValid", true) && ev.optBoolean("timeValid", true), tv)
  }

  private fun sayLive(t: Team, g: Game): String {
    val a = g.us?.toDoubleOrNull()
    val b = g.them?.toDoubleOrNull()
    if (a == null || b == null) return "${t.name} and ${g.opp} are playing now, but I don't have a score yet."
    val tail = if (g.detail.isEmpty()) "." else ", ${g.detail.replace(Regex("^([\\d:.]+)\\s*-\\s*(.+)$"), "$1 left in the $2")}."
    if (a == b) return "Live: ${t.name} and ${g.opp} are tied at ${g.us}$tail"
    return "Live: ${t.name} ${if (a > b) "lead" else "trail"} ${g.opp} ${g.us} to ${g.them}$tail"
  }

  private fun sayFinal(t: Team, g: Game, now: ZonedDateTime): String {
    val day = dayWord(g.at, now)
    if (g.off) return "${t.name} against ${g.opp} $day: ${g.detail.lowercase()}."
    val a = g.us?.toDoubleOrNull()
    val b = g.them?.toDoubleOrNull()
    if (a == null || b == null) return "${t.name} played ${g.opp} $day, but I don't have the score."
    if (a == b) return "${t.name} tied ${g.opp} ${g.us} to ${g.them} $day."
    val ot = if ("SO" in g.detail) " in a shootout" else if ("OT" in g.detail) " in overtime" else ""
    return "${t.name} ${if (a > b) "beat ${g.opp} ${g.us} to ${g.them}" else "lost to ${g.opp} ${g.them} to ${g.us}"}$ot $day."
  }

  private fun sayNext(t: Team?, g: Game, now: ZonedDateTime): String {
    val where = if (g.neutral) "against " else if (g.home) (if (t != null) "at home against " else "home against ") else "at "
    return "${if (t != null) "${t.name} play" else "Next up:"} $where${g.opp} ${dayWord(g.at, now)}${if (g.timeOk) " at ${clock(g.at)}" else ", time not set"}${if (g.tv.isEmpty()) "" else " on ${g.tv}"}."
  }

  private fun sayTeam(r: Loaded, now: ZonedDateTime, short: Boolean): String = when {
    r.live != null -> sayLive(r.t, r.live)
    r.last != null && r.next != null -> sayFinal(r.t, r.last, now) + if (short) "" else " ${sayNext(null, r.next, now)}"
    r.next != null -> sayNext(r.t, r.next, now)
    r.last != null -> "${sayFinal(r.t, r.last, now)} No next game is on the schedule yet."
    else -> "I don't see any ${r.t.name} games on the schedule."
  }

  /** Runs one web read. Null means it failed or took too long. */
  private suspend fun <T> attempt(ms: Long = 6_000, work: suspend () -> T): T? =
      try { withTimeoutOrNull(ms) { work() } } catch (e: TimeoutCancellationException) { null } catch (e: CancellationException) { throw e } catch (e: Exception) { null }

  private suspend fun load(teams: List<Team>, now: ZonedDateTime): List<Loaded> = coroutineScope {
    fun url(t: Team) = "$ESPN${t.path}/scoreboard${t.board}"
    val boards: Map<String, Deferred<JSONObject?>> = teams.map(::url).distinct().associateWith { u -> async { attempt { JSONObject(get(u)) } } }
    teams.map { t ->
      async {
        val base = "$ESPN${t.path}/teams/${t.id}/schedule"
        var sched = attempt { JSONObject(get(base)) }
        if (sched != null && (sched.optJSONArray("events")?.length() ?: 0) == 0) sched = attempt { JSONObject(get("$base?seasontype=2")) } ?: sched
        val board = boards.getValue(url(t)).await()
        if (sched == null && board == null) return@async null
        val all = LinkedHashMap<String, Game>()
        for (j in listOfNotNull(sched, board)) j.optJSONArray("events")?.objects()?.forEach { e -> shape(e, t)?.let { all[it.id] = it } }
        val g = all.values.sortedBy { it.at }
        val today = now.toLocalDate()
        Loaded(t, g.firstOrNull { it.state == "in" }, g.lastOrNull { it.state == "post" && it.at.toLocalDate() <= today },
            g.firstOrNull { it.state == "pre" && it.at.toLocalDate() >= today })
      }
    }.awaitAll().filterNotNull()
  }

  private suspend fun scores(q: String, v: View?, now: ZonedDateTime): String {
    val teams = teamsFor(q).ifEmpty { if (Regex("\\b(ohio state|buckeyes|osu)\\b").containsMatchIn(q)) return "I don't follow that Ohio State team yet." else TEAMS }
    val got = load(teams, now)
    if (got.isEmpty()) return "I can't reach ESPN right now. ${saved(teams, v) ?: "Try again in a minute."}"
    val today = now.toLocalDate()
    val everyone = teams.size == TEAMS.size
    if (!everyone && Regex("\\b(next|when|whens)\\b").containsMatchIn(q)) {
      got.firstOrNull { it.live != null }?.let { return sayLive(it.t, it.live!!) }
      got.filter { it.next != null }.minByOrNull { it.next!!.at }?.let { return sayNext(it.t, it.next!!, now) }
    }
    if (everyone) {
      val missed = TEAMS.filter { t -> got.none { it.t === t } }.map { it.name }
      val gap = if (missed.isEmpty()) "" else if (missed.size > 2) " I couldn't check ${missed.size} of your teams." else " I couldn't check ${missed.joinToString(" or ")}."
      val rest = got.filter { it.live == null }
      val out = got.filter { it.live != null }.map { sayLive(it.t, it.live!!) } +
          rest.filter { it.last?.at?.toLocalDate() == today }.map { sayFinal(it.t, it.last!!, now) } +
          rest.filter { it.next?.at?.toLocalDate() == today }.map { sayNext(it.t, it.next!!, now) }
      if (out.isNotEmpty()) return out.take(if (gap.isEmpty()) 3 else 2).joinToString(" ") + (if (out.size > 3) " Plus ${out.size - 3} more today.".takeIf { gap.isEmpty() }.orEmpty() else "") + gap
      val n = rest.filter { it.next != null }.minByOrNull { it.next!!.at }
      return "${if (missed.isEmpty()) "None of your teams play today." else "I don't see any of your teams playing today."}${n?.let { " Next: ${sayNext(it.t, it.next!!, now)}" }.orEmpty()}$gap"
    }
    val live = got.filter { it.live != null }
    if (live.isNotEmpty()) return live.joinToString(" ") { sayLive(it.t, it.live!!) }
    // "Ohio State" with no sport: use whichever team played most recently.
    if (got.size > 1 && got.all { it.t.osu.isNotEmpty() }) return sayTeam(got.maxByOrNull { it.last?.at?.toEpochSecond() ?: 0L }!!, now, false)
    return got.take(3).joinToString(" ") { sayTeam(it, now, got.size > 1) }
  }

  /** ESPN is down: the saved Ohio State game is better than nothing, as long as its age is said. */
  private fun saved(teams: List<Team>, v: View?): String? {
    val s = v?.obj("sports")?.optJSONObject("live") ?: return null
    val name = s.str("team")
    val sport = name.removePrefix("Ohio State").trim()
    if (sport.isEmpty() || teams.none { it.osu.isNotEmpty() && it.osu != "women" && sport in it.name }) return null
    val m = Duration.between(v.made ?: return null, v.now).toMinutes()
    val head = "Saved ${ago(m)} ago:"
    return when (s.str("state")) {
      "in" -> "$head $name ${s.str("us")}, ${s.str("opp")} ${s.str("them")}, ${s.str("clock")}."
      "post" -> "$head final, $name ${s.str("us")}, ${s.str("opp")} ${s.str("them")}."
      "pre" -> "$head $name plays ${s.str("opp")} ${longDay(s.str("clock"))}."
      else -> null
    }
  }

  // ---- open War Room bets ----

  private suspend fun bets(now: ZonedDateTime): String {
    val h = JSONObject(get("$HUB?ts=${now.toInstant().toEpochMilli()}"))
    val all = (h.optJSONArray("open_bets") ?: throw IllegalStateException("no bets list")).objects().filter { it.str("mode") != "test" }.sortedBy { it.str("starts").ifEmpty { "9" } }
    val age = instant(h.str("generated"))?.let { Duration.between(it, now).toMinutes() } ?: 0
    val end = if (age >= 720) " Paper money, and that board is ${ago(age)} old." else " Paper money."
    if (all.isEmpty()) return "No open bets right now." + if (age >= 720) " That board is ${ago(age)} old." else ""
    val key = now.format(fmt("yyyy-MM-dd HH:mm"))
    val (started, open) = all.partition { it.str("starts").let { s -> s.isNotEmpty() && s.take(16) <= key } }
    fun line(b: JSONObject): String {
      val pick = b.str("pick")
      val game = b.str("game")
      val day = runCatching { LocalDate.parse(b.str("starts").take(10)) }.getOrNull()?.let { " " + dayWord(it.atTime(12, 0).atZone(NY), now) }.orEmpty()
      return pick + (if (game.isNotEmpty() && game !in pick) " in $game" else "") + day
    }
    val head = "${all.size} open ${if (all.size == 1) "bet" else "bets"}${if (started.isEmpty()) "" else ", ${started.size} already started or waiting on a grade"}."
    return head + (if (open.isEmpty()) "" else " Coming up: ${open.take(3).joinToString("; ") { line(it) }}.") + end
  }

  private class Span(val label: String, val from: Int, val to: Int)

  private class Cls(val name: String, val ask: List<String>, val keys: List<String>)

  private companion object {
    val NY: ZoneId = ZoneId.of("America/New_York")
    const val ESPN = "https://site.api.espn.com/apis/site/v2/sports/"
    const val HUB = "https://isaaxberg2.github.io/board-q7m4x2/hub.json"
    const val LOCKED = "Add your Jarvis password in Setup first."
    const val CBB = "?groups=50&limit=400"

    val TEAMS = listOf(
        Team("Browns", "football/nfl", "5", Regex("(?<!hash )\\bbrowns\\b")),
        Team("Steelers", "football/nfl", "23", Regex("\\b(steelers|pittsburgh(?! (penguins|pirates|panthers)))\\b")),
        Team("Cavs", "basketball/nba", "5", Regex("\\b(cavs|cavaliers)\\b")),
        Team("Blue Jackets", "hockey/nhl", "29", Regex("\\b(blue jackets?|cbj)\\b")),
        Team("Reds", "baseball/mlb", "17", Regex("\\breds\\b")),
        Team("Ohio State football", "football/college-football", "194", board = "?groups=80", osu = "football"),
        Team("Ohio State men's basketball", "basketball/mens-college-basketball", "194", board = CBB, osu = "basketball"),
        Team("Ohio State women's basketball", "basketball/womens-college-basketball", "194", board = CBB, osu = "women"),
        Team("Ohio State hockey", "hockey/mens-college-hockey", "194", osu = "hockey"),
    )

    // Words that mean a class when he asks, then words that give a class away inside a homework title or note.
    val CLASSES = listOf(
        Cls("stats", listOf("stats", "statistics"), listOf("ap classroom", "progress check", "mcq", "regression", "sample size", "sampling", "probability", "distribution", "z score", "hypothesis", "review exercises")),
        Cls("Brit Lit", listOf("brit lit", "british", "lit", "literature"), listOf("vocab quiz", "sadlier", "reading check", "reading due", "srp", "research paper", "library research", "thesis", "works cited", "essay", "poem", "novel")),
        Cls("psych", listOf("psych", "psychology"), listOf("famous studies", "notecards", "conformity", "asch", "watson", "rosenhan", "milgram", "neuron", "brain", "cognition", "sensation")),
        Cls("forensics", listOf("forensic", "forensics"), listOf("fiber", "fibers", "fingerprint", "evidence", "autopsy", "crime scene", "blood spatter", "hair")),
        Cls("business law", listOf("business law"), listOf("case presentation", "law", "legal", "contract", "tort", "court", "constitution", "liability")),
        Cls("woodworking", listOf("woodworking", "wood shop"), listOf("cutting board", "wood", "sanding", "router", "joinery", "lathe", "saw")),
        Cls("theology", listOf("theology", "religion"), listOf("scripture", "bible", "catholic", "social teaching", "sacrament", "church", "prayer", "gospel")),
    )

    fun words(l: List<String>) = l.map { Regex("(^|[^a-z])${Regex.escape(it)}([^a-z]|$)") }
    fun count(text: String, l: List<String>) = words(l).count { it.containsMatchIn(text) }

    fun classAsked(q: String): Cls? = CLASSES.firstOrNull { count(q, it.ask) > 0 }

    /** A class named outright wins. Otherwise the class with the most telltale words, like the page does. */
    fun inClass(x: Work, c: Cls): Boolean {
      val text = x.text.replace('-', ' ')
      val said = CLASSES.filter { count(text, it.ask) > 0 }
      if (said.isNotEmpty()) return c in said
      return CLASSES.maxByOrNull { count(text, it.keys) }!!.let { it === c && count(text, it.keys) > 0 }
    }

    // ---- which questions are his (all matched against plain(), so no apostrophes and "what is" is "whats") ----

    private const val DAY = "(today|tonight|tomorrow|this (week|weekend|morning|afternoon|evening)|next week|the week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)"

    /** Card, photo, object and coaching words. Any of these means the picture should answer. */
    val NOT_MINE = Regex(
        "\\bthis\\b(?! (week|weekend|morning|afternoon|evening|month|season|year|game|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b)|\\b(these|those|here)\\b|\\bthats?\\b(?! (is|are|i|we)\\b)|" +
            "\\b(cards?|hand(?! in)|deck|tricks?|trumps?|suits?|bid|bidding|bower|euchre|rummy|uno|spades?|hearts?|clubs?|diamonds?|poker|hold ?em|blackjack|dealer|discard|meld|knock|fold|call it|go fish|crazy eights|on the table)\\b|" +
            "\\b(my|best|next|good) (move|play)\\b|\\b(should|do|can|could|must) (i|we) (have to |need to )?(play|lead|throw|call|keep|bid|draw|hit|stay|bet|pass)\\b|\\bshoot the moon\\b|" +
            "\\b(photos?|pictures?|pics?|images?|camera|lens|settings?|shutter|aperture|iso|angles?|captions?|post|write|draw|look at|looking at|in front of|wearing|jerseys?|logo|helmet|scoreboard|screen|signs?|menu|board|translate|arabic|machines?|label|bottle|plate|poster|player|worth|way|stand|spot)\\b")

    /** Help with the work itself, not when it is due. */
    val STUDY = Regex("\\b(help|solve|check|right|correct|wrong|finish|explain|study|studying|notes|problems?|questions?|answers?|quiz me|test me|do my|did my|number|on (the|my)( \\w+)? (test|quiz|exam|final))\\b")

    val SHOOT = listOf(
        Regex("^(whats |what |which |any |is there |are there |give me |find me )(.* )?games?\\b.*\\b(shoot|shooting)\\b"),
        Regex("^(whats? )?(the |my )?(best|top|next|good) games? (to|for me to) shoot\\b"),
        Regex("^(what|who|where) (should|can|do|am) i (shoot|shooting|get to shoot) (next|$DAY)$"),
        Regex("\\bwhats? .*to shoot $DAY$"),
    )
    val BETS = listOf(
        Regex("^(my |open |the |any |todays |tonights )*(bets|parlays)( today| tonight)?$"),
        Regex("\\b(my|open|any|pending|active) (open |live |paper |nfl |nba |cbb |cfb |nhl )*(bets|parlays?)\\b"),
        Regex("\\b(what|which|how many) (open |live )?(bets|parlays)\\b"),
        Regex("\\b(bets|parlays) (do i have|are open|are live|are riding|i have)\\b"),
    )
    val PAST_BETS = Regex("\\b(yesterday|record|season|last night|last week|did my bets|bets did|did i win)\\b")
    val WAR_ROOM = Regex("\\bwar rooms?\\b")
    val GAMES_ON = listOf(
        Regex("^(whats |what |which |any |are there |is there |are there any )(\\w+ )?games? (are |is )?(on )?(on tv )?(today|tonight)$"),
        Regex("^(whens |when is |whats |whos )(my |the )?next game$"),
    )
    val TEAM_CUE = Regex("\\b(scores?|games?|play|plays|playing|played|win|wins|won|winning|lose|lost|losing|beat|next|when|whens|how did|howd|how are|hows|doing|schedule|tonight|today|tomorrow|yesterday|last night|channel|up|live|update)\\b")
    private const val TEST = "(tests?|quiz|quizzes|exams?|midterms?)"
    val TESTS = listOf(
        Regex("^(my |any |upcoming |next |the )*$TEST( $DAY| coming up)?$"),
        Regex("\\b(when|whens|next|any|upcoming|do i have|have i got|how many|got a|there a)\\b.*\\b$TEST\\b"),
        Regex("\\b$TEST\\b.*\\b(coming up|do i have|$DAY)$"),
    )
    val DUE = listOf(
        Regex("\\bdue\\b(?! (to|mean)\\b)"), Regex("\\b(homework|assignments?|schoology)\\b"),
        Regex("\\b(have|anything|whats|going on|happening|left|work) (.* )?(for|at|in|from) school\\b(?! (lunch|colors))"),
        Regex("\\b(what|which) classes (do|are|am) i\\b|\\bmy (classes|class schedule)( (are|do i have))?( $DAY)?$"),
        Regex("\\b(have|need|got) to (hand|turn) in\\b"),
    )
    val GYM = listOf(
        Regex("^(my |the )?(gym|workout|lifts?)( $DAY| plan| week)?$"),
        Regex("\\b(whats|hows|how is) (my |the )?(next )?(gym|workout|lift|lifts|lifting|training)( plan| week| schedule| day| going| looking| look)*( for)?( $DAY)?$"),
        Regex("\\b(gym|lift|lifting|leg|push|pull|rest|training) day( $DAY)?$"),
        Regex("(?<!how )\\b(do|should|am|did) i (need to |have to |supposed to )*(lift|train|work ?out|go to the gym|hit the gym|lifting|training|going to the gym)( $DAY)?$"),
        Regex("\\bhow many (lifts|workouts|gym days|times)\\b.*\\b(week|did i|do i have left|(lift|worked out|gym))\\b"),
        Regex("\\bwhen (did i last|was my last|is my next|do i) (lift|workout|work ?out|train|gym day)( next)?$|\\bwhens my (next|last) (lift|workout|gym day)$"),
    )
    val WEATHER = listOf(
        Regex("\\b(weather|forecast)\\b(?! (sealing|sealed|proof))"),
        Regex("\\b(will|is|does|gonna|going to|when|chance of|supposed to)\\b.*\\b(rain|raining|snow|snowing|storm)\\b"),
        Regex("\\b(need|bring|wear|grab|take) (a |my |an )?(jacket|coat|umbrella|hoodie)\\b(?! of)"),
        Regex("\\b(how|is it|will it be) (cold|hot|warm|chilly|nice)?( is it| will it be| will it get)?( gonna be)?( outside| out| right now| $DAY)+$"),
        Regex("^how (cold|hot|warm) is it$|^whats the (temperature|temp)( outside| out| right now| $DAY)*$"),
        Regex("^(when|whens|what time|whats)( is| does| the)* sun ?set\\b"),
    )
    val BRIEF = listOf(
        Regex("^brief$|\\bbrief me\\b|\\b(the|my|daily|morning|todays) brief(ing)?\\b"),
        Regex("\\b(whats|hows|plan|run me through|walk me through|tell me about|about) my day\\b"),
        Regex("\\bwhats (on|next on) my (schedule|calendar|agenda|list|to ?do list)\\b"),
        Regex("\\bwhat (do|have) i (have |got |need )?(to do |going on |planned |coming up |on )?(on )?$DAY$"),
        Regex("\\bwhat (should|do) i (need to )?do (today|tonight|tomorrow)$"),
        Regex("\\bwhats (happening|going on|the plan|my plan|planned)( for)?( me)? $DAY$|\\bwhats next for me\\b|\\bdo i have anything( going on| to do| planned)? $DAY$"),
    )
    val IS_TEST = Regex("\\b(tests?|quiz|quizzes|exams?|midterms?|finals|assessments?|check|mcq|frq)\\b", RegexOption.IGNORE_CASE)
    val BIG = Regex("\\b(exam|test|final|midterm|project|paper|essay)\\b", RegexOption.IGNORE_CASE)

    fun isAdd(q: String) = Regex("^(add|put|remind me|note|capture)\\b").containsMatchIn(q)

    /** Lower case, no punctuation, and the small ways of saying the same thing folded together. */
    fun plain(raw: String): String {
      var s = raw.lowercase(Locale.US).replace(Regex("[’'‘]"), "").replace(Regex("[^a-z0-9 ]"), " ").replace(Regex("\\s+"), " ").trim()
      s = s.replace(Regex("^((hey|ok|okay|yo|so|um|uh|jarvis|please|can you|could you|tell me(?! about)) )+"), "").replace(Regex("( (please|jarvis))+$"), "")
      return s.replace(Regex("\\b(what|when|how|who) is\\b"), "$1s").replace(Regex("\\bwhat are\\b"), "whats")
    }

    fun span(q: String, today: LocalDate): Span? {
      fun has(w: String) = Regex("\\b($w)\\b").containsMatchIn(q)
      val now = has("today|tonight|this (morning|afternoon|evening)")
      if (now && has("tomorrow")) return Span("today and tomorrow", 0, 1)
      if (has("tomorrow")) return Span("tomorrow", 1, 1)
      if (now) return Span("today", 0, 0)
      val dow = today.dayOfWeek.value
      if (has("weekend")) return Span("this weekend", maxOf(0, 6 - dow), 7 - dow)
      if (has("next week")) return Span("next week", 8 - dow, 14 - dow)
      val i = listOf("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday").indexOfFirst { has(it) }
      if (i >= 0) return ((i + 1 - dow + 7) % 7).let { Span(if (it == 0) "today" else "on ${today.plusDays(it.toLong()).format(fmt("EEEE"))}", it, it) }
      return if (has("this week|the week")) Span("this week", 0, 6) else null
    }

    private val COMMON = setOf("when", "whens", "whats", "what", "homework", "assignment", "assignments", "test", "tests", "quiz", "exam", "next", "have", "does", "this", "that", "week", "with", "from", "class", "school", "schoology", "turn")

    /** "When is my thesis due" should find the thesis. */
    fun named(q: String, all: List<Work>): List<Work> {
      val keys = q.split(" ").filter { it.length >= 4 && it !in COMMON }
      return if (keys.isEmpty()) emptyList() else all.filter { count(it.t.lowercase(), keys) > 0 }
    }

    // ---- saying it ----

    fun off(what: String) = "$what isn't connected yet."
    fun fmt(p: String): DateTimeFormatter = DateTimeFormatter.ofPattern(p, Locale.US)
    fun clock(d: ZonedDateTime): String = d.format(fmt(if (d.minute == 0) "h a" else "h:mm a"))
    fun money(x: Double): String = String.format(Locale.US, "$%.2f", x).removeSuffix(".00")

    fun instant(s: String): ZonedDateTime? =
        (runCatching { OffsetDateTime.parse(s).toInstant() }.getOrNull() ?: runCatching { Instant.parse(s) }.getOrNull())?.atZone(NY)

    fun ago(min: Long): String {
      val h = Math.round(min / 60.0)
      return when {
        min < 60 -> "${maxOf(1, min)} ${if (min <= 1) "minute" else "minutes"}"
        h < 48 -> "$h ${if (h == 1L) "hour" else "hours"}"
        else -> "${h / 24} days"
      }
    }

    fun dayWord(d: ZonedDateTime, now: ZonedDateTime): String {
      val n = ChronoUnit.DAYS.between(now.toLocalDate(), d.toLocalDate()).toInt()
      return when {
        n == 0 -> "today"
        n == 1 -> "tomorrow"
        n == -1 -> "yesterday"
        n in -6..6 -> (if (n < 0) "on " else "this ") + d.format(fmt("EEEE"))
        else -> (if (n < 0) "on " else "") + d.format(fmt("MMMM d"))
      }
    }

    fun dayName(n: Int, d: LocalDate): String =
        if (n == 0) "today" else if (n == 1) "tomorrow" else if (n == -1) "yesterday" else if (n in 2..6) d.format(fmt("EEEE")) else d.format(fmt("MMMM d"))

    private val SHORT_DAYS = mapOf("Mon" to "Monday", "Tue" to "Tuesday", "Wed" to "Wednesday", "Thu" to "Thursday", "Fri" to "Friday", "Sat" to "Saturday", "Sun" to "Sunday")
    fun longDay(s: String) = s.replace(Regex("\\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\\b")) { SHORT_DAYS.getValue(it.value) }

    fun title(s: String): String {
      val t = s.replace(Regex("\\s+"), " ").trim().trimEnd('.', ',', ';', ':')
      return if (t.length <= 70) t else t.take(70).substringBeforeLast(' ').trimEnd(',', ';', ':', '-', ' ')
    }

    fun <T> listed(l: List<T>, n: Int = 3, say: (T) -> String): String = l.take(n).joinToString("; ") { say(it) } + if (l.size > n) "; and ${l.size - n} more" else ""

    /** Swaps symbols for words so the voice never reads them out wrong. */
    fun clean(s: String): String =
        s.replace(Regex("\\s*·\\s*"), ", ").replace(Regex("\\s*@\\s*"), " at ").replace(Regex("\\s*&\\s*"), " and ").replace("~", "about ")
            .replace(Regex("\\bw/\\s*"), "with ").replace(Regex("(?<=^|\\s)\\+(?=[\\d.])"), "plus ").replace(Regex("(?<=\\w)\\+"), " plus")
            .replace(Regex("(?<=^|\\s)[-−](?=[\\d.])"), "minus ").replace(Regex("(?<=\\d)[–—](?=\\d)"), " to ").replace(Regex("\\s*[–—]\\s*"), ", ")
            .replace(Regex("\\s*%"), " percent").replace(Regex("#\\s*(?=\\d)"), "number ").replace(Regex("°F?"), " degrees")
            .replace(Regex("\\byds\\b"), "yards").replace("B1G", "Big Ten").replace(Regex("\\bvs\\b\\.?"), "versus").replace(Regex("(?<=\\d):00(?= ?[AP]M)"), "")
            .replace(Regex("[*_`#<>|{}\\[\\]\\uFE0F\\u200D]|\\p{So}"), " ").replace(Regex("\\s+"), " ").replace(Regex(" (?=[,.;:])"), "")
            .replace(Regex("(?<=[.!?])[.,;]+"), "").trim()

    /** Android turns a JSON null into the word "null". This never does. */
    fun JSONObject.str(k: String): String = if (isNull(k)) "" else optString(k)
    fun JSONArray.str(i: Int): String = if (isNull(i)) "" else optString(i)
    fun JSONArray?.strings(): List<String> = if (this == null) emptyList() else (0 until length()).map { str(it) }
    fun JSONArray.objects(): List<JSONObject> = (0 until length()).mapNotNull { optJSONObject(it) }
  }
}
