package com.isaac.jarviseyes

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Settings. The Google key is locked with a key that never leaves this phone. */
class Store(context: Context) {
  private val p = context.getSharedPreferences("eyes", Context.MODE_PRIVATE)

  var game: String
    get() = p.getString("game", "Euchre")!!
    set(v) = p.edit().putString("game", v).apply()

  var mode: Mode
    get() = runCatching { Mode.valueOf(p.getString("mode", "CARDS")!!) }.getOrDefault(Mode.CARDS)
    set(v) = p.edit().putString("mode", v.name).apply()

  var anyPhoto: Boolean
    get() = p.getBoolean("any", false)
    set(v) = p.edit().putBoolean("any", v).apply()

  var live: Boolean
    get() = p.getBoolean("live", false)
    set(v) = p.edit().putBoolean("live", v).apply()

  var welcomed: Boolean
    get() = p.getBoolean("welcomed", false)
    set(v) = p.edit().putBoolean("welcomed", v).apply()

  var speed: Float
    get() = p.getFloat("speed", 0.9f)
    set(v) = p.edit().putFloat("speed", v).apply()

  var practiced: Boolean
    get() = p.getBoolean("practiced", false)
    set(v) = p.edit().putBoolean("practiced", v).apply()

  val hasKey: Boolean
    get() = p.contains("k")

  fun saveKey(plain: String) = put("k", "iv", plain.trim())

  fun key(): String? = get("k", "iv")

  /** The Jarvis password is never kept, only the key made from it, locked to this phone. */
  val hasJarvis: Boolean
    get() = p.contains("jk")

  fun saveJarvisKey(key: ByteArray?) = put("jk", "jiv", key?.let { b64(it) }.orEmpty())

  fun jarvisKey(): ByteArray? = get("jk", "jiv")?.let { un(it) }

  private fun put(name: String, iv: String, plain: String) {
    if (plain.isEmpty()) {
      p.edit().remove(name).remove(iv).apply()
      return
    }
    val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, secret()) }
    p.edit().putString(name, b64(c.doFinal(plain.toByteArray()))).putString(iv, b64(c.iv)).apply()
  }

  private fun get(name: String, iv: String): String? =
      runCatching {
            val k = p.getString(name, null) ?: return null
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, un(p.getString(iv, "")!!)))
            String(c.doFinal(un(k)))
          }
          .getOrNull()

  /** For saved pictures: the first byte is the length of the lock's starting value. */
  fun seal(data: ByteArray): ByteArray {
    val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, secret()) }
    return byteArrayOf(c.iv.size.toByte()) + c.iv + c.doFinal(data)
  }

  fun unseal(data: ByteArray): ByteArray? =
      runCatching {
            val n = data[0].toInt()
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, data, 1, n))
            c.doFinal(data, 1 + n, data.size - 1 - n)
          }
          .getOrNull()

  private fun secret(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (ks.getKey("eyes", null) as? SecretKey)?.let { return it }
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
      init(
          KeyGenParameterSpec.Builder("eyes", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
              .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
              .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
              .build()
      )
      generateKey()
    }
  }

  private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)

  private fun un(s: String) = Base64.decode(s, Base64.NO_WRAP)
}
