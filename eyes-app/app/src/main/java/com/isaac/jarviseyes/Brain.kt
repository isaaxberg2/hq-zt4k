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
  private val jarvis = JarvisData({ GeminiApi.fetch(it) }, { java.time.ZonedDateTime.now() })
  private val dir = java.io.File(app.filesDir, "remember").apply { mkdirs() }
  private var memories = Memories()

  init {
    mouth.speed = store.speed
    scope.launch {
      memories = withContext(Dispatchers.IO) { Memories.fromJson(java.io.File(dir, "list").takeIf { it.exists() }?.let { store.unseal(it.readBytes()) }?.let { String(it) }) }
      ui.update { it.copy(saved = memories.all) }
    }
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
      lookAt(p.uri, glasses = true)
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
    work?.cancel()
    ears.stop()
    mouth.hush()
    ui.update { it.copy(phase = Phase.IDLE, status = "", quiz = "") }
  }

  /** The big button: listen, look, answer. */
  fun talk() {
    if (ui.value.phase != Phase.IDLE) return hush()
    mouth.hush()
    ui.update { it.copy(phase = Phase.LISTENING, status = "Listening", heard = "") }
    ears.listen({ t -> ui.update { it.copy(heard = t) } }) { text, err ->
      if (text == null) fail(err ?: "Tap and try again.", aloud = false) else asked(text)
    }
  }

  /** Sends a question to the right place: his Jarvis page, his saved snaps, or the photo. */
  fun asked(text: String) {
    if (ui.value.session) keepAlive()
    ui.update { it.copy(heard = text) }
    val fresh = jpeg != null && System.currentTimeMillis() - photoAt < 2 * 60_000L
    when {
      Memories.wantsFind(text) -> run { tell(memories.answer(text, System.currentTimeMillis()).say, "remember") }
      Memories.wantsSave(text) -> if (fresh) saveThis(text) else { savePending = true; needPhoto(text) }
      jarvis.wants(text) && !(ui.value.mode == Mode.CARDS && BARE_SCORE.matches(text.lowercase().trim(' ', '?', '.'))) -> askJarvis(text)
      store.live && glasses.connected.value -> look(text)
      // In cards, new facts after a move mean a new hand, unless he is clearly asking about the last one.
      fresh && (ui.value.mode != Mode.CARDS || !photoAnswered || SAME_HAND.containsMatchIn(text.lowercase())) -> think(text)
      else -> needPhoto(text)
    }
  }

  private fun needPhoto(text: String) {
    pending = text
    jpeg = null
    ui.update { it.copy(phase = Phase.IDLE, answer = null, photo = null, status = "Got it. Now say “Hey Meta, take a picture.”") }
    mouth.say("Got it. Now take a picture.")
  }

  private fun tell(say: String, what: String) {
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
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    ui.update { it.copy(phase = Phase.THINKING, status = "Saving") }
    val note = Memories.noteFrom(said)
    val a = runCatching { GeminiApi.ask(key, Memories.describePrompt(), "His note: ${note.ifBlank { "none" }}", pic) }.getOrElse { if (it is CancellationException) throw it; Answer("", "Saved.") }
    val now = System.currentTimeMillis()
    val m = Memory("m$now", now, note, a.seen, "m$now")
    memories = memories.add(m)
    withContext(Dispatchers.IO) { java.io.File(dir, m.file).writeBytes(store.seal(pic)) }
    writeList()
    ui.update { it.copy(saved = memories.all) }
    done(a, "remember")
  }

  private suspend fun writeList() = withContext(Dispatchers.IO) {
    val t = java.io.File(dir, "list.new")
    t.writeBytes(store.seal(memories.toJson().toByteArray()))
    t.renameTo(java.io.File(dir, "list"))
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
      val said = ears.hear { t -> ui.update { it.copy(heard = t) } }.orEmpty()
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
  }

  private fun question(): String = pending.ifBlank { ui.value.mode.ask }.also { pending = "" }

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
    answer(ask)
    jpeg = null // a test photo must never answer a real question later
    turns.clear()
    did("test")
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
    turns.replaceAll { it.copy(answered = "(answer about an earlier photo)") }
    photoAt = System.currentTimeMillis()
    photoAnswered = false
    ui.update { it.copy(photo = b, answer = null) }
  }

  private suspend fun answer(ask: String, fix: String = "") {
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    val u = ui.value
    ui.update { it.copy(phase = Phase.THINKING, status = "Thinking") }
    val a = GeminiApi.ask(key, Prompts.system(u.mode, u.game), Prompts.user(ask, turns, fix), jpeg, u.game.takeIf { u.mode == Mode.CARDS }).let { if (u.mode == Mode.CARDS) it.coached(u.game) else it }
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
    val BARE_SCORE = Regex("(what'?s|what is|whats) (the|our|my) score|who'?s winning|score")
    val SCORE_TALK = Regex("\\b(score|scores|bets?|play|plays|game|win|won|lose|lost|browns|steelers|cavs|jackets|reds|ohio state|buckeyes)\\b")
  }

  private fun run(block: suspend () -> Unit) {
    work?.cancel()
    ears.stop()
    mouth.hush()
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
