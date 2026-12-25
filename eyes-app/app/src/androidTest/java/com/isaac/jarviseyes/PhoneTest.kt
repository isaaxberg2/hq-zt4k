package com.isaac.jarviseyes

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.provider.MediaStore
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import com.meta.wearable.dat.mockdevice.MockDeviceKit
import com.meta.wearable.dat.mockdevice.api.GlassesModel
import java.io.File
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** Runs on a virtual phone, with Meta's simulated glasses. */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
class PhoneTest {
  @get:org.junit.Rule val ui = createAndroidComposeRule<MainActivity>()
  private val inst = InstrumentationRegistry.getInstrumentation()
  private val app: Context get() = inst.targetContext.applicationContext
  private val brain get() = app.brain

  private fun shot(name: String) {
    ui.waitForIdle()
    UiDevice.getInstance(inst).takeScreenshot(File(app.getExternalFilesDir(null), "$name.png"), 0.4f, 80)
  }

  private fun home() {
    if (ui.onAllNodesWithTag("done").fetchSemanticsNodes().isNotEmpty()) ui.onNodeWithTag("done").performScrollTo().performClick()
    ui.waitUntilExactlyOneExists(hasTestTag("orb"), 5_000)
  }

  @Before fun clean() {
    inst.runOnMainSync { brain.stopSession(); brain.saveKey("") }
  }

  private fun dropPhoto(folder: String, b: Bitmap = Pictures.testHand()): Uri {
    val cr = app.contentResolver
    val v = ContentValues().apply {
      put(MediaStore.Images.Media.DISPLAY_NAME, "g${System.nanoTime()}.jpg")
      put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
      put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/$folder")
    }
    val u = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v)!!
    cr.openOutputStream(u)!!.use { b.compress(Bitmap.CompressFormat.JPEG, 90, it) }
    return u
  }

  @Test fun screensOpen() {
    shot("1-setup")
    home()
    shot("2-home")
    ui.onNodeWithTag("mode").performClick()
    shot("5-modes")
    ui.onNodeWithTag("pick Gym coach").performScrollTo().performClick()
    assertEquals(Mode.GYM, brain.ui.value.mode)
    ui.onNodeWithTag("mode").performClick()
    ui.onNodeWithTag("pick Cards").performScrollTo().performClick()
    ui.onNodeWithTag("game").performClick()
    ui.onNodeWithTag("pick Euchre").performScrollTo().performClick()
    inst.runOnMainSync { brain.practice(0) }
    shot("6-practice")
    ui.onNodeWithTag("skip").performClick()
    assertEquals(1, brain.ui.value.practice)
    inst.runOnMainSync { brain.practice(-1); brain.setMode(Mode.CARDS) }
  }

  @Test fun keyIsLockedAndReadable() {
    inst.runOnMainSync { brain.saveKey("  test-key-123 ") }
    assertEquals("test-key-123", brain.store.key())
    val raw = File(app.applicationInfo.dataDir, "shared_prefs/eyes.xml").takeIf { it.exists() }?.readText().orEmpty()
    assertFalse(raw.contains("test-key-123"))
    inst.runOnMainSync { brain.saveKey("") }
    assertNull(brain.store.key())
  }

  @Test fun sessionSeesOnlyGlassesPhotos() {
    home()
    dropPhoto("Meta AI") // before Start: must be ignored
    Thread.sleep(2500)
    inst.runOnMainSync { SessionService.start(app) }
    ui.waitUntil(10_000) { brain.ui.value.session }
    Thread.sleep(4500)
    assertNull("looked at an old photo", brain.ui.value.photo)
    dropPhoto("Vacation")
    Thread.sleep(4500)
    assertNull("looked at a normal photo", brain.ui.value.photo)
    val t = System.currentTimeMillis()
    dropPhoto("Meta AI")
    ui.waitUntil(15_000) { brain.ui.value.photo != null }
    android.util.Log.i("EYES", "noticed after ${System.currentTimeMillis() - t} ms")
    ui.waitUntil(5_000) { brain.ui.value.status.contains("Google key") } // no key yet: says exactly what to do
    shot("3-session")
    ui.onNodeWithTag("stop").performScrollTo().performClick()
    ui.waitUntil(5_000) { !brain.ui.value.session }
  }

  @Test fun survivesFolding() {
    home()
    inst.runOnMainSync { SessionService.start(app) }
    ui.waitUntil(10_000) { brain.ui.value.session }
    ui.activityRule.scenario.recreate()
    ui.waitUntilExactlyOneExists(hasTestTag("stop"), 10_000)
    assertTrue(brain.ui.value.session)
  }

  @Test fun liveGlassesTakeAPhoto() {
    val kit = MockDeviceKit.getInstance(app)
    kit.enable()
    try {
      val d = kit.pairGlasses(GlassesModel.RAYBAN_META).getOrThrow()
      d.powerOn(); d.unfold(); d.don()
      fun asset(n: String) = File(app.cacheDir, n).also { f -> inst.context.assets.open(n).use { i -> f.outputStream().use { i.copyTo(it) } } }
      d.services.camera.setCameraFeed(Uri.fromFile(asset("feed.mp4")))
      d.services.camera.setCapturedImage(Uri.fromFile(asset("hand.png")))
      inst.runOnMainSync { brain.glasses.init(brain.scope) }
      runCatching { ui.waitUntil(10_000) { brain.glasses.connected.value } }.onFailure { fail("not connected: ${brain.glasses.trouble.value}") }
      repeat(2) { // twice: the camera has to be let go of properly each time
        val b = runBlocking { brain.glasses.capture() }
        assertTrue(b.width > 100)
      }
    } finally {
      kit.disable()
    }
  }

  private fun unoHand(cards: List<String>, top: String): Bitmap {
    val b = Bitmap.createBitmap(1300, 1000, Bitmap.Config.ARGB_8888)
    val c = android.graphics.Canvas(b); c.drawColor(android.graphics.Color.rgb(90, 70, 55))
    val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
    fun card(code: String, x: Float, y: Float) {
      val u = UnoCard.of(code)!!
      p.color = android.graphics.Color.WHITE; c.drawRoundRect(x, y, x + 230, y + 340, 26f, 26f, p)
      p.color = mapOf('R' to 0xFFD32F2F, 'G' to 0xFF388E3C, 'B' to 0xFF1976D2, 'Y' to 0xFFFBC02D, 'W' to 0xFF111111).getValue(u.color).toInt()
      c.drawRoundRect(x + 14, y + 14, x + 216, y + 326, 20f, 20f, p)
      p.color = android.graphics.Color.WHITE; p.textSize = if (u.face.length > 1) 60f else 190f; p.typeface = android.graphics.Typeface.DEFAULT_BOLD
      c.drawText(u.face, x + if (u.face.length > 1) 36 else 62, y + 230, p)
    }
    p.color = android.graphics.Color.WHITE; p.textSize = 44f; c.drawText("discard pile", 520f, 60f, p); card(top, 530f, 90f)
    p.color = android.graphics.Color.WHITE; p.textSize = 44f; c.drawText("my hand", 40f, 560f, p)
    cards.forEachIndexed { i, k -> card(k, 40f + i * 260, 600f) }
    return b
  }

  private fun notesPage(): Bitmap {
    val b = Bitmap.createBitmap(1100, 1000, Bitmap.Config.ARGB_8888)
    val c = android.graphics.Canvas(b); c.drawColor(android.graphics.Color.WHITE)
    val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { textSize = 38f }
    listOf("Neurons (class notes)", "", "- Dendrites: receive messages", "- Axon: sends messages away from the cell", "- Myelin sheath: speeds up signals", "- Synapse: gap between two neurons", "- Dopamine: reward and movement", "- Serotonin: mood and sleep").forEachIndexed { i, t -> c.drawText(t, 60f, 100f + i * 90, p) }
    return b
  }

  /** Notes in, quiz out, and one real photo of everything new. */
  @Test fun studyRememberFoodCaption() {
    val key = InstrumentationRegistry.getArguments().getString("gemini").orEmpty()
    assumeTrue("no key added", key.isNotBlank())
    val set = runBlocking { GeminiApi.study(key, Pictures.jpeg(notesPage())) }
    android.util.Log.i("EYES", "STUDY ${set.title}: ${set.cards.joinToString(" | ") { it.q + " = " + it.a }}")
    assertTrue(set.cards.size >= 5)
    home()
    try {
      inst.runOnMainSync { brain.saveKey(key); brain.setMode(Mode.REMEMBER); brain.startSession(); brain.asked("Remember my locker number") }
      Thread.sleep(1200)
      dropPhoto("Meta AI", Bitmap.createBitmap(900, 600, Bitmap.Config.ARGB_8888).also { val c = android.graphics.Canvas(it); c.drawColor(android.graphics.Color.GRAY); c.drawText("LOCKER 217", 150f, 320f, android.graphics.Paint().apply { textSize = 110f; color = android.graphics.Color.WHITE }) })
      ui.waitUntil(45_000) { brain.ui.value.saved.isNotEmpty() }
      shot("7-saved")
      inst.runOnMainSync { brain.asked("What was my locker number?") }
      ui.waitUntil(5_000) { "217" in brain.ui.value.answer?.say.orEmpty() }
      android.util.Log.i("EYES", "REMEMBER ${brain.ui.value.answer?.say}")
      assertNotNull(runBlocking { brain.picture(brain.ui.value.saved.first()) })
      val f = File(app.filesDir, "remember").listFiles()!!.first { it.name != "list" }.readBytes()
      assertFalse("photo is not locked", f[0] == 0xFF.toByte() && f[1] == 0xD8.toByte())
      inst.runOnMainSync { brain.ui.value.saved.forEach { brain.forgetMemory(it) } }
    } finally {
      inst.runOnMainSync { brain.stopSession(); brain.saveKey(""); brain.setMode(Mode.CARDS) }
    }
  }

  @Test fun scoresNeedNoPhoto() {
    home()
    inst.runOnMainSync { brain.asked("When do the Cavs play next?") }
    ui.waitUntil(20_000) { brain.ui.value.answer != null }
    android.util.Log.i("EYES", "JARVIS ${brain.ui.value.answer?.say}")
    inst.runOnMainSync { brain.asked("What's due tomorrow?") }
    ui.waitUntil(10_000) { "password" in brain.ui.value.answer?.say.orEmpty() }
    var msg = ""
    inst.runOnMainSync { brain.unlockJarvis("definitely wrong") { msg = it } }
    ui.waitUntil(20_000) { msg.isNotEmpty() }
    assertTrue(msg, "match" in msg); assertFalse(brain.store.hasJarvis)
  }

  /** The bug Isaac found: the test hand must not answer his next question. */
  @Test fun testPhotoIsThrownAway() {
    val key = InstrumentationRegistry.getArguments().getString("gemini").orEmpty()
    assumeTrue("no key added", key.isNotBlank())
    home()
    try {
      inst.runOnMainSync { brain.saveKey(key); brain.lookAt(Pictures.testHand(), "Spades are trump. What should I lead?") }
      ui.waitUntil(45_000) { brain.ui.value.answer != null }
      Thread.sleep(500)
      inst.runOnMainSync { brain.asked("Spades are trump and I lead") }
      assertNull(brain.ui.value.answer); assertTrue("picture" in brain.ui.value.status)
    } finally {
      inst.runOnMainSync { brain.stopSession(); brain.saveKey("") }
    }
  }

  /** An old "remember this" must not swallow the next card question. */
  @Test fun newQuestionReplacesTheOldOne() {
    home()
    inst.runOnMainSync { brain.startSession(); brain.asked("Remember this"); brain.asked("Clubs are trump and I lead") }
    Thread.sleep(1200)
    dropPhoto("Meta AI")
    ui.waitUntil(15_000) { brain.ui.value.photo != null }
    assertEquals("Clubs are trump and I lead", brain.ui.value.heard)
    ui.waitUntil(10_000) { brain.ui.value.status.contains("Google key") }
    assertTrue(brain.ui.value.saved.isEmpty())
    inst.runOnMainSync { brain.stopSession() }
  }

  @Test fun questionWaitsForThePhoto() {
    home()
    inst.runOnMainSync { brain.startSession(); brain.asked("Hearts are trump, what do I lead?") }
    ui.waitUntil(5_000) { brain.ui.value.status.contains("picture") }
    dropPhoto("Meta AI")
    ui.waitUntil(15_000) { brain.ui.value.photo != null }
    assertEquals("Hearts are trump, what do I lead?", brain.ui.value.heard)
    inst.runOnMainSync { brain.stopSession() }
    assertEquals("", brain.ui.value.status)
  }

  /** Tricky hands with one clearly right play. */
  @Test fun playsWell() {
    val key = InstrumentationRegistry.getArguments().getString("gemini").orEmpty()
    assumeTrue("no key added", key.isNotBlank())
    data class Q(val game: String, val hand: String, val ask: String, val want: String, val top: String = "")
    val qs = listOf(
        Q("Euchre", "J♠ A♠ 9♥ K♦ 10♣", "Spades are trump and I called it. I lead first.", "jack of spades|right bower"),
        Q("Euchre", "9♣ K♣ A♥ J♥ Q♦", "Hearts are trump. Clubs were led and my partner is winning with the ace of clubs.", "nine of clubs"),
        Q("Euchre", "J♣ 9♠ A♦ K♦ 10♥", "Spades are trump. Hearts were led and the other team is winning with the ace of hearts.", "ten of hearts"),
        Q("Euchre", "Q♠ 9♠ A♦ 10♦ K♥", "Spades are trump. Hearts were led and the other team is winning with the queen of hearts.", "king of hearts"),
        Q("Euchre", "9♠ A♦ 10♦ K♣ Q♣", "Spades are trump. Hearts were led, the other team is winning with the ace of hearts, and I play last.", "nine of spades"),
        Q("Euchre", "J♣ 9♦ A♦ K♥ Q♥", "Spades are trump. Clubs were led and my partner is winning with the ace of clubs. I play last.", "nine of diamonds"),
        Q("Rummy", "7♠ 8♠ 9♠ 3♦ 3♣ 3♥ K♥", "I just drew. What do I discard?", "king of hearts"),
        Q("Spades", "K♥ 4♥ 9♠ 2♣ 7♦", "Hearts were led and my partner is winning with the ace.", "four of hearts"),
        Q("Hearts", "Q♠ 3♦ 8♣ J♣", "Hearts were led and I have none.", "queen of spades"),
        Q("Crazy eights", "8♦ 5♣ K♥ 2♠", "The top card is the king of clubs.", "king of hearts|five of clubs"),
        Q("Go Fish", "7♠ 7♥ 7♦ K♣ 2♥", "Who do I ask for what?", "seven|sevens"),
        Q("Texas hold'em", "A♠ A♥", "Three of us are in. No cards on the table yet.", "percent"),
        Q("Uno", "R5 G7 B2 WILD", "What do I play?", "red 5", "R9"),
    )
    var right = 0
    repeat(1) { round ->
      qs.forEach { q ->
        val a = runCatching { runBlocking { GeminiApi.ask(key, Prompts.system(Mode.CARDS, q.game), Prompts.user(q.ask, emptyList()), Pictures.jpeg(if (q.game == "Uno") unoHand(q.hand.split(" "), q.top) else Pictures.testHand(q.hand.split(" "))), q.game).coached(q.game) } }
        val say = a.getOrNull()?.say.orEmpty().lowercase().replace("10 of", "ten of").replace("9 of", "nine of")
        // The right card has to be the first one he names.
        val first = Regex("(ace|king|queen|jack|ten|nine|eight|seven|six|five|four|three|two) of (spades|hearts|diamonds|clubs)|right bower|left bower").find(say)?.value.orEmpty()
        val ok = if (q.game in listOf("Go Fish", "Texas hold'em", "Uno")) q.want.split("|").any { it in say } else first in q.want.split("|")
        if (ok) right++
        android.util.Log.i("EYES", "PLAY ${if (ok) "OK " else "BAD"} ${q.hand} | ${q.ask} | want ${q.want} | ${a.getOrNull()?.facts?.copy(hand = emptyList())} | ${a.getOrNull()?.say ?: a.exceptionOrNull()?.message}")
        Thread.sleep(4500)
      }
    }
    android.util.Log.i("EYES", "PLAY SCORE $right of ${qs.size}")
    assertTrue("only $right right", right >= 12)
  }

  /** The whole thing: glasses photo lands, Jarvis reads it and answers. */
  @Test fun wholeThingWithRealKey() {
    val key = InstrumentationRegistry.getArguments().getString("gemini").orEmpty()
    assumeTrue("no key added", key.isNotBlank())
    home()
    try {
      inst.runOnMainSync { brain.setMode(Mode.CARDS); brain.setGame("Euchre"); brain.saveKey(key); brain.startSession(); brain.asked("Spades are trump. What do I lead?") }
      Thread.sleep(1500)
      val t = System.currentTimeMillis()
      dropPhoto("Meta AI")
      ui.waitUntil(45_000) { brain.ui.value.answer != null }
      android.util.Log.i("EYES", "photo to answer: ${System.currentTimeMillis() - t} ms | ${brain.ui.value.answer?.spoken(Mode.CARDS)}")
      shot("4-answer")
      assertTrue("jack" in brain.ui.value.answer!!.seen.lowercase())
    } finally {
      inst.runOnMainSync { brain.stopSession(); brain.saveKey("") }
    }
  }

  @Test fun reallyReadsCards() {
    val key = InstrumentationRegistry.getArguments().getString("gemini").orEmpty()
    assumeTrue("no key added", key.isNotBlank())
    val a = runBlocking {
      GeminiApi.ask(key, Prompts.system(Mode.CARDS, "Euchre"), Prompts.user("Spades are trump. What should I lead?", emptyList()), Pictures.jpeg(Pictures.testHand()), "Euchre").coached("Euchre")
    }
    android.util.Log.i("EYES", "saw=${a.seen} | say=${a.say} | sure=${a.sure}")
    val s = a.seen.lowercase()
    listOf("jack" to "spade", "nine" to "heart", "king" to "diamond", "ten" to "club").forEach { (r, suit) -> assertTrue("$r of $suit missing in: $s", r in s && suit in s) }
  }
}
