package com.isaac.jarviseyes

import android.util.Base64
import java.io.IOException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext

object GeminiApi {
  suspend fun ask(key: String, system: String, user: String, jpeg: ByteArray?, cards: Boolean = false): Answer {
    val img = withContext(Dispatchers.Default) { jpeg?.let { Base64.encodeToString(it, Base64.NO_WRAP) } }
    return race(Gemini.MODELS, Gemini.PATIENCE_MS) { one(it, key, system, user, img, cards) }
  }

  private suspend fun one(model: String, key: String, system: String, user: String, img: String?, cards: Boolean): Answer {
    var r = post(model, key, Gemini.body(system, user, img, cards = cards).toString())
    if (r.first == 400 && !r.second.contains("API key", ignoreCase = true) && "API_KEY" !in r.second) {
      r = post(model, key, Gemini.body(system, user, img, extras = false).toString())
    }
    if (r.first != 200) throw Problem(Gemini.problem(r.first, r.second), backup = Gemini.tryBackup(r.first))
    return runCatching { Gemini.parse(r.second) }.getOrElse { throw Problem("I got a mixed up answer. Ask me again.", backup = true) }
  }

  /** Stopping hangs up right away instead of waiting for Google. */
  private suspend fun post(model: String, key: String, body: String): Pair<Int, String> = coroutineScope {
    ensureActive()
    val c = URL(Gemini.url(model)).openConnection() as HttpURLConnection
    val call = async(Dispatchers.IO) { runCatching { send(c, key, body) } }
    try {
      call.await().getOrThrow()
    } finally {
      c.disconnect()
    }
  }

  private fun send(c: HttpURLConnection, key: String, body: String): Pair<Int, String> {
    try {
      c.requestMethod = "POST"
      c.connectTimeout = 8_000
      c.readTimeout = 20_000
      c.doOutput = true
      c.setRequestProperty("Content-Type", "application/json")
      c.setRequestProperty("x-goog-api-key", key)
      c.outputStream.use { it.write(body.toByteArray()) }
      val code = c.responseCode
      val s = if (code < 400) c.inputStream else c.errorStream
      return code to (s?.bufferedReader()?.use { it.readText() } ?: "")
    } catch (e: SocketTimeoutException) {
      throw Problem("Google is slow right now. Try again.", backup = true)
    } catch (e: IOException) {
      throw Problem("I can't reach the internet. Check your connection.")
    }
  }
}
