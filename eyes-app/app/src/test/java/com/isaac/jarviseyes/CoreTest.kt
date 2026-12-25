package com.isaac.jarviseyes

import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class CoreTest {
  private fun reply(text: String) =
      JSONObject().put("candidates", org.json.JSONArray().put(JSONObject().put("content", JSONObject().put("parts", org.json.JSONArray().put(JSONObject().put("text", text)))))).toString()

  @Test fun readsGoodAnswer() {
    val a = Gemini.parse(reply("""{"seen":"jack of spades, nine of hearts.","say":"Lead the jack.","more":"","sure":true}"""))
    assertEquals("I see jack of spades, nine of hearts. Lead the jack.", a.spoken(Mode.CARDS))
    assertEquals("Lead the jack.", a.spoken(Mode.ANYTHING))
  }

  @Test fun unsureIsSaidOutLoud() {
    val a = Gemini.parse(reply("""{"seen":"two cards","say":"Fan them out.","more":"","sure":false}"""))
    assertEquals("I see two cards. I'm not certain. Fan them out.", a.spoken(Mode.CARDS))
  }

  @Test fun survivesFencesPlainTextAndJunk() {
    assertEquals("Hi", Gemini.parse(reply("```json\n{\"seen\":\"\",\"say\":\"**Hi**\"}\n```")).say)
    assertEquals("Just words", Gemini.parse(reply("Just words")).say)
    assertFalse(Gemini.parse("{}").sure)
    assertFalse(Gemini.parse(reply("{\"seen\":\"x\"}")).sure)
    assertFalse(Gemini.parse(reply("{bad} json }")).sure)
  }

  @Test fun skipsThoughts() {
    val r = """{"candidates":[{"content":{"parts":[{"text":"hmm {","thought":true},{"text":"{\"seen\":\"a\",\"say\":\"b\",\"more\":\"\",\"sure\":true}"}]}}]}"""
    assertEquals("b", Gemini.parse(r).say)
  }

  @Test fun bodyHasPhotoAndNeverTheKey() {
    val b = Gemini.body("sys", "ask", "QUJD")
    val parts = b.getJSONArray("contents").getJSONObject(0).getJSONArray("parts")
    assertEquals("QUJD", parts.getJSONObject(0).getJSONObject("inline_data").getString("data"))
    assertEquals("ask", parts.getJSONObject(1).getString("text"))
    assertFalse(Gemini.body("s", "u", null, extras = false).toString().contains("thinkingConfig"))
    assertFalse(Gemini.url(Gemini.MODELS[0]).contains("key="))
  }

  @Test fun clearProblems() {
    assertTrue(Gemini.problem(429, "").contains("free limit"))
    assertTrue(Gemini.problem(400, "API_KEY_INVALID").contains("key"))
    assertTrue(Gemini.problem(503, "").contains("busy"))
    assertTrue(Gemini.tryBackup(429)); assertTrue(Gemini.tryBackup(503)); assertFalse(Gemini.tryBackup(403))
  }

  @Test fun gameTipsMatch() {
    assertTrue(Prompts.tips("Euchre").contains("left bower"))
    assertTrue(Prompts.tips("Gin rummy").startsWith("Gin"))
    assertTrue(Prompts.tips("rummy").startsWith("Rummy"))
    assertTrue(Prompts.tips("War").contains("luck"))
    assertTrue(Prompts.tips("Something else").contains("house rules"))
    assertTrue(Prompts.system(Mode.CARDS, "Euchre").contains("another player's hidden cards"))
  }

  @Test fun historyIsShort() {
    val u = Prompts.user("now", List(20) { Turn("q$it", "a$it") }, "it was a king")
    assertFalse(u.contains("q13")); assertTrue(u.contains("q14")); assertTrue(u.contains("it was a king"))
  }

  @Test fun onlyGlassesPhotos() {
    assertTrue(PhotoRules.fromGlasses("Meta AI", "Pictures/Meta AI/", false))
    assertTrue(PhotoRules.fromGlasses("x", "Download/Meta AI/abc/", false))
    assertFalse(PhotoRules.fromGlasses("Camera", "DCIM/Camera/", false))
    assertTrue(PhotoRules.fromGlasses("Camera", "DCIM/Camera/", true))
    assertFalse(PhotoRules.fromGlasses("Screenshots", "DCIM/Screenshots/", true))
    assertFalse(PhotoRules.fromGlasses(null, null, false))
  }

  @Test fun oldImportsAreIgnored() {
    val s = 1_000_000_000L
    assertTrue(PhotoRules.isFresh(s + 5000, s + 9000, s))
    assertFalse(PhotoRules.isFresh(s - 3_600_000, s + 9000, s))
    assertFalse(PhotoRules.isFresh(null, s - 60_000, s))
    assertTrue(PhotoRules.isFresh(null, s + 1000, s))
    assertEquals(12, PhotoRules.delaySeconds(s, s + 12_300))
    assertNull(PhotoRules.delaySeconds(null, s))
  }

  @Test fun fastModelWinsAlone() = runBlocking {
    val asked = ArrayList<String>()
    assertEquals("a", race(listOf("a", "b"), 500) { asked.add(it); it })
    assertEquals(listOf("a"), asked)
  }

  @Test fun slowModelGetsHelp() = runBlocking {
    assertEquals("b", race(listOf("a", "b"), 50) { if (it == "a") delay(5_000); it })
  }

  @Test fun busyModelMovesOnAndBadKeyStops() = runBlocking {
    assertEquals("c", race(listOf("a", "b", "c"), 5_000) { if (it != "c") throw Problem("busy", backup = true); it })
    val asked = ArrayList<String>()
    val e = runCatching { race(listOf("a", "b"), 5_000) { asked.add(it); throw Problem("bad key") } }.exceptionOrNull()
    assertEquals("bad key", e?.message); assertEquals(1, asked.size)
    assertEquals("one", runCatching { race(listOf("one", "two"), 50) { throw Problem(it, backup = true) } }.exceptionOrNull()?.message)
  }

  @Test fun busyEverywhereGetsASecondTry() = runBlocking {
    var n = 0
    assertEquals("a", race(listOf("a", "b", "a"), 5_000) { if (++n < 3) throw Problem("busy", backup = true); it })
  }

  @Test fun everyGameReadsWhatItsRulesNeed() {
    listOf("Euchre", "Rummy", "Gin rummy", "Spades", "Hearts", "Crazy eights", "Uno", "Texas hold'em", "Go Fish", "War").forEach { g ->
      val p = Prompts.system(Mode.CARDS, g)
      val props = Gemini.body("s", "u", null, game = g).getJSONObject("generationConfig").getJSONObject("responseSchema").getJSONObject("properties")
      Reading.keys(g).forEach { k -> assertTrue("$g $k", k in p && props.has(k)) }
    }
    assertTrue(Reading.keys("Texas hold'em").contains("pot")); assertTrue(Reading.keys("Uno").contains("unoTop"))
  }

  @Test fun factsReachTheRules() {
    val u = Gemini.parse(reply("""{"seen":"x","say":"y","more":"","sure":true,"uno":["R5","GSKIP","WILD"],"unoTop":"R9","unoColor":"none"}""")).coached("Uno")
    assertTrue(u.say, u.say.contains("red 5")); assertEquals("red 5, green skip, wild", u.seen)
    val h = Gemini.parse(reply("""{"seen":"x","say":"y","more":"","sure":true,"cards":["AS","AH"],"table":[],"players":3,"pot":10,"toCall":-1}"""))
    assertEquals(3, h.facts.players); assertNull(h.facts.toCall); assertTrue(h.coached("Texas hold'em").say.contains("percent"))
    val s = Gemini.parse(reply("""{"seen":"x","say":"y","more":"","sure":true,"cards":["9H","KH","2C","5D"],"trick":["AH"],"led":"H","broken":"no","job":"play","myBid":-1}""")).coached("Hearts")
    assertTrue(s.say, s.say.contains("king of hearts") || s.say.contains("nine of hearts"))
  }

  @Test fun modesHavePrompts() = Mode.entries.forEach { if (it != Mode.STUDY) assertTrue(it.name, Prompts.system(it, "Euchre").contains("sure")) }
}
