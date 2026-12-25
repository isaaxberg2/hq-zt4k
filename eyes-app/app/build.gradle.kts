plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.compose.compiler)
}

val signFile = System.getenv("EYES_KEYSTORE")

android {
  namespace = "com.isaac.jarviseyes"
  compileSdk = 37
  defaultConfig {
    applicationId = "com.isaac.jarviseyes"
    minSdk = 31
    targetSdk = 36
    versionCode = (System.getenv("EYES_BUILD") ?: "1").toInt()
    versionName = "1.0." + (System.getenv("EYES_BUILD") ?: "1")
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
  }
  signingConfigs {
    if (signFile != null) create("eyes") {
      storeFile = file(signFile)
      storePassword = System.getenv("EYES_STORE_PASS")
      keyAlias = "eyes"
      keyPassword = System.getenv("EYES_STORE_PASS")
    }
  }
  buildTypes {
    release {
      isMinifyEnabled = false
      if (signFile != null) signingConfig = signingConfigs.getByName("eyes")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}

dependencies {
  implementation(libs.activity.compose)
  implementation(platform(libs.compose.bom))
  implementation(libs.material3)
  implementation(libs.exifinterface)
  implementation(libs.mwdat.core)
  implementation(libs.mwdat.camera)
  testImplementation(libs.junit)
  testImplementation(libs.json)
  androidTestImplementation(platform(libs.compose.bom))
  androidTestImplementation(libs.ui.test.junit4)
  androidTestImplementation(libs.test.rules)
  androidTestImplementation(libs.test.junit)
  androidTestImplementation(libs.uiautomator)
  androidTestImplementation(libs.mwdat.mockdevice)
}
