package com.isaac.jarviseyes

import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random

class CoachTest {
  private fun h(s: String) = s.split(" ").map { Card.of(it)!! }
  private fun play(hand: String, trump: Char?, led: Char? = null, winner: String = "", card: String = "", called: Boolean = false, last: Boolean = false, job: String = "", table: String = "") =
      Coach.move("Euchre", Facts(h(hand), if (table.isBlank()) emptyList() else h(table), trump, led, winner, Card.of(card), called, last, job))!!
  private fun has(say: String, card: String) = assertTrue(say, say.contains(card))

  @Test fun readsCodes() {
    assertEquals(Card(11, 'S'), Card.of("js")); assertEquals(Card(10, 'H'), Card.of("10♥")); assertEquals(Card(10, 'D'), Card.of("TD"))
    listOf("", "none", "1S", "15H", "JX", "11C").forEach { assertNull(it, Card.of(it)) }
  }

  @Test fun euchreHandsHeMissedBefore() {
    has(play("JS AS 9H KD 10C", 'S', called = true, job = "lead"), "jack of spades, the right bower")
    has(play("9C KC AH JH QD", 'H', 'C', "partner", "AC"), "nine of clubs")
    has(play("JC 9S AD KD 10H", 'S', 'H', "them", "AH"), "ten of hearts")
    has(play("QS 9S AD 10D KH", 'S', 'H', "them", "QH"), "king of hearts")
    has(play("9S AD 10D KC QC", 'S', 'H', "them", "AH", last = true), "nine of spades")
    has(play("JC 9D AD KH QH", 'S', 'C', "partner", "AC", last = true), "nine of diamonds")
  }

  @Test fun leftBowerIsTrump() {
    has(play("JC 9C AH", 'S', 'C', "them", "AC"), "nine of clubs") // jack of clubs is a spade now
    has(play("JC 9C AH", 'S', 'S', "them", "AS"), "jack of clubs, the left bower")
    has(play("JD 9H AC", 'H', 'D', "them", "AD"), "nine of hearts") // no diamonds, so trump low
  }

  @Test fun cantWinThrowsLow() {
    has(play("QH 9H AS", 'S', 'H', "them", "AH"), "nine of hearts")
    has(play("9S KD 9D", 'S', 'H', "them", "JS"), "nine of diamonds") // can't beat the right bower
  }

  @Test fun asksInsteadOfGuessing() {
    has(play("JS AS 9H KD 10C", null), "what's trump")
    has(play("JS AS 9H KD 10C", 'S', winner = "them", job = "play"), "what suit was led")
  }

  @Test fun calling() {
    has(play("JS JC AS 9H KD", null, job = "call", table = "9S"), "Call it")
    has(play("9S KC AH 9H KD", null, job = "call", table = "QS"), "Pass on spades")
    has(play("9S KC 10H QH KD", null, job = "call"), "Pass")
    has(play("JH JD AH 9S KC", null, job = "call"), "Call hearts")
  }

  @Test fun dealerDiscards() = has(play("JS AS 9H KD 10C 10S", 'S'), "Discard the nine of hearts")

  /** Thousands of random spots: the named card is always in his hand and always legal. */
  @Test fun neverIllegal() {
    val deck = Card.SUITS.keys.flatMap { s -> (9..14).map { Card(it, s) } }
    val r = Random(7)
    repeat(20_000) {
      val d = deck.shuffled(r); val hand = d.take(r.nextInt(1, 6)); val t = "SHDC"[r.nextInt(4)]; val w = d[10]; val led = Euchre.suitOf(w, t)
      val say = Euchre.move(Facts(hand, trump = t, led = led, winner = listOf("partner", "them")[r.nextInt(2)], winningCard = w, last = r.nextBoolean(), job = "play"))!!
      val c = hand.single { say.startsWith("Play the ${it.name}") }
      assertTrue(say, c in Euchre.legal(hand, led, t))
      if (hand.any { Euchre.suitOf(it, t) == led }) assertEquals(say, led, Euchre.suitOf(c, t))
    }
  }

  private fun rum(hand: String, game: String = "Rummy", table: String = "", job: String = "") =
      Coach.move(game, Facts(h(hand), if (table.isBlank()) emptyList() else h(table), job = job))!!

  @Test fun rummy() {
    has(rum("7S 8S 9S 3D 3C 3H KH"), "Discard the king of hearts"); has(rum("7S 8S 9S 3D 3C 3H KH"), "seven through nine of spades")
    has(rum("AS 2S 3S KD KC 9H 5C"), "Discard the nine of hearts") // keeps the pair of kings and the ace low run
    has(rum("5H 6H 9C 9D KS 2C 2D", table = "7H", job = "draw"), "Take the seven of hearts")
    has(rum("5H 6H 9C 9D KS 2C 2D", table = "QC", job = "draw"), "Leave the queen of clubs")
    has(rum("3S 4S 5S 9D 9C 9H KH KS KD 2C QH", "Gin rummy"), "knock with 2")
    has(rum("3S 4S 5S 6S 9D 9C 9H KH KS KD QH", "Gin rummy"), "gin")
  }

  @Test fun otherGamesKeepTheAiAnswer() {
    val a = Answer("x", "Play the red one.", facts = Facts(h("JS 9H")))
    assertEquals("Play the red one.", a.coached("Uno").say)
    assertEquals("jack of spades, nine of hearts", a.coached("Uno").seen)
    assertEquals("hi", Answer("", "hi").coached("Euchre").say)
  }
}
