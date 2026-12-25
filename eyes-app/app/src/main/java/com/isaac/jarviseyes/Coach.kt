package com.isaac.jarviseyes

/** Card rules in real code. The AI only reads cards and what Isaac says; this picks the move, so it is always legal. */
data class Card(val rank: Int, val suit: Char) {
  val name: String
    get() = "${RANKS[rank]} of ${SUITS[suit]}"

  companion object {
    val RANKS = mapOf(2 to "two", 3 to "three", 4 to "four", 5 to "five", 6 to "six", 7 to "seven", 8 to "eight", 9 to "nine", 10 to "ten", 11 to "jack", 12 to "queen", 13 to "king", 14 to "ace")
    val SUITS = mapOf('S' to "spades", 'H' to "hearts", 'D' to "diamonds", 'C' to "clubs")

    /** "JS", "10H", "j♠" or "TD". Null if it isn't a real card. */
    fun of(text: String): Card? {
      val t = text.uppercase().replace(" ", "").replace('♠', 'S').replace('♥', 'H').replace('♦', 'D').replace('♣', 'C')
      if (t.length !in 2..3) return null
      val s = t.last().takeIf { it in SUITS } ?: return null
      val r = when (val x = t.dropLast(1)) {
        "A" -> 14
        "K" -> 13
        "Q" -> 12
        "J" -> 11
        "T" -> 10
        else -> x.toIntOrNull()?.takeIf { it in 2..10 } ?: return null
      }
      return Card(r, s)
    }
  }
}

/** What the AI read from the photo and from what Isaac said. */
data class Facts(
    val hand: List<Card> = emptyList(),
    val table: List<Card> = emptyList(),
    val trump: Char? = null,
    val led: Char? = null,
    val winner: String = "", // partner, them, or blank
    val winningCard: Card? = null,
    val weCalled: Boolean = false,
    val last: Boolean = false,
    val job: String = "", // lead, play, call, draw, discard, bid, pass, bet
    /** Cards already played to this trick, first one first. */
    val trick: List<Card> = emptyList(),
    /** Spades or hearts have been broken, as far as he said. Null = he didn't say. */
    val broken: Boolean? = null,
    val myBid: Int? = null,
    val myTricks: Int? = null,
    val players: Int? = null,
    val pot: Double? = null,
    val toCall: Double? = null,
    val uno: List<UnoCard> = emptyList(),
    val unoTop: UnoCard? = null,
    /** Color picked after a wild: R, Y, G or B. */
    val unoColor: Char? = null,
)

/** color: R, Y, G, B, or W for wilds. face: 0-9, SKIP, REVERSE, DRAW2, WILD, WILD4. */
data class UnoCard(val color: Char, val face: String) {
  val name: String
    get() = when (face) {
      "WILD" -> "wild"
      "WILD4" -> "wild draw four"
      else -> "${COLORS[color]} ${mapOf("SKIP" to "skip", "REVERSE" to "reverse", "DRAW2" to "draw two")[face] ?: face}"
    }

  companion object {
    val COLORS = mapOf('R' to "red", 'Y' to "yellow", 'G' to "green", 'B' to "blue")

    /** "R5", "GSKIP", "BDRAW2", "WILD", "WILD4". Null if it isn't a real Uno card. */
    fun of(text: String): UnoCard? {
      val t = text.uppercase().replace(Regex("[^A-Z0-9]"), "")
      if (t == "WILD" || t == "WILD4") return UnoCard('W', t)
      val c = t.firstOrNull()?.takeIf { it in COLORS } ?: return null
      val f = t.drop(1)
      return if (f in listOf("SKIP", "REVERSE", "DRAW2") || f.length == 1 && f[0].isDigit()) UnoCard(c, f) else null
    }
  }
}

object Coach {
  /** The move, or null when this game or question isn't one the rules cover. */
  fun move(game: String, f: Facts): String? {
    val g = game.lowercase()
    return when {
      "euchre" in g -> Euchre.move(f)
      "rummy" in g -> Rummy.move(f, gin = "gin" in g)
      "spade" in g -> Spades.move(f)
      "heart" in g -> Hearts.move(f)
      "eight" in g -> CrazyEights.move(f)
      "uno" in g -> Uno.move(f)
      "hold" in g || "poker" in g -> Holdem.move(f)
      "fish" in g -> GoFish.move(f)
      else -> null
    }
  }
}

object Euchre {
  private fun mate(s: Char) = when (s) { 'S' -> 'C'; 'C' -> 'S'; 'H' -> 'D'; else -> 'H' }

  fun isRight(c: Card, t: Char) = c.rank == 11 && c.suit == t

  fun isLeft(c: Card, t: Char) = c.rank == 11 && c.suit == mate(t)

  /** The left bower belongs to trump, whatever is printed on it. */
  fun suitOf(c: Card, t: Char) = if (isLeft(c, t)) t else c.suit

  private fun power(c: Card, t: Char) = when { isRight(c, t) -> 100; isLeft(c, t) -> 99; c.suit == t -> 50 + c.rank; else -> c.rank }

  fun legal(hand: List<Card>, led: Char?, t: Char): List<Card> =
      hand.filter { led != null && suitOf(it, t) == led }.ifEmpty { hand }

  private fun beats(a: Card, b: Card, led: Char, t: Char): Boolean {
    val sa = suitOf(a, t)
    val sb = suitOf(b, t)
    return when {
      sa == sb -> power(a, t) > power(b, t)
      sa == t -> true
      sb == t -> false
      else -> sa == led
    }
  }

  private fun say(c: Card, t: Char) = c.name + when { isRight(c, t) -> ", the right bower"; isLeft(c, t) -> ", the left bower"; else -> "" }

  /** Cheapest card to lose: off-suit first, lowest first, then empty out a short suit. */
  private fun throwaway(cards: List<Card>, hand: List<Card>, t: Char): Card =
      cards.minWith(compareBy({ suitOf(it, t) == t }, { power(it, t) }, { c -> hand.count { suitOf(it, t) == suitOf(c, t) } }))

  fun move(f: Facts): String? {
    val hand = f.hand
    if (hand.isEmpty() || hand.size > 6 || hand.any { it.rank < 9 } || hand.toSet().size != hand.size) return null
    if (f.job == "call") return call(f)
    val t = f.trump ?: return "Tell me what's trump and what was led, and I'll give you the play."
    if (hand.size == 6 || f.job == "discard") {
      val c = throwaway(hand, hand, t)
      return "Discard the ${say(c, t)}."
    }
    if (f.job == "lead" || (f.led == null && f.winner.isBlank() && f.winningCard == null)) return lead(f, t)
    val led = f.led ?: f.winningCard?.let { suitOf(it, t) } ?: return "Tell me what suit was led."
    val ok = legal(hand, led, t)
    val follows = ok.any { suitOf(it, t) == led }
    val must = if (follows) "You have to follow ${Card.SUITS[led]}. " else ""
    if (ok.size == 1) return "Play the ${say(ok[0], t)}. It's your only legal card."
    if (f.winner == "partner") {
      val c = throwaway(ok, hand, t)
      return "Play the ${say(c, t)}. ${must}Your partner's winning, so throw low."
    }
    val w = f.winningCard
    val win = if (w != null) ok.filter { beats(it, w, led, t) } else if (follows) listOf(ok.maxBy { power(it, t) }).filter { it.rank == 14 || power(it, t) >= 99 } else ok.filter { suitOf(it, t) == t }
    if (win.isNotEmpty()) {
      val trumping = !follows
      val c = if (f.last || trumping) win.minBy { power(it, t) } else win.maxBy { power(it, t) }
      return "Play the ${say(c, t)}. $must${if (trumping) "Trump it with your lowest winner." else if (f.last) "It takes the trick." else "It's your best shot at the trick."}"
    }
    val c = throwaway(ok, hand, t)
    return "Play the ${say(c, t)}. $must${if (w != null) "You can't win this one, so throw low." else "Save your good cards."}"
  }

  private fun lead(f: Facts, t: Char): String {
    val trumps = f.hand.filter { suitOf(it, t) == t }.sortedByDescending { power(it, t) }
    val off = f.hand.filter { suitOf(it, t) != t }
    val top = trumps.firstOrNull()
    if (top != null && (isRight(top, t) && trumps.size >= 2 || f.weCalled && (trumps.size >= 3 || isRight(top, t)))) return "Lead the ${say(top, t)}. Pull their trump."
    off.filter { it.rank == 14 }.minByOrNull { a -> off.count { it.suit == a.suit } }?.let { return "Lead the ${it.name}. Off-suit aces win early." }
    if (off.isEmpty()) return "Lead the ${say(trumps.first(), t)}. You're all trump."
    val c = off.minWith(compareBy({ a -> off.count { it.suit == a.suit } }, { it.rank }))
    return "Lead the ${c.name}. Get rid of a weak card and save your trump."
  }

  /** A simple, safe calling guide. */
  private fun call(f: Facts): String? {
    fun strong(t: Char, extra: Card? = null): Boolean {
      val h = f.hand + listOfNotNull(extra)
      val tr = h.filter { suitOf(it, t) == t }
      val bowers = tr.count { it.rank == 11 }
      val aces = h.count { it.rank == 14 && it.suit != t }
      return tr.size >= 4 || tr.size == 3 && (bowers >= 1 || aces >= 1) || tr.size == 2 && bowers == 2 && aces >= 1
    }
    val up = f.table.singleOrNull()
    if (up != null) return if (strong(up.suit)) "Call it. ${Card.SUITS[up.suit]!!.replaceFirstChar { it.uppercase() }} is strong for you." else "Pass on ${Card.SUITS[up.suit]}. You're not strong enough there."
    val best = Card.SUITS.keys.filter { strong(it) }.maxByOrNull { t -> f.hand.filter { suitOf(it, t) == t }.sumOf { power(it, t) } }
    return if (best != null) "Call ${Card.SUITS[best]}. That's your strongest suit." else "Pass. No suit is strong enough."
  }
}

object Rummy {
  private fun low(c: Card) = if (c.rank == 14) 1 else c.rank

  private fun points(c: Card) = if (c.rank == 14) 1 else minOf(10, c.rank)

  private fun melds(h: List<Card>): List<Set<Card>> {
    val out = ArrayList<Set<Card>>()
    h.groupBy { it.rank }.values.forEach { g ->
      if (g.size >= 3) out.add(g.toSet())
      if (g.size == 4) g.forEach { out.add((g - it).toSet()) }
    }
    h.groupBy { it.suit }.values.forEach { g ->
      val s = g.sortedBy { low(it) }
      for (i in s.indices) for (j in i + 2 until s.size) if (low(s[j]) - low(s[i]) == j - i) out.add(s.subList(i, j + 1).toSet())
    }
    return out
  }

  /** Best way to split the hand: the sets and runs that leave the fewest points loose. */
  fun best(h: List<Card>): List<Set<Card>> {
    val all = melds(h)
    var top = emptyList<Set<Card>>()
    var pts = -1
    fun go(i: Int, used: Set<Card>, got: List<Set<Card>>) {
      val p = used.sumOf { points(it) } * 100 + used.size
      if (p > pts) { pts = p; top = got }
      for (k in i until all.size) if (all[k].none { it in used }) go(k + 1, used + all[k], got + listOf(all[k]))
    }
    go(0, emptySet(), emptyList())
    return top
  }

  fun loose(h: List<Card>) = h.sumOf { points(it) } - best(h).sumOf { m -> m.sumOf { points(it) } }

  private fun friends(c: Card, h: List<Card>) =
      h.count { it != c && it.rank == c.rank } + h.count { it != c && it.suit == c.suit && kotlin.math.abs(low(it) - low(c)) in 1..2 }

  private fun tell(m: Set<Card>): String {
    val s = m.sortedBy { low(it) }
    return if (s.map { it.rank }.toSet().size == 1) "${s.size} ${Card.RANKS[s[0].rank]}${if (s[0].rank == 6) "es" else "s"}"
    else "${Card.RANKS[s.first().rank]} through ${Card.RANKS[s.last().rank]} of ${Card.SUITS[s[0].suit]}"
  }

  fun move(f: Facts, gin: Boolean): String? {
    val h = f.hand
    if (h.size < 4 || h.size > 14 || h.toSet().size != h.size) return null
    val up = f.table.lastOrNull()?.takeIf { it !in h }
    if (up != null && f.job == "draw") {
      val helps = best(h + up).any { up in it }
      return if (helps) "Take the ${up.name}. It finishes ${tell(best(h + up).first { up in it })}." else "Leave the ${up.name} and draw from the deck."
    }
    // Fewest loose points, but hold on to pairs and near-runs that could still pay off.
    val c = h.minWith(compareBy({ loose(h - it) + 4 * friends(it, h) }, { -points(it) }))
    val rest = h - c
    val made = best(rest)
    val left = loose(rest)
    val end = when {
      gin && left == 0 -> " That's gin."
      gin && left <= 10 && h.size == 11 -> " You can knock with $left."
      made.isNotEmpty() -> " You've got ${made.joinToString(" and ") { tell(it) }}."
      else -> " It helps you the least."
    }
    return "Discard the ${c.name}.$end"
  }
}
