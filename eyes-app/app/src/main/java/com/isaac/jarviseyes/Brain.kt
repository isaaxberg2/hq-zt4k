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
  val ui = MutableStateFlow(Ui(mode = store.mode, game = store.game, live = store.live, hasKey = store.hasKey))
  private val watcher = PhotoWatcher(app) { store.anyPhoto }
  private var work: Job? = null
  private var off: Job? = null
  private var jpeg: ByteArray? = null
  private val turns = ArrayList<Turn>()
  /** A question asked before there was a photo. The next photo answers it. */
  private var pending = ""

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
  }

  // ---- session: watches for photos from the glasses ----

  fun startSession() {
    if (ui.value.session) return
    forget()
    ui.update { it.copy(session = true, answer = null, photo = null, heard = "", timing = "", status = "Watching for glasses photos") }
    watcher.start(scope, System.currentTimeMillis(), { fail("I can't see your photos. In Setup, choose Allow all.", aloud = false) }) { p ->
      keepAlive()
      val sec = p.delaySeconds
      ui.update { it.copy(timing = if (sec == null) "" else "Photo reached your phone in $sec s") }
      lookAt(p.uri)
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
    ui.update { it.copy(phase = Phase.IDLE, status = if (it.session) "Watching for glasses photos" else "") }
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

  fun asked(text: String) {
    if (ui.value.session) keepAlive()
    ui.update { it.copy(heard = text) }
    when {
      store.live && glasses.connected.value -> look(text)
      jpeg != null -> think(text)
      else -> {
        pending = text
        ui.update { it.copy(phase = Phase.IDLE, status = "Got it. Now take a picture.") }
        mouth.say("Got it. Now take a picture.")
      }
    }
  }

  /** Straight from the glasses camera. */
  fun look(ask: String) = run {
    ui.update { it.copy(phase = Phase.LOOKING, status = "Looking through your glasses", timing = "") }
    use(glasses.capture())
    answer(ask)
  }

  private fun question(): String = pending.ifBlank { ui.value.mode.ask }.also { pending = "" }

  fun lookAt(uri: Uri) = run {
    val ask = question()
    ui.update { it.copy(phase = Phase.LOOKING, status = "Got your photo", heard = ask) }
    use(
        withContext(Dispatchers.IO) {
          runCatching { Pictures.load(app.contentResolver, uri) }.getOrNull()
        } ?: throw Problem("I couldn't open that photo. Try again.")
    )
    answer(ask)
  }

  fun lookAt(b: Bitmap, ask: String) = run {
    ui.update { it.copy(phase = Phase.LOOKING, heard = ask) }
    use(b)
    answer(ask)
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
    ui.update { it.copy(photo = b, answer = null) }
  }

  private suspend fun answer(ask: String, fix: String = "") {
    val key = store.key() ?: throw Problem("Add your free Google key in Setup first.")
    val u = ui.value
    ui.update { it.copy(phase = Phase.THINKING, status = "Thinking") }
    val a = GeminiApi.ask(key, Prompts.system(u.mode, u.game), Prompts.user(ask, turns, fix), jpeg, cards = u.mode == Mode.CARDS).let { if (u.mode == Mode.CARDS) it.coached(u.game) else it }
    currentCoroutineContext().ensureActive()
    turns.add(Turn(if (fix.isBlank()) ask else "Correction: $fix", (a.seen + ". " + a.say).take(400)))
    if (turns.size > Prompts.MAX_TURNS) turns.removeAt(0)
    ui.update { it.copy(phase = Phase.IDLE, answer = a, status = "") }
    mouth.say(a.spoken(u.mode))
    if (ui.value.session) SessionService.show(app, a.say)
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
