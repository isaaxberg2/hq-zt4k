package com.isaac.jarviseyes

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Red = Color(0xFFEF4036)
private val Bg = Color(0xFF07050A)
private val Dim = Color(0xB3FFFFFF)
private val Line = Color(0x33FFFFFF)
private val Glass = Color(0x14FFFFFF)
private val GAMES = listOf("Euchre", "Rummy", "Gin rummy", "War", "Spades", "Hearts", "Crazy eights", "Go Fish", "Uno", "Poker")

@Composable
fun EyesApp(act: MainActivity, brain: Brain) {
  MaterialTheme(colorScheme = darkColorScheme(primary = Red, background = Bg, surface = Bg, onPrimary = Color.White)) {
    var setup by rememberSaveable { mutableStateOf(!brain.store.welcomed) }
    Surface(Modifier.fillMaxSize(), color = Bg, contentColor = Color.White) {
      Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color(0x40EF4036), Color.Transparent), radius = 1100f)).safeDrawingPadding()) {
        if (setup) {
          BackHandler(enabled = brain.store.welcomed) { setup = false }
          Setup(act, brain) { brain.store.welcomed = true; setup = false }
        } else Home(act, brain) { setup = true }
      }
    }
  }
}

@Composable
private fun Home(act: MainActivity, brain: Brain, openSetup: () -> Unit) {
  val u by brain.ui.collectAsState()
  val linked by brain.glasses.connected.collectAsState()
  val talking by brain.mouth.talking.collectAsState()
  var typed by rememberSaveable { mutableStateOf("") }
  Column(
      Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 10.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
      Text("JARVIS EYES", fontWeight = FontWeight.Bold, letterSpacing = 4.sp, fontSize = 15.sp, modifier = Modifier.weight(1f))
      Pill("Setup", tag = "setup", onClick = openSetup)
    }
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      Mode.entries.forEach { m -> Pill(m.label, on = u.mode == m) { brain.setMode(m) } }
    }
    if (u.mode == Mode.CARDS) {
      Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        GAMES.forEach { g -> Pill(g, on = u.game == g, small = true) { brain.setGame(g) } }
      }
    }

    Orb(u.phase, talking) { if (talking) brain.mouth.hush() else act.talk() }
    val status = when {
      u.status.isNotBlank() -> u.status
      talking -> "Tap to stop"
      u.live && linked -> "Tap and ask. I'll look through your glasses."
      else -> "Tap and ask"
    }
    Text(status, color = Dim, fontSize = 16.sp, textAlign = TextAlign.Center, modifier = Modifier.testTag("status"))
    if (u.heard.isNotBlank()) Text("“${u.heard}”", color = Dim, fontSize = 15.sp, textAlign = TextAlign.Center)

    u.answer?.let { a ->
      if (a.seen.isNotBlank()) Text("I see: ${a.seen}", color = if (a.sure) Dim else Color(0xFFFFC46B), fontSize = 17.sp, textAlign = TextAlign.Center)
      Text(a.say, fontSize = if (a.say.length > 110) 24.sp else 32.sp, lineHeight = 38.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, modifier = Modifier.testTag("answer"))
      if (a.more.isNotBlank()) Text(a.more, color = Dim, fontSize = 16.sp, textAlign = TextAlign.Center)
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Pill("Say again") { brain.repeat() }
        if (u.mode == Mode.CARDS) Pill("Wrong cards") { act.fixCards() }
      }
    }
    u.photo?.let { p ->
      Image(p.asImageBitmap(), "Photo Jarvis looked at", Modifier.heightIn(max = 170.dp).clip(RoundedCornerShape(16.dp)), contentScale = ContentScale.Fit)
    }
    if (u.timing.isNotBlank()) Text(u.timing, color = Dim, fontSize = 13.sp)

    Card {
      if (!u.session) {
        Text("Glasses photo", fontWeight = FontWeight.Bold, fontSize = 18.sp)
        Text("${u.mode.tip} Say “Hey Meta, take a picture,” then tap Import in Meta AI. I answer when it lands.", color = Dim, fontSize = 15.sp)
        Big("Start", tag = "start") { act.startSession() }
      } else {
        Text("Watching for your photo", fontWeight = FontWeight.Bold, fontSize = 18.sp)
        Text((if (u.mode == Mode.CARDS) "Tap the circle to tell me trump, what was led, and who's winning.\n" else "") + "1. “Hey Meta, take a picture”\n2. Tap Import in Meta AI\n3. Listen", color = Dim, fontSize = 16.sp, lineHeight = 23.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Big("Open Meta AI", Modifier.weight(1f)) { act.openMetaAi() }
          Pill("Stop", tag = "stop") { brain.stopSession() }
        }
      }
    }

    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
      Pill("Phone camera") { act.phoneCamera() }
      Pill("Pick a photo") { act.pickPhoto() }
    }
    Field(typed, { typed = it }, "Or type a question", ImeAction.Send) {
      if (typed.isNotBlank()) { brain.asked(typed); typed = "" }
    }
    if (u.mode == Mode.CARDS) Text("For friendly games where everyone's cool with it. Not for money.", color = Color(0x80FFFFFF), fontSize = 12.sp, textAlign = TextAlign.Center)
  }
}

@Composable
private fun Orb(phase: Phase, talking: Boolean, tap: () -> Unit) {
  val t = rememberInfiniteTransition(label = "orb")
  val spin by t.animateFloat(0f, 360f, infiniteRepeatable(tween(if (phase == Phase.THINKING || phase == Phase.LOOKING) 1400 else 9000, easing = LinearEasing)), label = "spin")
  val pulse by t.animateFloat(0.85f, 1.15f, infiniteRepeatable(tween(600), RepeatMode.Reverse), label = "pulse")
  val active = phase == Phase.LISTENING || talking
  Box(
      Modifier.size(190.dp).clip(CircleShape).clickable(role = Role.Button, onClick = tap).testTag("orb").semantics { contentDescription = "Tap to talk" },
      contentAlignment = Alignment.Center,
  ) {
    Canvas(Modifier.fillMaxSize().padding(10.dp)) {
      val r = size.minDimension / 2
      drawCircle(Red.copy(alpha = if (active) 0.9f else 0.35f), r, style = Stroke(3f))
      rotate(spin) { drawCircle(Red, r * 0.82f, style = Stroke(14f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(70f, 24f)))) }
      rotate(-spin) { drawCircle(Red.copy(alpha = 0.5f), r * 0.64f, style = Stroke(3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 12f)))) }
      val k = if (active) pulse else 1f
      drawCircle(Brush.radialGradient(listOf(Color.White, Red, Color.Transparent), Offset(r, r), r * 0.48f * k), r * 0.48f * k)
    }
  }
}

@Composable
private fun Setup(act: MainActivity, brain: Brain, done: () -> Unit) {
  act.tick.intValue // redraw when permissions change
  val u by brain.ui.collectAsState()
  val linked by brain.glasses.connected.collectAsState()
  val trouble by brain.glasses.trouble.collectAsState()
  var key by remember { mutableStateOf("") }
  var any by remember { mutableStateOf(brain.store.anyPhoto) }
  Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
    Text("Setup", fontSize = 30.sp, fontWeight = FontWeight.Bold)

    Card {
      Step("1. Free Google key", u.hasKey)
      Text("This is how Jarvis sees. Copy your key, paste it here, tap Save. It stays locked on this phone.", color = Dim, fontSize = 15.sp)
      Field(key, { key = it }, if (u.hasKey) "Saved. Paste a new one to change it" else "Paste your key", ImeAction.Done, secret = true) {}
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Big("Save", Modifier.weight(1f), tag = "savekey") { if (key.isNotBlank()) { brain.saveKey(key); key = ""; act.toast("Saved") } }
        Pill("Get a key") { act.openUrl("https://aistudio.google.com/apikey") }
      }
      Text("On the free plan, Google may use what you send to improve its products. Don't send private stuff.", color = Color(0x99FFFFFF), fontSize = 13.sp)
    }

    Card {
      Step("2. Mic", act.has(Manifest.permission.RECORD_AUDIO))
      Step("3. Photos", act.has(act.photoPermission))
      if (act.onlySome()) Text("You picked only some photos. Jarvis needs Allow all to see new ones.", color = Color(0xFFFFC46B), fontSize = 15.sp)
      Text("Pick “Allow all” for photos. Jarvis only looks at new glasses photos after you tap Start.", color = Dim, fontSize = 15.sp)
      Big("Allow both") { act.need(act.photoPermission, Manifest.permission.RECORD_AUDIO) {} }
    }

    Card {
      Text("4. Test it", fontSize = 18.sp, fontWeight = FontWeight.Bold)
      Text("Sends a drawn hand of cards. It should see: jack and ace of spades, nine of hearts, king of diamonds, ten of clubs.", color = Dim, fontSize = 15.sp)
      Big("Run the card test") {
        if (!u.hasKey) act.toast("Save your key first")
        else {
          brain.setMode(Mode.CARDS)
          brain.setGame("Euchre")
          brain.lookAt(Pictures.testHand(), "Spades are trump. What should I lead?")
        }
      }
      if (u.status.isNotBlank()) Text(u.status, color = Dim, fontSize = 15.sp)
      u.answer?.let { Text("Saw: ${it.seen}\n${it.say}", fontSize = 17.sp, fontWeight = FontWeight.Bold) }
    }

    Card {
      Step("5. Live glasses (later)", u.live && linked)
      Text("Works after Meta approves your developer account and you turn on Developer Mode. Then Jarvis looks through your glasses with no import.", color = Dim, fontSize = 15.sp)
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Pill("Connect glasses") { act.connectGlasses() }
        Pill("Allow camera") { act.allowGlassesCamera() }
      }
      if (trouble.isNotBlank()) Text(trouble, color = Color(0xFFFFC46B), fontSize = 15.sp)
    }

    Card {
      Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
          Text("Answer any new photo", fontWeight = FontWeight.Bold, fontSize = 17.sp)
          Text("Off: only photos from your glasses. On: any new photo on your phone during a session, like one saved from WhatsApp.", color = Dim, fontSize = 14.sp)
        }
        Switch(any, { any = it; brain.store.anyPhoto = it })
      }
    }
    Big("Done", tag = "done", onClick = done)
  }
}

@Composable
private fun Step(name: String, ok: Boolean) =
    Row(verticalAlignment = Alignment.CenterVertically) {
      Text(name, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
      Text(if (ok) "✓ Done" else "To do", color = if (ok) Color(0xFF6BE39A) else Color(0xFFFFC46B), fontWeight = FontWeight.Bold)
    }

@Composable
private fun Card(content: @Composable ColumnScope.() -> Unit) =
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Glass).border(1.dp, Line, RoundedCornerShape(22.dp)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = content,
    )

@Composable
private fun Pill(text: String, on: Boolean = false, small: Boolean = false, tag: String = text, onClick: () -> Unit) =
    Box(
        Modifier.heightIn(min = 48.dp).clip(CircleShape).background(if (on) Red else Glass).border(1.dp, if (on) Red else Line, CircleShape)
            .clickable(role = Role.Button, onClick = onClick).testTag(tag).padding(horizontal = if (small) 14.dp else 18.dp),
        contentAlignment = Alignment.Center,
    ) { Text(text, fontWeight = FontWeight.SemiBold, fontSize = if (small) 14.sp else 15.sp) }

@Composable
private fun Big(text: String, modifier: Modifier = Modifier, tag: String = text, onClick: () -> Unit) =
    Button(onClick, modifier.fillMaxWidth().heightIn(min = 52.dp).testTag(tag), colors = ButtonDefaults.buttonColors(containerColor = Red, contentColor = Color.White)) {
      Text(text, fontWeight = FontWeight.Bold, fontSize = 17.sp)
    }

@Composable
private fun Field(value: String, change: (String) -> Unit, hint: String, ime: ImeAction, secret: Boolean = false, go: () -> Unit) =
    OutlinedTextField(
        value,
        change,
        Modifier.fillMaxWidth(),
        placeholder = { Text(hint, color = Color(0x80FFFFFF)) },
        singleLine = true,
        shape = RoundedCornerShape(26.dp),
        visualTransformation = if (secret) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = if (secret) KeyboardType.Password else KeyboardType.Text, imeAction = ime),
        keyboardActions = KeyboardActions(onSend = { go() }, onDone = { go() }),
    )
