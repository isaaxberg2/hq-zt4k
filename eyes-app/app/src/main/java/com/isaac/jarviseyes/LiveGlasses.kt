package com.isaac.jarviseyes

import android.app.Activity
import android.content.Context
import android.graphics.Bitmap
import com.meta.wearable.dat.camera.Camera
import com.meta.wearable.dat.camera.addCamera
import com.meta.wearable.dat.camera.types.PhotoData
import com.meta.wearable.dat.camera.types.StreamConfiguration
import com.meta.wearable.dat.camera.types.StreamState
import com.meta.wearable.dat.camera.types.VideoQuality
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.selectors.AutoDeviceSelector
import com.meta.wearable.dat.core.session.DeviceSession
import com.meta.wearable.dat.core.session.DeviceSessionState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.RegistrationState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull

/** Takes one photo straight from the glasses camera, through Meta's official kit. The camera is only on while it does. */
class LiveGlasses(private val context: Context) {
  val connected = MutableStateFlow(false)
  /** Why connecting didn't work, in plain words. */
  val trouble = MutableStateFlow("")
  private var started = false
  private val one = Mutex()

  fun init(scope: CoroutineScope) {
    if (started) return
    var ok = true
    runCatching { Wearables.initialize(context).onFailure { e, _ -> ok = "ALREADY" in e.toString().uppercase() || "already" in e.description.lowercase() } }.onFailure { ok = false }
    if (!ok) {
      trouble.value = "I couldn't start Meta's glasses kit. Update the Meta AI app and try again."
      return
    }
    started = true
    scope.launch {
      runCatching {
        Wearables.registrationErrorStream.collect { trouble.value = "Meta didn't connect: ${it.description} Finish the developer signup and turn on Developer Mode first." }
      }
    }
    scope.launch {
      runCatching { Wearables.registrationState.collect { connected.value = it == RegistrationState.REGISTERED
        if (connected.value) trouble.value = "" } }
    }
  }

  fun connect(activity: Activity) = runCatching { Wearables.startRegistration(activity) }

  suspend fun cameraAllowed(): Boolean {
    var ok = false
    Wearables.checkPermissionStatus(Permission.CAMERA).onSuccess { ok = it == PermissionStatus.Granted }
    return ok
  }

  suspend fun capture(): Bitmap =
      one.withLock {
        var session: DeviceSession? = null
        var camera: Camera? = null
        var why: String? = null
        try {
          if (!cameraAllowed()) throw Problem("I'm not allowed to use the glasses camera yet. Tap Allow camera in Setup.")
          Wearables.createSession(AutoDeviceSelector()).onSuccess { session = it }.onFailure { e, _ -> why = e.description }
          val s = session ?: throw Problem(help(why))
          // Listen for the answer before starting so nothing is missed.
          val up =
              withTimeoutOrNull(15_000) {
                merge(
                        s.state.filter { it == DeviceSessionState.STARTED }.map { "" },
                        s.errors.filter { it.toString() !in HARMLESS }.map { it.description.ifBlank { "unknown" } },
                        kotlinx.coroutines.flow.flow<String> { s.start() },
                    )
                    .first()
              }
          if (up != "") throw Problem(help(up))
          s.addCamera(StreamConfiguration(videoQuality = VideoQuality.HIGH, frameRate = 15))
              .onSuccess { camera = it }
              .onFailure { e, _ -> why = e.description }
          val cam = camera ?: throw Problem(help(why))
          cam.stream.start().onFailure { e, _ -> why = e.description }
          if (why != null) throw Problem(help(why))
          withTimeoutOrNull(12_000) { cam.stream.state.first { it == StreamState.STREAMING } } ?: throw Problem(help(null))
          var shot: PhotoData? = null
          withTimeoutOrNull(10_000) { cam.stream.capturePhoto().onSuccess { shot = it }.onFailure { e, _ -> why = e.description } }
          when (val p = shot) {
            is PhotoData.Bitmap -> p.bitmap
            is PhotoData.HEIC -> {
              val b = ByteArray(p.data.remaining()).also { p.data.duplicate().get(it) }
              Pictures.fromHeic(b) ?: throw Problem("I couldn't read that photo. Try again.")
            }
            null -> throw Problem(help(why))
          }
        } finally {
          runCatching { camera?.close() }
          runCatching { session?.stop() }
        }
      }

  private val HARMLESS = setOf("DWA_OUT_OF_STU_RANGE")

  private fun help(why: String?) =
      "I couldn't get a photo from your glasses. Put them on, make sure they're connected, and try again." +
          (why?.takeIf { it.isNotBlank() }?.let { " ($it)" } ?: "")
}
