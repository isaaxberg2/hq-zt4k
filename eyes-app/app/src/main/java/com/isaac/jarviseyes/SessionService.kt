package com.isaac.jarviseyes

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager

/** Keeps a session alive while the phone is down, with a visible notification and a Stop button. */
class SessionService : Service() {
  private var lock: PowerManager.WakeLock? = null

  override fun onBind(i: Intent?): IBinder? = null

  override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
    if (i?.action == STOP) {
      brain.stopSession()
      return START_NOT_STICKY
    }
    val n = note(this, "Say “Hey Meta, take a picture.” I'll answer when it lands.")
    if (Build.VERSION.SDK_INT >= 34) {
      // The mic part lets a study quiz keep hearing him with the screen off.
      val mic = checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED
      val plain = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      runCatching { startForeground(ID, n, if (mic) plain or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else plain) }.onFailure { startForeground(ID, n, plain) }
    } else if (Build.VERSION.SDK_INT >= 30) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE) else startForeground(ID, n)
    if (lock == null) {
      lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "eyes:session").apply { acquire(3 * 60 * 60_000L) }
    }
    brain.startSession()
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    lock?.takeIf { it.isHeld }?.release()
    lock = null
    super.onDestroy()
  }

  companion object {
    private const val ID = 7
    private const val CHANNEL = "session"
    private const val STOP = "stop"

    fun start(c: Context) = c.startForegroundService(Intent(c, SessionService::class.java))

    fun stop(c: Context) {
      c.stopService(Intent(c, SessionService::class.java))
    }

    fun show(c: Context, text: String) = c.getSystemService(NotificationManager::class.java).notify(ID, note(c, text))

    private fun note(c: Context, text: String): Notification {
      val m = c.getSystemService(NotificationManager::class.java)
      // Low importance: never makes a sound or vibrates.
      m.createNotificationChannel(NotificationChannel(CHANNEL, "Session", NotificationManager.IMPORTANCE_LOW).apply { setSound(null, null); enableVibration(false) })
      val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
      val stop = PendingIntent.getService(c, 1, Intent(c, SessionService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
      val meta = c.packageManager.getLaunchIntentForPackage("com.facebook.stella")
      val imp = meta?.let { PendingIntent.getActivity(c, 2, it, PendingIntent.FLAG_IMMUTABLE) }
      return Notification.Builder(c, CHANNEL)
          .setSmallIcon(R.drawable.ic_note)
          .setContentTitle("Jarvis Eyes is on")
          .setContentText(text)
          .setStyle(Notification.BigTextStyle().bigText(text))
          .setContentIntent(open)
          .setOngoing(true)
          .setOnlyAlertOnce(true)
          .apply { if (imp != null) addAction(Notification.Action.Builder(null, "Import", imp).build()) }
          .addAction(Notification.Action.Builder(null, "Stop", stop).build())
          .build()
    }
  }
}
