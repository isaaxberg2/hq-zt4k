package com.isaac.jarviseyes

import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random

class GamesTest {
  private fun h(s: String) = if (s.isBlank()) emptyList() else s.split(" ").map { Card.of(it)!! }
  private fun u(s: String) = s.split(" ").map { UnoCard.of(it)!! }
  private fun has(say: String?, vararg bits: String) = bits.forEach { assertTrue("$say / $it", say != null && it in say) }
  private val deck = "SHDC".flatMap { s -> (2..14).map { Card(it, s) } }
  private val byName = deck.associateBy { it.name }
  private val cardRe = Regex("^(?:Play|Lead) the (\\w+ of \\w+)")
  private fun named(say: String?) = say?.let { cardRe.find(it) }?.let { byName[it.groupValues[1]] }

  // ---------- Spades ----------
  private fun sp(hand: String, trick: String = "", led: Char? = null, winner: String = "", card: String = "", last: Boolean = false, broken: Boolean? = null, bid: Int? = null, got: Int? = null, job: String = "play") =
      Spades.move(Facts(h(hand), led = led, winner = winner, winningCard = Card.of(card), last = last, job = job, trick = h(trick), broken = broken, myBid = bid, myTricks = got))

  @Test fun spadesFollowing() {
    has(sp("9H KH 2S", "5H 9D 10H"), "king of hearts", "cheapest")
    has(sp("JH KH AH 2S", "5H 9D 10H"), "jack of hearts")
    has(sp("3H KH 2S", "QH 5H"), "three of hearts", "partner's winning") // partner is two before him
    has(sp("3H AH 2S", "9H 5H"), "ace of hearts", "too low")
    has(sp("3H KH 2S", "5H QH"), "king of hearts")
    has(sp("3H QH 2S", "5H"), "three of hearts", "let your partner")
    has(sp("3H AH 2S", "5H"), "ace of hearts")
    has(sp("3H 9H 2S", "QH 2H 5H"), "three of hearts", "can't win")
    has(sp("9H 2S 4C", led = 'H'), "nine of hearts", "only legal")
    has(sp("9H 3H 2S", led = 'H', winner = "partner"), "three of hearts")
  }

  @Test fun spadesVoid() {
    has(sp("9C 3S 7S", "5H AH"), "three of spades")
    has(sp("9C 3S 7S", "2H 5S KH"), "nine of clubs", "partner's winning")
    has(sp("9C 3S 7S", "2H 4H 5S"), "seven of spades")
    has(sp("9C 3S 7S", "2H 4H 9S"), "nine of clubs", "can't win")
    has(sp("9C 3S 7S", led = 'H'), "three of spades", "unless your partner")
    has(sp("3S 7S", "2H AH 4H"), "three of spades", "partner's winning")
  }

  @Test fun spadesLeading() {
    has(sp("AS KS QS JS 4C 9D 8D"), "Lead the four of clubs", "broken")
    has(sp("AS KS QS JS 4C 9D 8D", broken = true), "Lead the ace of spades")
    has(sp("AS KS AC 9D 8D"), "Lead the ace of clubs")
    has(sp("5S 9S", broken = false), "Lead the five of spades", "all you have")
    has(sp("5S AS"), "Lead the ace of spades")
  }

  @Test fun spadesNilAndBags() {
    has(sp("3H 9H JH AH", "10H", bid = 0, got = 0), "nine of hearts")
    has(sp("JH AH", "10H", bid = 0, got = 0), "jack of hearts", "protect your nil")
    has(sp("KC 4S 7S", "10H 6S", bid = 0), "four of spades")
    has(sp("KC 4S 7S", "10H", bid = 0), "king of clubs")
    has(sp("3H KH", "10H 4H 5H", bid = 3, got = 3), "three of hearts")
    has(sp("JH KH", "10H 4H 5H", bid = 3, got = 3), "king of hearts", "burn")
    has(sp("JH KH", "10H", bid = 3, got = 3), "jack of hearts", "since you don't want extra")
    has(sp("3H KH", "10H 4H 5H", bid = 3, got = 2), "king of hearts")
    has(sp("3H AC 2S", bid = 0), "Lead the three of hearts", "nil")
    has(sp("3H AC 2S", bid = 0, broken = true), "Lead the two of spades")
  }

  @Test fun spadesBids() {
    has(sp("AS KS QS JS 10S AH KH AD KD 4C 3C 5D 6H", job = "bid"), "Bid eight")
    has(sp("2S 5S 2H 4H 7H 9H 3D 5D 8D 10D 2C 6C 9C", job = "bid"), "Bid nil")
    has(sp("QS 5S 2H 4H 7H 9H 3D 5D 8D 10D 2C 6C 9C", job = "bid"), "Bid one")
    has(sp("2S 5S 2H 4H 7H 9H 3D 5D 8D KD 2C 6C 9C", job = "bid"), "Bid one")
    has(sp("AS KS AH 4H 7H 9H 3D 5D 8D 10D 2C 6C 9C", job = "bid"), "Bid three")
    has(sp("AS KS", job = "bid"), "only see two cards", "all thirteen")
  }

  @Test fun spadesAsksAndRejects() {
    has(sp("3H KH 2S", winner = "them"), "Tell me what suit was led")
    has(sp("3H KH 2S", winner = "them", card = "4S"), "Tell me what suit was led") // could have been trumped
    has(sp("3H KH 2S", winner = "them", card = "9H", last = true), "king of hearts")
    assertNull(sp("3H 3H 2S")); assertNull(sp("")); assertNull(sp("3H 2S", "3H")); assertNull(sp("3H 2S", "4H 5H 6H 7H")); assertNull(sp("3H 2S", card = "3H", led = 'H'))
    assertNull(Spades.move(Facts(deck.take(14)))); assertNull(Spades.move(Facts(h("3H 2S"), table = h("3H"))))
  }

  // ---------- Hearts ----------
  private fun he(hand: String, trick: String = "", led: Char? = null, card: String = "", last: Boolean = false, broken: Boolean? = null, job: String = "play") =
      Hearts.move(Facts(h(hand), led = led, winningCard = Card.of(card), last = last, job = job, trick = h(trick), broken = broken))

  @Test fun heartsFirstTrick() {
    has(he("2C 5C 9C 2H 5H 9H 2S 5S 9S 2D 5D 9D KD"), "Lead the two of clubs")
    has(he("3C 5C KC 2H 5H 9H 2S 5S 9S 2D 5D 9D KD"), "you don't have it", "Tell me")
    has(he("3C 5C KC 2H 5H 9H 2S 5S 9S 2D 5D 9D KD", "2C 9C"), "king of clubs", "first trick")
    has(he("QS 5S AH KH QH JH 9H 3H 2H 9D 8D 4D 3D", "2C"), "nine of diamonds") // no queen, no hearts yet
    has(he("QS AH KH QH JH 10H 9H 8H 7H 6H 5H 4H 3H", "2C"), "queen of spades") // nothing else to play
  }

  @Test fun heartsFollowing() {
    has(he("3D 8D KD 4S", "10D"), "eight of diamonds", "ducks")
    has(he("3D 8D KD 4S", "10D 2D 5D"), "king of diamonds", "no points")
    has(he("3D 8D KD 4S", "10D 2D 5H"), "eight of diamonds")
    has(he("JD KD 4S", "10D 2D 5H"), "king of diamonds", "stuck")
    has(he("JD KD 4S", "10D"), "jack of diamonds", "go low")
    has(he("QS KS 4D", "AS"), "queen of spades")
    has(he("QS KS 3S", "JS 2S 4S"), "king of spades")
    has(he("QS KS 4D", "JS"), "king of spades") // keep the queen back
    has(he("QS 4S 4D", led = 'S'), "four of spades")
    has(he("3D 8D KD 4S", card = "10D", last = true), "eight of diamonds") // points unknown, so duck
    has(he("QS 4D", "2S"), "only legal")
  }

  @Test fun heartsVoidAndLead() {
    has(he("QS AH 3C", "5D"), "queen of spades", "dump")
    has(he("KS AH 10H 3C", "5D"), "ace of hearts")
    has(he("KS 4H 3C", "5D"), "king of spades")
    has(he("2H 4C 9D"), "Lead the four of clubs")
    has(he("2H 4C 9D", broken = true), "Lead the two of hearts")
    has(he("7H 4H"), "Lead the four of hearts", "all you have")
    has(he("QS 4H"), "Tell me if hearts")
    has(he("QS 4H", broken = false), "queen of spades"); has(he("QS 4H", broken = true), "four of hearts")
    has(Hearts.move(Facts(h("2H 4C 9D"), last = true)), "Tell me what suit was led")
  }

  @Test fun heartsPass() {
    has(he("QS 5S AH 3H 2H KD 9D 8D 2D 3C 4C 5C 6C", job = "pass"), "queen of spades", "ace of hearts", "king of diamonds")
    val keep = he("QS 8S 5S 4S 2S AH KH 3H 2H 9D 8D AC 6C", job = "pass")!!
    assertFalse(keep, "queen of spades" in keep) // well guarded
    has(he("QS 5S", job = "pass"), "all thirteen")
    assertNull(he("4H 4H")); assertNull(he("4H 5H", "4H")); assertNull(he(""))
  }

  // ---------- Shedding ----------
  private fun ce(hand: String, top: String, led: Char? = null) = CrazyEights.move(Facts(h(hand), table = h(top), led = led))

  @Test fun crazyEights() {
    has(ce("8S 4H 9H 9C", "2D 7H"), "nine of hearts", "save your eight")
    has(ce("KH 5D 6D 7S", "5H"), "five of diamonds", "matches the five")
    has(ce("8S 4D 9D KC", "7H"), "eight of spades and call diamonds")
    has(ce("4D 9D KC", "7H"), "Draw a card")
    has(ce("4D 9D KC", "8H"), "what suit"); has(ce("4D 9D KC", "8H", 'C'), "king of clubs")
    has(ce("4D 9D KC", "8D", 'H'), "Draw"); has(ce("4D 9D", ""), "what card is on top")
    has(ce("8S", "7H"), "last card"); has(ce("8S 8D", "7H"), "any suit"); has(ce("4H", "7H"), "last card")
    assertNull(ce("4D 4D", "7H")); assertNull(ce("4D 5D", "4D")); assertNull(ce("", "4D"))
  }

  private fun un(hand: String, top: String?, color: Char? = null) = Uno.move(Facts(uno = u(hand), unoTop = top?.let { UnoCard.of(it) }, unoColor = color))

  @Test fun uno() {
    has(un("R5 R7 B7 WILD", "R2"), "red 7", "save your wild")
    has(un("R5 G5 G7 G8", "R9"), "red 5"); has(un("R9 G9 G7 G8", "R9"), "green 9", "matches the 9")
    has(un("GSKIP B2 B3", "RSKIP"), "green skip", "matches the skip")
    has(un("WILD4 R5 B7", "R2"), "red 5"); has(un("WILD4 B5 B7 G1", "R2"), "wild draw four and call blue")
    has(un("WILD WILD4 G5 G7", "R2"), "Play the wild and call green")
    has(un("B5 B7", "R2"), "Draw"); has(un("B5 R7", "R2"), "red 7", "say Uno"); has(un("R7", "R2"), "last card")
    has(un("B5 R7 G1", "WILD"), "what color"); has(un("B5 R7 G1", "WILD4", 'B'), "blue 5"); has(un("B5 R7", null), "on top")
    has(un("B5 R7 G1", null, 'G'), "green 1"); has(un("WILD WILD", "R2"), "any color", "say Uno")
    has(un("R5 R5 B1", "R2"), "red 5") // duplicates are fine
    assertNull(Uno.move(Facts())); assertNull(un("R0 R0", "R2")); assertNull(un("R5 R5 R5", "R2"))
  }

  @Test fun goFish() {
    fun g(s: String) = GoFish.move(Facts(h(s)))
    has(g("9S 9H 9D 4C KC KD"), "Ask for nines", "three")
    has(g("6S 6H 4D 4C KC"), "Ask for sixes", "same as your fours")
    has(g("6S 6H 6D 6C KC KD 2S"), "Put down your four sixes. Then ask for kings")
    assertEquals("Put down your four sixes.", g("6S 6H 6D 6C"))
    has(g("KC"), "Ask for kings"); has(g("KC 2D"), "Ask for kings", "singles")
    assertNull(g("KC KC")); assertNull(GoFish.move(Facts())); assertNull(GoFish.move(Facts(h("KC"), table = h("KC"))))
  }

  // ---------- Hold'em ----------
  private fun score(s: String) = Poker.score(Poker.bits(h(s)))

  /** Slow, separate scorer: best of all five-card picks, by counting ranks. */
  private fun slow(cards: List<Card>): List<Int> {
    var best = listOf(-1)
    fun five(c: List<Card>): List<Int> {
      val g = c.groupBy { it.rank }.entries.sortedWith(compareBy({ -it.value.size }, { -it.key }))
      val shape = g.map { it.value.size }
      val r = c.map { it.rank }.sortedDescending()
      val flush = c.all { it.suit == c[0].suit }
      val st = if (shape.size < 5) 0 else if (r[0] - r[4] == 4) r[0] else if (r == listOf(14, 5, 4, 3, 2)) 5 else 0
      val cat = when { st > 0 && flush -> 8; shape[0] == 4 -> 7; shape == listOf(3, 2) -> 6; flush -> 5; st > 0 -> 4; shape[0] == 3 -> 3; shape.size == 3 -> 2; shape.size == 4 -> 1; else -> 0 }
      return listOf(cat) + if (st > 0) listOf(st) else g.map { it.key }
    }
    for (i in cards.indices) for (j in i + 1 until cards.size) best = maxOf(best, five(cards.filterIndexed { k, _ -> k != i && k != j }), ::cmp)
    return best
  }
  private fun cmp(a: List<Int>, b: List<Int>): Int { for (i in 0 until minOf(a.size, b.size)) if (a[i] != b[i]) return a[i].compareTo(b[i]); return 0 }

  @Test fun sevenCardCategories() {
    val best = listOf("AS KS QS JS 10S 2D 3C", "9H 8H 7H 6H 5H AH KD", "AS 2S 3S 4S 5S KD KC", "7S 7H 7D 7C KS KH KD", "KS KH KD 4S 4H 4D 2C", "AH 9H 7H 4H 2H AS AD", "10S 9H 8D 7C 6S 6H 6D", "AS 2H 3D 4C 5S KH KD", "8S 8H 8D KC QS 4H 2D", "KS KH 9D 9C 4S 4H AD", "JS JH AD KC 5S 4H 2D", "AS QH 10D 8C 6S 4H 2D")
    assertEquals(listOf(8, 8, 8, 7, 6, 5, 4, 4, 3, 2, 1, 0), best.map { score(it) shr 20 })
    best.zipWithNext { a, b -> assertTrue("$a > $b", score(a) > score(b)) }
    assertTrue(score("AS KH 9D 9C 4S 3H 2D") > score("AD QH 9S 9H 4S 3H 2D")) // kicker
    assertTrue(score("2S 3H 4D 5C 6S KH KD") > score("AS 2H 3D 4C 5S KH KD")) // the wheel is the lowest straight
    assertEquals(score("2S 3H AD KC QS JH 9D"), score("4S 5H AD KC QS JH 9D")) // split pot
    assertEquals(score("2S 2H KD KC QS QH AD"), score("3S 3H KD KC QS QH AD")) // third pair doesn't count
  }

  @Test fun evaluatorMatchesSlowOne() {
    val r = Random(5)
    var cut = 0
    repeat(20000) {
      val d = deck.shuffled(r)
      val board = d.take(5)
      val a = board + d.subList(5, 7)
      val b = board + d.subList(7, 9)
      val fast = Poker.score(Poker.bits(a)).compareTo(Poker.score(Poker.bits(b)))
      val sa = slow(a); val sb = slow(b)
      assertEquals("$a $b", Integer.signum(cmp(sa, sb)), Integer.signum(fast))
      assertEquals(sa[0], Poker.score(Poker.bits(a)) shr 20)
      if (fast == 0) cut++
    }
    assertTrue(cut > 100)
  }

  @Test fun everyFiveCardHand() {
    val b = deck.map { Poker.bit(it) }
    val n = IntArray(9)
    for (i in 0 until 48) for (j in i + 1 until 49) for (k in j + 1 until 50) for (l in k + 1 until 51) { val x = b[i] or b[j] or b[k] or b[l]; for (m in l + 1 until 52) n[Poker.score(x or b[m]) shr 20]++ }
    assertEquals(listOf(1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40), n.toList())
  }

  @Test fun knownOdds() {
    fun eq(a: String, t: String = "", n: Int = 2) = Poker.equity(h(a), h(t), n) * 100
    assertEquals(85.2, eq("AS AH"), 2.0); assertEquals(34.6, eq("7S 2H"), 2.5); assertEquals(67.0, eq("AS KS"), 2.5)
    assertEquals(73.4, eq("AS AH", n = 3), 2.5); assertEquals(31.1, eq("AS AH", n = 10), 3.0)
    assertEquals(50.0, eq("2S 3H", "AS KS QS JS 10S"), 0.01) // board royal, always split
    assertEquals(100.0, eq("AS KS", "QS JS 10S"), 0.01)
    val t0 = System.nanoTime(); repeat(20) { eq("AS KH", n = 10) }; val ms = (System.nanoTime() - t0) / 2e7
    println("10 players: %.1f ms".format(ms)); assertTrue(ms < 100)
  }

  @Test fun holdemAdvice() {
    fun p(a: String, t: String = "", n: Int? = 2, pot: Double? = null, call: Double? = null) = Holdem.move(Facts(h(a), h(t), players = n, pot = pot, toCall = call))
    has(p("AS AH"), "a pair of aces", "percent", "Bet or raise", "one random hand"); has(p("AS AH", n = null), "two random hands", "guessing three players")
    has(p("KS AS"), "ace king suited"); has(p("7S 2H", pot = 10.0, call = 10.0), "Fold", "needs about 50"); has(p("7S 2H", pot = 100.0, call = 5.0), "Call", "needs about 5")
    has(p("AS AH", pot = 10.0, call = 5.0), "Raise"); has(p("7S 2H", call = 0.0), "Check"); has(p("AS AH", call = 0.0), "Bet.")
    has(p("7S 2H"), "or fold"); has(p("KS 4H", "KD 4C 9S"), "two pair, kings and fours"); has(p("AS KS", "QS JS 10S"), "royal flush", "almost certain")
    has(p("AS 7D", "KS KH 2C"), "pair of kings, but it's all on the table"); has(p("2H 5C", "AS KD QS JH 9C"), "just ace high")
    has(p("6S 6H", "6D KC KS"), "full house, sixes over kings"); has(p("AS 7D", "5H 4C 3D 2S"), "straight to the five")
    assertNull(p("AS AS")); assertNull(p("AS")); assertNull(p("AS AH", "2C 3C")); assertNull(p("AS AH", "AS 3C 4C")); assertNull(p("AS AH KH")); assertNull(p("AS AH", "2C 2C 3C"))
    assertEquals(p("AS KH"), p("AS KH"))
  }

  // ---------- Random games ----------
  private fun legal(hand: List<Card>, trick: List<Card>, broken: Boolean, bad: Char): Set<Card> {
    if (trick.isNotEmpty()) { val same = hand.filter { it.suit == trick[0].suit }; return (if (same.isEmpty()) hand else same).toSet() }
    val free = hand.filter { it.suit != bad }
    return (if (broken || free.isEmpty()) hand else free).toSet()
  }

  /** Plays whole games. Coach seats get random subsets of the facts; other seats play any legal card. Returns the coach side's average. */
  private fun play(hearts: Boolean, games: Int, coach: Set<Int>, vague: Boolean, seed: Int, check: (IntArray, IntArray) -> Unit = { _, _ -> }): Double {
    val r = Random(seed)
    val q = Card(12, 'S')
    var sum = 0.0
    repeat(games) {
      val d = deck.shuffled(r)
      val hands = List(4) { d.subList(it * 13, it * 13 + 13).toMutableList() }
      val bids = IntArray(4) { s ->
        val say = Spades.move(Facts(hands[s], job = "bid"))!!
        listOf("nil", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen").indexOf(Regex("^Bid (\\w+)\\.").find(say)!!.groupValues[1]).also { assertTrue(say, it >= 0) }
      }
      if (hearts) { val say = Hearts.move(Facts(hands[0], job = "pass"))!!; assertEquals(say, 3, hands[0].count { it.name in say }) }
      val took = IntArray(4)
      val pts = IntArray(4)
      var broken = false
      var who = if (hearts) hands.indexOfFirst { Card(2, 'C') in it } else r.nextInt(4)
      repeat(13) { n ->
        val trick = ArrayList<Card>()
        for (i in 0..3) {
          val s = (who + i) % 4
          val hand = hands[s]
          var ok = legal(hand, trick, broken, if (hearts) 'H' else 'S')
          if (hearts && n == 0) ok = if (i == 0) setOf(Card(2, 'C')) else ok.filter { it.suit != 'H' && it != q }.ifEmpty { ok }.toSet()
          var c = ok.random(r)
          if (s in coach) {
            val drop = vague && r.nextInt(2) == 0
            val onlySuit = vague && trick.isNotEmpty() && r.nextInt(4) == 0
            val f = Facts(hand.toList(), led = trick.firstOrNull()?.suit?.takeIf { onlySuit || r.nextBoolean() }, trick = if (onlySuit) emptyList() else trick.toList(),
                broken = if (drop) null else broken, job = if (trick.isEmpty() && r.nextBoolean()) "lead" else "play", myBid = bids[s].takeIf { !vague || r.nextBoolean() }, myTricks = took[s].takeIf { !vague || r.nextBoolean() })
            val say = if (hearts) Hearts.move(f) else Spades.move(f)
            val m = named(say)
            if (m == null) assertTrue("$say $f", hearts && drop && say == "Tell me if hearts have been broken yet.")
            else { assertTrue("$say $f", m in ok); assertEquals(say, if (trick.isEmpty()) "Lead" else "Play", say!!.take(4)); assertTrue(say, say.length < 150); c = m }
          }
          hand.remove(c); trick.add(c)
          if (c.suit == (if (hearts) 'H' else 'S')) broken = true
        }
        var w = 0
        for (i in 1..3) if (trick[i].suit == trick[w].suit && trick[i].rank > trick[w].rank || !hearts && trick[i].suit == 'S' && trick[w].suit != 'S') w = i
        who = (who + w) % 4
        took[who]++; pts[who] += trick.count { it.suit == 'H' } + if (q in trick) 13 else 0
      }
      check(bids, took)
      sum += coach.sumOf { if (hearts) pts[it] else took[it] }.toDouble() / coach.size
    }
    return sum / games
  }

  @Test fun spadesRandomGames() {
    play(false, 10000, setOf(0, 1, 2, 3), true, 1)
    var nils = 0; var safe = 0; var bid = 0; var made = 0; var teams = 0
    play(false, 10000, setOf(0, 1, 2, 3), false, 2) { b, t ->
      bid += b.sum(); for (s in 0..3) if (b[s] == 0) { nils++; if (t[s] == 0) safe++ }
      for (s in 0..1) { teams++; if (t[s] + t[s + 2] >= b[s] + b[s + 2]) made++ }
    }
    println("spades: table bids %.1f, team makes bid %d%%, nils %d, made %d%%".format(bid / 10000.0, made * 100 / teams, nils, safe * 100 / maxOf(1, nils)))
    assertTrue(bid / 10000.0 in 9.0..12.5); assertTrue(safe * 100 >= nils * 65)
  }

  @Test fun heartsRandomGames() {
    play(true, 10000, setOf(0, 1, 2, 3), true, 3)
    val avg = play(true, 10000, setOf(0), false, 4)
    println("hearts: %.2f points a hand vs random players (even share 6.5)".format(avg)); assertTrue(avg < 4.0)
  }

  @Test fun crazyEightsRandomGames() {
    val r = Random(6); var wins = 0; var moves = 0
    repeat(10000) { g ->
      val d = deck.shuffled(r).toMutableList()
      val hands = List(2) { MutableList(7) { d.removeAt(0) } }
      val pile = mutableListOf(d.removeAt(0)); var suit = pile[0].suit; var turn = g % 2; var stuck = 0
      while (stuck < 2) {
        val hand = hands[turn]; val top = pile.last()
        val ok = hand.filter { it.rank == 8 || it.suit == suit || top.rank != 8 && it.rank == top.rank }
        var c = ok.randomOrNull(r); var call = "SHDC".random(r)
        if (turn == 0) {
          val say = CrazyEights.move(Facts(hand.toList(), table = pile.toList(), led = suit.takeIf { top.rank == 8 || r.nextInt(5) == 0 }))!!; moves++
          c = named(say)
          if (c == null) { assertTrue(say, say.startsWith("Draw a card")); assertTrue("$say $hand $top", ok.isEmpty()) } else assertTrue("$say $hand $top $suit", c in ok)
          if (c?.rank == 8) {
            assertTrue(ok.all { it.rank == 8 })
            Regex("call (spades|hearts|diamonds|clubs)").find(say)?.let { x -> call = x.groupValues[1][0].uppercaseChar()
              val n = hand.filter { it.rank != 8 }.groupingBy { it.suit }.eachCount(); assertEquals(n.values.max(), n[call]) } ?: assertTrue(say, hand.all { it.rank == 8 })
          }
        }
        if (c != null) { hand.remove(c); pile.add(c); suit = if (c.rank == 8) call else c.suit; stuck = 0; if (hand.isEmpty()) { if (turn == 0) wins++; break } }
        else if (d.isNotEmpty()) { hand.add(d.removeAt(0)); stuck = 0 } else stuck++
        turn = 1 - turn
      }
    }
    println("crazy eights: $moves moves, won ${wins / 100}% vs random"); assertTrue(wins > 5000)
  }

  @Test fun unoRandomGames() {
    val r = Random(7); var wins = 0; var moves = 0
    val faces = listOf("0") + (1..9).flatMap { listOf("$it", "$it") } + listOf("SKIP", "REVERSE", "DRAW2").flatMap { listOf(it, it) }
    val full = "RYGB".flatMap { c -> faces.map { UnoCard(c, it) } } + List(4) { UnoCard('W', "WILD") } + List(4) { UnoCard('W', "WILD4") }
    assertEquals(108, full.size)
    val names = full.toSet().associateBy { it.name }
    repeat(10000) { g ->
      val d = full.shuffled(r).toMutableList()
      val hands = List(2) { MutableList(7) { d.removeAt(0) } }
      var top = d.removeAt(0); var color = if (top.color == 'W') "RYGB".random(r) else top.color; var turn = g % 2; var stuck = 0
      while (stuck < 2) {
        val hand = hands[turn]
        val ok = hand.filter { if (it.face == "WILD4") hand.none { x -> x.color == color } else it.color == 'W' || it.color == color || it.face == top.face }
        var c = ok.randomOrNull(r); var call = "RYGB".random(r)
        if (turn == 0) {
          val say = Uno.move(Facts(uno = hand.toList(), unoTop = top, unoColor = color.takeIf { top.color == 'W' || r.nextInt(5) == 0 }))!!; moves++
          c = Regex("^Play the (.+?)(?:\\.| and call)").find(say)?.let { names[it.groupValues[1]] }
          if (c == null) { assertTrue(say, say.startsWith("Draw a card")); assertTrue("$say $hand $top", ok.isEmpty()) } else assertTrue("$say $hand $top $color", c in ok)
          if (c != null) assertEquals(say, hand.size == 2, "say Uno" in say)
          if (c?.color == 'W') {
            assertTrue(ok.all { it.color == 'W' })
            Regex("call (red|yellow|green|blue)").find(say)?.let { x -> call = x.groupValues[1][0].uppercaseChar()
              val n = hand.filter { it.color != 'W' }.groupingBy { it.color }.eachCount(); assertEquals(n.values.max(), n[call]) } ?: assertTrue(say, hand.all { it.color == 'W' })
          }
        }
        if (c != null) { hand.remove(c); top = c; color = if (c.color == 'W') call else c.color; stuck = 0; if (hand.isEmpty()) { if (turn == 0) wins++; break } }
        else if (d.isNotEmpty()) { hand.add(d.removeAt(0)); stuck = 0 } else stuck++
        turn = 1 - turn
      }
    }
    println("uno: $moves moves, won ${wins / 100}% vs random"); assertTrue(wins > 5000)
  }

  @Test fun spadesBeatsRandomPlayers() {
    // Same seats, bids left out so both sides just try to win tricks.
    val r = play(false, 5000, setOf(0, 2), true, 8)
    println("spades: %.2f tricks a seat vs random players (even share 3.25)".format(r)); assertTrue(r > 3.25)
  }

  @Test fun junkFactsNeverCrashOrNameACardHeLacks() {
    val r = Random(9)
    repeat(50000) {
      val d = deck.shuffled(r)
      val n = r.nextInt(1, 14)
      val rest = d.drop(n)
      val f = Facts(d.take(n), table = rest.take(r.nextInt(6)), led = "SHDC".random(r).takeIf { r.nextBoolean() }, winner = listOf("", "them", "partner").random(r), winningCard = rest[r.nextInt(rest.size)].takeIf { r.nextInt(3) == 0 }, last = r.nextInt(4) == 0,
          job = listOf("", "lead", "play", "bid", "pass", "draw", "bet").random(r), trick = rest.drop(6).take(r.nextInt(5)), broken = listOf(null, true, false).random(r), myBid = r.nextInt(-1, 15), myTricks = r.nextInt(0, 14), players = listOf(null, 2, 3, 4, 5, 99).random(r))
      for (m in listOf(Spades.move(f), Hearts.move(f), CrazyEights.move(f), GoFish.move(f))) named(m)?.let { c ->
        assertTrue("$m $f", c in f.hand)
      }
      if (f.job in listOf("", "play") && f.led != null) for (m in listOf(Spades.move(f), Hearts.move(f))) named(m)?.let { c ->
        assertTrue("$m $f", c.suit == f.led || f.hand.none { it.suit == f.led })
      }
    }
  }
}
