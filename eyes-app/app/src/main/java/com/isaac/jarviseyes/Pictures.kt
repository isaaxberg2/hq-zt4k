package com.isaac.jarviseyes

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlin.math.max

object Pictures {
  const val SIDE = 1536

  fun load(cr: ContentResolver, uri: Uri): Bitmap =
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(cr, uri)) { d, info, _ ->
        d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val big = max(info.size.width, info.size.height)
        if (big > SIDE) d.setTargetSize(info.size.width * SIDE / big, info.size.height * SIDE / big)
      }

  /** Glasses HEIC bytes keep their turn in an EXIF tag that has to be applied by hand. */
  fun fromHeic(bytes: ByteArray): Bitmap? {
    val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
    val deg =
        runCatching { ExifInterface(ByteArrayInputStream(bytes)).rotationDegrees }.getOrDefault(0)
    if (deg == 0) return raw
    return Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postRotate(deg.toFloat()) }, true)
  }

  fun jpeg(src: Bitmap): ByteArray {
    val big = max(src.width, src.height)
    val b = if (big > SIDE) Bitmap.createScaledBitmap(src, src.width * SIDE / big, src.height * SIDE / big, true) else src
    return ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, 85, it) }.toByteArray()
  }

  /** A drawn hand of cards, used by "Test it" so the whole path can be checked without glasses. */
  val TEST_HAND = listOf("J♠", "A♠", "9♥", "K♦", "10♣")

  fun testHand(cards: List<String> = TEST_HAND): Bitmap {
    val w = maxOf(1200, 80 + cards.size * 228)
    val b = Bitmap.createBitmap(w, 700, Bitmap.Config.ARGB_8888)
    val c = Canvas(b)
    c.drawColor(Color.rgb(24, 92, 58))
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    cards.forEachIndexed { i, card ->
      val x = 40f + i * 228f
      p.color = Color.WHITE
      c.drawRoundRect(RectF(x, 120f, x + 208f, 520f), 20f, 20f, p)
      p.color = if (card.last() in "♥♦") Color.rgb(200, 20, 30) else Color.BLACK
      p.typeface = Typeface.DEFAULT_BOLD
      p.textSize = 72f
      c.drawText(card.dropLast(1), x + 16f, 196f, p)
      c.drawText(card.takeLast(1), x + 16f, 270f, p)
      p.textSize = 170f
      c.drawText(card.takeLast(1), x + 56f, 430f, p)
    }
    return b
  }
}
