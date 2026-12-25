package com.isaac.jarviseyes

import android.content.ContentUris
import android.content.Context
import android.database.ContentObserver
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

data class NewPhoto(val uri: Uri, val delaySeconds: Int?)

/** Notices photos that land on the phone after the session starts. Never looks at older ones. */
class PhotoWatcher(private val context: Context, private val anyPhoto: () -> Boolean) {
  private val images = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
  private val done = HashSet<Long>()
  private var job: Job? = null

  fun start(scope: CoroutineScope, startMs: Long, onTrouble: () -> Unit, onPhoto: (NewPhoto) -> Unit) {
    stop()
    val poke = Channel<Unit>(Channel.CONFLATED)
    val obs =
        object : ContentObserver(Handler(Looper.getMainLooper())) {
          override fun onChange(selfChange: Boolean) { poke.trySend(Unit) }
        }
    context.contentResolver.registerContentObserver(images, true, obs)
    job =
        scope.launch {
          try {
            while (true) {
              withTimeoutOrNull(3_000) { poke.receive() } // also checks on its own in case Android stays quiet
              val fresh = withContext(Dispatchers.IO) { runCatching { find(startMs) }.getOrNull() }
              if (fresh == null) { onTrouble(); delay(10_000); continue }
              fresh.lastOrNull()?.let(onPhoto) // several at once: the newest is the question
              delay(150)
            }
          } finally {
            context.contentResolver.unregisterContentObserver(obs)
          }
        }
  }

  fun stop() {
    job?.cancel()
    job = null
  }

  private fun find(startMs: Long): List<NewPhoto> {
    val cols =
        arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.BUCKET_DISPLAY_NAME,
            MediaStore.Images.Media.RELATIVE_PATH,
            MediaStore.Images.Media.DATE_ADDED,
            MediaStore.Images.Media.DATE_TAKEN,
            MediaStore.Images.Media.SIZE,
        )
    val out = ArrayList<NewPhoto>()
    context.contentResolver
        .query(
            images,
            cols,
            "${MediaStore.Images.Media.DATE_ADDED} >= ? AND ${MediaStore.Images.Media.IS_PENDING} = 0",
            arrayOf(((startMs / 1000) - 1).toString()),
            "${MediaStore.Images.Media.DATE_ADDED} ASC, ${MediaStore.Images.Media._ID} ASC",
        )
        ?.use { c ->
          while (c.moveToNext()) {
            val id = c.getLong(0)
            if (id in done || c.getLong(5) <= 0) continue
            val taken = if (c.isNull(4)) null else c.getLong(4)
            if (!PhotoRules.fromGlasses(c.getString(1), c.getString(2), anyPhoto())) continue
            done.add(id)
            if (!PhotoRules.isFresh(taken, c.getLong(3) * 1000, startMs)) continue
            out.add(NewPhoto(ContentUris.withAppendedId(images, id), PhotoRules.delaySeconds(taken, System.currentTimeMillis())))
          }
        }
    return out
  }
}
