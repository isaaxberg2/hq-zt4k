package com.isaac.jarviseyes

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

enum class Phase { IDLE, LISTENING, LOOKING, THINKING }

data class Ui(
    val mode: Mode = Mode.CARDS,
    val game: String = "",
    val session: Boolean = false,
    val phase: Phase = Phase.IDLE,
    val status: String = "",
    val heard: String = "",
    val answer: Answer? = null,
    val photo: Bitmap? = null,
    val timing: String = "",
    val live: Boolean = false,
    val hasKey: Boolean = false,
    val hasJarvis: Boolean = false,
    /** Quiz progress like "3 of 10", or blank when no quiz is on. */
    val quiz: String = "",
    val saved: List<Memory> = emptyList(),
    /** Practice step he is on, or -1. */
    val practice: Int = -1,
)

class App : Application() {
  lateinit var brain: Brain
    private set

  override fun onCreate() {
    super.onCreate()
    brain = Brain(this)
  }
}

val Context.brain: Brain
  get() = (applicationContext as App).brain

class Brain(private val app: Context) {
  val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  val store = Store(app)
  val mouth = Mouth(app)
  val ears = Ears(app)
  val glasses = LiveGlasses(app)
  val ui = MutableStateFlow(Ui(mode = store.mode, game = store.game, live = store.live, hasKey = store.hasKey, hasJarvis = store.hasJarvis))
  private val watcher = PhotoWatcher(app) { store.anyPhoto }
  private var work: Job? = null
  private var off: Job? = null
  private var jpeg: ByteArray? = null
  private val turns = ArrayList<Turn>()
  /** A question asked before there was a photo. The next photo answers it. */
  private var pending = ""
  private var savePending = false
  private var photoAt = 0L
  private var photoAnswered = false
  private var pendingAt = 0L
  /** A glasses photo that landed while he was still talking. */
  private var held: Uri? = null
  private val writing = Mutex()

  private fun canWatch(): Boolean {
    val p = if (android.os.Build.VERSION.SDK_INT >= 33) android.Manifest.permission.READ_MEDIA_IMAGES else android.Manifest.permission.READ_EXTERNAL_STORAGE
    return app.checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED
  }
  private val jarvis = JarvisData({ GeminiApi.fetch(it) }, { java.time.ZonedDateTime.now() })
  private val dir = java.io.File(app.filesDir, "remember").apply { mkdirs() }
  private var memories = Memories()

  init {
    mouth.speed = store.speed
    scope.launch {
      val found = writing.withLock { withContext(Dispatchers.IO) { loadList() } }
      memories = memories.all.fold(found) { l, m -> l.add(m) }
      ui.update { it.copy(saved = memories.all) }
    }
  }

  /** A list that can't be read is kept aside, and rebuilt from the pictures so nothing disappears. */
  private fun loadList(): Memories {
    val f = java.io.File(dir, "list")
    val good = if (f.exists()) store.unseal(f.readBytes())?.let { runCatching { org.json.JSONArray(String(it)); Memories.fromJson(String(it)) }.recoverCatching { _ -> Memories.fromJson(String(it)).also { m -> check(m.all.isNotEmpty()) } }.getOrNull() } else Memories()
    if (good != null) return good
    f.renameTo(java.io.File(dir, "list.bad"))
    return Memories(dir.listFiles().orEmpty().filter { Regex("m\\d+").matches(it.name) }.map { Memory(it.name, it.name.drop(1).toLong(), "", "Saved picture", it.name) })
  }

  fun setSpeed(v: Float) {
    store.speed = v
    mouth.speed = v
    mouth.say("This is how fast I'll talk.")
  }

  fun setMode(m: Mode) {
    if (m == ui.value.mode) return
    hush()
    store.mode = m
    forget()
    ui.update { it.copy(mode = m, answer = null, photo = null, heard = "", status = "", timing = "") }
  }

  fun setGame(g: String) {
    if (g == ui.value.game) return
    hush()
    store.game = g
    forget()
    ui.update { it.copy(game = g, answer = null, photo = null, heard = "") }
  }

  fun setLive(on: Boolean) {
    store.live = on
    ui.update { it.copy(live = on) }
  }

  fun saveKey(k: String) {
    store.saveKey(k)
    ui.update { it.copy(hasKey = store.hasKey) }
  }

  private fun forget() {
    turns.clear()
    jpeg = null
    pending = ""
    savePending = false
  }

  // ---- session: watches for photos from the glasses ----

  fun startSession() {
    if (ui.value.session) return
    ui.update { it.copy(session = true, timing = "") }
    watcher.start(scope, System.currentTimeMillis(), { fail("I can't see your photos. In Setup, choose Allow all.", aloud = false) }) { p ->
      keepAlive()
      val sec = p.delaySeconds
      ui.update { it.copy(timing = if (sec == null) "" else "Photo reached your phone in $sec s") }
      val v = ui.value
      when {
        v.quiz.isNotBlank() -> {} // mid quiz: a stray photo doesn't end it
        v.phase == Phase.LISTENING -> held = p.uri
        else -> lookAt(p.uri, glasses = true)
      }
    }
    keepAlive()
  }

  fun stopSession() {
    watcher.stop()
    off?.cancel()
    hush()
    forget()
    ui.update { it.copy(session = false, photo = null, status = "") }
    SessionService.stop(app)
  }

  private fun keepAlive() {
    off?.cancel()
    off = scope.launch {
      delay(30 * 60_000L)
      stopSession()
    }
  }

  // ---- asking ----

  fun hush() {
    if (ui.value.quiz.isNotBlank()) did("study")
    work?.cancel()
    ears.stop()
    mouth.hush()
    ui.update { it.copy(phase = Phase.IDLE, status = "", quiz = "") }
  }

  /** The big button: listen, look, answer. */
  fun talk() {
    if (ui.value.phase != Phase.IDLE) return hush()
    hush()
    held = null
    ui.update { it.copy(phase = Phase.LISTENING, status = "Listening", heard = "") }
    ears.listen({ t -> ui.update { it.copy(heard = t) } }) { text, err ->
      val h = held
      when {
        text != null -> asked(text)
        h != null -> { held = null; lookAt(h, glasses = true) }
        else -> fail(err ?: "Tap and try again.", aloud = false)
      }
    }
  }

  /** Sends a question to the right place: his Jarvis page, his saved snaps, or the photo. */
  fun asked(text: String) {
    val waiting = held
    held = null
    hush()
    pending = ""
    savePending = false
    if (ui.value.session) keepAlive()
    ui.update { it.copy(heard = text) }
    if (waiting != null) { // a photo landed while he was talking: his words are about that photo
      pending = text
      savePending = Memories.wantsSave(text)
      lookAt(waiting, glasses = true)
      return
    }
    val fresh = jpeg != null && System.currentTimeMillis() - photoAt < 2 * 60_000L
    val low = text.lowercase()
    val cards = ui.value.mode == Mode.CARDS
    when {
      Memories.wantsFind(text) -> tell(memories.answer(text, System.currentTimeMillis()).say, "find")
      Memories.wantsSave(text) -> if (fresh) saveThis(text) else needPhoto(text, save = true)
      jarvis.wants(text) && !(cards && BARE_SCORE.matches(low.trim(' ', '?', '.'))) -> askJarvis(text)
      store.live && glasses.connected.value -> look(text)
      fresh && ui.value.mode == Mode.STUDY -> run { study() }
      // In cards, new facts after a move mean a new hand, unless he is clearly asking about the last one.
      fresh && (!cards || !photoAnswered || SAME_HAND.containsMatchIn(low) && !NEW_FACTS.containsMatchIn(low)) -> think(text)
      else -> needPhoto(text)
    }
  }

  private fun needPhoto(text: String, save: Boolean = false) {
    pending = text
    savePending = save
    pendingAt = System.currentTimeMillis()
    jpeg = null
    if (!ui.value.session && canWatch()) SessionService.start(app)
    val hint = if (canWatch()) "Got it. Now say “Hey Meta, take a picture.”" else "Got it. Use Phone camera, or pick Allow all for photos in Setup."
    ui.update { it.copy(phase = Phase.IDLE, answer = null, photo = null, status = hint) }
    mouth.say(if (canWatch()) "Got it. Now take a picture." else "Got it. I can't see your glasses photos yet. Pick allow all in Setup.")
  }

  private fun tell(say: String, what: String) {
    pending = ""
    ui.update { it.copy(phase = Phase.IDLE, status = "", photo = null, timing = "", answer = Answer("", say)) }
    mouth.say(say)
    did(what)
  }

  // ---- Jarvis page ----

  private fun askJarvis(text: String) = run {
    ui.update { it.copy(phase = Phase.THINKING, status = "Checking") }
    val key = store.jarvisKey()
    val data = if (key == null) null else runCatching { JarvisLock.open(GeminiApi.fetch(PAGE + "data.enc.json?ts=" + System.currentTimeMillis()), key) }.getOrElse {
      if (it is CancellationException) throw it
      if (it is WrongPassword) throw Problem("Your Jarvis password changed. Type the new one in Setup.")
      null
    }
    val say = if (key != null && data == null && !SCORE_TALK.containsMatchIn(text.lowercase())) "I can't reach your Jarvis page. Check your internet." else jarvis.answer(text, data)
    currentCoroutineContext().ensureActive()
    tell(say, "jarvis")
  }

  /** Checks the password against the real page. Only the key made from it is kept. */
  fun unlockJarvis(password: String, done: (String) -> Unit) {
    scope.launch {
      val msg = try {
        val file = GeminiApi.fetch(PAGE + "data.enc.json?ts=" + System.currentTimeMillis())
        val key = withContext(Dispatchers.Default) { JarvisLock.deriveKey(password).also { JarvisLock.open(file, it) } }
        store.saveJarvisKey(key)
        "Connected"
      } catch (e: WrongPassword) {
        e.message!!
      } catch (e: CancellationException) {
        throw e
      } catch (e: Exception) {
        "I can't reach your Jarvis page. Check your internet."
      }
      ui.update { it.copy(hasJarvis = store.hasJarvis) }
      done(msg)
    }
  }

  fun lockJarvis() {
    store.saveJarvisKey(null)
    ui.update { it.copy(hasJarvis = false) }
  }

  // ---- Remember ----

  private fun saveThis(said: String) = run { save(said) }

  private suspend fun save(said: String) {
    savePending = false
    val pic = jpeg ?: return
    photoAnswered = true
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    ui.update { it.copy(phase = Phase.THINKING, status = "Saving") }
    val note = Memories.noteFrom(said)
    val a = runCatching { GeminiApi.ask(key, Memories.describePrompt(), "His note: ${note.ifBlank { "none" }}", pic) }.getOrElse { if (it is CancellationException) throw it; Answer("", "Saved.") }
    val now = System.currentTimeMillis()
    val m = Memory("m$now", now, note, a.seen, "m$now")
    memories = memories.add(m)
    withContext(NonCancellable) {
      withContext(Dispatchers.IO) { java.io.File(dir, m.file).writeBytes(store.seal(pic)) }
      writeList()
    }
    ui.update { it.copy(saved = memories.all) }
    done(a, "remember")
  }

  private suspend fun writeList() = writing.withLock {
    val now = memories
    withContext(NonCancellable + Dispatchers.IO) {
      val t = java.io.File(dir, "list.new")
      t.writeBytes(store.seal(now.toJson().toByteArray()))
      val to = java.io.File(dir, "list")
      if (!t.renameTo(to)) { t.copyTo(to, overwrite = true); t.delete() }
    }
  }

  suspend fun picture(m: Memory): Bitmap? = withContext(Dispatchers.IO) {
    runCatching { store.unseal(java.io.File(dir, m.file).readBytes())?.let { android.graphics.BitmapFactory.decodeByteArray(it, 0, it.size) } }.getOrNull()
  }

  fun forgetMemory(m: Memory) {
    memories = memories.remove(m.id)
    ui.update { it.copy(saved = memories.all) }
    scope.launch {
      withContext(Dispatchers.IO) { java.io.File(dir, m.file).delete() }
      writeList()
    }
  }

  // ---- Study ----

  private suspend fun study() {
    val pic = jpeg ?: return
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    ui.update { it.copy(phase = Phase.THINKING, status = "Reading your notes") }
    val set = GeminiApi.study(key, pic)
    currentCoroutineContext().ensureActive()
    if (set.cards.isEmpty()) return tell(set.spoken(), "study")
    quiz(Study.Quiz(set.cards, System.currentTimeMillis()), set.spoken())
  }

  /** Asks, waits until he is done talking himself, then listens. Two silences in a row and it stops. */
  private suspend fun quiz(q: Study.Quiz, intro: String) {
    var line = "$intro ${q.questionLine()}"
    var quiet = 0
    while (true) {
      ui.update { it.copy(phase = Phase.THINKING, quiz = q.progress(), status = "Listen", heard = "", answer = Answer("", line)) }
      mouth.sayAndWait(line)
      if (q.finished || quiet >= 2) break
      ui.update { it.copy(phase = Phase.LISTENING, status = "Say your answer. “Skip” and “stop” work too.") }
      val (heard, err) = ears.hear { t -> ui.update { it.copy(heard = t) } }
      if (err != null && "hear anything" !in err) { ui.update { it.copy(quiz = "") }; throw Problem(err) }
      val said = heard.orEmpty()
      quiet = if (said.isBlank()) quiet + 1 else 0
      if (ui.value.session) keepAlive()
      if (quiet >= 2) {
        line = "I'll stop here. ${q.finishLine()}"
        continue
      }
      val r = q.hear(said)
      line = r.say
      if (r.over) quiet = 2
    }
    ui.update { it.copy(phase = Phase.IDLE, quiz = "", status = "") }
    did("study")
  }

  /** Straight from the glasses camera. */
  fun look(ask: String) = run {
    ui.update { it.copy(phase = Phase.LOOKING, status = "Looking through your glasses", timing = "") }
    use(glasses.capture())
    handle(ask)
    did("glasses")
  }

  private fun question(): String {
    if (System.currentTimeMillis() - pendingAt > 3 * 60_000L && pendingAt > 0) { pending = ""; savePending = false }
    return pending.ifBlank { ui.value.mode.ask }.also { pending = ""; pendingAt = 0 }
  }

  /** What to do with a photo depends on the mode he picked or what he just said. */
  private suspend fun handle(ask: String) {
    when {
      savePending || ui.value.mode == Mode.REMEMBER -> save(if (ask == Mode.REMEMBER.ask) "" else ask)
      ui.value.mode == Mode.STUDY -> study()
      else -> answer(ask)
    }
  }

  fun lookAt(uri: Uri, glasses: Boolean = false) = run {
    val ask = question()
    ui.update { it.copy(phase = Phase.LOOKING, status = "Got your photo", heard = ask) }
    use(
        withContext(Dispatchers.IO) {
          runCatching { Pictures.load(app.contentResolver, uri) }.getOrNull()
        } ?: throw Problem("I couldn't open that photo. Try again.")
    )
    handle(ask)
    if (glasses) did("glasses")
  }

  fun lookAt(b: Bitmap, ask: String) = run {
    ui.update { it.copy(phase = Phase.LOOKING, heard = ask) }
    use(b)
    val mine = jpeg
    try {
      answer(ask)
    } finally { // a test photo must never answer a real question later
      if (jpeg === mine) jpeg = null
      turns.clear()
    }
  }

  fun think(ask: String) = run { answer(ask) }

  /** "Wrong cards": he says what they really are and gets a new move. */
  fun fix(correction: String) = run {
    ui.update { it.copy(heard = correction) }
    answer(ui.value.mode.ask, correction)
  }

  fun repeat() {
    val u = ui.value
    u.answer?.let { mouth.say(it.spoken(u.mode)) }
  }

  private suspend fun use(b: Bitmap) {
    jpeg = withContext(Dispatchers.Default) { Pictures.jpeg(b) }
    // Keep what he told us (trump, who dealt), drop old card reads so they can't be mistaken for this hand.
    turns.removeAll { System.currentTimeMillis() - it.at > 3 * 60_000L }
    turns.replaceAll { it.copy(answered = "(answer about an earlier photo)") }
    photoAt = System.currentTimeMillis()
    photoAnswered = false
    ui.update { it.copy(photo = b, answer = null) }
  }

  private suspend fun answer(ask: String, fix: String = "") {
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    val u = ui.value
    if (u.mode == Mode.CARDS && fix.isBlank() && NEW_FACTS.containsMatchIn(ask.lowercase())) turns.clear() // he just told me the new situation
    ui.update { it.copy(phase = Phase.THINKING, status = "Thinking") }
    val a = GeminiApi.ask(key, Prompts.system(u.mode, u.game), Prompts.user(ask, turns, fix), jpeg, u.game.takeIf { u.mode == Mode.CARDS }).let { if (u.mode == Mode.CAPTION) it.copy(more = Caption.hashtags(it.more)) else it }.let { if (u.mode == Mode.CARDS) it.coached(u.game) else it }
    currentCoroutineContext().ensureActive()
    turns.add(Turn(if (fix.isBlank()) ask else "Correction: $fix", (a.seen + ". " + a.say).take(400)))
    if (turns.size > Prompts.MAX_TURNS) turns.removeAt(0)
    photoAnswered = true
    done(a, if (u.mode == Mode.ANYTHING) "anything" else "answer")
  }

  private fun done(a: Answer, what: String) {
    ui.update { it.copy(phase = Phase.IDLE, answer = a, status = "") }
    mouth.say(a.spoken(ui.value.mode))
    if (ui.value.session) SessionService.show(app, a.say)
    did(what)
  }

  // ---- practice ----

  fun practice(step: Int) {
    if (step < 0 || step >= Practice.STEPS.size) {
      store.practiced = true
      ui.update { it.copy(practice = -1) }
      return
    }
    ui.update { it.copy(practice = step) }
    Practice.STEPS[step].mode?.let { setMode(it) }
  }

  /** Moves practice along when he really did the thing. */
  private fun did(what: String) {
    val i = ui.value.practice
    if (i >= 0 && Practice.STEPS.getOrNull(i)?.needs?.contains(what) == true) {
      scope.launch {
        delay(2_500)
        while (ui.value.phase != Phase.IDLE || mouth.talking.value) delay(400) // never cut him off mid-sentence
        if (ui.value.practice == i) practice(i + 1)
      }
    }
  }

  private companion object {
    const val PAGE = "https://isaaxberg2.github.io/hq-zt4k/"
    val SAME_HAND = Regex("\\b(why|again|instead|what if|same|explain|that card|are you sure|actually)\\b")
    val NEW_FACTS = Regex("\\b(trump|led|leads?|dealt|turned up|top card|i drew|i just drew|my bid|we called|they called|broken)\\b")
    val BARE_SCORE = Regex("(what'?s|what is|whats) (the|our|my) score|who'?s winning|score")
    val SCORE_TALK = Regex("\\b(score|scores|bets?|play|plays|game|win|won|lose|lost|browns|steelers|cavs|jackets|reds|ohio state|buckeyes)\\b")
  }

  private fun run(block: suspend () -> Unit) {
    work?.cancel()
    ears.stop()
    mouth.hush()
    ui.update { it.copy(quiz = "") }
    work = scope.launch {
      try {
        block()
      } catch (e: CancellationException) {
        throw e
      } catch (e: Problem) {
        currentCoroutineContext().ensureActive() // stopped while waiting: stay quiet
        fail(e.message ?: "Something went wrong.", aloud = true)
      } catch (e: Exception) {
        currentCoroutineContext().ensureActive()
        fail("Something went wrong. Try again.", aloud = true)
      }
    }
  }

  private fun fail(msg: String, aloud: Boolean) {
    ui.update { it.copy(phase = Phase.IDLE, status = msg) }
    if (aloud) mouth.say(msg)
  }
}

data class PracticeStep(val title: String, val text: String, val needs: List<String>, val mode: Mode? = null)

object Practice {
  val STEPS = listOf(
      PracticeStep("Talk to Jarvis", "Tap the orb and say: “What's the Cavs score?”", listOf("jarvis")),
      PracticeStep("Show him something", "Tap Phone camera below and take a picture of anything near you.", listOf("anything"), Mode.ANYTHING),
      PracticeStep("Use your glasses", "Put them on. Tap the orb and say “What is this?” Then look at something and say “Hey Meta, take a picture.” Leave your phone alone and listen.", listOf("glasses"), Mode.ANYTHING),
      PracticeStep("Cards", "Fan out 5 cards. Tap the orb and say “Spades are trump and I lead.” Then “Hey Meta, take a picture.”", listOf("answer"), Mode.CARDS),
      PracticeStep("Remember", "Tap the orb and say “Remember this.” Take a picture of anything. Later ask “What did I save today?”", listOf("remember")),
      PracticeStep("Study", "Take a picture of one page of notes. He quizzes you out loud. Say “stop” when you're done.", listOf("study"), Mode.STUDY),
  )
}
