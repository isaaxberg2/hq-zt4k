package com.isaac.jarviseyes

import java.io.IOException
import java.time.ZonedDateTime
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class JarvisDataTest {
  // Friday, December 25, 2026, 3 PM in Columbus
  private val now = ZonedDateTime.parse("2026-12-25T15:00:00-05:00[America/New_York]")

  private fun jarvis(at: ZonedDateTime = now, get: suspend (String) -> String = { throw IOException("offline") }) = JarvisData(get) { at }

  private fun ask(q: String, data: JSONObject? = fixture(), at: ZonedDateTime = now, get: suspend (String) -> String = { throw IOException("offline") }) =
      runBlocking { jarvis(at, get).answer(q, data) }.also { s ->
        assertFalse("sounds wrong aloud: $s", Regex("[@&~·*_#%°+|]|\\.\\.|  |null").containsMatchIn(s))
        assertTrue("too long: $s", s.split(Regex("(?<=[.!?])\\s+")).size <= 4)
      }

  // ---- lock ----

  private fun lock(pass: String, text: String): String {
    val iv = ByteArray(12) { (it * 7).toByte() }
    val c = Cipher.getInstance("AES/GCM/NoPadding")
    c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(JarvisLock.deriveKey(pass), "AES"), GCMParameterSpec(128, iv))
    val b = Base64.getEncoder()
    return JSONObject().put("v", 1).put("iv", b.encodeToString(iv)).put("ct", b.encodeToString(c.doFinal(text.toByteArray()))).toString()
  }

  @Test fun lockRoundTripAndWrongPassword() {
    val file = lock("made up pass", """{"live":["gym"],"x":"é"}""")
    assertEquals("é", JarvisLock.open(file, JarvisLock.deriveKey(" made up pass ")).getString("x"))
    assertThrows(WrongPassword::class.java) { JarvisLock.open(file, JarvisLock.deriveKey("Made up pass")) }
    assertThrows(WrongPassword::class.java) { JarvisLock.deriveKey("  ") }
  }

  /** Made in Node 22 by the page's own deriveKey and WebCrypto AES-GCM, with a made-up password. */
  @Test fun opensWhatThePageLocks() {
    val key = JarvisLock.deriveKey("Test Pässword 42")
    assertEquals("a9RrWXKWF7q8oDIB/r78ELuhMz0KKQz2tffIF8IpKOQ=", Base64.getEncoder().encodeToString(key))
    val f = """{"v":1,"iv":"AQIDBAUGBwgJCgsM","ct":"2W65pjncaTazpmI/znKjVEWAZUO+UR2qhT5myHYJ6wD6SQywLWo94WQjd5GN8TohktYytl09"}"""
    assertEquals("Café ✓", JarvisLock.open(f, key).getString("note"))
  }

  // ---- wants ----

  @Test fun wantsHisDay() {
    val bad = """
      brief me|Give me my brief.|what's my day look like|how's my day|what do I have today|What do I have to do tomorrow?|what's on my schedule|what's going on tonight
      what's due|what's due this week|What's due tomorrow?|do I have any homework|do I have homework tonight|any homework that is due Monday|what homework do I have this weekend|when is my essay due
      what do I have to hand in tomorrow|anything due in psych|do I have anything for forensics|what's my homework for brit lit|what's next in theology|what classes do I have today|what do I have for school tomorrow
      do I have any tests this week|when's my next test|any quizzes coming up|when is my stats test|upcoming exams|do I have a psych quiz tomorrow
      what are my bets|my open bets|How are my bets doing?|do I have any bets tonight|what bets do I have|how did my bets do yesterday|how are the War Rooms doing
      what's the score|scores|check the scores|did the Browns win|when do the Steelers play|Cavs score|what's the Blue Jackets score|are the Reds playing today|when is the next Cavs game|how did Ohio State do
      Ohio State women's basketball score|when's the next Buckeyes hockey game|who won the Browns game|how are my teams doing|when do my teams play next|hey Jarvis, how about the Cavs?|what channel is the Ohio State game on|what games are on tonight
      is it a gym day|do I lift today|what's my workout today|how many lifts this week|how's the gym week|when is my next lift|should I go to the gym tonight
      what's the weather|will it rain tomorrow|do I need a jacket|how cold is it outside|how cold is it|is it going to snow this weekend|when is sunset|what's the temperature
      what's the best game to shoot|what game should I shoot this weekend|what should I shoot Friday|any good games to shoot tonight
    """.trimIndent().split('|', '\n').map { it.trim() }.filter { !jarvis().wants(it) }
    assertEquals("should be his: $bad", emptyList<String>(), bad)
  }

  @Test fun leavesCardsPhotosAndThingsAlone() {
    val bad = """
      |what's my best move|who is winning this trick|what is this|what's the score on this board|should I bid|call it?|should I call it|what should I play|should I play the king|do I play a trump|what do I lead
      what do I have|what do I have in my hand|what's my hand|is my team winning|who's winning|who won|should I bet|what's the bet|how much should I bet here|should I fold|are there any bets on the table|what's trump
      hearts were led|spades are trump|what's next|what should I do next|what should I do|how many reds do I have|should I play my reds|do I have to play the reds|did we win that game|what are our scores|what card game should we play tonight
      what game should we play tonight|can I shoot the moon today|what's the best play|next move|is it my turn|go alone?|draw or pass|what should I ask for|uno
      what am I looking at|what does this say|what does this say in English|what's on my plate|how many calories is this|is this due for a change|how do I shoot this|how do I make this shot better
      what settings for the Blue Jackets game|best settings to shoot the game|how should I shoot the game tonight|where should I stand to shoot the game|write a caption for the Browns game|whose Browns jersey is this|is that a Steelers player|who is that
      what gym machine is this|how do I use this machine|what muscle does this lift work|is my form good|how many reps|how do I lift|what weight should I use
      help me with my homework|is my homework right|what's the answer to number 3 on my homework|quiz me|quiz me on my notes|test me on psych|how do I study for my test|explain this stats problem|what are his stats|what's on the test
      is this a test|testing testing|read this|translate this sign|what does the sign say|should I wear this jacket|is this jacket nice|how hot is this pan|what is the temperature of this grill|are these hash browns good
      remind me what's due|add milk to my list|what kind of tree is that|what school is this|what time is it|remember this|tell me about this|what color is it|what's my score|do I need a coat of paint|what does due mean|how do I play rummy|who should lead next|thanks|yes|
    """.trimIndent().split('|', '\n').map { it.trim() }.filter { jarvis().wants(it) }
    assertEquals("should go to the photo: $bad", emptyList<String>(), bad)
  }

  // ---- private answers ----

  private fun work(id: String, t: String, at: String, due: String, note: String = "") =
      JSONObject().put("id", id).put("cls", "").put("t", t).put("due", due).put("days", 99).put("at", at).put("est", 30).put("st", "To do").put("note", note)

  private fun fixture(live: String = "school,sports,weather,war,gym,threads", made: String = "2026-12-25T19:50:00.000Z") = JSONObject()
      .put("generatedAt", made)
      .put("live", JSONArray(live.split(",").filter { it.isNotEmpty() }))
      .put("school", JSONArray()
          .put(work("a", "Famous Studies notecards", "2026-12-25T17:00:00.000Z", "Today"))
          .put(work("b", "Progress Check 6A & 6B", "2026-12-26T13:05:00.000Z", "Tomorrow 8:05 AM"))
          .put(work("c", "Vocab Quiz Unit 9", "2026-12-28T17:00:00.000Z", "Mon"))
          .put(work("d", "Thesis draft", "2026-12-30T13:00:00.000Z", "Wed 8:00 AM", "Hamlet"))
          .put(work("e", "Psych essay", "2027-01-08T17:00:00.000Z", "Fri, Jan 8")))
      .put("hero", JSONObject().put("id", "d").put("title", "Thesis draft").put("days", 99))
      .put("gym", JSONObject().put("done", 2).put("goal", 4).put("last", "yesterday").put("today", "Training day. Your plan is ready in Bergman Built.").put("next", "Mon").put("planToday", true).put("asOf", "2026-12-25T19:00:00Z"))
      .put("weather", JSONObject().put("t", 31).put("txt", "Partly cloudy").put("days", JSONArray()
          .put(JSONObject().put("k", "20261225").put("hi", 36).put("lo", -2).put("txt", "Cloudy").put("rain", 20).put("sunset", "17:12"))
          .put(JSONObject().put("k", "20261226").put("hi", 40).put("lo", 29).put("txt", "Rain").put("rain", 80).put("sunset", "17:13"))))
      .put("threads", JSONObject().put("games", JSONArray()
          .put(JSONArray(listOf("Fri 7:00 PM", "Old game", "x · y", "Top pick", "", "", "2026-12-24")))
          .put(JSONArray(listOf("Sat 7:00 PM", "Watterson vs DeSales", "Rivalry · Columbus (10 min)", "Good", "", "", "2026-12-26")))
          .put(JSONArray(listOf("Tue 7:30 PM", "Dublin Coffman @ Upper Arlington", "Two ranked teams · Columbus", "Top pick", "", "", "2026-12-29")))))
      .put("war", JSONObject().put("open", 6).put("yday", "3–2–1").put("ydayPL", -4.5).put("total", 120))
      .put("sports", JSONObject().put("live", JSONObject().put("team", "Ohio State basketball").put("opp", "Indiana Hoosiers").put("us", "–").put("them", "–").put("clock", "Sat 2:00 PM").put("state", "pre")))
      .put("week", JSONArray()
          .put(JSONObject().put("d", "Today").put("ev", JSONArray()))
          .put(JSONObject().put("d", "Sat").put("ev", JSONArray().put(JSONArray(listOf("school", "Progress Check 6A & 6B", "8:05 AM"))).put(JSONArray(listOf("game", "Hoosiers at Buckeyes", "2:00 PM · FOX"))))))

  @Test fun homework() {
    assertEquals("1 due today: Famous Studies notecards.", ask("what's due today?"))
    assertEquals("1 due tomorrow: Progress Check 6A and 6B.", ask("what homework is due tomorrow"))
    assertEquals("4 due this week: Famous Studies notecards, today; Progress Check 6A and 6B, tomorrow at 8:05 AM; Vocab Quiz Unit 9, Monday; and 1 more.", ask("what's due"))
    assertEquals("1 due on Monday: Vocab Quiz Unit 9.", ask("anything due Monday"))
    assertEquals("2 due next week: Vocab Quiz Unit 9, Monday; Thesis draft, Wednesday at 8 AM.", ask("what's due next week"))
    assertEquals("Thesis draft is due Wednesday at 8 AM.", ask("when is my thesis due"))
    assertTrue(ask("what classes do I have today").startsWith("I don't have your class schedule, just what's due. 1 due today"))
  }

  @Test fun homeworkByClass() {
    assertEquals("2 coming up for psych: Famous Studies notecards, today; Psych essay, January 8.", ask("what do I have for psych"))
    assertEquals("2 coming up for Brit Lit: Vocab Quiz Unit 9, Monday; Thesis draft, Wednesday at 8 AM.", ask("what's due in brit lit"))
    assertEquals("Nothing due tomorrow for psych.", ask("is anything due tomorrow in psych"))
    assertEquals("I don't see anything labeled theology. Schoology doesn't send class names, so double check there.", ask("anything for theology"))
  }

  @Test fun testsAndQuizzes() {
    assertEquals("2 coming up: Progress Check 6A and 6B, tomorrow at 8:05 AM; Vocab Quiz Unit 9, Monday.", ask("any tests coming up"))
    assertEquals("Progress Check 6A and 6B is tomorrow at 8:05 AM.", ask("when is my next test"))
    assertEquals("Vocab Quiz Unit 9 is Monday.", ask("when is my vocab quiz"))
    assertEquals("Progress Check 6A and 6B is tomorrow at 8:05 AM.", ask("when is my stats test"))
    assertTrue(ask("do I have a theology test this week").startsWith("I don't see any theology tests or quizzes on the board this week."))
  }

  @Test fun gym() {
    assertEquals("Training day. Your plan is ready in Bergman Built. You're at 2 of 4 lifts this week, last one yesterday.", ask("is it a gym day"))
    val rest = fixture().apply { getJSONObject("gym").put("today", "Rest day").put("planToday", false) }
    assertEquals("Rest day. You're at 2 of 4 lifts this week, last one yesterday, next is Monday.", ask("do I lift today", rest))
    val old = fixture().apply { getJSONObject("gym").put("asOf", "2026-12-24T19:00:00Z") }
    assertEquals("As of Thursday you were at 2 of 4 lifts for that week, and I don't have today's plan yet. That info is 25 hours old.", ask("do I lift today", old))
  }

  @Test fun weather() {
    assertEquals("31 degrees and partly cloudy in Columbus. Today has a high of 36, low of minus 2, with a 20 percent chance of rain or snow. Grab a jacket.", ask("what's the weather"))
    assertEquals("Columbus tomorrow: rain, high of 40, low of 29, with a 80 percent chance of rain or snow.".replace("a 80", "an 80"), ask("will it rain tomorrow"))
    assertEquals("Sunset today is at 5:12 PM.", ask("when is sunset"))
    assertEquals("I don't have the weather for Thursday.", ask("weather Thursday"))
  }

  @Test fun gamesToShoot() {
    assertEquals("Best one: Dublin Coffman at Upper Arlington, Tuesday 7:30 PM. Two ranked teams, Columbus. After that, Watterson versus DeSales, Saturday 7 PM.", ask("best game to shoot"))
    assertEquals("Best one: Watterson versus DeSales, Saturday 7 PM. Rivalry, Columbus (10 min).", ask("what should I shoot this weekend"))
    assertEquals("I don't have any games to shoot on the board today.", ask("any games to shoot tonight"))
  }

  @Test fun briefs() {
    assertEquals("Good afternoon, Isaac. Next up is Thesis draft, Wednesday. Also gym today; Famous Studies notecards, today; Progress Check 6A and 6B, tomorrow. It's 31 degrees and partly cloudy.", ask("brief me"))
    assertEquals("Tomorrow: Progress Check 6A and 6B due; Hoosiers at Buckeyes at 2 PM.", ask("what do I have tomorrow"))
    assertEquals("Good afternoon, Isaac. School isn't connected yet.", ask("brief me", fixture("")))
  }

  @Test fun warRooms() {
    assertEquals("War Rooms were down $4.50 yesterday, 3 wins and 2 losses. 6 open bets, and up $120 on the season, all paper money.", ask("how did my bets do yesterday"))
  }

  @Test fun sampleOrMissingSectionsAreNeverRead() {
    val off = fixture("")
    for (q in listOf("what's due", "any tests this week", "is it a gym day", "what's the weather", "best game to shoot", "how are the war rooms", "what do I have tomorrow"))
        assertTrue(q, ask(q, off).endsWith("isn't connected yet."))
    val empty = JSONObject().put("generatedAt", "2026-12-25T19:50:00Z").put("live", JSONArray(listOf("school", "gym", "weather", "threads", "war")))
    for (q in listOf("what's due", "is it a gym day", "what's the weather", "best game to shoot", "how are the war rooms"))
        assertTrue(q, ask(q, empty).endsWith("isn't connected yet."))
  }

  @Test fun lockedSaysSetUpFirst() {
    for (q in listOf("what's due", "any tests this week", "is it a gym day", "what's the weather", "best game to shoot", "brief me", "how are the war rooms"))
        assertEquals("Add your Jarvis password in Setup first.", ask(q, null))
  }

  @Test fun oldInfoSaysSoAndUsesRealDates() {
    assertFalse(ask("what's due today", fixture(made = "2026-12-25T18:30:00Z")).contains("old"))
    assertEquals("1 due today: Famous Studies notecards. That info is 2 hours old.", ask("what's due today", fixture(made = "2026-12-25T18:00:00Z")))
    val tomorrow = now.plusDays(1)
    assertEquals("1 due today: Progress Check 6A and 6B. That info is 24 hours old.", ask("what's due today", at = tomorrow))
    assertTrue(ask("brief me", at = tomorrow).contains("Hoosiers at Buckeyes at 2 PM"))
    assertEquals("Columbus today: rain, high of 40, low of 29, with an 80 percent chance of rain or snow. That info is 24 hours old.", ask("what's the weather", at = tomorrow))
    assertTrue(ask("what's due today", fixture().apply { remove("generatedAt") }).endsWith("I can't tell how old that info is."))
  }

  // ---- ESPN ----

  private fun game(id: String, date: String, state: String, detail: String, us: String?, them: String?, team: String = "5", home: Boolean = true, extra: JSONObject.() -> Unit = {}): JSONObject {
    fun side(tid: String, name: String, s: String?, h: Boolean) = JSONObject().put("id", tid).put("homeAway", if (h) "home" else "away").put("team", JSONObject().put("id", tid).put("shortDisplayName", name)).apply { if (s != null) put("score", JSONObject().put("displayValue", s)) }
    return JSONObject().put("id", id).put("date", date).put("competitions", JSONArray().put(JSONObject()
        .put("competitors", JSONArray().put(side("99", "Bulls", them, !home)).put(side(team, "Us", us, home)))
        .put("status", JSONObject().put("type", JSONObject().put("state", state).put("shortDetail", detail)))
        .put("broadcasts", JSONArray().put(JSONObject().put("names", JSONArray().put("ESPN+")))))).apply(extra)
  }

  /** Serves the same schedule for Cavs only. Every other team has nothing. */
  private fun espn(vararg g: JSONObject, path: String = "basketball/nba"): suspend (String) -> String = { u ->
    JSONObject().put("events", if ("/$path/teams/" in u) JSONArray(g.toList()) else JSONArray()).toString()
  }

  private val next = game("9", "2026-12-28T00:00Z", "pre", "12/27 - 7:00 PM EST", null, null)

  @Test fun scoreStates() {
    fun cavs(vararg g: JSONObject, q: String = "cavs score") = ask(q, null, get = espn(*g))
    assertEquals("Live: Cavs lead Bulls 88 to 80, 4:12 left in the 3rd.", cavs(game("1", "2026-12-25T19:00Z", "in", "4:12 - 3rd", "88", "80"), next))
    assertEquals("Live: Cavs and Bulls are tied at 50, Halftime.", cavs(game("1", "2026-12-25T19:00Z", "in", "Halftime", "50", "50")))
    assertEquals("Cavs beat Bulls 110 to 99 yesterday. Next up: home against Bulls this Sunday at 7 PM on ESPN plus.", cavs(game("1", "2026-12-25T00:00Z", "post", "Final", "110", "99"), next))
    assertEquals("Cavs lost to Bulls 101 to 99 in overtime on Wednesday. No next game is on the schedule yet.", cavs(game("1", "2026-12-24T00:00Z", "post", "Final/OT", "99", "101")))
    assertEquals("Cavs tied Bulls 3 to 3 today. No next game is on the schedule yet.", cavs(game("1", "2026-12-25T18:00Z", "post", "Final", "3", "3")))
    assertEquals("Cavs against Bulls yesterday: postponed. Next up: home against Bulls this Sunday at 7 PM on ESPN plus.", cavs(game("1", "2026-12-25T00:00Z", "post", "Postponed", null, null), next))
    assertEquals("Cavs play at Bulls January 10, time not set on ESPN plus.", cavs(game("1", "2027-01-10T05:00Z", "pre", "TBD", null, null, home = false) { put("timeValid", false) }))
    assertEquals("Cavs play at home against Bulls this Sunday at 7 PM on ESPN plus.", cavs(game("1", "2026-12-25T00:00Z", "post", "Final", "110", "99"), next, q = "when do the Cavs play next"))
    assertEquals("I don't see any Cavs games on the schedule.", cavs())
  }

  @Test fun shootoutAndJsonNulls() {
    assertEquals("Blue Jackets beat Bulls 3 to 2 in a shootout yesterday. No next game is on the schedule yet.",
        ask("did the Blue Jackets win", null, get = espn(game("1", "2026-12-25T00:00Z", "post", "Final/SO", "3", "2", "29"), path = "hockey/nhl")))
    val g = game("1", "2026-12-28T00:00Z", "pre", "x", null, null)
    g.getJSONArray("competitions").getJSONObject(0).put("broadcasts", JSONArray().put(JSONObject().put("names", JSONArray().put(JSONObject.NULL))))
    assertEquals("Cavs play at home against Bulls this Sunday at 7 PM.", ask("cavs score", null, get = espn(g)))
  }

  @Test fun ohioStateSports() {
    val hoops = espn(game("1", "2026-12-23T00:00Z", "post", "Final", "80", "70", "194"), path = "basketball/mens-college-basketball")
    assertTrue(ask("how did Ohio State do", null, get = hoops).startsWith("Ohio State men's basketball beat Bulls 80 to 70 on Tuesday."))
    val women = espn(game("1", "2026-12-23T00:00Z", "post", "Final", "60", "70", "194"), path = "basketball/womens-college-basketball")
    assertTrue(ask("Ohio State women's basketball score", null, get = women).startsWith("Ohio State women's basketball lost to Bulls 70 to 60"))
    val hockey = espn(game("1", "2026-12-23T00:00Z", "post", "Final", "2", "1", "194"), path = "hockey/mens-college-hockey")
    assertTrue(ask("Buckeyes hockey score", null, get = hockey).startsWith("Ohio State hockey beat"))
    val fb = espn(game("1", "2026-11-28T17:00Z", "post", "Final", "20", "10", "194"), path = "football/college-football")
    assertTrue(ask("Ohio State football score", null, get = fb).startsWith("Ohio State football beat Bulls 20 to 10 on November 28."))
    assertEquals("I don't follow that Ohio State team yet.", ask("Ohio State volleyball score", null))
  }

  @Test fun allTeams() {
    assertEquals("None of your teams play today. Next: Cavs play at home against Bulls this Sunday at 7 PM on ESPN plus.", ask("scores", null, get = espn(next)))
    assertEquals("Live: Cavs trail Bulls 1 to 2, 1st.", ask("what's the score", null, get = espn(game("1", "2026-12-25T19:00Z", "in", "1st", "1", "2"), next)))
    val partly: suspend (String) -> String = { if ("mlb" in it) throw IOException("down") else espn(next)(it) }
    assertTrue(ask("scores", null, get = partly).endsWith("I couldn't check Reds."))
  }

  @Test fun espnDown() {
    assertEquals("I can't reach ESPN right now. Try again in a minute.", ask("Browns score", null))
    assertEquals("I can't reach ESPN right now. Saved 10 minutes ago: Ohio State basketball plays Indiana Hoosiers Saturday 2 PM.", ask("Ohio State score"))
    assertEquals("I can't reach ESPN right now. Try again in a minute.", ask("Ohio State score", fixture("school")))
    val schedDown: suspend (String) -> String = { u -> if ("/teams/" in u) throw IOException() else JSONObject().put("events", JSONArray().put(next)).toString() }
    assertTrue(ask("cavs score", null, get = schedDown).startsWith("Cavs play at home against Bulls"))
  }

  @Test fun slowEspnGivesUp() {
    val t = System.currentTimeMillis()
    assertTrue(ask("Browns score", null, get = { delay(60_000); "" }).startsWith("I can't reach ESPN"))
    assertTrue(System.currentTimeMillis() - t < 15_000)
  }

  // ---- bets ----

  private fun bet(pick: String, game: String, starts: String, mode: String = "live") = JSONObject().put("pick", pick).put("game", game).put("starts", starts).put("mode", mode)

  private fun hub(gen: String, vararg b: JSONObject): suspend (String) -> String = { u ->
    assertTrue(u.startsWith("https://isaaxberg2.github.io/board-q7m4x2/hub.json?ts="))
    JSONObject().put("generated", gen).put("open_bets", JSONArray(b.toList())).toString()
  }

  @Test fun openBets() {
    val get = hub("2026-12-25T18:14:52Z",
        bet("Bo Nix under 1.5 passing TDs", "BUF @ DEN", "2026-12-25 16:30 ET"),
        bet("Savion Williams under 35.5 receiving yds", "GB @ CHI", "2026-12-25 13:00 ET"),
        bet("CLE -3.5", "", "2026-12-27 13:00 ET"),
        bet("Test", "X", "2026-12-25 20:00 ET", "test"))
    assertEquals("3 open bets, 1 already started or waiting on a grade. Coming up: Bo Nix under 1.5 passing TDs in BUF at DEN today; CLE minus 3.5 this Sunday. Paper money.", ask("what are my bets", null, get = get))
    assertEquals("No open bets right now.", ask("my open bets", null, get = hub("2026-12-25T18:14:52Z")))
    assertEquals("1 open bet, 1 already started or waiting on a grade. Paper money, and that board is 21 hours old.",
        ask("my open bets", null, get = hub("2026-12-24T23:00:00Z", bet("A", "B", "2026-12-25 13:00 ET"))))
  }

  @Test fun betsBoardDown() {
    assertEquals("I can't reach your bets board right now. Try again in a minute.", ask("my open bets", null))
    assertTrue(ask("my open bets").startsWith("I can't reach your bets board, so this is saved. War Rooms were down"))
  }
}
