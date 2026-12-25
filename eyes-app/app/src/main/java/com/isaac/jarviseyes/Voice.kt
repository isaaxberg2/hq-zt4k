package com.isaac.jarviseyes

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow

/** Talks out loud. Sound goes to the glasses because they are the phone's Bluetooth audio. */
class Mouth(context: Context) {
  val talking = MutableStateFlow(false)
  private var ready = false
  private var waiting: String? = null
  private val tts: TextToSpeech = TextToSpeech(context.applicationContext) { s -> onReady(s) }

  private fun onReady(status: Int) {
    if (status != TextToSpeech.SUCCESS) return
    tts.language = Locale.US
    tts.setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    )
    tts.setOnUtteranceProgressListener(
        object : UtteranceProgressListener() {
          override fun onStart(id: String?) { talking.value = true }
          override fun onDone(id: String?) { talking.value = false }
          override fun onStop(id: String?, interrupted: Boolean) { talking.value = false }
          @Deprecated("Deprecated in Java") override fun onError(id: String?) { talking.value = false }
        }
    )
    ready = true
    waiting?.let { say(it) }
    waiting = null
  }

  fun say(text: String) {
    if (text.isBlank()) return
    if (!ready) { waiting = text; return }
    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "eyes")
  }

  fun hush() {
    waiting = null
    if (ready) tts.stop()
    talking.value = false
  }
}

/** Listens once, after a tap. Must be used on the main thread. */
class Ears(private val context: Context) {
  private var rec: SpeechRecognizer? = null

  fun listen(onPartial: (String) -> Unit, onDone: (String?, String?) -> Unit) {
    stop()
    if (!SpeechRecognizer.isRecognitionAvailable(context)) {
      onDone(null, "This phone has no speech service turned on. Type instead.")
      return
    }
    val r = SpeechRecognizer.createSpeechRecognizer(context)
    rec = r
    fun finish(text: String?, err: String?) {
      if (rec !== r) return
      rec = null
      r.destroy()
      onDone(text, err)
    }
    r.setRecognitionListener(
        object : RecognitionListener {
          override fun onReadyForSpeech(p: Bundle?) {}
          override fun onBeginningOfSpeech() {}
          override fun onRmsChanged(v: Float) {}
          override fun onBufferReceived(b: ByteArray?) {}
          override fun onEndOfSpeech() {}
          override fun onEvent(t: Int, p: Bundle?) {}
          override fun onPartialResults(p: Bundle?) { best(p)?.let(onPartial) }
          override fun onResults(p: Bundle?) = finish(best(p), null)
          override fun onError(e: Int) =
              finish(
                  null,
                  when (e) {
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "I didn't hear anything. Tap and try again."
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Allow the microphone in Setup."
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech needs internet. Check your connection."
                    else -> "The mic had a problem. Tap and try again."
                  },
              )
        }
    )
    r.startListening(
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
    )
  }

  fun stop() {
    val r = rec ?: return
    rec = null
    r.cancel()
    r.destroy()
  }

  private fun best(p: Bundle?) = p?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.takeIf { it.isNotBlank() }
}
