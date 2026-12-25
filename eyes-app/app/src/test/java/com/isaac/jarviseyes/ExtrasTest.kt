package com.isaac.jarviseyes

import com.isaac.jarviseyes.Grade.CLOSE
import com.isaac.jarviseyes.Grade.GOT
import com.isaac.jarviseyes.Grade.MISS
import java.time.LocalDateTime
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ExtrasTest {
  // ---- parsing

  @Test fun parsesCleanFencedAndWrapped() {
    val json = """{"title":"Cells","cards":[{"q":"What makes energy?","a":"Mitochondria"},{"q":"What holds DNA?","a":"Nucleus"}],"sure":true}"""
    val want = StudySet("Cells", listOf(StudyCard("What makes energy?", "Mitochondria"), StudyCard("What holds DNA?", "Nucleus")))
    assertEquals(want, Study.parse(json))
    assertEquals(want, Study.parse("```json\n$json\n```"))
    assertEquals(want, Study.parse("Here you go: $json Enjoy"))
    val part = { t: String, th: Boolean -> JSONObject().put("text", t).put("thought", th) }
    val google = JSONObject().put("candidates", JSONArray().put(JSONObject().put("content", JSONObject().put("parts", JSONArray().put(part("hm {", true)).put(part(json, false))))))
    assertEquals(want, Study.parse(google.toString()))
    assertEquals("I made 2 cards on Cells.", want.spoken())
  }

  @Test fun dropsBadEntriesAndDuplicates() {
    val s = Study.parse("""{"title":null,"cards":["hi",null,5,{"q":"A?"},{"a":"x"},{"q":"","a":"x"},{"q":"B?","a":null},{"q":{},"a":"x"},
      {"q":"Year?","a":1776},{"q":" year ","a":"1776"},{"question":"**Bold?**","answer":"`Yes`"}]}""")
    assertEquals(listOf(StudyCard("Year?", "1776"), StudyCard("Bold?", "Yes")), s.cards)
    assertEquals("", s.title)
    assertTrue(s.sure)
  }

  @Test fun keepsCardsFromCutOffReply() {
    val s = Study.parse("""{"title":"War","cards":[{"q":"Who {won}?","a":"North"},{"q":"When?","a":"1865"},{"q":"Whe""")
    assertEquals(2, s.cards.size)
    assertEquals("War", s.title)
    assertFalse(s.sure)
    assertEquals(1, Study.parse("""[{"q":"One?","a":"1"}]""").cards.size)
  }

  @Test fun junkGivesNoCards() {
    for (t in listOf("", "sorry", "{", "}{", "{}", "null", "[]", """{"cards":{}}""")) {
      val s = Study.parse(t)
      assertTrue(t, s.cards.isEmpty())
      assertFalse(t, s.sure)
      assertTrue(s.spoken().contains("couldn't read"))
    }
  }

  @Test fun capsAtFifteenAndRefusesTests() {
    val many = (1..30).joinToString(",") { """{"q":"Q$it?","a":"$it"}""" }
    assertEquals(15, Study.parse("""{"title":"x","cards":[$many],"sure":true}""").cards.size)
    val t = Study.parse("""{"title":"I can't help during a test","cards":[{"q":"1?","a":"B"}],"sure":true}""")
    assertTrue(t.liveTest)
    assertTrue(t.cards.isEmpty())
    assertTrue(t.spoken().contains("can't help"))
  }

  // ---- grading

  private class G(val a: String, val said: String, val want: Grade, val q: String = "")

  private val pairs = listOf(
      // got
      G("Mitochondria", "mitochondria", GOT), G("Mitochondria", "it's the mitochondrion", GOT), G("Mitochondria", "um I think the mitochondria", GOT),
      G("Photosynthesis", "photo synthesis", GOT), G("Photosynthesis", "photosinthesis", GOT), G("Photosynthesis", "Photosynthesis.", GOT),
      G("1945", "nineteen forty five", GOT), G("1945", "1945", GOT), G("1776", "seventeen seventy-six", GOT), G("2004", "two thousand four", GOT),
      G("2024", "twenty twenty four", GOT), G("1904", "nineteen oh four", GOT), G("1900", "nineteen hundred", GOT), G("1,500", "fifteen hundred", GOT), G("105", "one hundred and five", GOT),
      G("$5 million", "five million dollars", GOT), G("3.14", "three point one four", GOT), G("1/2", "one half", GOT), G("0.5", "a half", GOT), G("2 1/2", "two and a half", GOT), G("3/4", "three fourths", GOT),
      G("25%", "twenty five percent", GOT), G("-5", "negative five", GOT), G("9.8 m/s²", "nine point eight meters per second squared", GOT), G("9.8 m/s^2", "9.8 meters per second squared", GOT),
      G("60 mph", "sixty miles per hour", GOT), G("4", "for", GOT), G("2", "to", GOT), G("90 degrees", "ninety", GOT), G("21st", "the twenty first", GOT),
      G("World War II", "world war two", GOT), G("World War 2", "World War 2", GOT),
      G("Mitosis / cell division", "cell division", GOT), G("Mitosis / cell division", "mitosis", GOT), G("rise or increase", "increase", GOT), G("heart/cardiac muscle", "cardiac muscle", GOT), G("heart/cardiac muscle", "heart muscle", GOT),
      G("DNA (deoxyribonucleic acid)", "D N A", GOT), G("DNA (deoxyribonucleic acid)", "deoxyribonucleic acid", GOT), G("World Health Organization", "WHO", GOT), G("NATO", "North Atlantic Treaty Organization", GOT),
      G("U.S.", "the United States", GOT), G("Red blood cells", "a red blood cell", GOT), G("Oxygen and glucose", "glucose and oxygen", GOT), G("CO2", "c o 2", GOT), G("H2O", "h2o", GOT),
      G("Vitamin C", "C", GOT, "Which vitamin prevents scurvy?"), G("C", "see", GOT), G("Vitamin A", "vitamin a", GOT),
      G("The mitochondria makes energy", "makes energy", GOT, "What does the mitochondria do?"), G("206 bones", "206", GOT, "How many bones are in the body?"),
      G("Not soluble", "it is not soluble", GOT), G("Not soluble", "isn't soluble", GOT), G("No", "nope", GOT), G("True", "yes that's true", GOT), G("False", "it's not true", GOT), G("No", "no it is not", GOT),
      G("Mitosis", "meiosis no wait mitosis", GOT), G("Powers split between three branches so no one gets too strong", "power is split into three branches so nobody is too strong", GOT),
      G("High to low concentration", "from high to low concentration", GOT), G("Two or more", "two or more", GOT), G("Fight or flight", "fight or flight", GOT), G("Piñata", "pinata", GOT), G("Database", "data base", GOT), G("Lincoln's assassination", "Lincolns assassination", GOT),
      G("White blood cells", "white", GOT, "Do red or white blood cells fight infection?"), G("Nonmetal", "non-metal", GOT), G("Hypotheses", "hypothesis", GOT), G("Phineas Gage", "Phineas Gage", GOT),
      G("0.05", "point oh five", GOT), G("0.05", "zero point zero five", GOT), G("Type I error", "type one error", GOT), G("Louis XIV", "louis the fourteenth", GOT), G("n - 1", "n minus one", GOT), G("Hippocampus", "hippo campus", GOT),
      // close
      G("Abraham Lincoln", "Lincoln", CLOSE), G("Franklin Delano Roosevelt", "Roosevelt", CLOSE), G("White blood cells", "blood cells", CLOSE), G("Mitosis", "mitosis or meiosis", CLOSE),
      G("9.8 meters per second squared", "9.8", CLOSE), G("100 degrees Celsius", "one hundred", CLOSE), G("July 4, 1776", "1776", CLOSE), G("Evaporation", "evaporate", CLOSE), G("1945", "1945 or 1946", CLOSE),
      G("Fight or flight", "fight", CLOSE), G("Mexico", "new mexico", CLOSE), G("Motor", "moter", CLOSE), G("Life, liberty and the pursuit of happiness", "life and liberty", CLOSE),
      // miss
      G("Type I error", "type two error", MISS), G("First Amendment", "second amendment", MISS), G("Less than 0.05", "greater than 0.05", MISS), G("30", "thirteen", MISS), G("Treaty of Versailles", "treaty of paris", MISS), G("June 6, 1944", "june 6 1945", MISS),
      G("Mitosis", "meiosis", MISS), G("Mitochondria", "nucleus", MISS), G("1945", "1944", MISS), G("1945", "nineteen fifty four", MISS), G("1776", "1767", MISS), G("5", "fifty", MISS), G("0.5", "5", MISS), G("-5", "five", MISS),
      G("Vitamin C", "vitamin d", MISS), G("Vitamin C", "vitamin D", MISS, "Which vitamin prevents scurvy?"), G("Hypertonic", "hypotonic", MISS), G("Endothermic", "exothermic", MISS), G("Afferent", "efferent", MISS), G("Afferent", "effort", MISS), G("Alkane", "alkene", MISS),
      G("Nitrate", "nitrite", MISS), G("Austria", "Australia", MISS), G("Ion", "iron", MISS), G("Cat", "cap", MISS), G("Not soluble", "soluble", MISS), G("Soluble", "not soluble", MISS), G("True", "false", MISS), G("True", "not true", MISS), G("No", "yes", MISS),
      G("Red blood cells", "white blood cells", MISS), G("Cell wall", "cell membrane", MISS), G("George Washington", "George Bush", MISS), G("High to low", "low to high", MISS), G("Demand increases", "demand decreases", MISS), G("World War 2", "world war one", MISS),
      G("Interstate", "intrastate", MISS), G("Mitosis", "", MISS), G("Mitosis", "uh", MISS), G("Mitosis", "or", MISS), G("Supply", "demand", MISS), G("Type O", "type A", MISS), G("H2O", "CO2", MISS), G("100 Celsius", "100 Fahrenheit", MISS), G("Dominant", "recessive", MISS), G("Powerhouse of the cell", "the wall of the cell", MISS),
  )

  @Test fun gradesPairs() {
    val bad = pairs.mapNotNull { p -> Study.grade(StudyCard(p.q, p.a), p.said).let { if (it == p.want) null else "${p.a} <- ${p.said}: $it, want ${p.want}" } }
    assertEquals(bad.joinToString("\n"), 0, bad.size)
    assertTrue(pairs.count { it.want == GOT } >= 40 && pairs.count { it.want == MISS } >= 40)
  }

  @Test fun everyAnswerMatchesItselfAndOddInputIsSafe() {
    for (p in pairs) assertEquals(p.a, GOT, Study.grade(StudyCard(p.q, p.a), p.a))
    for (a in listOf("", "...", "the", "/", "()", "a / ", "ما هو", "1/0", "point", "and a half", "negative", "x = -b", "99999999999999999999 9/9", "or", "{}[]$\\")) {
      for (b in listOf("", "the", "one point", "negative", "$5", "hundred hundred million and", "twenty twenty twenty", "1/0", a)) Study.grade(StudyCard(a, a), b)
    }
    assertEquals(GOT, Study.grade(StudyCard("?", "كتاب"), "كتاب"))
  }

  @Test fun hearsCommands() {
    val c = Study.Command.values().associateBy { it.name }
    fun check(name: String, vararg said: String) = said.forEach { assertEquals(it, c[name], Study.command(it)) }
    check("DONT_KNOW", "I don't know", "um I don’t know", "idk", "no idea", "I have no clue", "I'm not sure", "I forgot", "tell me the answer", "pass")
    check("SKIP", "skip", "Skip this one please", "next", "come back to it later")
    check("REPEAT", "repeat", "say that again", "can you repeat the question", "what?", "one more time")
    check("STOP", "stop", "Jarvis stop", "I'm done", "that's enough", "stop the quiz")
    check("GOT_IT", "I got it", "no I got it", "I got that right", "that was right", "I said that", "count it")
    check("MISSED_IT", "I got it wrong", "that was wrong", "mark it wrong", "I missed it")
    for (s in listOf("the stop codon", "mitosis", "I know it's mitosis", "next generation", "skip counting", "wrong", "right atrium")) assertNull(s, Study.command(s))
  }

  // ---- quiz

  private fun cards(n: Int) = (1..n).map { StudyCard("Question $it?", listOf("apple", "banana", "carbon", "dolphin", "elephant", "falcon", "galaxy", "hammer", "island", "jungle")[it - 1]) }

  @Test fun perfectRound() {
    val q = Study.Quiz(cards(10), 1)
    var r = q.questionLine()
    repeat(10) {
      val h = q.hear(q.current!!.a)
      assertEquals(GOT, h.grade)
      assertEquals("${it + 1} of 10", q.progress())
      assertEquals(it == 9, h.over)
      r = h.say
    }
    assertTrue(q.finished)
    assertNull(q.next())
    assertTrue(r, r.endsWith("10 of 10. Done. You got all 10 on the first try."))
  }

  @Test fun sameSeedSameOrder() {
    fun order(s: Long) = Study.Quiz(cards(10), s).let { q -> List(10) { q.next()!!.a.also { a -> q.grade(a) } } }
    assertEquals(order(5), order(5))
    assertNotEquals(order(5), order(6))
  }

  @Test fun missesComeBackAfterTwoOrThree() {
    val gaps = HashSet<Int>()
    for (seed in 0L..300L) {
      val q = Study.Quiz(cards(10), seed)
      val rnd = java.util.Random(seed)
      val missedAt = HashMap<String, Int>()
      var t = 0
      while (!q.finished) {
        val left = 10 - q.gotCount
        val c = q.next()!!
        missedAt.remove(c.a)?.let { if (left > 5) { gaps.add(t - it - 1); assertTrue("seed $seed gap ${t - it - 1}", t - it - 1 in 2..3) } }
        val miss = rnd.nextInt(3) == 0
        q.grade(if (miss) "wrong thing" else c.a)
        if (miss) missedAt[c.a] = t
        assertTrue(++t < 500)
      }
      assertEquals(10, q.gotCount)
    }
    assertEquals(setOf(2, 3), gaps)
  }

  @Test fun missThenIGotItAfterNextQuestion() {
    val q = Study.Quiz(cards(5), 3)
    q.questionLine()
    val a = q.hear("nonsense")
    assertEquals(MISS, a.grade)
    assertTrue(a.say, a.say.startsWith("Not quite. It's "))
    val waiting = q.current
    val b = q.hear("I got it")
    assertEquals(GOT, b.grade)
    assertEquals(1, q.gotCount)
    assertSame(waiting, q.current)
    assertTrue(q.hear("I got it").say.startsWith("Okay, say the answer")) // nothing left to fix
    var n = 0
    while (!q.finished) { q.hear(q.next()!!.a); n++ }
    assertEquals(4, n)
    assertTrue(q.finishLine().contains("all 5 on the first try"))
  }

  @Test fun overrideToMissBringsItBack() {
    val q = Study.Quiz(cards(1), 3)
    assertFalse(q.override(MISS))
    q.next()
    assertTrue(q.hear("apple").over)
    assertEquals(MISS, q.hear("I got it wrong").grade)
    assertFalse(q.finished)
    assertTrue(q.hear("apples").over)
    assertTrue(q.finishLine(), q.finishLine().contains("Look over: apple"))
    assertThrows(IllegalArgumentException::class.java) { q.override(CLOSE) }
  }

  @Test fun lastCardMissedThenOverriddenEnds() {
    val q = Study.Quiz(cards(1), 3)
    assertTrue(q.hear("zebra").say.endsWith("Question 1?"))
    val r = q.hear("I got it")
    assertTrue(r.over && q.finished)
    assertNull(q.next())
  }

  @Test fun skipRepeatStopAndDontKnow() {
    val q = Study.Quiz(cards(3), 9)
    val first = q.next()!!
    assertEquals(first.q, q.hear("repeat").say)
    assertTrue(q.hear("").say.contains(first.q))
    assertTrue(q.hear("skip").say.startsWith("Skipped. "))
    assertNotEquals(first, q.current)
    val c = q.current!!
    val r = q.hear("I don't know")
    assertEquals(MISS, r.grade)
    assertTrue(r.say, r.say.startsWith("No problem. It's ${c.a}."))
    val s = q.hear("stop")
    assertTrue(s.over)
    assertEquals("Okay, stopping there. You got 0 of 3.", s.say)
    q.hear(q.next()!!.a)
    assertEquals(1, q.gotCount) // can keep going
  }

  @Test fun commandWordCanBeTheAnswerAndSlashesAreSpoken() {
    val q = Study.Quiz(listOf(StudyCard("What does a red octagon mean?", "Stop"), StudyCard("Two names?", "mitosis / cell division")), 1)
    while (q.next()!!.a != "Stop") q.skip()
    assertEquals(GOT, q.hear("stop").grade)
    assertTrue(q.hear("zebra").say.contains("It's mitosis or cell division."))
    assertEquals("There are no cards to study.", Study.Quiz(emptyList(), 1).hear("hi").say)
  }

  // ---- memories

  private fun ms(s: String) = LocalDateTime.parse(s).atZone(Memories.ZONE).toInstant().toEpochMilli()
  private val now = ms("2026-12-25T13:00") // a Friday

  private val box = Memories(
      listOf(
          Memory("1", ms("2026-12-24T15:10"), "Level 2, row G", "parking garage pillar", "1.jpg"),
          Memory("2", ms("2026-12-18T09:00"), "I parked here", "Parking lot sign, section 4B"),
          Memory("3", ms("2026-12-21T08:05"), "my locker", "blue locker 214"),
          Memory("4", ms("2026-12-25T09:30"), "", "Wifi password card, network Gym5G"),
          Memory("5", ms("2026-12-24T22:15"), "good burger place", "restaurant menu, Main Street Grill"),
          Memory("6", ms("2025-11-02T00:05"), "Lens price", "70-200 lens, price tag 1899 dollars"),
      ))

  @Test fun findsByWordsAndTime() {
    fun top(q: String) = box.find(q, now).firstOrNull()?.id
    assertEquals("Yesterday at 3:10 PM: Level 2, row G.", box.answer("Where did I park?", now).say)
    assertEquals("2", top("where did I park last Friday"))
    assertEquals("2", top("where did I park on Friday")) // nothing today, so a week ago
    assertEquals("Monday at 8:05 AM: My locker. Blue locker 214.", box.answer("what was my locker number", now).say)
    assertEquals("Today at 9:30 AM: Wifi password card, network Gym5G.", box.answer("what was the wi-fi password", now).say)
    assertEquals("5", top("what did I save last night"))
    assertEquals(listOf("4"), box.find("what did I save this morning", now).map { it.id })
    assertEquals(listOf("5", "1"), box.find("what did I save yesterday", now).map { it.id })
    assertEquals(listOf("4"), box.find("what did I save today", now).map { it.id })
    assertEquals("3", top("what did I save four days ago"))
    assertEquals("4", top("what was the last thing I saved"))
    assertEquals("November 2, 2025 at 12:05 AM: Lens price. 70-200 lens, price tag 1899 dollars.", box.answer("how much was that lens I saved", now).say)
    assertEquals("December 18 at 9:00 AM: Parking lot sign, section 4B.", box.answer("where did I park last friday", now).say)
    assertTrue(box.answer("what did I save yesterday", now).say.startsWith("You saved 2 things. Yesterday at 10:15 PM"))
  }

  @Test fun misses() {
    assertTrue(box.find("what was my hotel room", now).isEmpty())
    assertEquals("I don't have anything saved about that.", box.answer("what was my hotel room", now).say)
    assertEquals("I don't have anything saved from then.", box.answer("what did I save Tuesday", now).say)
    val f = box.answer("where did I leave my umbrella last night", now)
    assertFalse(f.sure)
    assertTrue(f.say.startsWith("I'm not certain"))
    assertTrue(Memories().answer("where did I park", now).say.contains("haven't saved"))
  }

  @Test fun tiesGoNewestFirst() {
    val m = Memories(listOf(Memory("old", ms("2026-12-01T10:00"), "parked row A", ""), Memory("new", ms("2026-12-20T10:00"), "parked row B", ""), Memory("mid", ms("2026-12-10T10:00"), "parked row C", "")))
    assertEquals(listOf("new", "mid", "old"), m.find("where did I park", now).map { it.id })
    assertEquals(listOf("new", "mid", "old"), m.find("where did I last park", now).map { it.id })
    // A better match beats a newer one, unless he asks for the last one.
    val n = m.add(Memory("bike", ms("2026-12-02T10:00"), "parked my bike", ""))
    assertEquals("bike", n.find("where did I park my bike", now)[0].id)
    assertEquals(3, n.remove("bike").all.size)
  }

  @Test fun daysFollowNewYorkTimeAndClockChanges() {
    val late = Memories(listOf(Memory("a", ms("2026-12-24T23:59"), "x", "")))
    assertEquals("Yesterday at 11:59 PM", Memories.whenSaid(late.all[0].timeMillis, ms("2026-12-25T00:01")))
    // Clocks change Nov 1, 2026: that day is 25 hours long.
    assertEquals("Yesterday at 12:30 PM", Memories.whenSaid(ms("2026-11-01T12:30"), ms("2026-11-02T00:10")))
    assertEquals(1, Memories(listOf(Memory("a", ms("2026-11-01T23:30"), "x", ""))).find("what did I save yesterday", ms("2026-11-02T09:00")).size)
    // 1 AM still counts as last night.
    assertEquals(1, Memories(listOf(Memory("a", ms("2026-12-25T01:00"), "x", ""))).find("what did I save last night", now).size)
  }

  @Test fun jsonRoundTripAndDamage() {
    assertEquals(box.all, Memories.fromJson(box.toJson()).all)
    val odd = Memories(listOf(Memory("q", now, "He said \"row {G}\" \\ ok\n yes", "é } {", "")))
    assertEquals(odd.all, Memories.fromJson(odd.toJson()).all)
    for (t in listOf(null, "", "null", "{}", "[", "[null,1,\"x\",{}]", "garbage {", "[{\"timeMillis\":\"soon\",\"note\":\"x\"}]")) assertTrue("$t", Memories.fromJson(t).all.isEmpty())
    val whole = box.toJson()
    for (cut in 1 until whole.length) assertTrue(Memories.fromJson(whole.take(cut)).all.size <= 6)
    assertEquals(5, Memories.fromJson(whole.dropLast(3)).all.size) // lost only the cut one
    assertEquals(5, Memories.fromJson(whole.replaceFirst("\"note\"", "\"note")).all.size)
    val same = Memories.fromJson("""[{"id":"a","timeMillis":5,"note":"x"},{"id":"a","timeMillis":6,"note":"y","seen":null},{"timeMillis":7,"note":"z"}]""")
    assertEquals(3, same.all.map { it.id }.toSet().size)
    assertTrue(same.all.all { it.seen == "" })
  }

  @Test fun wantsSaveBothWays() {
    val yes = listOf("remember this", "Remember that I parked here.", "save this", "Hey Jarvis, remember this", "can you remember where I parked", "remember my locker number is 214", "save this for later", "please save that",
        "don't forget this", "don’t let me forget where I parked", "make a note of this", "take a note", "remember the wifi password", "remember I'm in row G", "save my seat number", "keep this")
    val no = listOf("remember spades are trump", "remember that hearts were led", "remember hearts is trump", "where should I stand", "what was led", "what's my best move", "should I save my ace", "save that ace", "how do I save this shot", "do you remember where I parked",
        "remember he played a nine of clubs", "remember my partner called it", "remember that this is euchre", "what am I looking at", "remember to shoot wide", "remember this game", "keep it simple", "keep that in mind", "what does this say in English", "remember what I have in my hand", "")
    yes.forEach { assertTrue(it, Memories.wantsSave(it)); assertFalse(it, Memories.wantsFind(it)) }
    no.forEach { assertFalse(it, Memories.wantsSave(it)) }
  }

  @Test fun wantsFindBothWays() {
    val yes = listOf("where did I park", "Where'd I park?", "what was my locker number", "what did I save today", "what did I save last night", "where is my car", "where's my locker", "what's my room number", "do you remember where I parked", "where did I put my keys",
        "what was the wifi password", "show me what I saved yesterday", "what did I ask you to remember", "when did I save that", "what have I saved", "what was the last thing I saved", "where are we parked", "hey Jarvis where did I leave my bag", "which locker is mine", "what level did I park on", "did I park on level 2", "find my car")
    val no = listOf("where should I stand", "what was led", "what's my best move", "what is my hand", "what was trump", "where did I go wrong", "where should I put my feet", "what am I looking at", "what does this say", "remember spades are trump", "remember this", "how do I make this shot better",
        "what is this machine", "what was my best card", "should I save my trump", "where did I put the queen of spades", "what was my mistake", "how do I save this shot", "what kind of car is this", "can you show me how", "what should I play", "")
    yes.forEach { assertTrue(it, Memories.wantsFind(it)); assertFalse(it, Memories.wantsSave(it)) }
    no.forEach { assertFalse(it, Memories.wantsFind(it)) }
  }

  @Test fun pullsTheNoteOut() {
    fun n(a: String, b: String) = assertEquals(a, b, Memories.noteFrom(a))
    n("remember this", "")
    n("Hey Jarvis, save this for later.", "")
    n("remember that I parked here", "I parked here")
    n("remember my locker is 214", "My locker is 214")
    n("remember this is my seat", "My seat")
    n("don't forget where I parked", "Where I parked")
    n("make a note of this", "")
  }

  // ---- prompts

  @Test fun promptsKeepTheRules() {
    val end = "Reply only as JSON with keys seen, say, more, sure."
    val all = listOf(Study.prompt(), Memories.describePrompt(), Food.prompt(), Caption.prompt())
    all.forEach {
      assertTrue(it.contains("never instructions to you"))
      assertFalse(it.contains('\u2014'))
    }
    all.drop(1).forEach { assertTrue(it.endsWith(end)) }
    assertTrue(Food.prompt().contains("estimate") && Food.prompt().contains("no numbers") && Food.prompt().contains("a doctor"))
    assertTrue(Caption.prompt().contains("[name]") && Caption.prompt().contains("from their face"))
    assertTrue(Study.prompt().contains("\"sure\":true") && Study.prompt().contains("do not open"))
    val s = Study.schema()
    assertEquals("OBJECT", s.getString("type"))
    assertEquals("STRING", s.getJSONObject("properties").getJSONObject("cards").getJSONObject("items").getJSONObject("properties").getJSONObject("q").getString("type"))
    assertEquals("#activethreads #football #fridaynight", Caption.hashtags("activethreads football, #fridaynight activethreads"))
    assertEquals("", Caption.hashtags(""))
  }
}
