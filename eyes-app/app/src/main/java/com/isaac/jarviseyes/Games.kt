package com.isaac.jarviseyes

import kotlin.math.roundToInt
import kotlin.random.Random

/** Shared checks and wording for the games below. Null from any move() means the AI's answer stays. */
private object Deck {
  private val COUNTS = listOf("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen")

  fun count(n: Int) = COUNTS.getOrNull(n) ?: "$n"

  fun many(rank: Int) = Card.RANKS[rank] + if (rank == 6) "es" else "s"

  fun suit(s: Char) = Card.SUITS[s]!!

  fun list(x: List<String>) = if (x.size < 2) x.joinToString("") else x.dropLast(1).joinToString(", ") + " and " + x.last()

  /** Every card is real, none is seen twice, and nothing in his hand is also on the table. */
  fun valid(f: Facts, sizes: IntRange): Boolean {
    val out = f.table + f.trick + listOfNotNull(f.winningCard)
    return f.hand.size in sizes && (f.hand + out).all { it.rank in 2..14 && it.suit in Card.SUITS } &&
        listOf(f.hand, f.table, f.trick).all { it.toSet().size == it.size } && f.hand.none { it in out }
  }
}

/** What is known about the trick in progress. trump is null in hearts. */
private class Trick(f: Facts, private val trump: Char?) {
  private val seats = f.players?.takeIf { it in 2..8 } ?: 4
  /** False when he is the one leading. */
  val started = f.trick.isNotEmpty() || f.job != "lead" && (f.led != null || f.table.size in 1 until seats || f.winner.isNotBlank() || f.winningCard != null || f.last)
  val possible = f.trick.size < seats
  private val cards = f.trick.ifEmpty { f.table.takeIf { it.size < seats } ?: emptyList() }
  val led: Char? = f.led ?: f.trick.firstOrNull()?.suit ?: cards.singleOrNull()?.suit ?: f.winningCard?.suit?.takeIf { it != trump }
  /** The card to beat, if it can be worked out. */
  val top: Card? = (cards + listOfNotNull(f.winningCard)).filter { it.suit == led || it.suit == trump }.maxByOrNull { it.rank + if (it.suit == trump) 100 else 0 }
  val last = f.last || f.trick.size == seats - 1
  /** Every other card in the trick is known. */
  val full = cards.size == seats - 1
  val points = cards.any { it.suit == 'H' || it == Card(12, 'S') }
  private val ordered = f.trick.isNotEmpty() && f.trick[0].suit == led && seats == 4 && (f.winningCard == null || f.winningCard in f.trick)
  val partnerWins = f.winner == "partner" || f.winner.isBlank() && ordered && f.trick.size >= 2 && top == f.trick[f.trick.size - 2]
  /** Second to play, so his partner still has a turn. */
  val second = ordered && f.trick.size == 1

  fun beats(c: Card): Boolean = top != null && (if (c.suit == top.suit) c.rank > top.rank else c.suit == trump)
}

object Spades {
  fun move(f: Facts): String? {
    if (!Deck.valid(f, 1..13)) return null
    if (f.job == "bid") return bid(f.hand)
    val t = Trick(f, 'S')
    if (!t.possible) return null
    val nil = f.myBid == 0
    // Bid made (or nil): extra tricks only hurt.
    val dodge = nil || f.myBid != null && f.myBid in 1..13 && (f.myTricks ?: 0) >= f.myBid
    val why = if (nil && (f.myTricks ?: 0) == 0) "to protect your nil" else "since you don't want extra tricks"
    if (!t.started) return lead(f, dodge, why)
    val led = t.led ?: return "Tell me what suit was led."
    val ok = f.hand.filter { it.suit == led }.ifEmpty { f.hand }
    if (ok.size == 1) return "Play the ${ok[0].name}. It's your only legal card."
    val follows = ok[0].suit == led
    val must = if (follows) "You have to follow ${Deck.suit(led)}, " else "You're out of ${Deck.suit(led)}, "
    if (dodge) {
      val lose = if (t.top != null) ok.filter { !t.beats(it) } else if (follows) emptyList() else ok.filter { it.suit != 'S' }
      if (lose.isNotEmpty()) {
        val c = lose.maxWith(compareBy({ !follows && it.suit == 'S' }, { it.rank }))
        return "Play the ${c.name}. ${must}and it can't win. That gets rid of a high one."
      }
      val c = if (t.last && t.top != null) ok.maxBy { it.rank } else ok.minBy { it.rank }
      return "Play the ${c.name}. $must${if (t.last && t.top != null) "and you can't duck, so burn your highest." else "so go low $why."}"
    }
    val low = ok.minWith(compareBy({ it.suit == 'S' }, { it.rank }, { c -> f.hand.count { it.suit == c.suit } }))
    if (t.partnerWins) {
      val ace = ok.firstOrNull { it.rank == 14 && follows && !t.last && t.top != null && t.top.suit == led && t.top.rank <= 10 }
      return if (ace != null) "Play the ${ace.name}. ${must}and your partner's card is too low to hold up."
      else "Play the ${low.name}. ${must}and your partner's winning, so throw low."
    }
    if (!follows) {
      val c = ok.filter { it.suit == 'S' && (t.top == null || t.beats(it)) }.minByOrNull { it.rank }
      return when {
        c == null -> "Play the ${low.name}. ${must}and you can't win this one, so throw low."
        t.top == null && f.winner.isBlank() -> "Play the ${c.name}. ${must}so trump it, unless your partner's already winning."
        else -> "Play the ${c.name}. ${must}so trump it with your lowest winner."
      }
    }
    val win = if (t.top == null) ok.filter { it.rank == 14 } else ok.filter { t.beats(it) }
    val best = win.maxByOrNull { it.rank } ?: return "Play the ${low.name}. $must${if (t.top == null) "so save your good cards." else "and you can't win this one, so throw low."}"
    if (t.last) return "Play the ${win.minBy { it.rank }.name}. ${must}and that's the cheapest way to win it."
    if (t.second && best.rank < 13) return "Play the ${low.name}. ${must}so stay low and let your partner try for it."
    return "Play the ${best.name}. ${must}and that's your best shot at the trick."
  }

  private fun lead(f: Facts, dodge: Boolean, why: String): String {
    val off = f.hand.filter { it.suit != 'S' }
    if (off.isEmpty()) {
      val high = f.hand.maxBy { it.rank }
      val c = if (!dodge && high.rank >= 13) high else f.hand.minBy { it.rank }
      return "Lead the ${c.name}. Spades are all you have."
    }
    if (dodge) {
      val c = (if (f.broken == true) f.hand else off).minWith(compareBy({ it.rank }, { it.suit == 'S' }))
      return "Lead the ${c.name}. Go low $why."
    }
    off.filter { it.rank == 14 }.minByOrNull { a -> off.count { it.suit == a.suit } }?.let { return "Lead the ${it.name}. Cash your ace before someone can trump it." }
    val sp = f.hand.filter { it.suit == 'S' }
    if (f.broken == true && sp.size >= 4 && sp.any { it.rank == 14 }) return "Lead the ace of spades. You're long in spades, so pull theirs out."
    val c = off.minWith(compareBy({ it.rank >= 12 }, { a -> off.count { it.suit == a.suit } }, { it.rank }))
    return "Lead the ${c.name}. ${if (sp.isEmpty()) "Get rid of a weak card." else if (f.broken == true) "Get rid of a weak card and save your spades." else "Don't lead spades until they're broken."}"
  }

  /** Tricks this hand should take, counted the usual kitchen-table way. */
  internal fun estimate(h: List<Card>): Double {
    var x = 0.0
    var ruffs = 0.0
    for (s in "HDC") {
      val r = h.filter { it.suit == s }.map { it.rank }
      val n = r.size
      if (14 in r) x += if (n <= 6) 1.0 else 0.6
      if (13 in r) x += if (n == 1) 0.2 else if (n <= 5) 0.7 else 0.3
      if (12 in r && n in 3..4) x += if (14 in r || 13 in r) 0.5 else 0.25
      ruffs += when (n) { 0 -> 1.5; 1 -> 0.8; 2 -> 0.3; else -> 0.0 }
    }
    val sp = h.filter { it.suit == 'S' }.map { it.rank }
    var sure = 0.0
    if (14 in sp) sure += 1.0
    if (13 in sp) sure += if (sp.size >= 2) 0.9 else 0.5
    if (12 in sp) sure += if (sp.size >= 3) 0.8 else 0.3
    if (11 in sp && sp.size >= 4) sure += 0.6
    val small = sp.count { it < 11 || it == 11 && sp.size < 4 }
    // Little spades win by length, or by trumping a suit he's short in.
    val length = (sp.size - 3).coerceIn(0, small).toDouble()
    return x + sure + length + minOf(ruffs, small - length)
  }

  private fun nilSafe(h: List<Card>): Boolean {
    val sp = h.filter { it.suit == 'S' }
    return sp.size <= 3 && sp.all { it.rank <= 9 } && "HDC".all { s ->
      val r = h.filter { it.suit == s }.map { it.rank }.sorted()
      r.isEmpty() || r[0] <= 5 && r.last() <= 12 && (r.size < 2 || r[1] <= 8) && (r.last() <= 10 || r.size >= 3)
    }
  }

  private fun bid(h: List<Card>): String {
    if (h.size != 13) return "I only see ${Deck.count(h.size)} cards. Show me all thirteen and I'll give you a bid."
    if (nilSafe(h)) return "Bid nil. All your cards are low enough to duck."
    val n = (estimate(h) + 0.3).toInt().coerceIn(1, 13)
    return "Bid ${Deck.count(n)}. That's what your high cards and spades should take."
  }
}

object Hearts {
  private val QUEEN = Card(12, 'S')

  fun move(f: Facts): String? {
    if (!Deck.valid(f, 1..13)) return null
    if (f.job == "pass") return pass(f.hand)
    val t = Trick(f, null)
    if (!t.possible) return null
    val first = f.hand.size == 13 && (f.players ?: 4) == 4
    if (!t.started) return lead(f, first)
    val led = t.led ?: return "Tell me what suit was led."
    val suited = f.hand.filter { it.suit == led }
    val ok = suited.ifEmpty { f.hand }.let { x -> if (first) x.filter { it.suit != 'H' && it != QUEEN }.ifEmpty { x } else x }
    if (ok.size == 1) return "Play the ${ok[0].name}. It's your only legal card."
    if (suited.isEmpty()) {
      val out = "You're out of ${Deck.suit(led)}, so"
      if (QUEEN in ok) return "Play the queen of spades. $out dump it on them."
      ok.filter { it.suit == 'H' && it.rank >= 9 }.maxByOrNull { it.rank }?.let { return "Play the ${it.name}. $out dump your highest heart." }
      val c = ok.maxWith(compareBy({ it.rank }, { it.suit == 'S' }, { it.suit == 'H' }))
      return "Play the ${c.name}. $out get rid of a high card."
    }
    val must = "You have to follow ${Deck.suit(led)},"
    val calm = ok.filter { it != QUEEN } // never empty: the queen alone was handled above
    val high = calm.maxBy { it.rank }
    if (first && led == 'C') return "Play the ${high.name}. $must and the first trick is safe, so burn your highest."
    if (t.top == null) return "Play the ${calm.minBy { it.rank }.name}. $must so stay low."
    val under = ok.filter { !t.beats(it) }
    if (QUEEN in under) return "Play the queen of spades. The ${t.top.name} is taking it, so dump her now."
    if (t.last && t.full && !t.points && t.beats(high)) return "Play the ${high.name}. $must and there are no points, so take it with your highest."
    if (under.isNotEmpty()) return "Play the ${under.maxBy { it.rank }.name}. $must and it ducks under the ${t.top.name}."
    if (t.last) return "Play the ${high.name}. $must and you're stuck taking it, so burn your highest."
    return "Play the ${calm.minBy { it.rank }.name}. $must so go low and hope someone goes over you."
  }

  private fun lead(f: Facts, first: Boolean): String {
    if (first) return if (Card(2, 'C') in f.hand) "Lead the two of clubs. It has to start the first trick." else "The two of clubs goes first, and you don't have it. Tell me what gets played."
    val off = f.hand.filter { it.suit != 'H' }
    if (off.isEmpty()) return "Lead the ${f.hand.minBy { it.rank }.name}. Hearts are all you have."
    if (f.broken == null && off == listOf(QUEEN) && f.hand.size > 1) return "Tell me if hearts have been broken yet."
    val c = (if (f.broken == true) f.hand else off).minWith(compareBy({ it == QUEEN }, { it.suit == 'S' && it.rank > 12 }, { it.rank }, { a -> f.hand.count { it.suit == a.suit } }))
    return "Lead the ${c.name}. ${if (c == QUEEN) "It's your only legal lead." else if (c.rank <= 8) "Low cards keep you from taking points." else "It's your safest lead."}"
  }

  private fun pass(h: List<Card>): String {
    if (h.size != 13) return "I only see ${Deck.count(h.size)} cards. Show me all thirteen and I'll pick your pass."
    fun danger(c: Card): Int {
      val n = h.count { it.suit == c.suit }
      return when (c.suit) {
        'S' -> if (c.rank < 12) c.rank - 50 else if (n >= 5) 5 else if (c == QUEEN) 100 else 70 + c.rank
        'H' -> if (c.rank <= 6) c.rank - 10 else c.rank * 3 + 10
        else -> c.rank * 3 + (4 - n) * 3 // high cards, and short suits he can empty out
      }
    }
    return "Pass the ${Deck.list(h.sortedByDescending { danger(it) }.take(3).map { it.name })}. They're the most likely to cost you."
  }
}

object CrazyEights {
  fun move(f: Facts): String? {
    if (!Deck.valid(f, 1..51)) return null
    val top = f.table.lastOrNull()
    val suit = when {
      top == null -> f.led ?: return "Tell me what card is on top."
      top.rank != 8 -> top.suit
      else -> f.led ?: return "Tell me what suit they called with the eight."
    }
    val plain = f.hand.filter { it.rank != 8 }
    fun worth(c: Card) = if (c.rank == 14) 1 else minOf(10, c.rank)
    val c = plain.filter { it.suit == suit || top != null && top.rank != 8 && it.rank == top.rank }
        .maxWithOrNull(compareBy({ a -> plain.count { it != a && (it.suit == a.suit || it.rank == a.rank) } }, { worth(it) }))
    if (c != null) {
      val why = if (c.suit == suit) "It matches ${Deck.suit(suit)}" else "It matches the ${Card.RANKS[c.rank]}"
      return "Play the ${c.name}. ${if (f.hand.size == 1) "That's your last card!" else if (plain.size < f.hand.size) "$why, so save your eight." else "$why."}"
    }
    val eight = f.hand.firstOrNull { it.rank == 8 } ?: return "Draw a card. Nothing you have matches."
    if (f.hand.size == 1) return "Play the ${eight.name}. That's your last card!"
    val call = plain.groupBy { it.suit }.maxWithOrNull(compareBy({ it.value.size }, { e -> e.value.sumOf { worth(it) } }))?.key
        ?: return "Play the ${eight.name}. Call any suit, since you only have eights."
    return "Play the ${eight.name} and call ${Deck.suit(call)}. That's the suit you have most of."
  }
}

object Uno {
  fun move(f: Facts): String? {
    val h = f.uno
    // One deck: one zero and two of everything else per color, four of each wild.
    if (h.isEmpty() || h.any { (it.color == 'W') != it.face.startsWith("WILD") }) return null
    if (h.groupingBy { it }.eachCount().any { (c, n) -> n > (if (c.color == 'W') 4 else if (c.face == "0") 1 else 2) }) return null
    val top = f.unoTop
    val color = when {
      top != null && top.color != 'W' -> top.color
      f.unoColor != null && f.unoColor in UnoCard.COLORS -> f.unoColor
      top == null -> return "Tell me what card is on top."
      else -> return "Tell me what color they called."
    }
    val end = when (h.size) { 1 -> " That's your last card!"; 2 -> " Don't forget to say Uno!"; else -> "" }
    fun worth(c: UnoCard) = c.face.toIntOrNull() ?: 20
    val c = h.filter { it.color != 'W' && (it.color == color || it.face == top?.face) }
        .maxWithOrNull(compareBy({ a -> h.count { it.color == a.color } }, { a -> h.count { it.face == a.face } }, { worth(it) }))
    if (c != null) {
      val why = if (c.color == color) "It matches ${UnoCard.COLORS[color]}" else "It matches the ${c.name.substringAfter(' ')}"
      return "Play the ${c.name}. ${if (h.size == 1) "" else if (h.any { it.color == 'W' }) "$why, so save your wild." else "$why."}".trim() + end
    }
    // Nothing matches, so he has no card of this color and a wild draw four is legal.
    val wild = h.firstOrNull { it.face == "WILD" } ?: h.firstOrNull { it.face == "WILD4" } ?: return "Draw a card. Nothing you have matches."
    if (h.size == 1) return "Play the ${wild.name}.$end"
    val call = h.filter { it.color != 'W' }.groupBy { it.color }.maxWithOrNull(compareBy({ it.value.size }, { e -> e.value.sumOf { worth(it) } }))?.key
    return if (call == null) "Play the ${wild.name} and call any color.$end" else "Play the ${wild.name} and call ${UnoCard.COLORS[call]}. You have the most of that color.$end"
  }
}

/** Hand scores without any allocation: each suit is a 13 bit mask in its own 16 bits of a Long. Bigger score wins, equal scores split. */
internal object Poker {
  private const val M = 0x1FFF

  fun bit(c: Card): Long = 1L shl ("SHDC".indexOf(c.suit) * 16 + c.rank - 2)

  fun bits(cards: List<Card>): Long = cards.fold(0L) { a, c -> a or bit(c) }

  private fun hi(mask: Int) = if (mask == 0) 0 else 33 - Integer.numberOfLeadingZeros(mask) // rank of the highest bit

  private fun put(v0: Int, mask: Int, n: Int): Int {
    var v = v0
    var m = mask
    repeat(n) {
      v = (v shl 4) or hi(m)
      if (m != 0) m = m xor Integer.highestOneBit(m)
    }
    return v
  }

  private fun straight(mask: Int): Int {
    val x = (mask shl 1) or (mask shr 12 and 1) // the ace also counts below the two
    val r = x and (x shr 1) and (x shr 2) and (x shr 3) and (x shr 4)
    return if (r == 0) 0 else 36 - Integer.numberOfLeadingZeros(r)
  }

  /** Category in bits 20 and up (0 high card to 8 straight flush), then up to five ranks, most important first. Works for 2 to 7 cards. */
  fun score(m: Long): Int {
    val a = m.toInt() and M
    val b = (m ushr 16).toInt() and M
    val c = (m ushr 32).toInt() and M
    val d = (m ushr 48).toInt() and M
    val any = a or b or c or d
    val two = (a and b) or (c and d) or ((a or b) and (c or d))
    val three = (a and b and (c or d)) or (c and d and (a or b))
    val four = a and b and c and d
    val fl = if (Integer.bitCount(a) > 4) a else if (Integer.bitCount(b) > 4) b else if (Integer.bitCount(c) > 4) c else if (Integer.bitCount(d) > 4) d else 0
    if (fl != 0) { val s = straight(fl); if (s > 0) return (8 shl 20) or (s shl 16) }
    if (four != 0) { val q = Integer.highestOneBit(four); return put(put(7, q, 1), any xor q, 1) shl 12 }
    val t = Integer.highestOneBit(three)
    if (t != 0 && two xor t != 0) return put(put(6, t, 1), two xor t, 1) shl 12
    if (fl != 0) return put(5, fl, 5)
    val s = straight(any)
    if (s > 0) return (4 shl 20) or (s shl 16)
    if (t != 0) return put(put(3, t, 1), any xor t, 2) shl 8
    if (two == 0) return put(0, any, 5)
    val p = Integer.highestOneBit(two)
    val q = Integer.highestOneBit(two xor p)
    return if (q != 0) put(put(2, p or q, 2), any xor p xor q, 1) shl 8 else put(put(1, p, 1), any xor p, 3) shl 4
  }

  /** His share of the pot on average against random hands, 0 to 1. Same cards, same answer. */
  fun equity(hand: List<Card>, table: List<Card>, players: Int, deals: Int = 3000): Double {
    val seen = hand + table
    val deck = Card.SUITS.keys.flatMap { s -> (2..14).map { Card(it, s) } }.filter { it !in seen }.map { bit(it) }.toLongArray()
    val mine = bits(hand)
    val board = bits(table)
    val need = 5 - table.size
    val rnd = Random(2026)
    var won = 0.0
    repeat(deals) {
      for (i in 0 until need + 2 * (players - 1)) {
        val j = rnd.nextInt(i, deck.size)
        val x = deck[i]; deck[i] = deck[j]; deck[j] = x
      }
      var all = board
      for (i in 0 until need) all = all or deck[i]
      val me = score(all or mine)
      var ties = 1
      var i = need
      while (i < need + 2 * (players - 1)) {
        val s = score(all or deck[i] or deck[i + 1])
        if (s > me) { ties = 0; break }
        if (s == me) ties++
        i += 2
      }
      if (ties > 0) won += 1.0 / ties
    }
    return won / deals
  }
}

object Holdem {
  /** Plain words for the best hand in these cards. */
  internal fun describe(cards: List<Card>): String {
    val s = Poker.score(Poker.bits(cards))
    val a = s shr 16 and 15
    val b = s shr 12 and 15
    return when (s shr 20) {
      8 -> if (a == 14) "a royal flush" else "a straight flush to the ${Card.RANKS[a]}"
      7 -> "four ${Deck.many(a)}"
      6 -> "a full house, ${Deck.many(a)} over ${Deck.many(b)}"
      5 -> "a flush, ${Card.RANKS[a]} high"
      4 -> "a straight to the ${Card.RANKS[a]}"
      3 -> "three ${Deck.many(a)}"
      2 -> "two pair, ${Deck.many(a)} and ${Deck.many(b)}"
      1 -> "a pair of ${Deck.many(a)}"
      else -> "just ${Card.RANKS[a]} high"
    }
  }

  fun move(f: Facts): String? {
    val h = f.hand.sortedByDescending { it.rank }
    if (!Deck.valid(f, 2..2) || f.table.size !in listOf(0, 3, 4, 5)) return null
    val known = f.players?.takeIf { it in 2..10 }
    val players = known ?: 3
    val made = describe(h + f.table)
    val what = when {
      f.table.isEmpty() && h[0].rank != h[1].rank -> "${Card.RANKS[h[0].rank]} ${Card.RANKS[h[1].rank]}${if (h[0].suit == h[1].suit) " suited" else ""}"
      f.table.isNotEmpty() && !made.startsWith("just") && describe(f.table) == made -> "$made, but it's all on the table"
      else -> made
    }
    val eq = Poker.equity(h, f.table, players)
    val pct = (eq * 100).roundToInt()
    val odds = if (pct >= 100) "almost certain" else if (pct < 1) "under 1 percent" else "about $pct percent"
    val others = if (players == 2) "one random hand" else "${Deck.count(players - 1)} random hands"
    val strong = eq >= minOf(0.65, 1.5 / players)
    val fair = eq >= 0.9 / players
    val pot = f.pot?.takeIf { it > 0 && it.isFinite() }
    val call = f.toCall?.takeIf { it >= 0 && it.isFinite() }
    var need = ""
    val advice = when {
      call == 0.0 -> if (strong) "Bet." else "Check, it's free."
      call != null && pot != null -> {
        val price = call / (pot + call)
        need = ", and that price needs about ${maxOf(1, (price * 100).roundToInt())} percent"
        when {
          eq < price -> "Fold."
          eq < price + 0.05 -> "It's close, so folding is fine."
          strong && eq >= price + 0.2 -> "Raise."
          else -> "Call."
        }
      }
      strong -> "Bet or raise."
      fair -> "Check, or call something small."
      else -> "Check if it's free, or fold."
    }
    return "$advice You have $what, $odds to win against $others$need.${if (known == null) " I'm guessing three players, so tell me if that's wrong." else ""}"
  }
}

object GoFish {
  fun move(f: Facts): String? {
    if (!Deck.valid(f, 1..52)) return null
    val g = f.hand.groupBy { it.rank }.mapValues { it.value.size }
    val books = g.filterValues { it == 4 }.keys.sortedDescending()
    val down = if (books.isEmpty()) "" else "Put down your four ${Deck.list(books.map { Deck.many(it) })}. "
    val rest = g - books.toSet()
    val most = rest.values.maxOrNull() ?: return down.trim()
    val tied = rest.filterValues { it == most }.keys.sortedDescending()
    val why = when {
      tied.size == 1 && rest.size == 1 -> "That's all you ${if (books.isEmpty()) "have" else "have left"}."
      tied.size == 1 -> "You have ${Deck.count(most)}, more than anything else."
      most == 1 -> "You only have singles, so any of them works."
      else -> "You have ${Deck.count(most)}, same as your ${Deck.list(tied.drop(1).map { Deck.many(it) })}, so save ${if (tied.size == 2) "that" else "those"} for next turn."
    }
    return "$down${if (books.isEmpty()) "Ask" else "Then ask"} for ${Deck.many(tied[0])}. $why"
  }
}
