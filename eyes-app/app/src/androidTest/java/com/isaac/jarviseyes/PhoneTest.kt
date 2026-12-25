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
    ui.onNodeWithTag("Gym coach").performScrollTo().performClick()
    assertEquals(Mode.GYM, brain.ui.value.mode)
    ui.onNodeWithTag("Cards").performScrollTo().performClick()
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
    ui.onNodeWithTag("start").performScrollTo().performClick()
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
    ui.onNodeWithTag("start").performScrollTo().performClick()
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

  @Test fun questionWaitsForThePhoto() {
    home()
    inst.runOnMainSync { brain.startSession(); brain.asked("Hearts are trump, what do I lead?") }
    ui.waitUntil(5_000) { brain.ui.value.status.contains("take a picture") }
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
    data class Q(val game: String, val hand: String, val ask: String, val want: String)
    val qs = listOf(
        Q("Euchre", "J♠ A♠ 9♥ K♦ 10♣", "Spades are trump and I called it. I lead first.", "jack of spades|right bower"),
        Q("Euchre", "9♣ K♣ A♥ J♥ Q♦", "Hearts are trump. Clubs were led and my partner is winning with the ace of clubs.", "nine of clubs"),
        Q("Euchre", "J♣ 9♠ A♦ K♦ 10♥", "Spades are trump. Hearts were led and the other team is winning with the ace of hearts.", "ten of hearts"),
        Q("Euchre", "Q♠ 9♠ A♦ 10♦ K♥", "Spades are trump. Hearts were led and the other team is winning with the queen of hearts.", "king of hearts"),
        Q("Euchre", "9♠ A♦ 10♦ K♣ Q♣", "Spades are trump. Hearts were led, the other team is winning with the ace of hearts, and I play last.", "nine of spades"),
        Q("Euchre", "J♣ 9♦ A♦ K♥ Q♥", "Spades are trump. Clubs were led and my partner is winning with the ace of clubs. I play last.", "nine of diamonds"),
        Q("Rummy", "7♠ 8♠ 9♠ 3♦ 3♣ 3♥ K♥", "I just drew. What do I discard?", "king of hearts"),
    )
    var right = 0
    repeat(2) { round ->
      qs.forEach { q ->
        val a = runCatching { runBlocking { GeminiApi.ask(key, Prompts.system(Mode.CARDS, q.game), Prompts.user(q.ask, emptyList()), Pictures.jpeg(Pictures.testHand(q.hand.split(" "))), cards = true).coached(q.game) } }
        val say = a.getOrNull()?.say.orEmpty().lowercase().replace("10 of", "ten of").replace("9 of", "nine of")
        // The right card has to be the first card he names.
        val first = Regex("(ace|king|queen|jack|ten|nine|eight|seven|three) of (spades|hearts|diamonds|clubs)|right bower|left bower").find(say)?.value.orEmpty()
        val ok = first in q.want.split("|")
        if (ok) right++
        android.util.Log.i("EYES", "PLAY ${if (ok) "OK " else "BAD"} ${q.hand} | ${q.ask} | want ${q.want} | ${a.getOrNull()?.facts?.copy(hand = emptyList())} | ${a.getOrNull()?.say ?: a.exceptionOrNull()?.message}")
        Thread.sleep(4500)
      }
    }
    android.util.Log.i("EYES", "PLAY SCORE $right of ${qs.size * 2}")
    assertTrue("only $right right", right >= 13)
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
      GeminiApi.ask(key, Prompts.system(Mode.CARDS, "Euchre"), Prompts.user("Spades are trump. What should I lead?", emptyList()), Pictures.jpeg(Pictures.testHand()), cards = true).coached("Euchre")
    }
    android.util.Log.i("EYES", "saw=${a.seen} | say=${a.say} | sure=${a.sure}")
    val s = a.seen.lowercase()
    listOf("jack" to "spade", "nine" to "heart", "king" to "diamond", "ten" to "club").forEach { (r, suit) -> assertTrue("$r of $suit missing in: $s", r in s && suit in s) }
  }
}
