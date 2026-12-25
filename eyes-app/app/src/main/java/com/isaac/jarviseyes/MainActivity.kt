package com.isaac.jarviseyes

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.RequestMultiplePermissions
import androidx.activity.result.contract.ActivityResultContracts.TakePicture
import androidx.activity.result.PickVisualMediaRequest
import androidx.compose.runtime.mutableIntStateOf
import androidx.core.content.FileProvider
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import java.io.File

class MainActivity : ComponentActivity() {
  private var shot: File? = null
  private var then: (() -> Unit)? = null
  /** Bumped when permissions may have changed so the screen redraws. */
  val tick = mutableIntStateOf(0)

  private val perms = registerForActivityResult(RequestMultiplePermissions()) {
    tick.intValue++
    val t = then
    then = null
    t?.invoke()
  }

  private val camera = registerForActivityResult(TakePicture()) { ok ->
    val f = shot ?: return@registerForActivityResult
    shot = null
    if (ok) brain.lookAt(Uri.fromFile(f))
  }

  private val picker = registerForActivityResult(PickVisualMedia()) { uri ->
    if (uri != null) brain.lookAt(uri)
  }

  private val glassesCamera = registerForActivityResult(Wearables.RequestPermissionContract()) { r ->
    tick.intValue++
    toast(if (r.getOrDefault(PermissionStatus.Denied) == PermissionStatus.Granted) "Camera allowed" else "Camera not allowed yet")
  }

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    enableEdgeToEdge(SystemBarStyle.dark(0), SystemBarStyle.dark(0))
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    if (state == null) File(cacheDir, "shots").listFiles()?.forEach { it.delete() }
    shot = state?.getString("shot")?.let { File(it) }
    if (state == null) shared(intent)
    setContent { EyesApp(this, brain) }
  }

  override fun onSaveInstanceState(out: Bundle) {
    super.onSaveInstanceState(out)
    out.putString("shot", shot?.path)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    shared(intent)
  }

  override fun onResume() {
    super.onResume()
    tick.intValue++
    if (brain.store.live && has(Manifest.permission.BLUETOOTH_CONNECT)) brain.glasses.init(brain.scope)
  }

  override fun onStop() {
    super.onStop()
    if (!brain.ui.value.session && !isChangingConfigurations) brain.hush() // no sound once he leaves, unless a session is on
  }

  private fun shared(i: Intent?) {
    if (i?.action != Intent.ACTION_SEND) return
    @Suppress("DEPRECATION") val uri = i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: return
    if (uri.scheme == "content") brain.lookAt(uri)
  }

  fun has(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

  val photoPermission = if (Build.VERSION.SDK_INT >= 33) Manifest.permission.READ_MEDIA_IMAGES else Manifest.permission.READ_EXTERNAL_STORAGE

  fun need(vararg p: String, go: () -> Unit) {
    if (p.all { has(it) }) return go()
    val before = p.any { shouldShowRequestPermissionRationale(it) }
    then = {
      when {
        has(p[0]) -> go()
        // Android won't ask again after two no's, so take him to the switch.
        !before && !shouldShowRequestPermissionRationale(p[0]) && !onlySome() -> appSettings("Turn it on here, then come back")
        onlySome() && p[0] == photoPermission -> appSettings("Tap Permissions, Photos, then Always allow all")
        else -> toast("That needs permission. Try again and tap Allow.")
      }
    }
    perms.launch(if (Build.VERSION.SDK_INT >= 34 && photoPermission in p) arrayOf(*p, Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED) else arrayOf(*p))
  }

  /** Android 14+: he picked "Select photos", which would hide new glasses photos. */
  fun onlySome() = Build.VERSION.SDK_INT >= 34 && has(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED) && !has(photoPermission)

  private fun appSettings(hint: String) {
    toast(hint)
    startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
  }

  fun allowAll() {
    val list = listOf(photoPermission, Manifest.permission.RECORD_AUDIO) + if (Build.VERSION.SDK_INT >= 33) listOf(Manifest.permission.POST_NOTIFICATIONS) else emptyList()
    need(*list.toTypedArray()) {}
  }

  fun startSession() {
    val list = buildList {
      add(photoPermission)
      if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
    }
    need(*list.toTypedArray()) { SessionService.start(this) }
  }

  /** One tap does it all: listens, and starts watching for glasses photos if it isn't already. */
  fun talk() = need(Manifest.permission.RECORD_AUDIO) {
    if (!brain.ui.value.session && has(photoPermission)) SessionService.start(this)
    brain.talk()
  }

  fun fixCards() = need(Manifest.permission.RECORD_AUDIO) {
    brain.mouth.hush()
    brain.ears.listen({}) { t, err -> if (t != null) brain.fix(t) else toast(err ?: "Try again") }
    toast("Say your cards, like: jack of spades, nine of hearts")
  }

  fun phoneCamera() {
    val dir = File(cacheDir, "shots").apply { mkdirs() }
    val f = File(dir, "shot.jpg").apply { delete() }
    shot = f
    runCatching { camera.launch(FileProvider.getUriForFile(this, "$packageName.files", f)) }.onFailure { toast("No camera app found") }
  }

  fun pickPhoto() = picker.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))

  fun copy(text: String) {
    getSystemService(android.content.ClipboardManager::class.java).setPrimaryClip(android.content.ClipData.newPlainText("Jarvis", text))
    toast("Copied")
  }

  fun openMetaAi() {
    val i = packageManager.getLaunchIntentForPackage("com.facebook.stella")
    if (i != null) startActivity(i) else toast("Install the Meta AI app first")
  }

  fun openUrl(u: String) { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))) } }

  fun connectGlasses() = need(Manifest.permission.BLUETOOTH_CONNECT) {
    brain.setLive(true)
    brain.glasses.init(brain.scope)
    brain.glasses.connect(this).onFailure { toast("Finish Meta's developer signup first") }
  }

  fun allowGlassesCamera() { runCatching { glassesCamera.launch(Permission.CAMERA) }.onFailure { toast("Connect your glasses first") } }

  fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()
}
