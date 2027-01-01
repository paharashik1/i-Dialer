export interface AndroidProjectFile {
  path: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  {
    path: 'settings.gradle.kts',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "iDialer"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'app/build.gradle.kts',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val resolvedVersionCode = (System.getenv("IDIALER_VERSION_CODE")?.toIntOrNull() ?: 2).coerceAtLeast(2)
val resolvedVersionName = System.getenv("IDIALER_VERSION_NAME")?.takeIf { it.isNotBlank() } ?: "1.0.\$resolvedVersionCode"
val resolvedGithubRepo = System.getenv("IDIALER_GITHUB_REPO")?.takeIf { it.isNotBlank() } ?: "paharashik1/i-Dialer"

android {
    namespace = "com.pahar.iosdialer"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.pahar.iosdialer"
        minSdk = 29
        targetSdk = 34
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName
        resValue("string", "github_repo", resolvedGithubRepo)
    }

    signingConfigs {
        getByName("debug") {
            val keystorePath = System.getenv("IDIALER_KEYSTORE_PATH")?.takeIf { it.isNotBlank() }
                ?: rootProject.file("idialer-debug.p12").takeIf { it.exists() }?.absolutePath
            if (keystorePath != null && file(keystorePath).exists()) {
                storeFile = file(keystorePath)
                val customType = System.getenv("IDIALER_STORE_TYPE")?.takeIf { it.isNotBlank() }
                if (customType != null) {
                    storeType = customType
                } else if (keystorePath.endsWith(".p12", ignoreCase = true)) {
                    storeType = "PKCS12"
                }
                storePassword = System.getenv("IDIALER_STORE_PASSWORD")?.takeIf { it.isNotBlank() } ?: "android"
                keyAlias = System.getenv("IDIALER_KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "androiddebugkey"
                keyPassword = System.getenv("IDIALER_KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: "android"
            }
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.14"
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.2")

    implementation(platform("androidx.compose:compose-bom:2024.09.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
}
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.CALL_PHONE" />
    <uses-permission android:name="android.permission.READ_CONTACTS" />
    <uses-permission android:name="android.permission.READ_CALL_LOG" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_PHONE_CALL" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
    <uses-permission android:name="android.permission.MANAGE_OWN_CALLS" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />

    <queries>
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:icon="@android:drawable/sym_action_call"
        android:label="iDialer"
        android:supportsRtl="true"
        android:theme="@style/Theme.IDialer">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.DIAL" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="tel" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.DIAL" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tel" />
            </intent-filter>
        </activity>

        <activity
            android:name=".InCallActivity"
            android:exported="false"
            android:launchMode="singleInstance"
            android:showWhenLocked="true"
            android:turnScreenOn="true" />

        <service
            android:name=".CallService"
            android:exported="true"
            android:foregroundServiceType="phoneCall|microphone"
            android:permission="android.permission.BIND_INCALL_SERVICE">
            <meta-data
                android:name="android.telecom.IN_CALL_SERVICE_UI"
                android:value="true" />
            <intent-filter>
                <action android:name="android.telecom.InCallService" />
            </intent-filter>
        </service>

        <receiver
            android:name=".CallNotificationActionReceiver"
            android:exported="false" />

    </application>

</manifest>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.IDialer" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:windowBackground">@android:color/white</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-night/themes.xml',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.IDialer" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">@android:color/black</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/AppUpdater.kt',
    content: `package com.pahar.iosdialer

import android.content.Context
import android.content.Intent
import android.net.Uri
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

data class RemoteUpdateInfo(
    val versionCode: Int,
    val versionName: String,
    val downloadUrl: String
)

data class UpdateUiState(
    val available: RemoteUpdateInfo? = null,
    val dismissedVersionCode: Int? = null
)

private fun isTrustedGithubUrl(rawUrl: String): Boolean {
    return try {
        val parsed = URL(rawUrl)
        if (!parsed.protocol.equals("https", ignoreCase = true)) return false
        val host = parsed.host.lowercase()
        host == "github.com" ||
            host.endsWith(".github.com") ||
            host == "githubusercontent.com" ||
            host.endsWith(".githubusercontent.com")
    } catch (_: Exception) {
        false
    }
}

fun getInstalledVersionCode(context: Context): Long {
    return try {
        context.packageManager.getPackageInfo(context.packageName, 0).longVersionCode
    } catch (_: Exception) {
        0L
    }
}

fun checkForRemoteUpdate(context: Context): RemoteUpdateInfo? {
    var conn: HttpURLConnection? = null
    return try {
        val repo = try {
            context.getString(R.string.github_repo)
        } catch (_: Exception) {
            ""
        }.ifBlank { "paharashik1/i-Dialer" }

        val apiUrl = "https://api.github.com/repos/\$repo/releases/latest"
        conn = (URL(apiUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 8000
            readTimeout = 8000
            setRequestProperty("Accept", "application/vnd.github+json")
            setRequestProperty("User-Agent", "iDialer-Android")
        }
        if (conn.responseCode != HttpURLConnection.HTTP_OK) return null

        val bodyText = conn.inputStream.bufferedReader().use { it.readText() }
        val json = JSONObject(bodyText)
        val tagName = json.optString("tag_name", "").trim()
        val notes = json.optString("body", "")

        val codeFromNotes = Regex("versionCode\\\\s*[:=]\\\\s*(\\\\d+)", RegexOption.IGNORE_CASE)
            .find(notes)
            ?.groupValues
            ?.getOrNull(1)
            ?.toIntOrNull()
        val codeFromTag = Regex("(\\\\d+)$")
            .find(tagName)
            ?.groupValues
            ?.getOrNull(1)
            ?.toIntOrNull()
        val remoteVersionCode = codeFromNotes ?: codeFromTag ?: return null

        val installedCode = getInstalledVersionCode(context)
        if (remoteVersionCode.toLong() <= installedCode) return null

        val assets = json.optJSONArray("assets") ?: return null
        var apkUrl: String? = null
        for (i in 0 until assets.length()) {
            val asset = assets.optJSONObject(i) ?: continue
            val name = asset.optString("name", "")
            val url = asset.optString("browser_download_url", "")
            if (name.endsWith(".apk", ignoreCase = true) && isTrustedGithubUrl(url)) {
                apkUrl = url
                break
            }
        }
        val finalUrl = apkUrl ?: return null
        val displayVersion = tagName.removePrefix("v").ifBlank { "1.0.\$remoteVersionCode" }
        RemoteUpdateInfo(
            versionCode = remoteVersionCode,
            versionName = displayVersion,
            downloadUrl = finalUrl
        )
    } catch (_: Exception) {
        null
    } finally {
        try { conn?.disconnect() } catch (_: Exception) {}
    }
}

fun openUpdateDownloadInBrowser(context: Context, downloadUrl: String) {
    if (!isTrustedGithubUrl(downloadUrl)) return
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(downloadUrl)).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    try { context.startActivity(intent) } catch (_: Exception) {}
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/Data.kt',
    content: `package com.pahar.iosdialer

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Bundle
import android.provider.CallLog
import android.provider.ContactsContract
import android.telecom.TelecomManager
import android.text.format.DateUtils
import android.widget.Toast
import androidx.core.content.ContextCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class RecentCall(
    val id: Long,
    val name: String?,
    val number: String,
    val type: Int,
    val dateMillis: Long,
    val durationSec: Long = 0L
) {
    val isMissed: Boolean
        get() = type == CallLog.Calls.MISSED_TYPE || type == CallLog.Calls.REJECTED_TYPE

    val displayTitle: String
        get() = when {
            !name.isNullOrBlank() -> name
            number.isNotBlank() -> number
            else -> "Unknown"
        }

    val subtitle: String
        get() = if (isMissed) "Missed call" else "mobile"

    fun callTypeLabel(): String = when (type) {
        CallLog.Calls.INCOMING_TYPE -> "Incoming"
        CallLog.Calls.OUTGOING_TYPE -> "Outgoing"
        CallLog.Calls.MISSED_TYPE -> "Missed"
        CallLog.Calls.REJECTED_TYPE -> "Rejected"
        else -> "Call"
    }

    fun formattedDateTime(): String {
        if (dateMillis <= 0L) return ""
        return try {
            SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()).format(Date(dateMillis))
        } catch (_: Exception) {
            relativeTime()
        }
    }

    fun formattedDuration(): String {
        if (durationSec <= 0L) return ""
        val mins = durationSec / 60L
        val secs = durationSec % 60L
        return if (mins > 0L) "\${mins}m \${secs}s" else "\${secs}s"
    }

    fun relativeTime(): String {
        return DateUtils.getRelativeTimeSpanString(
            dateMillis,
            System.currentTimeMillis(),
            DateUtils.MINUTE_IN_MILLIS,
            DateUtils.FORMAT_ABBREV_RELATIVE
        ).toString()
    }
}

data class Contact(
    val id: Long,
    val name: String,
    val number: String
)

fun loadRecentCalls(context: Context): List<RecentCall> {
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG)
        != PackageManager.PERMISSION_GRANTED
    ) {
        return emptyList()
    }

    val results = mutableListOf<RecentCall>()
    val projection = arrayOf(
        CallLog.Calls._ID,
        CallLog.Calls.CACHED_NAME,
        CallLog.Calls.NUMBER,
        CallLog.Calls.TYPE,
        CallLog.Calls.DATE,
        CallLog.Calls.DURATION
    )

    try {
        context.contentResolver.query(
            CallLog.Calls.CONTENT_URI,
            projection,
            null,
            null,
            "\${CallLog.Calls.DATE} DESC"
        )?.use { cursor ->
            val idIdx = cursor.getColumnIndex(CallLog.Calls._ID)
            val nameIdx = cursor.getColumnIndex(CallLog.Calls.CACHED_NAME)
            val numIdx = cursor.getColumnIndex(CallLog.Calls.NUMBER)
            val typeIdx = cursor.getColumnIndex(CallLog.Calls.TYPE)
            val dateIdx = cursor.getColumnIndex(CallLog.Calls.DATE)
            val durIdx = cursor.getColumnIndex(CallLog.Calls.DURATION)

            while (cursor.moveToNext() && results.size < 300) {
                val id = if (idIdx >= 0) cursor.getLong(idIdx) else results.size.toLong()
                val cachedName = if (nameIdx >= 0) cursor.getString(nameIdx) else null
                val number = if (numIdx >= 0) cursor.getString(numIdx).orEmpty() else ""
                val type = if (typeIdx >= 0) cursor.getInt(typeIdx) else CallLog.Calls.OUTGOING_TYPE
                val date = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L
                val duration = if (durIdx >= 0) cursor.getLong(durIdx) else 0L

                results.add(
                    RecentCall(
                        id = id,
                        name = cachedName,
                        number = number,
                        type = type,
                        dateMillis = date,
                        durationSec = duration
                    )
                )
            }
        }
    } catch (_: SecurityException) {
        return emptyList()
    } catch (_: Exception) {
        return emptyList()
    }

    return results
}

fun loadContacts(context: Context): List<Contact> {
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS)
        != PackageManager.PERMISSION_GRANTED
    ) {
        return emptyList()
    }

    val seenKeys = HashSet<String>()
    val results = mutableListOf<Contact>()
    val projection = arrayOf(
        ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
        ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
        ContactsContract.CommonDataKinds.Phone.NUMBER
    )

    try {
        context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            projection,
            null,
            null,
            null
        )?.use { cursor ->
            val idIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.CONTACT_ID)
            val nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
            val numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)

            while (cursor.moveToNext()) {
                val id = if (idIdx >= 0) cursor.getLong(idIdx) else results.size.toLong()
                val rawName = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty().trim() else ""
                val rawNumber = if (numIdx >= 0) cursor.getString(numIdx).orEmpty().trim() else ""

                if (rawNumber.isBlank()) continue
                val name = rawName.ifBlank { rawNumber }
                val digits = rawNumber.filter { it.isDigit() }
                val dedupeKey = "\${name.lowercase()}|\$digits"

                if (seenKeys.add(dedupeKey)) {
                    results.add(Contact(id = id, name = name, number = rawNumber))
                }
            }
        }
    } catch (_: SecurityException) {
        return emptyList()
    } catch (_: Exception) {
        return emptyList()
    }

    return results.sortedBy { it.name.lowercase() }
}

fun lookupContactName(context: Context, number: String?): String {
    val cleanNumber = number?.trim().orEmpty()
    if (cleanNumber.isBlank()) return "Unknown"

    if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS)
        != PackageManager.PERMISSION_GRANTED
    ) {
        return cleanNumber
    }

    return try {
        val uri = Uri.withAppendedPath(
            ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
            Uri.encode(cleanNumber)
        )
        var foundName: String? = null
        context.contentResolver.query(
            uri,
            arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) {
                foundName = cursor.getString(0)
            }
        }
        if (!foundName.isNullOrBlank()) foundName!! else cleanNumber
    } catch (_: Exception) {
        cleanNumber
    }
}

fun placeCall(context: Context, rawNumber: String) {
    val cleaned = rawNumber.trim()
    if (cleaned.isBlank()) {
        Toast.makeText(context, "Please enter a phone number", Toast.LENGTH_SHORT).show()
        return
    }

    val telecomManager = context.getSystemService(TelecomManager::class.java)
    if (telecomManager == null) {
        Toast.makeText(context, "Calling service is unavailable", Toast.LENGTH_SHORT).show()
        return
    }

    try {
        val uri = Uri.fromParts("tel", cleaned, null)
        telecomManager.placeCall(uri, Bundle())
    } catch (_: SecurityException) {
        Toast.makeText(context, "Call permission is required", Toast.LENGTH_SHORT).show()
    } catch (_: Exception) {
        Toast.makeText(context, "Could not place the call", Toast.LENGTH_SHORT).show()
    }
}

object DtmfPlayer {
    private var generator: ToneGenerator? = null

    private fun getOrCreate(): ToneGenerator? {
        if (generator == null) {
            generator = try {
                ToneGenerator(AudioManager.STREAM_DTMF, 82)
            } catch (_: Exception) {
                null
            }
        }
        return generator
    }

    fun playDigit(digit: String) {
        val tone = when (digit) {
            "0", "+" -> ToneGenerator.TONE_DTMF_0
            "1" -> ToneGenerator.TONE_DTMF_1
            "2" -> ToneGenerator.TONE_DTMF_2
            "3" -> ToneGenerator.TONE_DTMF_3
            "4" -> ToneGenerator.TONE_DTMF_4
            "5" -> ToneGenerator.TONE_DTMF_5
            "6" -> ToneGenerator.TONE_DTMF_6
            "7" -> ToneGenerator.TONE_DTMF_7
            "8" -> ToneGenerator.TONE_DTMF_8
            "9" -> ToneGenerator.TONE_DTMF_9
            "*" -> ToneGenerator.TONE_DTMF_S
            "#" -> ToneGenerator.TONE_DTMF_P
            else -> return
        }
        try {
            getOrCreate()?.startTone(tone, 140)
        } catch (_: Exception) {
            generator = null
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/VoiceCommand.kt',
    content: `package com.pahar.iosdialer

import kotlin.math.max
import kotlin.math.min

sealed class VoiceResult {
    data class Number(val number: String, val spokenText: String) : VoiceResult()
    data class Matches(val contacts: List<Contact>, val spokenText: String) : VoiceResult()
    data class NoMatch(val spokenText: String) : VoiceResult()
}

private val FILLER_WORDS = setOf(
    "call", "karo", "kar", "karna", "kardo", "do", "de", "dena",
    "ko", "phone", "fone", "lagao", "laga", "lagado", "dial",
    "mujhe", "please", "pls", "baat", "bat", "hai", "ka", "ki", "ke",
    "se", "bhai", "ji", "sir", "number", "pe", "par", "mein", "me",
    "to", "a", "the", "my",
    "कॉल", "काल", "करो", "कर", "करना", "करदो", "दो", "दे", "देना",
    "को", "फोन", "फ़ोन", "लगाओ", "लगा", "लगादो", "डायल",
    "मुझे", "प्लीज", "प्लीज़", "बात", "है", "का", "की", "के",
    "से", "भाई", "जी", "सर", "नंबर", "पे", "पर", "में"
)

private val WORD_SPLIT_REGEX = Regex("[\\\\s,.;:!?\\"'()\\\\[\\\\]{}/\\\\\\\\-]+")

private val DEV_INDEPENDENT_VOWELS = mapOf(
    'अ' to "a", 'आ' to "a", 'इ' to "i", 'ई' to "i",
    'उ' to "u", 'ऊ' to "u", 'ऋ' to "ri", 'ए' to "e",
    'ऐ' to "ai", 'ऍ' to "e", 'ओ' to "o", 'औ' to "au", 'ऑ' to "o"
)

private val DEV_MATRAS = mapOf(
    '\\u093E' to "a", '\\u093F' to "i", '\\u0940' to "i", '\\u0941' to "u",
    '\\u0942' to "u", '\\u0943' to "ri", '\\u0945' to "e", '\\u0947' to "e",
    '\\u0948' to "ai", '\\u0949' to "o", '\\u094B' to "o", '\\u094C' to "au"
)

private val DEV_CONSONANTS = mapOf(
    'क' to "k", 'ख' to "kh", 'ग' to "g", 'घ' to "gh", 'ङ' to "n",
    'च' to "ch", 'छ' to "chh", 'ज' to "j", 'झ' to "jh", 'ञ' to "n",
    'ट' to "t", 'ठ' to "th", 'ड' to "d", 'ढ' to "dh", 'ण' to "n",
    'त' to "t", 'थ' to "th", 'द' to "d", 'ध' to "dh", 'न' to "n",
    'प' to "p", 'फ' to "ph", 'ब' to "b", 'भ' to "bh", 'म' to "m",
    'य' to "y", 'र' to "r", 'ल' to "l", 'ळ' to "l", 'व' to "v",
    'श' to "sh", 'ष' to "sh", 'स' to "s", 'ह' to "h"
)

private val DEV_NUKTA_CONSONANTS = mapOf(
    'क' to "k", 'ख' to "kh", 'ग' to "g", 'ज' to "z", 'ड' to "r", 'ढ' to "rh", 'फ' to "f"
)

private const val DEV_VIRAMA = '\\u094D'
private const val DEV_NUKTA = '\\u093C'

fun parseVoiceCommand(alternatives: List<String>, contacts: List<Contact>): VoiceResult {
    val cleanAlts = alternatives.map { it.trim() }.filter { it.isNotEmpty() }
    val primarySpoken = cleanAlts.firstOrNull().orEmpty()
    if (cleanAlts.isEmpty()) return VoiceResult.NoMatch("")

    for (alt in cleanAlts) {
        val number = extractPhoneNumber(alt)
        if (number != null) return VoiceResult.Number(number = number, spokenText = alt)
    }

    val candidateQueries = cleanAlts.mapNotNull { alt ->
        val keptTokens = alt
            .split(WORD_SPLIT_REGEX)
            .map { it.trim() }
            .filter { it.isNotEmpty() && it.lowercase() !in FILLER_WORDS }
        if (keptTokens.isEmpty()) null
        else keptTokens.map { transliterateWordToLatin(it) }.filter { it.isNotEmpty() }
    }.filter { it.isNotEmpty() }

    if (candidateQueries.isEmpty() || contacts.isEmpty()) {
        return VoiceResult.NoMatch(primarySpoken)
    }

    val scoredContacts = mutableListOf<Pair<Contact, Double>>()
    for (contact in contacts) {
        val contactTokens = contact.name
            .split(WORD_SPLIT_REGEX)
            .map { transliterateWordToLatin(it) }
            .filter { it.isNotEmpty() }
        if (contactTokens.isEmpty()) continue
        val contactFull = contactTokens.joinToString(" ")

        var bestForContact = Double.MAX_VALUE
        for (queryTokens in candidateQueries) {
            val score = scoreQueryAgainstContact(queryTokens, contactTokens, contactFull)
            if (score < bestForContact) bestForContact = score
        }

        if (bestForContact <= 0.34) {
            scoredContacts.add(contact to bestForContact)
        }
    }

    if (scoredContacts.isEmpty()) return VoiceResult.NoMatch(primarySpoken)

    scoredContacts.sortWith(compareBy<Pair<Contact, Double>> { it.second }.thenBy { it.first.name.lowercase() })
    val bestScore = scoredContacts.first().second
    val topMatches = scoredContacts
        .filter { it.second <= bestScore + 0.15 }
        .take(5)
        .map { it.first }

    return VoiceResult.Matches(contacts = topMatches, spokenText = primarySpoken)
}

private fun extractPhoneNumber(text: String): String? {
    val digitsBuilder = StringBuilder()
    var hasLeadingPlus = false
    for (i in text.indices) {
        val ch = text[i]
        if (ch == '+' && digitsBuilder.isEmpty()) {
            hasLeadingPlus = true
        } else if (Character.isDigit(ch)) {
            val numericValue = Character.getNumericValue(ch)
            if (numericValue in 0..9) digitsBuilder.append(numericValue)
        }
    }
    return if (digitsBuilder.length >= 5) {
        if (hasLeadingPlus) "+\$digitsBuilder" else digitsBuilder.toString()
    } else null
}

private fun scoreQueryAgainstContact(
    queryTokens: List<String>,
    contactTokens: List<String>,
    contactFull: String
): Double {
    if (queryTokens.size == 1) {
        val q = queryTokens.first()
        var best = Double.MAX_VALUE
        for (token in contactTokens) {
            val s = scoreSingleToken(q, token)
            if (s < best) best = s
        }
        return best
    }

    val queryFull = queryTokens.joinToString(" ")
    val fullScore = scoreSingleToken(queryFull, contactFull)
    var sumBest = 0.0
    for (q in queryTokens) {
        var bestForToken = Double.MAX_VALUE
        for (c in contactTokens) {
            val s = scoreSingleToken(q, c)
            if (s < bestForToken) bestForToken = s
        }
        sumBest += bestForToken
    }
    return min(fullScore, sumBest / queryTokens.size)
}

private fun scoreSingleToken(query: String, target: String): Double {
    if (query.isEmpty() || target.isEmpty()) return 1.0
    if (query == target) return 0.0
    if ((query.length >= 3 && target.contains(query)) ||
        (target.length >= 3 && query.contains(target))
    ) return 0.0

    val latinScore = normalizedLevenshtein(query, target)
    val qSkel = consonantSkeleton(query)
    val tSkel = consonantSkeleton(target)
    val skelScore = if (qSkel.isNotEmpty() && tSkel.isNotEmpty()) {
        normalizedLevenshtein(qSkel, tSkel) + 0.2
    } else 1.0
    return min(latinScore, skelScore)
}

private fun consonantSkeleton(latin: String): String {
    val sb = StringBuilder()
    for (ch in latin) {
        if (ch in 'a'..'z' && ch != 'a' && ch != 'e' && ch != 'i' && ch != 'o' && ch != 'u' && ch != 'h' && ch != 'y') {
            sb.append(ch)
        }
    }
    return sb.toString()
}

private fun normalizedLevenshtein(a: String, b: String): Double {
    val maxLen = max(a.length, b.length)
    if (maxLen == 0) return 0.0
    val prev = IntArray(b.length + 1) { it }
    val curr = IntArray(b.length + 1)
    for (i in 1..a.length) {
        curr[0] = i
        for (j in 1..b.length) {
            val cost = if (a[i - 1] == b[j - 1]) 0 else 1
            curr[j] = min(min(curr[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost)
        }
        for (j in 0..b.length) prev[j] = curr[j]
    }
    return prev[b.length].toDouble() / maxLen.toDouble()
}

private fun transliterateWordToLatin(word: String): String {
    val sb = StringBuilder()
    val len = word.length
    var i = 0
    while (i < len) {
        val ch = word[i]
        if (ch in 'a'..'z' || ch in 'A'..'Z' || ch in '0'..'9') {
            sb.append(ch.lowercaseChar()); i++; continue
        }
        val indVowel = DEV_INDEPENDENT_VOWELS[ch]
        if (indVowel != null) { sb.append(indVowel); i++; continue }
        if (ch == '\\u0902' || ch == '\\u0901') { sb.append('n'); i++; continue }
        if (ch == '\\u0903') { sb.append('h'); i++; continue }

        val baseConsonant = DEV_CONSONANTS[ch]
        if (baseConsonant != null) {
            var nextIdx = i + 1
            var consonantText = baseConsonant
            if (nextIdx < len && word[nextIdx] == DEV_NUKTA) {
                consonantText = DEV_NUKTA_CONSONANTS[ch] ?: baseConsonant
                nextIdx++
            }
            sb.append(consonantText)
            if (nextIdx < len) {
                val nextChar = word[nextIdx]
                when {
                    nextChar == DEV_VIRAMA -> i = nextIdx + 1
                    DEV_MATRAS.containsKey(nextChar) -> { sb.append(DEV_MATRAS[nextChar]); i = nextIdx + 1 }
                    else -> {
                        if (nextChar in '\\u0900'..'\\u097F') sb.append('a')
                        i = nextIdx
                    }
                }
            } else {
                i = nextIdx
            }
            continue
        }
        val standaloneMatra = DEV_MATRAS[ch]
        if (standaloneMatra != null) sb.append(standaloneMatra)
        i++
    }
    return sb.toString()
}

private val COMMON_HINDI_TO_ENGLISH = mapOf(
    "कॉल" to "call", "काल" to "call", "फोन" to "phone", "फ़ोन" to "phone",
    "डायल" to "dial", "करो" to "karo", "कर" to "kar", "करदो" to "kardo",
    "लगाओ" to "lagao", "लगा" to "laga", "को" to "ko", "मुझे" to "mujhe",
    "नंबर" to "number", "हाँ" to "haan", "हां" to "haan", "हा" to "haa",
    "नहीं" to "nahi", "ना" to "naa", "जी" to "ji", "कैंसल" to "cancel",
    "एक" to "ek", "दो" to "do", "तीन" to "teen", "चार" to "char", "पांच" to "paanch", "पाँच" to "paanch",
    "पहला" to "pehla", "दूसरा" to "doosra", "तीसरा" to "teesra", "चौथा" to "chautha", "पांचवा" to "panchwa",
    "भाई" to "bhai", "पापा" to "papa", "मम्मी" to "mummy"
)

fun toEnglishScript(text: String): String {
    val trimmed = text.trim()
    if (trimmed.isEmpty()) return ""

    val converted = trimmed.split(Regex("\\\\s+")).mapNotNull { rawWord ->
        val mapped = COMMON_HINDI_TO_ENGLISH[rawWord]
        if (mapped != null) return@mapNotNull mapped

        val digitSb = StringBuilder()
        var allDigits = true
        for (i in rawWord.indices) {
            val ch = rawWord[i]
            if (ch == '+' && i == 0) {
                digitSb.append('+')
                continue
            }
            if (Character.isDigit(ch)) {
                val v = Character.getNumericValue(ch)
                if (v in 0..9) digitSb.append(v) else { allDigits = false; break }
            } else {
                allDigits = false
                break
            }
        }
        if (allDigits && digitSb.isNotEmpty()) return@mapNotNull digitSb.toString()

        if (rawWord.all { it.code in 0x20..0x7E }) {
            return@mapNotNull rawWord
        }

        val latin = transliterateWordToLatin(rawWord)
        if (latin.isEmpty()) null else latin.replaceFirstChar { it.uppercaseChar() }
    }

    val joined = converted.joinToString(" ")
    return if (joined.isEmpty()) "" else joined.replaceFirstChar { it.uppercaseChar() }
}

sealed class VoiceConfirmOutcome {
    data class Call(
        val number: String,
        val name: String?,
        val matchedIndex: Int,
        val heardEnglish: String
    ) : VoiceConfirmOutcome()
    data class Cancel(val heardEnglish: String) : VoiceConfirmOutcome()
    data class Unclear(val heardEnglish: String) : VoiceConfirmOutcome()
}

private val YES_WORDS = setOf(
    "yes", "yeah", "yep", "haan", "han", "ha", "haa", "ji", "ok", "okay",
    "karo", "kardo", "call", "lagao", "laga", "confirm", "sure", "bilkul", "thik", "theek",
    "हाँ", "हां", "हा", "जी", "करो", "करदो", "लगाओ", "कॉल", "ठीक"
)

private val NO_WORDS = setOf(
    "no", "nope", "na", "naa", "nahi", "nahin", "cancel", "mat", "stop", "band", "ruko",
    "नहीं", "ना", "मत", "कैंसल", "रुक", "बंद"
)

private val CHOICE_WORD_GROUPS = listOf(
    0 to setOf("1", "one", "first", "1st", "ek", "pehla", "pahla", "pehli", "pehle", "१", "एक", "पहला", "पहली"),
    1 to setOf("2", "two", "second", "2nd", "do", "dusra", "doosra", "dusri", "doosri", "२", "दो", "दूसरा", "दूसरी"),
    2 to setOf("3", "three", "third", "3rd", "teen", "tisra", "teesra", "tisri", "teesri", "३", "तीन", "तीसरा", "तीसरी"),
    3 to setOf("4", "four", "fourth", "4th", "char", "chaar", "chautha", "chauthi", "४", "चार", "चौथा", "चौथी"),
    4 to setOf("5", "five", "fifth", "5th", "paanch", "panch", "panchwa", "panchva", "५", "पांच", "पाँच", "पांचवा")
)

private val LAST_WORDS = setOf("last", "aakhiri", "akhiri", "aakhri", "akhri", "आखिरी", "लास्ट")

private data class RankedContactMatch(
    val contact: Contact,
    val index: Int,
    val score: Double,
    val fullDist: Double
)

private fun pickBestContactByName(cleanAlts: List<String>, candidates: List<Contact>): Pair<Contact, Int>? {
    val queries = cleanAlts.mapNotNull { alt ->
        val tokens = alt.split(WORD_SPLIT_REGEX)
            .map { it.trim() }
            .filter { it.isNotEmpty() && it.lowercase() !in FILLER_WORDS }
            .map { transliterateWordToLatin(it) }
            .filter { it.isNotEmpty() }
        if (tokens.isEmpty()) null else tokens
    }
    if (queries.isEmpty()) return null

    val ranked = candidates.mapIndexedNotNull { idx, contact ->
        val cTokens = contact.name
            .split(WORD_SPLIT_REGEX)
            .map { transliterateWordToLatin(it) }
            .filter { it.isNotEmpty() }
        if (cTokens.isEmpty()) return@mapIndexedNotNull null
        val cFull = cTokens.joinToString(" ")
        var best = Double.MAX_VALUE
        var bestFullDist = Double.MAX_VALUE
        for (q in queries) {
            val s = scoreQueryAgainstContact(q, cTokens, cFull)
            if (s < best) best = s
            val fd = normalizedLevenshtein(q.joinToString(" "), cFull)
            if (fd < bestFullDist) bestFullDist = fd
        }
        if (best <= 0.34) {
            RankedContactMatch(contact, idx, best, bestFullDist)
        } else null
    }.sortedWith(compareBy<RankedContactMatch> { it.score }.thenBy { it.fullDist })

    if (ranked.isEmpty()) return null
    if (ranked.size == 1) return ranked[0].contact to ranked[0].index
    val first = ranked[0]
    val second = ranked[1]
    return if (first.score + 0.08 < second.score || first.fullDist + 0.12 < second.fullDist) {
        first.contact to first.index
    } else null
}

fun hasExplicitBargeInCue(alternatives: List<String>): Boolean {
    val tokens = alternatives.flatMap { alt ->
        alt.split(WORD_SPLIT_REGEX).map { it.trim().lowercase() }.filter { it.isNotEmpty() }
    }
    val latinTokens = tokens.map { transliterateWordToLatin(it) }
    fun matchesCue(t: String): Boolean =
        t in YES_WORDS || t in NO_WORDS || t in LAST_WORDS || CHOICE_WORD_GROUPS.any { t in it.second }
    return tokens.any(::matchesCue) || latinTokens.any(::matchesCue)
}

fun formatNumberForSpeech(rawNumber: String): String {
    val cleaned = rawNumber.trim()
    val hasPlus = cleaned.startsWith("+")
    val digits = cleaned.filter { it.isDigit() }
    if (digits.isEmpty()) return cleaned
    val groups = mutableListOf<String>()
    if (digits.length == 10) {
        groups.add(digits.substring(0, 4).toCharArray().joinToString(" "))
        groups.add(digits.substring(4, 7).toCharArray().joinToString(" "))
        groups.add(digits.substring(7).toCharArray().joinToString(" "))
    } else if (digits.length == 12 && digits.startsWith("91")) {
        groups.add("9 1")
        groups.add(digits.substring(2, 6).toCharArray().joinToString(" "))
        groups.add(digits.substring(6, 9).toCharArray().joinToString(" "))
        groups.add(digits.substring(9).toCharArray().joinToString(" "))
    } else {
        var i = 0
        while (i < digits.length) {
            val end = (i + 3).coerceAtMost(digits.length)
            groups.add(digits.substring(i, end).toCharArray().joinToString(" "))
            i = end
        }
    }
    return (if (hasPlus) "plus " else "") + groups.joinToString(", ")
}

private val CLIPBOARD_PHONE_REGEX = Regex("\\\\+?\\\\d[\\\\d\\\\s\\\\-().]{5,20}\\\\d")

fun extractClipboardPhoneNumber(raw: String): String? {
    val text = raw.trim()
    if (text.isEmpty() || text.length > 160) return null
    for (match in CLIPBOARD_PHONE_REGEX.findAll(text)) {
        val candidate = match.value.trim()
        val hasPlus = candidate.startsWith("+")
        val digits = candidate.filter { it.isDigit() }
        if (digits.length in 6..15) {
            return if (hasPlus) "+\$digits" else digits
        }
    }
    return null
}

fun isLikelyTtsPromptEcho(
    alternatives: List<String>,
    pending: VoiceResult,
    activeSpokenIndex: Int,
    activeChunkAgeMs: Long,
    matchedIndex: Int
): Boolean {
    val lowerCombined = alternatives.joinToString(" ").lowercase()
    if (lowerCombined.contains("who would you like") ||
        lowerCombined.contains("would you like to call") ||
        lowerCombined.contains("would you like me to call") ||
        lowerCombined.contains("should i call") ||
        lowerCombined.contains("should i dial") ||
        lowerCombined.contains("i found") ||
        lowerCombined.contains("kisko call karna") ||
        lowerCombined.contains("call this number")
    ) {
        return true
    }

    // Explicit intent words (yes/haan/call/1/2/cancel) are never spoken in name chunks -> allow instant barge-in
    if (hasExplicitBargeInCue(alternatives)) {
        return false
    }

    // Guard against TTS bleeding the exact contact name currently being pronounced
    if (activeSpokenIndex >= 0 && matchedIndex == activeSpokenIndex && activeChunkAgeMs < 1600L) {
        return true
    }

    // Ignore concatenated multi-name bleed from speaker output
    if (pending is VoiceResult.Matches && pending.contacts.size > 1) {
        val primaryLatin = alternatives.firstOrNull().orEmpty()
            .split(WORD_SPLIT_REGEX)
            .map { transliterateWordToLatin(it) }
            .filter { it.isNotEmpty() }
            .joinToString(" ")
        if (primaryLatin.isNotEmpty()) {
            var fullHits = 0
            for (c in pending.contacts) {
                val cLatin = c.name
                    .split(WORD_SPLIT_REGEX)
                    .map { transliterateWordToLatin(it) }
                    .filter { it.isNotEmpty() }
                    .joinToString(" ")
                if (cLatin.length >= 3 && primaryLatin.contains(cLatin)) {
                    fullHits++
                }
            }
            if (fullHits >= 2) return true
        }
    }

    return false
}

fun parseVoiceConfirmation(alternatives: List<String>, pending: VoiceResult): VoiceConfirmOutcome {
    val cleanAlts = alternatives.map { it.trim() }.filter { it.isNotEmpty() }
    val heardEnglish = toEnglishScript(cleanAlts.firstOrNull().orEmpty())
    if (cleanAlts.isEmpty()) return VoiceConfirmOutcome.Unclear("")

    val allTokens = cleanAlts.flatMap { alt ->
        alt.split(WORD_SPLIT_REGEX).map { it.trim().lowercase() }.filter { it.isNotEmpty() }
    }
    val latinTokens = allTokens.map { transliterateWordToLatin(it) }

    if (allTokens.any { it in NO_WORDS } || latinTokens.any { it in NO_WORDS }) {
        return VoiceConfirmOutcome.Cancel(heardEnglish)
    }

    val firstWords = CHOICE_WORD_GROUPS.first().second
    when (pending) {
        is VoiceResult.Number -> {
            if (allTokens.any { it in YES_WORDS || it in firstWords } || latinTokens.any { it in YES_WORDS || it in firstWords }) {
                return VoiceConfirmOutcome.Call(pending.number, null, 0, heardEnglish)
            }
        }
        is VoiceResult.Matches -> {
            if (pending.contacts.size == 1) {
                val only = pending.contacts.first()
                if (allTokens.any { it in YES_WORDS || it in firstWords } || latinTokens.any { it in YES_WORDS || it in firstWords }) {
                    return VoiceConfirmOutcome.Call(only.number, only.name, 0, heardEnglish)
                }
                if (pickBestContactByName(cleanAlts, listOf(only)) != null) {
                    return VoiceConfirmOutcome.Call(only.number, only.name, 0, heardEnglish)
                }
            } else if (pending.contacts.size > 1) {
                for ((idx, words) in CHOICE_WORD_GROUPS) {
                    if (idx < pending.contacts.size &&
                        (allTokens.any { it in words } || latinTokens.any { it in words })
                    ) {
                        val chosen = pending.contacts[idx]
                        return VoiceConfirmOutcome.Call(chosen.number, chosen.name, idx, heardEnglish)
                    }
                }
                if (allTokens.any { it in LAST_WORDS } || latinTokens.any { it in LAST_WORDS }) {
                    val lastIdx = pending.contacts.lastIndex
                    val chosen = pending.contacts[lastIdx]
                    return VoiceConfirmOutcome.Call(chosen.number, chosen.name, lastIdx, heardEnglish)
                }
                val chosen = pickBestContactByName(cleanAlts, pending.contacts)
                if (chosen != null) {
                    return VoiceConfirmOutcome.Call(chosen.first.number, chosen.first.name, chosen.second, heardEnglish)
                }
            }
        }
        is VoiceResult.NoMatch -> Unit
    }

    return VoiceConfirmOutcome.Unclear(heardEnglish)
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/CallService.kt',
    content: `package com.pahar.iosdialer

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.app.Service
import android.content.BroadcastReceiver
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.MediaStore
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService
import android.telecom.VideoProfile
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.random.Random

const val CALL_RECORD_FOLDER_NAME = "i-dialer record"
private const val PREF_AUTO_CALL_RECORD = "auto_call_record"

data class CallRecordingFile(
    val id: String,
    val name: String,
    val number: String,
    val dateMillis: Long,
    val sizeBytes: Long,
    val uri: Uri? = null,
    val file: File? = null
)

fun getCallRecordingsDisplayPath(): String =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        "Recordings / \$CALL_RECORD_FOLDER_NAME"
    } else {
        "Music / \$CALL_RECORD_FOLDER_NAME"
    }

fun getCallRecordingsDir(context: Context): File {
    val base = context.getExternalFilesDir(Environment.DIRECTORY_MUSIC) ?: context.filesDir
    val dir = File(base, CALL_RECORD_FOLDER_NAME)
    if (!dir.exists()) {
        try { dir.mkdirs() } catch (_: Exception) {}
    }
    return dir
}

private fun getTempRecordingsDir(context: Context): File {
    val dir = File(context.cacheDir, "idialer_rec_tmp")
    if (!dir.exists()) {
        try { dir.mkdirs() } catch (_: Exception) {}
    }
    return dir
}

private fun parseRecordingNumber(fileName: String): String {
    val rawBase = fileName.substringBeforeLast(".").removePrefix("call_")
    val numPart = rawBase.substringBeforeLast("_").substringBeforeLast("_")
        .ifBlank { "Call" }
        .replace("_", "+")
    return if (numPart == "unknown") "Unknown Caller" else numPart
}

private fun publishRecordingToPublicFolder(context: Context, tempFile: File, displayName: String): Boolean {
    if (!tempFile.exists() || tempFile.length() < 128L) {
        try { tempFile.delete() } catch (_: Exception) {}
        return false
    }

    val relativeBase = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Environment.DIRECTORY_RECORDINGS
    } else {
        Environment.DIRECTORY_MUSIC
    }
    val relativePath = "\$relativeBase/\$CALL_RECORD_FOLDER_NAME"

    var insertedUri: Uri? = null
    try {
        val resolver = context.contentResolver
        val mimeType = if (displayName.endsWith(".wav", ignoreCase = true)) "audio/wav" else "audio/mp4"
        val values = ContentValues().apply {
            put(MediaStore.Audio.Media.DISPLAY_NAME, displayName)
            put(MediaStore.Audio.Media.MIME_TYPE, mimeType)
            put(MediaStore.Audio.Media.RELATIVE_PATH, relativePath)
            put(MediaStore.Audio.Media.IS_PENDING, 1)
        }
        val collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        insertedUri = resolver.insert(collection, values)
        if (insertedUri != null) {
            resolver.openOutputStream(insertedUri)?.use { out ->
                FileInputStream(tempFile).use { input ->
                    input.copyTo(out)
                }
            } ?: throw IllegalStateException("Cannot open MediaStore output stream")

            val doneValues = ContentValues().apply {
                put(MediaStore.Audio.Media.IS_PENDING, 0)
            }
            resolver.update(insertedUri, doneValues, null, null)
            try { tempFile.delete() } catch (_: Exception) {}
            return true
        }
    } catch (_: Throwable) {
        if (insertedUri != null) {
            try { context.contentResolver.delete(insertedUri, null, null) } catch (_: Exception) {}
        }
    }

    // Fallback to app-external "i-dialer record" directory if MediaStore fails
    return try {
        val fallbackFile = File(getCallRecordingsDir(context), displayName)
        tempFile.copyTo(fallbackFile, overwrite = true)
        try { tempFile.delete() } catch (_: Exception) {}
        true
    } catch (_: Throwable) {
        try { tempFile.delete() } catch (_: Exception) {}
        false
    }
}

fun listSavedRecordings(context: Context): List<CallRecordingFile> {
    val result = mutableListOf<CallRecordingFile>()
    val seenNames = HashSet<String>()

    // 1. Query public MediaStore entries inside "i-dialer record" folder
    try {
        val collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.DATE_MODIFIED,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.RELATIVE_PATH
        )
        val selection = "\${MediaStore.Audio.Media.RELATIVE_PATH} LIKE ?"
        val selectionArgs = arrayOf("%\$CALL_RECORD_FOLDER_NAME%")
        val sortOrder = "\${MediaStore.Audio.Media.DATE_MODIFIED} DESC"
        context.contentResolver.query(collection, projection, selection, selectionArgs, sortOrder)?.use { cursor ->
            val idIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val nameIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
            val modIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_MODIFIED)
            val sizeIdx = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
            while (cursor.moveToNext()) {
                val id = cursor.getLong(idIdx)
                val name = cursor.getString(nameIdx).orEmpty()
                val size = cursor.getLong(sizeIdx)
                if (name.isBlank() || (!name.endsWith(".wav", ignoreCase = true) && !name.endsWith(".m4a", ignoreCase = true)) || size <= 0L) continue
                val dateMillis = cursor.getLong(modIdx) * 1000L
                val uri = ContentUris.withAppendedId(collection, id)
                seenNames.add(name)
                result.add(
                    CallRecordingFile(
                        id = uri.toString(),
                        name = name,
                        number = parseRecordingNumber(name),
                        dateMillis = if (dateMillis > 0L) dateMillis else System.currentTimeMillis(),
                        sizeBytes = size,
                        uri = uri,
                        file = null
                    )
                )
            }
        }
    } catch (_: Throwable) {}

    // 2. Also include any fallback files inside app-external "i-dialer record" folder
    val dirsToScan = listOf(
        getCallRecordingsDir(context),
        File(context.getExternalFilesDir(Environment.DIRECTORY_MUSIC) ?: context.filesDir, "CallRecordings")
    )
    for (dir in dirsToScan) {
        val files = try { dir.listFiles() } catch (_: Exception) { null } ?: continue
        for (f in files) {
            if (!f.isFile || (!f.name.endsWith(".wav", ignoreCase = true) && !f.name.endsWith(".m4a", ignoreCase = true)) || f.length() <= 0L) continue
            if (!seenNames.add(f.name)) continue
            result.add(
                CallRecordingFile(
                    id = f.absolutePath,
                    name = f.name,
                    number = parseRecordingNumber(f.name),
                    dateMillis = f.lastModified(),
                    sizeBytes = f.length(),
                    uri = null,
                    file = f
                )
            )
        }
    }

    return result.sortedByDescending { it.dateMillis }
}

fun deleteCallRecordingEntry(context: Context, entry: CallRecordingFile) {
    try {
        if (entry.uri != null) {
            context.contentResolver.delete(entry.uri, null, null)
        }
        if (entry.file != null && entry.file.exists()) {
            entry.file.delete()
        }
    } catch (_: Throwable) {}
}

private const val CHANNEL_ONGOING_CALL = "idialer_ongoing_call"
private const val CHANNEL_INCOMING_CALL = "idialer_incoming_call"
private const val CALL_NOTIFICATION_ID = 4101

const val ACTION_CALL_HANGUP = "com.pahar.iosdialer.ACTION_CALL_HANGUP"
const val ACTION_CALL_ANSWER = "com.pahar.iosdialer.ACTION_CALL_ANSWER"
const val ACTION_CALL_DECLINE = "com.pahar.iosdialer.ACTION_CALL_DECLINE"

class CallNotificationActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        when (intent?.action) {
            ACTION_CALL_HANGUP -> CallHolder.disconnectCall()
            ACTION_CALL_ANSWER -> {
                CallHolder.answerCall()
                val openIntent = Intent(context, InCallActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                try { context.startActivity(openIntent) } catch (_: Exception) {}
            }
            ACTION_CALL_DECLINE -> CallHolder.rejectCall()
        }
    }
}

object CallHolder {
    var calls by mutableStateOf<List<Call>>(emptyList())
        private set
    var stateTick by mutableIntStateOf(0)
        private set
    var isMuted by mutableStateOf(false)
        private set
    var isSpeakerOn by mutableStateOf(false)
        private set
    var audioRoute by mutableIntStateOf(CallAudioState.ROUTE_EARPIECE)
        private set
    var callPosterThemeIndex by mutableIntStateOf(0)
        private set
    var isRecording by mutableStateOf(false)
        private set
    var recordingLabel by mutableStateOf("REC")
        private set
    var recordingError by mutableStateOf<String?>(null)
        private set
    var recordingsTick by mutableIntStateOf(0)
        private set

    private class RecordingJob(
        val sessionId: Int,
        val call: Call,
        val context: Context,
        val outFile: File,
        val displayName: String
    ) {
        @Volatile var stopRequested = false
        @Volatile var publishOnStop = true
        @Volatile var speakerRestartRequested = false
    }

    private var serviceRef: CallService? = null
    private val connectTimes = mutableMapOf<Call, Long>()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var activeRecordingJob: RecordingJob? = null
    private var activeRecordingCall: Call? = null
    private var manualStopForCall: Call? = null
    private var recordingSessionId = 0

    private val callCallback = object : Call.Callback() {
        override fun onStateChanged(call: Call, state: Int) {
            if (state == Call.STATE_ACTIVE && !connectTimes.containsKey(call)) {
                val t = call.details?.connectTimeMillis ?: 0L
                connectTimes[call] = if (t > 0L) t else System.currentTimeMillis()
            }
            if (state == Call.STATE_ACTIVE) {
                serviceRef?.let { svc -> maybeStartAutoRecording(svc, call) }
            } else if (state == Call.STATE_DISCONNECTED && activeRecordingCall == call) {
                stopRecording()
            }
            stateTick++
            serviceRef?.syncProximityAndNotification()
        }

        override fun onDetailsChanged(call: Call, details: Call.Details) {
            stateTick++
            serviceRef?.syncProximityAndNotification()
        }

        override fun onParentChanged(call: Call, parent: Call?) {
            stateTick++
            serviceRef?.syncProximityAndNotification()
        }

        override fun onChildrenChanged(call: Call, children: List<Call>) {
            stateTick++
            serviceRef?.syncProximityAndNotification()
        }

        override fun onConferenceableCallsChanged(call: Call, conferenceableCalls: List<Call>) {
            stateTick++
        }
    }

    val topLevelCalls: List<Call>
        get() = calls.filter { it.parent == null }

    val ringingCall: Call?
        get() = topLevelCalls.firstOrNull { readCallState(it) == Call.STATE_RINGING }

    val primaryCall: Call?
        get() {
            val top = topLevelCalls
            return top.firstOrNull {
                val st = readCallState(it)
                st == Call.STATE_ACTIVE || st == Call.STATE_DIALING || st == Call.STATE_CONNECTING || st == Call.STATE_SELECT_PHONE_ACCOUNT
            }
                ?: top.firstOrNull { readCallState(it) == Call.STATE_RINGING }
                ?: top.firstOrNull { readCallState(it) == Call.STATE_HOLDING }
                ?: top.firstOrNull()
        }

    val secondaryCall: Call?
        get() {
            val primary = primaryCall ?: return null
            return topLevelCalls.firstOrNull { it != primary && readCallState(it) != Call.STATE_RINGING }
        }

    fun attachService(service: CallService) { serviceRef = service }
    fun detachService(service: CallService) { if (serviceRef == service) serviceRef = null }

    fun addCall(call: Call, service: CallService) {
        serviceRef = service
        val wasEmpty = calls.isEmpty()
        if (call !in calls) {
            call.registerCallback(callCallback)
            calls = calls + call
        }
        if (wasEmpty) {
            // Har call par naya iPhone-style Contact Poster theme (back-to-back repeat nahi)
            callPosterThemeIndex = (callPosterThemeIndex + 1 + Random.nextInt(7)) % 8
            recordingError = null
            manualStopForCall = null
        }
        val state = readCallState(call)
        if (state == Call.STATE_ACTIVE && !connectTimes.containsKey(call)) {
            val t = call.details?.connectTimeMillis ?: 0L
            connectTimes[call] = if (t > 0L) t else System.currentTimeMillis()
        }
        if (state == Call.STATE_ACTIVE) {
            maybeStartAutoRecording(service, call)
        }
        stateTick++
        service.syncProximityAndNotification()
    }

    fun removeCall(call: Call) {
        try { call.unregisterCallback(callCallback) } catch (_: Exception) {}
        connectTimes.remove(call)
        if (activeRecordingCall == call) {
            stopRecording()
        }
        if (manualStopForCall == call) {
            manualStopForCall = null
        }
        calls = calls.filter { it != call }
        if (calls.isEmpty()) {
            stopRecording()
            manualStopForCall = null
            recordingError = null
            isMuted = false
            isSpeakerOn = false
            audioRoute = CallAudioState.ROUTE_EARPIECE
        }
        stateTick++
        serviceRef?.syncProximityAndNotification()
    }

    fun isAutoRecordEnabled(context: Context): Boolean =
        try {
            context.getSharedPreferences("idialer_prefs", Context.MODE_PRIVATE)
                .getBoolean(PREF_AUTO_CALL_RECORD, false)
        } catch (_: Exception) {
            false
        }

    fun setAutoRecordEnabled(context: Context, enabled: Boolean) {
        try {
            context.getSharedPreferences("idialer_prefs", Context.MODE_PRIVATE)
                .edit()
                .putBoolean(PREF_AUTO_CALL_RECORD, enabled)
                .apply()
        } catch (_: Exception) {}
    }

    private fun hasMicPermission(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun maybeStartAutoRecording(context: Context, call: Call) {
        if (isRecording) return
        if (manualStopForCall == call) return
        if (readCallState(call) != Call.STATE_ACTIVE) return
        if (!isAutoRecordEnabled(context)) return
        if (!hasMicPermission(context)) {
            recordingError = "Allow mic permission"
            return
        }
        startRecording(context, call)
    }

    fun toggleRecording() {
        if (isRecording) {
            manualStopForCall = activeRecordingCall ?: primaryCall
            stopRecording()
            return
        }
        val svc = serviceRef ?: return
        val call = primaryCall ?: return
        if (readCallState(call) != Call.STATE_ACTIVE) return
        if (!hasMicPermission(svc)) {
            recordingError = "Allow mic permission"
            return
        }
        manualStopForCall = null
        startRecording(svc, call)
    }

    @Suppress("DEPRECATION")
    private fun recordingSources(): IntArray = intArrayOf(
        MediaRecorder.AudioSource.VOICE_CALL,
        MediaRecorder.AudioSource.VOICE_COMMUNICATION,
        MediaRecorder.AudioSource.VOICE_RECOGNITION,
        MediaRecorder.AudioSource.CAMCORDER,
        MediaRecorder.AudioSource.MIC
    )

    private fun labelForSourceIndex(index: Int): String =
        if (index == 0) "REC" else "REC (Mic)"

    private fun writeIntLE(buf: ByteArray, offset: Int, value: Int) {
        buf[offset] = (value and 0xFF).toByte()
        buf[offset + 1] = ((value ushr 8) and 0xFF).toByte()
        buf[offset + 2] = ((value ushr 16) and 0xFF).toByte()
        buf[offset + 3] = ((value ushr 24) and 0xFF).toByte()
    }

    private fun writeShortLE(buf: ByteArray, offset: Int, value: Int) {
        buf[offset] = (value and 0xFF).toByte()
        buf[offset + 1] = ((value ushr 8) and 0xFF).toByte()
    }

    private fun buildWavHeader(sampleRate: Int, dataSize: Int): ByteArray {
        val header = ByteArray(44)
        header[0] = 'R'.code.toByte()
        header[1] = 'I'.code.toByte()
        header[2] = 'F'.code.toByte()
        header[3] = 'F'.code.toByte()
        writeIntLE(header, 4, dataSize + 36)
        header[8] = 'W'.code.toByte()
        header[9] = 'A'.code.toByte()
        header[10] = 'V'.code.toByte()
        header[11] = 'E'.code.toByte()
        header[12] = 'f'.code.toByte()
        header[13] = 'm'.code.toByte()
        header[14] = 't'.code.toByte()
        header[15] = ' '.code.toByte()
        writeIntLE(header, 16, 16)
        writeShortLE(header, 20, 1) // PCM
        writeShortLE(header, 22, 1) // Mono
        writeIntLE(header, 24, sampleRate)
        writeIntLE(header, 28, sampleRate * 2) // Byte rate
        writeShortLE(header, 32, 2) // Block align
        writeShortLE(header, 34, 16) // Bits per sample
        header[36] = 'd'.code.toByte()
        header[37] = 'a'.code.toByte()
        header[38] = 't'.code.toByte()
        header[39] = 'a'.code.toByte()
        writeIntLE(header, 40, dataSize)
        return header
    }

    private fun openAudioRecord(source: Int): Pair<AudioRecord, Int>? {
        val rates = intArrayOf(16000, 44100, 8000)
        for (rate in rates) {
            var recorder: AudioRecord? = null
            try {
                val minBuf = AudioRecord.getMinBufferSize(
                    rate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                if (minBuf <= 0) continue
                val bufSize = maxOf(minBuf * 2, rate / 2)
                recorder = AudioRecord(
                    source,
                    rate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    bufSize
                )
                if (recorder.state != AudioRecord.STATE_INITIALIZED) {
                    try { recorder.release() } catch (_: Exception) {}
                    continue
                }
                recorder.startRecording()
                if (recorder.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
                    try { recorder.stop() } catch (_: Exception) {}
                    try { recorder.release() } catch (_: Exception) {}
                    continue
                }
                return Pair(recorder, rate)
            } catch (_: Throwable) {
                try { recorder?.stop() } catch (_: Exception) {}
                try { recorder?.release() } catch (_: Exception) {}
            }
        }
        return null
    }

    private fun runRecordingLoop(job: RecordingJob) {
        // Give Android 11-14 AudioFlinger a moment to register foregroundServiceType=microphone
        try { Thread.sleep(140L) } catch (_: InterruptedException) {}

        val sources = recordingSources()
        var sourceIdx = 0
        var openedAny = false
        var finalSampleRate = 16000
        var finalDataBytes = 0L
        var hasSignal = false
        var triedAllSources = false

        try {
            while (!job.stopRequested) {
                if (sourceIdx >= sources.size) {
                    triedAllSources = true
                    sourceIdx = sources.lastIndex
                }
                val pair = openAudioRecord(sources[sourceIdx])
                if (pair == null) {
                    if (sourceIdx + 1 < sources.size) {
                        sourceIdx++
                        continue
                    }
                    break
                }
                openedAny = true
                val (recorder, sampleRate) = pair
                finalSampleRate = sampleRate
                val lbl = labelForSourceIndex(sourceIdx)
                mainHandler.post {
                    if (activeRecordingJob === job) {
                        recordingLabel = lbl
                    }
                }

                var out: BufferedOutputStream? = null
                var dataBytes = 0L
                var localHasSignal = false
                var switchNextSource = false
                var reopenForSpeaker = false
                val startMs = System.currentTimeMillis()
                val shortBuf = ShortArray(1024)
                val byteBuf = ByteArray(shortBuf.size * 2)

                try {
                    if (job.outFile.exists()) {
                        try { job.outFile.delete() } catch (_: Exception) {}
                    }
                    out = BufferedOutputStream(FileOutputStream(job.outFile))
                    out.write(buildWavHeader(sampleRate, 0))

                    while (!job.stopRequested) {
                        if (job.speakerRestartRequested && !localHasSignal) {
                            job.speakerRestartRequested = false
                            reopenForSpeaker = true
                            break
                        }

                        val readCount = recorder.read(shortBuf, 0, shortBuf.size)
                        if (readCount > 0) {
                            var framePeak = 0
                            for (i in 0 until readCount) {
                                val s = shortBuf[i].toInt()
                                val a = abs(s)
                                if (a > framePeak) framePeak = a
                                byteBuf[i * 2] = (s and 0xFF).toByte()
                                byteBuf[i * 2 + 1] = ((s ushr 8) and 0xFF).toByte()
                            }
                            out.write(byteBuf, 0, readCount * 2)
                            dataBytes += (readCount * 2).toLong()

                            if (framePeak >= 4) {
                                if (!localHasSignal) {
                                    localHasSignal = true
                                    hasSignal = true
                                    mainHandler.post {
                                        if (activeRecordingJob === job) {
                                            recordingError = null
                                        }
                                    }
                                }
                            } else if (!localHasSignal) {
                                val elapsed = System.currentTimeMillis() - startMs
                                if (!triedAllSources && elapsed >= 1600L) {
                                    if (sourceIdx + 1 < sources.size) {
                                        switchNextSource = true
                                        break
                                    } else {
                                        triedAllSources = true
                                        val nextMsg = if (isSpeakerOn) "OS blocked call audio" else "No audio — try Speaker"
                                        mainHandler.post {
                                            if (activeRecordingJob === job && !job.stopRequested && recordingError != nextMsg) {
                                                recordingError = nextMsg
                                            }
                                        }
                                    }
                                } else if (triedAllSources && elapsed >= 1600L) {
                                    val nextMsg = if (isSpeakerOn) "OS blocked call audio" else "No audio — try Speaker"
                                    mainHandler.post {
                                        if (activeRecordingJob === job && !job.stopRequested && recordingError != nextMsg) {
                                            recordingError = nextMsg
                                        }
                                    }
                                }
                            }
                        } else if (readCount < 0) {
                            if (sourceIdx + 1 < sources.size && !localHasSignal) {
                                switchNextSource = true
                            }
                            break
                        }
                    }
                } catch (_: Throwable) {
                    if (sourceIdx + 1 < sources.size && !localHasSignal && !job.stopRequested) {
                        switchNextSource = true
                    }
                } finally {
                    try { out?.flush() } catch (_: Exception) {}
                    try { out?.close() } catch (_: Exception) {}
                    try { recorder.stop() } catch (_: Throwable) {}
                    try { recorder.release() } catch (_: Throwable) {}
                }

                finalDataBytes = dataBytes
                if (localHasSignal || job.stopRequested) {
                    break
                }
                if (reopenForSpeaker) {
                    try { if (job.outFile.exists()) job.outFile.delete() } catch (_: Exception) {}
                    mainHandler.post {
                        if (activeRecordingJob === job) {
                            recordingError = null
                        }
                    }
                    try { Thread.sleep(220L) } catch (_: InterruptedException) {}
                    // Re-probe VOICE_RECOGNITION / CAMCORDER / MIC cleanly on the new Speaker route
                    sourceIdx = minOf(2, sources.lastIndex)
                    triedAllSources = false
                    continue
                }
                if (switchNextSource) {
                    try { if (job.outFile.exists()) job.outFile.delete() } catch (_: Exception) {}
                    sourceIdx++
                    try { Thread.sleep(180L) } catch (_: InterruptedException) {}
                    continue
                }
                break
            }

            if (!openedAny) {
                try { if (job.outFile.exists()) job.outFile.delete() } catch (_: Exception) {}
                mainHandler.post {
                    if (activeRecordingJob === job) {
                        activeRecordingJob = null
                        activeRecordingCall = null
                        isRecording = false
                        recordingLabel = "REC"
                        recordingError = "Recorder blocked on device"
                        serviceRef?.syncProximityAndNotification()
                    }
                }
                return
            }

            if (job.publishOnStop && finalDataBytes >= 1600L && hasSignal && job.outFile.exists()) {
                // Patch final RIFF/WAVE chunk sizes before publishing to "i-dialer record"
                try {
                    RandomAccessFile(job.outFile, "rw").use { raf ->
                        raf.seek(0)
                        raf.write(buildWavHeader(finalSampleRate, finalDataBytes.toInt()))
                    }
                } catch (_: Throwable) {}
                publishRecordingToPublicFolder(job.context, job.outFile, job.displayName)
                mainHandler.post {
                    recordingsTick++
                }
            } else {
                try { if (job.outFile.exists()) job.outFile.delete() } catch (_: Exception) {}
                if (job.publishOnStop && !hasSignal) {
                    mainHandler.post {
                        if (calls.isNotEmpty()) {
                            recordingError = "OS blocked call audio"
                        }
                    }
                }
            }
        } finally {
            mainHandler.post {
                if (activeRecordingJob === job) {
                    activeRecordingJob = null
                    activeRecordingCall = null
                    isRecording = false
                    recordingLabel = "REC"
                    serviceRef?.syncProximityAndNotification()
                }
            }
        }
    }

    private fun startRecording(context: Context, call: Call) {
        stopRecording(publish = false)
        val appCtx = context.applicationContext
        // Upgrade CallService foreground type to include microphone BEFORE starting AudioRecord
        serviceRef?.promoteForegroundForRecording(enableMicType = true)

        val tmpDir = getTempRecordingsDir(appCtx)
        val rawNumber = call.details?.handle?.schemeSpecificPart.orEmpty().trim()
        val safeNumber = rawNumber
            .replace("+", "_")
            .filter { it.isDigit() || it == '_' }
            .take(18)
            .ifBlank { "unknown" }
        val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
        val displayName = "call_\${safeNumber}_\${stamp}.wav"
        val outFile = File(tmpDir, displayName)

        val job = RecordingJob(
            sessionId = ++recordingSessionId,
            call = call,
            context = appCtx,
            outFile = outFile,
            displayName = displayName
        )
        activeRecordingJob = job
        activeRecordingCall = call
        recordingLabel = "REC"
        recordingError = null
        isRecording = true

        Thread({ runRecordingLoop(job) }, "iDialer-AudioRecord-\${job.sessionId}").start()
    }

    fun stopRecording(publish: Boolean = true) {
        val job = activeRecordingJob
        activeRecordingJob = null
        activeRecordingCall = null
        recordingLabel = "REC"
        val wasRecording = isRecording
        isRecording = false
        if (job != null) {
            job.publishOnStop = publish
            job.stopRequested = true
        }
        if (publish && (wasRecording || job != null)) {
            recordingsTick++
            serviceRef?.syncProximityAndNotification()
        }
    }

    fun connectTimeFor(call: Call?): Long {
        if (call == null) return 0L
        return connectTimes[call] ?: call.details?.connectTimeMillis ?: 0L
    }

    fun isConference(call: Call?): Boolean {
        if (call == null) return false
        return try {
            call.details?.hasProperty(Call.Details.PROPERTY_CONFERENCE) == true
        } catch (_: Exception) {
            false
        }
    }

    fun canMergeCalls(): Boolean {
        val primary = primaryCall ?: return false
        val details = primary.details
        if (details != null && details.can(Call.Details.CAPABILITY_MERGE_CONFERENCE)) return true
        if (primary.conferenceableCalls.isNotEmpty()) return true
        return secondaryCall != null
    }

    fun updateAudioState(audioState: CallAudioState?) {
        if (audioState == null) return
        isMuted = audioState.isMuted
        audioRoute = audioState.route
        isSpeakerOn = audioState.route == CallAudioState.ROUTE_SPEAKER
        serviceRef?.syncProximityAndNotification()
    }

    fun toggleMute() {
        val next = !isMuted
        try { serviceRef?.setMuted(next); isMuted = next } catch (_: Exception) {}
    }

    @Suppress("DEPRECATION")
    fun toggleSpeaker() {
        val next = !isSpeakerOn
        val route = if (next) CallAudioState.ROUTE_SPEAKER else CallAudioState.ROUTE_EARPIECE
        try {
            serviceRef?.setAudioRoute(route)
            audioRoute = route
            isSpeakerOn = next
            activeRecordingJob?.speakerRestartRequested = true
            serviceRef?.syncProximityAndNotification()
        } catch (_: Exception) {}
    }

    fun toggleHoldPrimary() {
        val call = primaryCall ?: return
        try {
            if (readCallState(call) == Call.STATE_HOLDING) call.unhold() else call.hold()
        } catch (_: Exception) {}
    }

    fun swapCalls() {
        val primary = primaryCall ?: return
        val secondary = secondaryCall ?: return
        try {
            if (readCallState(secondary) == Call.STATE_HOLDING) {
                secondary.unhold()
            } else {
                primary.hold()
            }
        } catch (_: Exception) {}
    }

    fun mergeConference() {
        val primary = primaryCall ?: return
        try {
            if (primary.details?.can(Call.Details.CAPABILITY_MERGE_CONFERENCE) == true) {
                primary.mergeConference()
                return
            }
            val other = primary.conferenceableCalls.firstOrNull() ?: secondaryCall
            if (other != null) {
                primary.conference(other)
            }
        } catch (_: Exception) {}
    }

    fun playDtmf(digit: Char) {
        val call = primaryCall ?: return
        try {
            call.playDtmfTone(digit)
            mainHandler.postDelayed({
                try { call.stopDtmfTone() } catch (_: Exception) {}
            }, 180L)
        } catch (_: Exception) {}
    }

    fun answerCall(target: Call? = ringingCall ?: primaryCall) {
        try { target?.answer(VideoProfile.STATE_AUDIO_ONLY) } catch (_: Exception) {}
    }

    fun rejectCall(target: Call? = ringingCall ?: primaryCall) {
        try { target?.reject(false, null) } catch (_: Exception) {}
    }

    fun disconnectCall(target: Call? = primaryCall) {
        try { target?.disconnect() } catch (_: Exception) {}
    }

    @Suppress("DEPRECATION")
    fun readCallState(call: Call): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) call.details.state else call.state
}

class CallService : InCallService() {
    private var proximityWakeLock: PowerManager.WakeLock? = null
    private val nameCache = mutableMapOf<String, String>()
    private val pendingLookups = mutableSetOf<String>()
    private val lookupExecutor = Executors.newSingleThreadExecutor()
    private val serviceHandler = Handler(Looper.getMainLooper())

    override fun onCreate() {
        super.onCreate()
        CallHolder.attachService(this)
        ensureNotificationChannels()
    }

    override fun onDestroy() {
        CallHolder.stopRecording()
        releaseProximityWakeLock()
        cancelCallNotification()
        try { lookupExecutor.shutdownNow() } catch (_: Exception) {}
        CallHolder.detachService(this)
        super.onDestroy()
    }

    override fun onCallAdded(call: Call) {
        super.onCallAdded(call)
        CallHolder.addCall(call, this)
        val intent = Intent(this, InCallActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        try { startActivity(intent) } catch (_: Exception) {}
    }

    override fun onCallRemoved(call: Call) {
        super.onCallRemoved(call)
        CallHolder.removeCall(call)
    }

    @Suppress("DEPRECATION")
    override fun onCallAudioStateChanged(audioState: CallAudioState?) {
        super.onCallAudioStateChanged(audioState)
        CallHolder.updateAudioState(audioState)
    }

    fun syncProximityAndNotification() {
        serviceHandler.post {
            updateProximityWakeLock()
            updateCallNotification(includeMicrophoneType = CallHolder.isRecording)
        }
    }

    fun promoteForegroundForRecording(enableMicType: Boolean) {
        try {
            updateCallNotification(includeMicrophoneType = enableMicType)
        } catch (_: Exception) {}
    }

    // Hardware proximity sensor: screen turns off automatically when held near ear during a call
    private fun updateProximityWakeLock() {
        val hasNearEarCall = CallHolder.calls.any { call ->
            val st = CallHolder.readCallState(call)
            st == Call.STATE_ACTIVE ||
                st == Call.STATE_DIALING ||
                st == Call.STATE_CONNECTING ||
                st == Call.STATE_HOLDING
        }
        val usingEarpiece = !CallHolder.isSpeakerOn &&
            CallHolder.audioRoute != CallAudioState.ROUTE_BLUETOOTH &&
            CallHolder.audioRoute != CallAudioState.ROUTE_WIRED_HEADSET

        try {
            if (hasNearEarCall && usingEarpiece) {
                if (proximityWakeLock == null) {
                    val pm = getSystemService(PowerManager::class.java)
                    if (pm != null && pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
                        proximityWakeLock = pm.newWakeLock(
                            PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK,
                            "iDialer:ProximityScreenOff"
                        ).apply {
                            setReferenceCounted(false)
                        }
                    }
                }
                val wl = proximityWakeLock
                if (wl != null && !wl.isHeld) {
                    wl.acquire()
                }
            } else {
                releaseProximityWakeLock()
            }
        } catch (_: Exception) {
        }
    }

    private fun releaseProximityWakeLock() {
        try {
            val wl = proximityWakeLock
            if (wl != null && wl.isHeld) {
                wl.release(PowerManager.RELEASE_FLAG_WAIT_FOR_NO_PROXIMITY)
            }
        } catch (_: Exception) {
        }
    }

    private fun ensureNotificationChannels() {
        val nm = getSystemService(NotificationManager::class.java) ?: return
        val ongoingChannel = NotificationChannel(
            CHANNEL_ONGOING_CALL,
            "Ongoing Calls",
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Live call pill in Origin Island and status bar"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        val incomingChannel = NotificationChannel(
            CHANNEL_INCOMING_CALL,
            "Incoming Calls",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Incoming call alert and controls"
            setSound(null, null)
            enableVibration(false)
            setShowBadge(false)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ongoingChannel)
        nm.createNotificationChannel(incomingChannel)
    }

    private fun cancelCallNotification() {
        try {
            stopForeground(Service.STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
        }
        try {
            getSystemService(NotificationManager::class.java)?.cancel(CALL_NOTIFICATION_ID)
        } catch (_: Exception) {
        }
    }

    // Native CallStyle foreground notification powers Vivo/iQOO Origin Island & Android status-bar call pill
    private fun updateCallNotification(includeMicrophoneType: Boolean = false) {
        val nm = getSystemService(NotificationManager::class.java) ?: return
        val primary = CallHolder.primaryCall
        if (primary == null || CallHolder.calls.isEmpty()) {
            cancelCallNotification()
            return
        }
        // Always run startForeground even if POST_NOTIFICATIONS is denied on Android 13+,
        // so foregroundServiceType="microphone" stays active for call recording.
        val hasNotifPerm = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

        val state = CallHolder.readCallState(primary)
        if (state == Call.STATE_DISCONNECTED) {
            cancelCallNotification()
            return
        }

        val isConference = CallHolder.isConference(primary)
        val rawNumber = primary.details?.handle?.schemeSpecificPart.orEmpty()
        val callerTitle = when {
            isConference -> "Conference Call"
            rawNumber.isBlank() -> "Unknown Caller"
            nameCache.containsKey(rawNumber) -> nameCache[rawNumber] ?: rawNumber
            else -> {
                if (pendingLookups.add(rawNumber)) {
                    lookupExecutor.execute {
                        val resolved = try { lookupContactName(this, rawNumber) } catch (_: Exception) { rawNumber }
                        serviceHandler.post {
                            nameCache[rawNumber] = resolved
                            pendingLookups.remove(rawNumber)
                            updateCallNotification(includeMicrophoneType = CallHolder.isRecording)
                        }
                    }
                }
                rawNumber
            }
        }

        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val openInCallIntent = Intent(this, InCallActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val openInCallPi = PendingIntent.getActivity(this, 100, openInCallIntent, piFlags)
        val hangupPi = PendingIntent.getBroadcast(
            this,
            101,
            Intent(this, CallNotificationActionReceiver::class.java).apply { action = ACTION_CALL_HANGUP },
            piFlags
        )
        val answerPi = PendingIntent.getBroadcast(
            this,
            102,
            Intent(this, CallNotificationActionReceiver::class.java).apply { action = ACTION_CALL_ANSWER },
            piFlags
        )
        val declinePi = PendingIntent.getBroadcast(
            this,
            103,
            Intent(this, CallNotificationActionReceiver::class.java).apply { action = ACTION_CALL_DECLINE },
            piFlags
        )

        val isRinging = state == Call.STATE_RINGING
        val channelId = if (isRinging) CHANNEL_INCOMING_CALL else CHANNEL_ONGOING_CALL
        val subtitle = when (state) {
            Call.STATE_RINGING -> "Incoming call"
            Call.STATE_ACTIVE -> "Tap to return to call"
            Call.STATE_HOLDING -> "On hold"
            else -> "Calling\\u2026"
        }

        val builder = Notification.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.stat_sys_phone_call)
            .setContentTitle(callerTitle)
            .setContentText(subtitle)
            .setCategory(Notification.CATEGORY_CALL)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openInCallPi)

        if (state == Call.STATE_ACTIVE) {
            val connectTime = CallHolder.connectTimeFor(primary)
            if (connectTime > 0L) {
                builder
                    .setWhen(connectTime)
                    .setShowWhen(true)
                    .setUsesChronometer(true)
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val person = Person.Builder()
                .setName(callerTitle)
                .setImportant(true)
                .build()
            if (isRinging) {
                builder
                    .setStyle(Notification.CallStyle.forIncomingCall(person, declinePi, answerPi))
                    .setFullScreenIntent(openInCallPi, true)
                    .setColor(0xFF34C759.toInt())
                    .setColorized(true)
            } else {
                builder
                    .setStyle(Notification.CallStyle.forOngoingCall(person, hangupPi))
                    .setColor(0xFF34C759.toInt())
                    .setColorized(true)
            }
        } else {
            val actionIcon = Icon.createWithResource(this, android.R.drawable.stat_sys_phone_call)
            if (isRinging) {
                builder
                    .setFullScreenIntent(openInCallPi, true)
                    .addAction(Notification.Action.Builder(actionIcon, "Decline", declinePi).build())
                    .addAction(Notification.Action.Builder(actionIcon, "Answer", answerPi).build())
            } else {
                builder
                    .setColor(0xFF34C759.toInt())
                    .addAction(Notification.Action.Builder(actionIcon, "Hang Up", hangupPi).build())
            }
        }

        val notification = builder.build()
        val hasMicPerm = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        val serviceType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && includeMicrophoneType && hasMicPerm) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        } else {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL
        }
        try {
            startForeground(CALL_NOTIFICATION_ID, notification, serviceType)
        } catch (_: Exception) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && includeMicrophoneType && hasMicPerm) {
                    startForeground(CALL_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
                } else {
                    startForeground(CALL_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL)
                }
            } catch (_: Exception) {
                try {
                    startForeground(CALL_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL)
                } catch (_: Exception) {
                    if (hasNotifPerm) {
                        try {
                            nm.notify(CALL_NOTIFICATION_ID, notification)
                        } catch (_: SecurityException) {
                        } catch (_: Exception) {
                        }
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/InCallActivity.kt',
    content: `package com.pahar.iosdialer

import android.app.Activity
import android.os.Bundle
import android.telecom.Call
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

private data class CallPosterTheme(
    val top: Color,
    val mid: Color,
    val bottom: Color,
    val glow: Color
)

private val CALL_POSTER_THEMES = listOf(
    CallPosterTheme(Color(0xFF2C2C2E), Color(0xFF1C1C1E), Color(0xFF000000), Color(0xFF8E8E93)),
    CallPosterTheme(Color(0xFF1B4965), Color(0xFF0F2A43), Color(0xFF06121F), Color(0xFF5FA8D3)),
    CallPosterTheme(Color(0xFF2D2A5E), Color(0xFF1A183B), Color(0xFF090817), Color(0xFF7D76FF)),
    CallPosterTheme(Color(0xFF1D4D3E), Color(0xFF113026), Color(0xFF061410), Color(0xFF34C759)),
    CallPosterTheme(Color(0xFF5C2A4D), Color(0xFF33152B), Color(0xFF12060F), Color(0xFFBF5AF2)),
    CallPosterTheme(Color(0xFF6E3524), Color(0xFF3D1C12), Color(0xFF140906), Color(0xFFFF9F0A)),
    CallPosterTheme(Color(0xFF5E2438), Color(0xFF35121F), Color(0xFF12050A), Color(0xFFFF375F)),
    CallPosterTheme(Color(0xFF1E4D56), Color(0xFF102B31), Color(0xFF051114), Color(0xFF5AC8FA))
)

private fun callerInitials(name: String): String {
    val parts = name.trim().split(" ").filter { part -> part.any { it.isLetter() } }
    return when {
        parts.isEmpty() -> "#"
        parts.size == 1 -> parts[0].first().uppercaseChar().toString()
        else -> "\${parts[0].first().uppercaseChar()}\${parts[1].first().uppercaseChar()}"
    }
}

class InCallActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setShowWhenLocked(true)
        setTurnScreenOn(true)
        setContent { InCallScreen(onFinish = { finish() }) }
    }
}

@Composable
private fun InCallScreen(onFinish: () -> Unit) {
    val context = LocalContext.current
    val tick = CallHolder.stateTick
    val allCalls = CallHolder.calls
    val isMuted = CallHolder.isMuted
    val isSpeakerOn = CallHolder.isSpeakerOn

    LaunchedEffect(allCalls.size, tick) {
        if (CallHolder.calls.isEmpty()) onFinish()
    }

    val primaryCall = remember(allCalls, tick) { CallHolder.primaryCall }
    val secondaryCall = remember(allCalls, tick) { CallHolder.secondaryCall }
    val ringingCall = remember(allCalls, tick) { CallHolder.ringingCall }
    val primaryState = remember(primaryCall, tick) {
        if (primaryCall != null) CallHolder.readCallState(primaryCall) else Call.STATE_DISCONNECTED
    }
    val secondaryState = remember(secondaryCall, tick) {
        if (secondaryCall != null) CallHolder.readCallState(secondaryCall) else Call.STATE_DISCONNECTED
    }
    val isConference = remember(primaryCall, tick) { CallHolder.isConference(primaryCall) }
    val canMerge = remember(allCalls, tick) { CallHolder.canMergeCalls() }
    val connectTimeMillis = remember(primaryCall, tick) { CallHolder.connectTimeFor(primaryCall) }

    var showDtmfKeypad by remember { mutableStateOf(false) }
    var dtmfTyped by remember { mutableStateOf("") }
    var showAddCallOverlay by remember { mutableStateOf(false) }
    var addCallTab by remember { mutableIntStateOf(0) } // 0 = Contacts, 1 = Keypad

    val rawNumber = primaryCall?.details?.handle?.schemeSpecificPart.orEmpty()
    var displayName by remember(rawNumber) { mutableStateOf(rawNumber.ifBlank { "Unknown" }) }
    LaunchedEffect(rawNumber) {
        if (rawNumber.isNotBlank()) {
            displayName = withContext(Dispatchers.IO) { lookupContactName(context, rawNumber) }
        }
    }

    val secondaryNumber = secondaryCall?.details?.handle?.schemeSpecificPart.orEmpty()
    var secondaryName by remember(secondaryNumber) { mutableStateOf(secondaryNumber.ifBlank { "On Hold" }) }
    LaunchedEffect(secondaryNumber) {
        if (secondaryNumber.isNotBlank()) {
            secondaryName = withContext(Dispatchers.IO) { lookupContactName(context, secondaryNumber) }
        }
    }

    val ringingNumber = ringingCall?.details?.handle?.schemeSpecificPart.orEmpty()
    var ringingName by remember(ringingNumber) { mutableStateOf(ringingNumber.ifBlank { "Incoming Call" }) }
    LaunchedEffect(ringingNumber) {
        if (ringingNumber.isNotBlank()) {
            ringingName = withContext(Dispatchers.IO) { lookupContactName(context, ringingNumber) }
        }
    }

    var conferenceNames by remember { mutableStateOf("") }
    LaunchedEffect(primaryCall, isConference, tick) {
        if (isConference && primaryCall != null) {
            val childNumbers = primaryCall.children.mapNotNull { it.details?.handle?.schemeSpecificPart }.filter { it.isNotBlank() }
            if (childNumbers.isNotEmpty()) {
                conferenceNames = withContext(Dispatchers.IO) {
                    childNumbers.map { lookupContactName(context, it) }.joinToString(", ")
                }
            }
        } else {
            conferenceNames = ""
        }
    }

    var elapsedSeconds by remember(connectTimeMillis, primaryState) { mutableLongStateOf(0L) }
    LaunchedEffect(primaryState, connectTimeMillis) {
        if (primaryState == Call.STATE_ACTIVE) {
            val start = if (connectTimeMillis > 0L) connectTimeMillis else System.currentTimeMillis()
            while (true) {
                elapsedSeconds = ((System.currentTimeMillis() - start) / 1000L).coerceAtLeast(0L)
                delay(1000L)
            }
        } else elapsedSeconds = 0L
    }

    val statusText = when (primaryState) {
        Call.STATE_RINGING -> "mobile"
        Call.STATE_ACTIVE -> String.format("%d:%02d", elapsedSeconds / 60L, elapsedSeconds % 60L)
        Call.STATE_HOLDING -> "on hold"
        Call.STATE_DISCONNECTING, Call.STATE_DISCONNECTED -> "call ended"
        else -> "calling\\u2026"
    }

    val poster = CALL_POSTER_THEMES[CallHolder.callPosterThemeIndex % CALL_POSTER_THEMES.size]
    val view = LocalView.current
    SideEffect {
        val window = (view.context as? Activity)?.window ?: return@SideEffect
        @Suppress("DEPRECATION")
        window.statusBarColor = poster.top.toArgb()
        @Suppress("DEPRECATION")
        window.navigationBarColor = poster.bottom.toArgb()
        val controller = WindowCompat.getInsetsController(window, view)
        controller.isAppearanceLightStatusBars = false
        controller.isAppearanceLightNavigationBars = false
    }

    val backgroundBrush = Brush.verticalGradient(
        listOf(poster.top, poster.mid, poster.bottom)
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(backgroundBrush)
            .systemBarsPadding()
    ) {
        // Subtle iOS Contact Poster ambient top glow
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(poster.glow.copy(alpha = 0.32f), Color.Transparent),
                    center = Offset(size.width * 0.5f, size.height * 0.19f),
                    radius = size.width * 0.72f
                ),
                radius = size.width * 0.72f,
                center = Offset(size.width * 0.5f, size.height * 0.19f)
            )
        }

        // Top-left minimize button so user can leave main call screen while Origin Island shows live call
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(start = 16.dp, top = 12.dp)
                .size(40.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = 0.14f))
                .clickable { onFinish() },
            contentAlignment = Alignment.Center
        ) {
            Canvas(modifier = Modifier.size(18.dp)) {
                val stroke = size.width * 0.14f
                drawLine(Color.White, Offset(size.width * 0.2f, size.height * 0.35f), Offset(size.width * 0.5f, size.height * 0.68f), stroke, StrokeCap.Round)
                drawLine(Color.White, Offset(size.width * 0.5f, size.height * 0.68f), Offset(size.width * 0.8f, size.height * 0.35f), stroke, StrokeCap.Round)
            }
        }

        // Top-right manual Record / REC toggle pill during active call
        if (primaryState == Call.STATE_ACTIVE) {
            val isRec = CallHolder.isRecording
            val recErr = CallHolder.recordingError
            Column(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 16.dp, top = 14.dp),
                horizontalAlignment = Alignment.End
            ) {
                Surface(
                    color = if (isRec) Color(0xFFFF3B30).copy(alpha = 0.28f) else Color.White.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .clickable { CallHolder.toggleRecording() }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Canvas(modifier = Modifier.size(8.dp)) {
                            drawCircle(color = if (isRec) Color(0xFFFF453A) else Color.White.copy(alpha = 0.72f))
                        }
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isRec) CallHolder.recordingLabel else "Record",
                            color = if (isRec) Color(0xFFFFD1CE) else Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
                if (!recErr.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = recErr,
                        color = Color(0xFFFFD60A),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 24.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top caller info + iOS Contact Poster monogram + held call banner
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 18.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                val mainTitle = if (isConference) "Conference Call" else displayName
                Box(
                    modifier = Modifier
                        .size(68.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (isConference) "C" else callerInitials(displayName),
                        color = Color.White,
                        fontSize = 26.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = mainTitle,
                    color = Color.White,
                    fontSize = 32.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(6.dp))
                val subtitle = if (isConference) {
                    val count = (primaryCall?.children?.size ?: 2).coerceAtLeast(2)
                    "\$count callers \\u00B7 \$statusText"
                } else {
                    statusText
                }
                Text(text = subtitle, color = Color(0xFFAEAEB2), fontSize = 18.sp)

                if (conferenceNames.isNotBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = conferenceNames,
                        color = Color.White.copy(alpha = 0.65f),
                        fontSize = 13.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (secondaryCall != null) {
                    Spacer(modifier = Modifier.height(16.dp))
                    val secStatus = when (secondaryState) {
                        Call.STATE_HOLDING -> "On Hold"
                        Call.STATE_ACTIVE -> "Active"
                        else -> "Dialing\\u2026"
                    }
                    Surface(
                        color = Color.White.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(secondaryName, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(secStatus, color = Color(0xFFAEAEB2), fontSize = 12.sp)
                            }
                            TextButton(onClick = { CallHolder.swapCalls() }) {
                                Text("Swap", color = Color.White, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            // Call-Waiting Incoming Banner (when already on another call)
            if (ringingCall != null && ringingCall != primaryCall) {
                Surface(
                    color = Color(0xFF2C2C2E),
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier.fillMaxWidth().padding(bottom = 16.dp)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("Incoming Call Waiting", color = Color(0xFFAEAEB2), fontSize = 12.sp)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(ringingName, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Spacer(modifier = Modifier.height(14.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Button(
                                onClick = { CallHolder.rejectCall(ringingCall) },
                                colors = ButtonDefaults.buttonColors(containerColor = IosRed),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f).height(46.dp)
                            ) { Text("Decline", color = Color.White, fontWeight = FontWeight.SemiBold) }
                            Button(
                                onClick = { CallHolder.answerCall(ringingCall) },
                                colors = ButtonDefaults.buttonColors(containerColor = IosGreen),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.weight(1f).height(46.dp)
                            ) { Text("Hold & Accept", color = Color.White, fontWeight = FontWeight.SemiBold) }
                        }
                    }
                }
            } else if (primaryState == Call.STATE_RINGING) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 36.dp, start = 20.dp, end = 20.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier.size(80.dp).clip(CircleShape).background(IosRed)
                                .clickable { CallHolder.rejectCall(primaryCall) },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Filled.Call, "Decline", tint = Color.White, modifier = Modifier.size(34.dp).rotate(135f))
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Decline", color = Color.White, fontSize = 15.sp)
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier.size(80.dp).clip(CircleShape).background(IosGreen)
                                .clickable { CallHolder.answerCall(primaryCall) },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Filled.Call, "Accept", tint = Color.White, modifier = Modifier.size(34.dp))
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Accept", color = Color.White, fontSize = 15.sp)
                    }
                }
            } else if (showDtmfKeypad) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = dtmfTyped.ifEmpty { " " },
                        color = Color.White,
                        fontSize = 26.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(bottom = 14.dp)
                    )
                    val dtmfRows = listOf(
                        listOf('1', '2', '3'),
                        listOf('4', '5', '6'),
                        listOf('7', '8', '9'),
                        listOf('*', '0', '#')
                    )
                    for (row in dtmfRows) {
                        Row(horizontalArrangement = Arrangement.spacedBy(20.dp), modifier = Modifier.padding(vertical = 6.dp)) {
                            for (digit in row) {
                                Box(
                                    modifier = Modifier
                                        .size(68.dp)
                                        .clip(CircleShape)
                                        .background(Color.White.copy(alpha = 0.16f))
                                        .clickable {
                                            dtmfTyped += digit
                                            CallHolder.playDtmf(digit)
                                        },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(digit.toString(), color = Color.White, fontSize = 28.sp)
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(20.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Spacer(modifier = Modifier.width(56.dp))
                        Box(
                            modifier = Modifier.size(76.dp).clip(CircleShape).background(IosRed)
                                .clickable { CallHolder.disconnectCall(primaryCall) },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Filled.Call, "End Call", tint = Color.White, modifier = Modifier.size(32.dp).rotate(135f))
                        }
                        TextButton(onClick = { showDtmfKeypad = false }, modifier = Modifier.width(56.dp)) {
                            Text("Hide", color = Color.White, fontSize = 15.sp)
                        }
                    }
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        InCallActionButton("mute", isMuted, true, { CallHolder.toggleMute() }) { t ->
                            MuteCanvasIcon(t, Modifier.size(30.dp))
                        }
                        InCallActionButton("keypad", false, true, { showDtmfKeypad = true }) { t ->
                            KeypadDotsIcon(t, Modifier.size(28.dp))
                        }
                        InCallActionButton("speaker", isSpeakerOn, true, { CallHolder.toggleSpeaker() }) { t ->
                            SpeakerCanvasIcon(t, Modifier.size(30.dp))
                        }
                    }
                    Spacer(modifier = Modifier.height(22.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        if (canMerge) {
                            InCallActionButton("merge calls", true, true, { CallHolder.mergeConference() }) { t ->
                                MergeCanvasIcon(t, Modifier.size(30.dp))
                            }
                        } else {
                            InCallActionButton("add call", false, true, {
                                addCallTab = 1
                                showAddCallOverlay = true
                            }) { t ->
                                Icon(Icons.Filled.Add, "add call", tint = t, modifier = Modifier.size(32.dp))
                            }
                        }
                        if (secondaryCall != null) {
                            InCallActionButton("swap", false, true, { CallHolder.swapCalls() }) { t ->
                                SwapCanvasIcon(t, Modifier.size(30.dp))
                            }
                        } else {
                            InCallActionButton(
                                label = "hold",
                                active = primaryState == Call.STATE_HOLDING,
                                enabled = true,
                                onClick = { CallHolder.toggleHoldPrimary() }
                            ) { t ->
                                HoldCanvasIcon(t, Modifier.size(28.dp))
                            }
                        }
                        InCallActionButton("contacts", false, true, {
                            addCallTab = 0
                            showAddCallOverlay = true
                        }) { t ->
                            Icon(Icons.Filled.AccountCircle, "contacts", tint = t, modifier = Modifier.size(32.dp))
                        }
                    }
                    Spacer(modifier = Modifier.height(42.dp))
                    Box(
                        modifier = Modifier.size(80.dp).clip(CircleShape).background(IosRed)
                            .clickable { CallHolder.disconnectCall(primaryCall) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Filled.Call, "End Call", tint = Color.White, modifier = Modifier.size(34.dp).rotate(135f))
                    }
                }
            }
        }

        if (showAddCallOverlay) {
            InCallAddCallOverlay(
                initialTab = addCallTab,
                onDismiss = { showAddCallOverlay = false },
                onDialSecondCall = { num ->
                    showAddCallOverlay = false
                    placeCall(context, num)
                }
            )
        }
    }
}

@Composable
private fun InCallAddCallOverlay(
    initialTab: Int,
    onDismiss: () -> Unit,
    onDialSecondCall: (String) -> Unit
) {
    val context = LocalContext.current
    var tab by remember(initialTab) { mutableIntStateOf(initialTab) }
    var search by remember { mutableStateOf("") }
    var number by remember { mutableStateOf("") }
    var contacts by remember { mutableStateOf<List<Contact>>(emptyList()) }

    LaunchedEffect(Unit) {
        contacts = withContext(Dispatchers.IO) { loadContacts(context) }
    }

    val filtered = remember(contacts, search) {
        val q = search.trim()
        if (q.isEmpty()) contacts else contacts.filter {
            it.name.contains(q, true) || it.number.contains(q, true)
        }
    }

    Surface(
        color = Color(0xFF1C1C1E),
        modifier = Modifier.fillMaxSize()
    ) {
        Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Add Call (Conference)", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                TextButton(onClick = onDismiss) {
                    Text("Cancel", color = IosBlue, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { tab = 0 },
                    colors = ButtonDefaults.buttonColors(containerColor = if (tab == 0) IosBlue else Color(0xFF2C2C2E)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f)
                ) { Text("Contacts", color = Color.White) }
                Button(
                    onClick = { tab = 1 },
                    colors = ButtonDefaults.buttonColors(containerColor = if (tab == 1) IosBlue else Color(0xFF2C2C2E)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.weight(1f)
                ) { Text("Keypad", color = Color.White) }
            }
            Spacer(modifier = Modifier.height(12.dp))

            if (tab == 0) {
                Row(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(Color(0xFF2C2C2E)).padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Filled.Search, "Search", tint = IosSecondaryText, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(modifier = Modifier.weight(1f)) {
                        if (search.isEmpty()) Text("Search contact to add", color = IosSecondaryText, fontSize = 15.sp)
                        BasicTextField(
                            value = search,
                            onValueChange = { search = it },
                            singleLine = true,
                            textStyle = TextStyle(color = Color.White, fontSize = 15.sp),
                            cursorBrush = SolidColor(IosBlue),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (search.isNotEmpty()) {
                        Icon(Icons.Filled.Clear, "Clear", tint = IosSecondaryText, modifier = Modifier.size(18.dp).clickable { search = "" })
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
                LazyColumn(modifier = Modifier.weight(1f)) {
                    itemsIndexed(filtered, key = { idx, c -> "\${c.id}_\${c.number}_\$idx" }) { idx, c ->
                        Row(
                            modifier = Modifier.fillMaxWidth().clickable { onDialSecondCall(c.number) }.padding(vertical = 12.dp, horizontal = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(c.name, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(c.number, color = IosSecondaryText, fontSize = 13.sp)
                            }
                            Box(modifier = Modifier.size(36.dp).clip(CircleShape).background(IosGreen), contentAlignment = Alignment.Center) {
                                Icon(Icons.Filled.Call, "Add", tint = Color.White, modifier = Modifier.size(18.dp))
                            }
                        }
                        if (idx < filtered.lastIndex) HorizontalDivider(color = Color(0xFF2C2C2E), thickness = 0.5.dp)
                    }
                }
            } else {
                Column(
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Box(modifier = Modifier.fillMaxWidth().height(56.dp), contentAlignment = Alignment.Center) {
                        Text(number.ifEmpty { "Enter 2nd number" }, color = if (number.isEmpty()) IosSecondaryText else Color.White, fontSize = if (number.isEmpty()) 20.sp else 32.sp, maxLines = 1)
                    }
                    val padRows = listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf("*", "0", "#"))
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        for (row in padRows) {
                            Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                                for (d in row) {
                                    Box(
                                        modifier = Modifier.size(72.dp).clip(CircleShape).background(Color(0xFF333333)).clickable {
                                            DtmfPlayer.playDigit(d)
                                            number += d
                                        },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(d, color = Color.White, fontSize = 28.sp)
                                    }
                                }
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(20.dp), verticalAlignment = Alignment.CenterVertically) {
                            Spacer(modifier = Modifier.size(72.dp))
                            Box(
                                modifier = Modifier.size(72.dp).clip(CircleShape).background(IosGreen).clickable { if (number.isNotBlank()) onDialSecondCall(number) },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Filled.Call, "Call", tint = Color.White, modifier = Modifier.size(30.dp))
                            }
                            Box(modifier = Modifier.size(72.dp), contentAlignment = Alignment.Center) {
                                if (number.isNotEmpty()) {
                                    Text("\\u232B", color = IosSecondaryText, fontSize = 26.sp, modifier = Modifier.clickable { number = number.dropLast(1) }.padding(12.dp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun InCallActionButton(
    label: String,
    active: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
    iconContent: @Composable (Color) -> Unit
) {
    val bgColor = if (active) Color.White else Color.White.copy(alpha = 0.16f)
    val tint = if (active) Color.Black else Color.White
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.alpha(if (enabled) 1f else 0.38f)) {
        Box(
            modifier = Modifier.size(76.dp).clip(CircleShape).background(bgColor)
                .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier),
            contentAlignment = Alignment.Center
        ) { iconContent(tint) }
        Spacer(modifier = Modifier.height(8.dp))
        Text(label, color = Color.White, fontSize = 13.sp)
    }
}

@Composable
private fun MuteCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.08f
        drawRoundRect(tint, Offset(w * 0.36f, h * 0.14f), Size(w * 0.28f, h * 0.44f), CornerRadius(w * 0.14f))
        drawArc(tint, 0f, 180f, false, Offset(w * 0.22f, h * 0.34f), Size(w * 0.56f, h * 0.38f), style = Stroke(stroke, cap = StrokeCap.Round))
        drawLine(tint, Offset(w * 0.5f, h * 0.72f), Offset(w * 0.5f, h * 0.88f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.34f, h * 0.88f), Offset(w * 0.66f, h * 0.88f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.16f, h * 0.18f), Offset(w * 0.84f, h * 0.84f), stroke * 1.15f, StrokeCap.Round)
    }
}

@Composable
private fun SpeakerCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.08f
        val p = Path().apply {
            moveTo(w * 0.14f, h * 0.38f); lineTo(w * 0.34f, h * 0.38f); lineTo(w * 0.56f, h * 0.20f)
            lineTo(w * 0.56f, h * 0.80f); lineTo(w * 0.34f, h * 0.62f); lineTo(w * 0.14f, h * 0.62f); close()
        }
        drawPath(p, tint)
        drawArc(tint, -42f, 84f, false, Offset(w * 0.44f, h * 0.32f), Size(w * 0.30f, h * 0.36f), style = Stroke(stroke, cap = StrokeCap.Round))
        drawArc(tint, -45f, 90f, false, Offset(w * 0.46f, h * 0.18f), Size(w * 0.44f, h * 0.64f), style = Stroke(stroke, cap = StrokeCap.Round))
    }
}

@Composable
private fun KeypadDotsIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val r = w * 0.085f
        for (row in listOf(0.22f, 0.50f, 0.78f))
            for (col in listOf(0.22f, 0.50f, 0.78f))
                drawCircle(tint, r, Offset(w * col, h * row))
    }
}

@Composable
private fun HoldCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height
        drawRoundRect(tint, Offset(w * 0.24f, h * 0.18f), Size(w * 0.18f, h * 0.64f), CornerRadius(w * 0.06f))
        drawRoundRect(tint, Offset(w * 0.58f, h * 0.18f), Size(w * 0.18f, h * 0.64f), CornerRadius(w * 0.06f))
    }
}

@Composable
private fun MergeCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.095f
        drawLine(tint, Offset(w * 0.22f, h * 0.78f), Offset(w * 0.50f, h * 0.48f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.78f, h * 0.78f), Offset(w * 0.50f, h * 0.48f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.50f, h * 0.48f), Offset(w * 0.50f, h * 0.18f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.50f, h * 0.18f), Offset(w * 0.34f, h * 0.34f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.50f, h * 0.18f), Offset(w * 0.66f, h * 0.34f), stroke, StrokeCap.Round)
    }
}

@Composable
private fun SwapCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.09f
        drawLine(tint, Offset(w * 0.20f, h * 0.34f), Offset(w * 0.80f, h * 0.34f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.64f, h * 0.20f), Offset(w * 0.80f, h * 0.34f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.64f, h * 0.48f), Offset(w * 0.80f, h * 0.34f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.80f, h * 0.66f), Offset(w * 0.20f, h * 0.66f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.36f, h * 0.52f), Offset(w * 0.20f, h * 0.66f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.36f, h * 0.80f), Offset(w * 0.20f, h * 0.66f), stroke, StrokeCap.Round)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/Screens.kt',
    content: `package com.pahar.iosdialer

import android.app.Activity
import android.media.MediaPlayer
import android.telecom.Call
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

val IosGreen = Color(0xFF34C759)
val IosRed = Color(0xFFFF3B30)
val IosBlue = Color(0xFF0A84FF)
val IosLightBg = Color(0xFFF2F2F7)
val IosDarkCard = Color(0xFF1C1C1E)
val IosSecondaryText = Color(0xFF8E8E93)

@Composable
fun IDialerTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val view = LocalView.current
    val bgColor = if (darkTheme) Color.Black else IosLightBg
    val navColor = if (darkTheme) IosDarkCard else Color.White

    // Automatically sync status bar & navigation bar with phone's system Day/Night mode
    SideEffect {
        val window = (view.context as? Activity)?.window ?: return@SideEffect
        @Suppress("DEPRECATION")
        window.statusBarColor = bgColor.toArgb()
        @Suppress("DEPRECATION")
        window.navigationBarColor = navColor.toArgb()
        val controller = WindowCompat.getInsetsController(window, view)
        controller.isAppearanceLightStatusBars = !darkTheme
        controller.isAppearanceLightNavigationBars = !darkTheme
    }

    val scheme = if (darkTheme) {
        darkColorScheme(primary = IosBlue, background = Color.Black, surface = IosDarkCard, onBackground = Color.White, onSurface = Color.White)
    } else {
        lightColorScheme(primary = IosBlue, background = IosLightBg, surface = Color.White, onBackground = Color.Black, onSurface = Color.Black)
    }
    MaterialTheme(colorScheme = scheme, content = content)
}

data class VoiceUiState(
    val isOpen: Boolean = false,
    val stage: String = "idle",
    val heardEnglish: String = "",
    val interimEnglish: String = "",
    val promptText: String = "",
    val replyEnglish: String = "",
    val callingMessage: String? = null,
    val statusNote: String? = null,
    val pendingResult: VoiceResult? = null,
    val speakingIndex: Int = -1,
    val bgListeningActive: Boolean = false,
    val voicePersona: String = "Breeze"
)

@Composable
fun IDialerApp(
    hasPermissions: Boolean,
    isDefaultDialer: Boolean,
    darkTheme: Boolean,
    themeMode: String,
    onSelectThemeMode: (String) -> Unit,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
    onStepBackTab: () -> Unit,
    dialNumber: String,
    onDialNumberChange: (String) -> Unit,
    copiedPhoneNumber: String?,
    onPasteCopiedNumber: () -> Unit,
    onDismissCopiedNumber: () -> Unit,
    recents: List<RecentCall>,
    contacts: List<Contact>,
    voiceState: VoiceUiState,
    onVoiceFabClick: () -> Unit,
    onVoiceMicClick: () -> Unit,
    onSelectVoicePersona: (String) -> Unit,
    onCloseVoice: () -> Unit,
    onVoiceDirectCall: (String, String?) -> Unit,
    onRequestPermissions: () -> Unit,
    onRequestDefaultDialer: () -> Unit,
    onOpenAppSettings: () -> Unit,
    onPlaceCall: (String) -> Unit,
    onSaveContact: (String) -> Unit,
    onReturnToCall: () -> Unit,
    updateState: UpdateUiState,
    onCheckForUpdates: () -> Unit,
    onInstallUpdate: () -> Unit,
    onDismissUpdate: () -> Unit,
    autoCallRecordEnabled: Boolean,
    savedRecordings: List<CallRecordingFile>,
    onToggleAutoCallRecord: (Boolean) -> Unit,
    onDeleteRecording: (CallRecordingFile) -> Unit,
    onRefreshRecordings: () -> Unit
) {
    val bgColor = if (darkTheme) Color.Black else IosLightBg
    val barColor = if (darkTheme) IosDarkCard else Color.White
    val sheetBg = if (darkTheme) Color(0xFF1C1C1E) else IosLightBg
    val innerCardBg = if (darkTheme) Color(0xFF2C2C2E) else Color.White
    val primaryText = if (darkTheme) Color.White else Color.Black
    val dividerColor = if (darkTheme) Color(0xFF3A3A3C) else Color(0xFFE5E5EA)

    var showSettingsSheet by remember { mutableStateOf(false) }

    if (!hasPermissions) {
        PermissionNeededScreen(
            bgColor = bgColor,
            darkTheme = darkTheme,
            isDefaultDialer = isDefaultDialer,
            onRequestDefaultDialer = onRequestDefaultDialer,
            onRequestPermissions = onRequestPermissions,
            onOpenAppSettings = onOpenAppSettings
        )
        return
    }

    // Step-by-step Back navigation: Settings -> non-Keypad tabs -> Keypad (2) -> exit app
    BackHandler(enabled = showSettingsSheet) {
        showSettingsSheet = false
    }
    BackHandler(enabled = !showSettingsSheet && selectedTab != 2) {
        onStepBackTab()
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = bgColor,
            bottomBar = {
                NavigationBar(containerColor = barColor, tonalElevation = 0.dp) {
                    val itemColors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IosBlue,
                        selectedTextColor = IosBlue,
                        indicatorColor = IosBlue.copy(alpha = 0.14f),
                        unselectedIconColor = IosSecondaryText,
                        unselectedTextColor = IosSecondaryText
                    )
                    NavigationBarItem(selected = selectedTab == 0, onClick = { onSelectTab(0) }, icon = { Icon(Icons.Filled.DateRange, "Recents") }, label = { Text("Recents") }, colors = itemColors)
                    NavigationBarItem(selected = selectedTab == 1, onClick = { onSelectTab(1) }, icon = { Icon(Icons.Filled.AccountCircle, "Contacts") }, label = { Text("Contacts") }, colors = itemColors)
                    NavigationBarItem(selected = selectedTab == 2, onClick = { onSelectTab(2) }, icon = { Icon(Icons.Filled.Call, "Keypad") }, label = { Text("Keypad") }, colors = itemColors)
                }
            }
        ) { innerPadding ->
            Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
                Column(modifier = Modifier.fillMaxSize()) {
                    ActiveCallIslandPill(onReturnToCall = onReturnToCall)
                    RemoteUpdateBanner(
                        state = updateState,
                        onUpdateClick = onInstallUpdate,
                        onDismiss = onDismissUpdate
                    )
                    if (!isDefaultDialer) {
                        Surface(color = IosBlue, modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("iDialer is not set as your Default Phone App", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Medium, modifier = Modifier.weight(1f))
                                TextButton(onClick = onRequestDefaultDialer) {
                                    Text("Set Default", color = Color.White, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        when (selectedTab) {
                            0 -> RecentsScreen(
                                darkTheme = darkTheme,
                                recents = recents,
                                contacts = contacts,
                                onCallClick = onPlaceCall,
                                onSaveContactClick = onSaveContact
                            )
                            1 -> ContactsScreen(
                                darkTheme = darkTheme,
                                contacts = contacts,
                                onCallClick = onPlaceCall
                            )
                            else -> KeypadScreen(
                                darkTheme = darkTheme,
                                number = dialNumber,
                                copiedNumber = copiedPhoneNumber,
                                onPasteCopied = onPasteCopiedNumber,
                                onDismissCopied = onDismissCopiedNumber,
                                onNumberChange = onDialNumberChange,
                                onCallClick = onPlaceCall,
                                onOpenSettings = {
                                    onRefreshRecordings()
                                    showSettingsSheet = true
                                }
                            )
                        }
                    }
                }

                // Glowing icon-only Voice Mic button floating directly above the Keypad tab
                GlowingVoiceMicButton(
                    onClick = onVoiceFabClick,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(end = 30.dp, bottom = 14.dp)
                )
            }
        }

        if (showSettingsSheet) {
            AppSettingsSheet(
                sheetBg = sheetBg,
                innerCardBg = innerCardBg,
                primaryText = primaryText,
                dividerColor = dividerColor,
                isDefaultDialer = isDefaultDialer,
                themeMode = themeMode,
                onSelectThemeMode = onSelectThemeMode,
                voicePersona = voiceState.voicePersona,
                onSelectVoicePersona = onSelectVoicePersona,
                onOpenVoiceDialer = {
                    showSettingsSheet = false
                    onVoiceFabClick()
                },
                autoCallRecordEnabled = autoCallRecordEnabled,
                recordings = savedRecordings,
                onToggleAutoRecord = onToggleAutoCallRecord,
                onDeleteRecording = onDeleteRecording,
                onRequestDefaultDialer = onRequestDefaultDialer,
                onOpenAppSettings = onOpenAppSettings,
                updateState = updateState,
                onCheckForUpdates = onCheckForUpdates,
                onInstallUpdate = onInstallUpdate,
                onClose = { showSettingsSheet = false }
            )
        }

        if (voiceState.isOpen) {
            VoiceOverlaySheet(
                state = voiceState,
                onMicClick = onVoiceMicClick,
                onSelectVoicePersona = onSelectVoicePersona,
                onRetry = onVoiceFabClick,
                onClose = onCloseVoice,
                onCallDirect = onVoiceDirectCall
            )
        }
    }
}

@Composable
private fun RemoteUpdateBanner(
    state: UpdateUiState,
    onUpdateClick: () -> Unit,
    onDismiss: () -> Unit
) {
    val info = state.available ?: return
    if (state.dismissedVersionCode == info.versionCode) return

    Surface(
        color = IosBlue.copy(alpha = 0.14f),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "New Update Available",
                    color = MaterialTheme.colorScheme.onBackground,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "iDialer v\${info.versionName} ready to install",
                    color = IosSecondaryText,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Button(
                    onClick = onUpdateClick,
                    colors = ButtonDefaults.buttonColors(containerColor = IosBlue),
                    shape = RoundedCornerShape(999.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                    modifier = Modifier.height(34.dp)
                ) {
                    Text("Update", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Filled.Clear, "Dismiss update", tint = IosSecondaryText, modifier = Modifier.size(16.dp))
                }
            }
        }
    }
}

@Composable
private fun ActiveCallIslandPill(onReturnToCall: () -> Unit) {
    val context = LocalContext.current
    val tick = CallHolder.stateTick
    val calls = CallHolder.calls
    val primary = remember(calls, tick) { CallHolder.primaryCall }
    if (calls.isEmpty() || primary == null) return

    val primaryState = remember(primary, tick) { CallHolder.readCallState(primary) }
    val isConference = remember(primary, tick) { CallHolder.isConference(primary) }
    val rawNumber = primary.details?.handle?.schemeSpecificPart.orEmpty()
    var callerName by remember(rawNumber) { mutableStateOf(rawNumber.ifBlank { "Ongoing Call" }) }
    LaunchedEffect(rawNumber) {
        if (rawNumber.isNotBlank()) {
            callerName = withContext(Dispatchers.IO) { lookupContactName(context, rawNumber) }
        }
    }

    val connectTime = remember(primary, tick) { CallHolder.connectTimeFor(primary) }
    var elapsedSec by remember(connectTime, primaryState) { mutableLongStateOf(0L) }
    LaunchedEffect(primaryState, connectTime) {
        if (primaryState == Call.STATE_ACTIVE) {
            val start = if (connectTime > 0L) connectTime else System.currentTimeMillis()
            while (true) {
                elapsedSec = ((System.currentTimeMillis() - start) / 1000L).coerceAtLeast(0L)
                delay(1000L)
            }
        } else {
            elapsedSec = 0L
        }
    }

    val statusLabel = when (primaryState) {
        Call.STATE_ACTIVE -> String.format("%d:%02d", elapsedSec / 60L, elapsedSec % 60L)
        Call.STATE_RINGING -> "Incoming"
        Call.STATE_HOLDING -> "On Hold"
        else -> "Calling\\u2026"
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            color = Color(0xFF141416),
            shape = RoundedCornerShape(999.dp),
            shadowElevation = 6.dp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(999.dp))
                .clickable { onReturnToCall() }
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier.size(30.dp).clip(CircleShape).background(IosGreen),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Filled.Call, "Return to call", tint = Color.White, modifier = Modifier.size(16.dp))
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isConference) "Conference Call" else callerName,
                            color = Color.White,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "\$statusLabel \\u00B7 Tap to return to call",
                            color = IosGreen,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .size(30.dp)
                        .clip(CircleShape)
                        .background(IosRed)
                        .clickable {
                            if (primaryState == Call.STATE_RINGING) {
                                CallHolder.rejectCall(primary)
                            } else {
                                CallHolder.disconnectCall(primary)
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Filled.Call, "End call", tint = Color.White, modifier = Modifier.size(15.dp).rotate(135f))
                }
            }
        }
    }
}

@Composable
private fun GlowingVoiceMicButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "voiceMicGlow")
    val glowScale by infiniteTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.38f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glowScale"
    )
    val glowAlpha by infiniteTransition.animateFloat(
        initialValue = 0.56f,
        targetValue = 0.14f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glowAlpha"
    )

    Box(
        modifier = modifier.size(72.dp),
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(58.dp)
                .scale(glowScale)
                .clip(CircleShape)
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            Color(0xFF0A84FF).copy(alpha = glowAlpha),
                            Color(0xFF32ADE6).copy(alpha = glowAlpha * 0.45f),
                            Color.Transparent
                        )
                    )
                )
        )
        Box(
            modifier = Modifier
                .size(56.dp)
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        colors = listOf(Color(0xFF0A84FF), Color(0xFF32ADE6))
                    )
                )
                .clickable(onClick = onClick),
            contentAlignment = Alignment.Center
        ) {
            MicCanvasIcon(tint = Color.White, modifier = Modifier.size(26.dp))
        }
    }
}

@Composable
private fun PermissionNeededScreen(
    bgColor: Color,
    darkTheme: Boolean,
    isDefaultDialer: Boolean,
    onRequestDefaultDialer: () -> Unit,
    onRequestPermissions: () -> Unit,
    onOpenAppSettings: () -> Unit
) {
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val titleColor = if (darkTheme) Color.White else Color.Black
    Box(modifier = Modifier.fillMaxSize().background(bgColor).padding(24.dp), contentAlignment = Alignment.Center) {
        Surface(shape = RoundedCornerShape(16.dp), color = cardColor, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Filled.Call, null, tint = IosBlue, modifier = Modifier.size(48.dp))
                Spacer(modifier = Modifier.height(14.dp))
                Text("Permissions Required", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = titleColor)
                Spacer(modifier = Modifier.height(10.dp))
                Text("First set iDialer as your Default Phone App, then allow Contacts and Call Log access. If you see 'restricted setting', open App Info -> 3 dots -> Allow restricted settings.", fontSize = 14.sp, color = IosSecondaryText, textAlign = TextAlign.Center)
                Spacer(modifier = Modifier.height(20.dp))
                if (!isDefaultDialer) {
                    Button(onClick = onRequestDefaultDialer, shape = RoundedCornerShape(12.dp), colors = ButtonDefaults.buttonColors(containerColor = IosGreen, contentColor = Color.White), modifier = Modifier.fillMaxWidth().height(48.dp)) {
                        Text("1. Set as Default Dialer", fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                }
                Button(onClick = onRequestPermissions, shape = RoundedCornerShape(12.dp), colors = ButtonDefaults.buttonColors(containerColor = IosBlue, contentColor = Color.White), modifier = Modifier.fillMaxWidth().height(48.dp)) {
                    Text(if (isDefaultDialer) "Allow Permissions" else "2. Allow Permissions", fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                }
                Spacer(modifier = Modifier.height(8.dp))
                TextButton(onClick = onOpenAppSettings) {
                    Text("Open App Info (Restricted Settings)", color = IosBlue, fontSize = 14.sp)
                }
            }
        }
    }
}

private data class MergedRecentGroup(
    val key: String,
    val displayName: String,
    val isSavedContact: Boolean,
    val primaryNumber: String,
    val latestCall: RecentCall,
    val calls: List<RecentCall>
)

@Composable
private fun RecentsScreen(
    darkTheme: Boolean,
    recents: List<RecentCall>,
    contacts: List<Contact>,
    onCallClick: (String) -> Unit,
    onSaveContactClick: (String) -> Unit
) {
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val sheetBg = if (darkTheme) Color(0xFF1C1C1E) else IosLightBg
    val innerCardBg = if (darkTheme) Color(0xFF2C2C2E) else Color.White
    val primaryText = if (darkTheme) Color.White else Color.Black
    val dividerColor = if (darkTheme) Color(0xFF2C2C2E) else Color(0xFFE5E5EA)
    val filterTrackBg = if (darkTheme) Color(0xFF1C1C1E) else Color(0xFFE5E5EA)
    val filterActiveBg = if (darkTheme) Color(0xFF3A3A3C) else Color.White

    var showMissedOnly by remember { mutableStateOf(false) }
    var selectedGroupKey by remember { mutableStateOf<String?>(null) }

    BackHandler(enabled = selectedGroupKey != null) {
        selectedGroupKey = null
    }

    val contactNameByTail = remember(contacts) {
        val map = HashMap<String, String>()
        for (c in contacts) {
            val tail = c.number.filter { it.isDigit() }.takeLast(10)
            if (tail.length >= 7 && c.name.isNotBlank() && !map.containsKey(tail)) {
                map[tail] = c.name.trim()
            }
        }
        map
    }

    val mergedGroups = remember(recents, contactNameByTail, showMissedOnly) {
        val filtered = if (showMissedOnly) recents.filter { it.isMissed } else recents
        val map = LinkedHashMap<String, MutableList<RecentCall>>()
        val names = HashMap<String, String>()
        val savedFlags = HashMap<String, Boolean>()
        val numbers = HashMap<String, String>()

        for (item in filtered) {
            val tail = item.number.filter { it.isDigit() }.takeLast(10)
            val matchedContactName = if (tail.length >= 7) contactNameByTail[tail] else null
            val rawDigits = item.number.filter { it.isDigit() }
            val cachedName = item.name?.trim()?.takeIf {
                it.isNotBlank() && (rawDigits.isBlank() || it.filter { ch -> ch.isDigit() } != rawDigits)
            }
            val savedName = matchedContactName ?: cachedName
            val isSavedInContacts = matchedContactName != null
            val display = savedName ?: item.number.ifBlank { "Unknown" }
            val key = if (savedName != null) {
                "name:\${savedName.lowercase()}"
            } else {
                "num:\${if (tail.length >= 7) tail else item.number.trim().ifBlank { item.id.toString() }}"
            }
            val bucket = map.getOrPut(key) { mutableListOf() }
            bucket.add(item)
            if (!names.containsKey(key)) names[key] = display
            if (isSavedInContacts) savedFlags[key] = true else savedFlags.putIfAbsent(key, false)
            if (!numbers.containsKey(key) && item.number.isNotBlank()) numbers[key] = item.number
        }

        map.entries.map { (key, list) ->
            val sorted = list.sortedByDescending { it.dateMillis }
            MergedRecentGroup(
                key = key,
                displayName = names[key] ?: sorted.first().displayTitle,
                isSavedContact = savedFlags[key] == true,
                primaryNumber = numbers[key] ?: sorted.first().number,
                latestCall = sorted.first(),
                calls = sorted
            )
        }
    }

    val selectedGroup = remember(mergedGroups, selectedGroupKey) {
        selectedGroupKey?.let { key -> mergedGroups.firstOrNull { it.key == key } }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Start
            ) {
                Surface(color = filterTrackBg, shape = RoundedCornerShape(8.dp)) {
                    Row(modifier = Modifier.padding(2.dp)) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(if (!showMissedOnly) filterActiveBg else Color.Transparent)
                                .clickable { showMissedOnly = false }
                                .padding(horizontal = 14.dp, vertical = 5.dp)
                        ) {
                            Text("All", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (!showMissedOnly) primaryText else IosSecondaryText)
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(if (showMissedOnly) filterActiveBg else Color.Transparent)
                                .clickable { showMissedOnly = true }
                                .padding(horizontal = 14.dp, vertical = 5.dp)
                        ) {
                            Text("Missed", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (showMissedOnly) primaryText else IosSecondaryText)
                        }
                    }
                }
            }
            Text("Recents", fontSize = 34.sp, fontWeight = FontWeight.Bold, color = primaryText, modifier = Modifier.padding(top = 4.dp, bottom = 12.dp))

            if (mergedGroups.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                        text = if (showMissedOnly) "No missed calls" else "No recent calls",
                        color = IosSecondaryText,
                        fontSize = 16.sp
                    )
                }
            } else {
                LazyColumn(contentPadding = PaddingValues(bottom = 96.dp)) {
                    itemsIndexed(mergedGroups, key = { _, g -> g.key }) { index, group ->
                        val latest = group.latestCall
                        Surface(color = cardColor, shape = groupedItemShape(index, mergedGroups.size), modifier = Modifier.fillMaxWidth()) {
                            Column {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { selectedGroupKey = group.key }
                                        .padding(horizontal = 16.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = group.displayName,
                                                color = if (latest.isMissed) IosRed else primaryText,
                                                fontSize = 17.sp,
                                                fontWeight = FontWeight.Medium,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f, fill = false)
                                            )
                                            if (group.calls.size > 1) {
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text(
                                                    text = "(\${group.calls.size})",
                                                    color = IosSecondaryText,
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.Medium
                                                )
                                            }
                                        }
                                        Spacer(modifier = Modifier.height(3.dp))
                                        Text(
                                            text = "\${latest.callTypeLabel()} \\u00B7 \${latest.formattedDateTime()}",
                                            color = if (latest.isMissed) IosRed.copy(alpha = 0.85f) else IosSecondaryText,
                                            fontSize = 13.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(8.dp))
                                    if (!group.isSavedContact && group.primaryNumber.isNotBlank()) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(IosBlue.copy(alpha = 0.16f))
                                                .clickable { onSaveContactClick(group.primaryNumber) },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Filled.Add, "Add to Contacts", tint = IosBlue, modifier = Modifier.size(19.dp))
                                        }
                                        Spacer(modifier = Modifier.width(8.dp))
                                    }
                                    if (group.primaryNumber.isNotBlank()) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .clip(CircleShape)
                                                .background(IosGreen.copy(alpha = 0.16f))
                                                .clickable { onCallClick(group.primaryNumber) },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(Icons.Filled.Call, "Call", tint = IosGreen, modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                                if (index < mergedGroups.lastIndex) {
                                    HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 16.dp))
                                }
                            }
                        }
                    }
                }
            }
        }

        // Full Call History Sheet for the tapped merged contact
        if (selectedGroup != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.52f))
                    .clickable { selectedGroupKey = null },
                contentAlignment = Alignment.BottomCenter
            ) {
                Surface(
                    color = sheetBg,
                    shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .fillMaxHeight(0.76f)
                        .clickable(enabled = false) { }
                ) {
                    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 18.dp, vertical = 16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = selectedGroup.displayName,
                                    color = primaryText,
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                val countWord = if (selectedGroup.calls.size == 1) "call" else "calls"
                                val metaLine = if (selectedGroup.primaryNumber.isNotBlank() && selectedGroup.primaryNumber != selectedGroup.displayName) {
                                    "\${selectedGroup.primaryNumber} \\u00B7 \${selectedGroup.calls.size} \$countWord"
                                } else {
                                    "\${selectedGroup.calls.size} \$countWord"
                                }
                                Text(metaLine, color = IosSecondaryText, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            IconButton(onClick = { selectedGroupKey = null }) {
                                Icon(Icons.Filled.Clear, "Close", tint = IosSecondaryText)
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        LazyColumn(
                            modifier = Modifier.weight(1f).fillMaxWidth(),
                            contentPadding = PaddingValues(bottom = 12.dp)
                        ) {
                            itemsIndexed(selectedGroup.calls, key = { idx, c -> "\${c.id}_\$idx" }) { idx, entry ->
                                Surface(
                                    color = innerCardBg,
                                    shape = groupedItemShape(idx, selectedGroup.calls.size),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Column {
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "\${entry.callTypeLabel()} Call",
                                                    color = if (entry.isMissed) IosRed else primaryText,
                                                    fontSize = 15.sp,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                                Spacer(modifier = Modifier.height(2.dp))
                                                Text(
                                                    text = entry.formattedDateTime(),
                                                    color = IosSecondaryText,
                                                    fontSize = 13.sp
                                                )
                                                if (entry.number.isNotBlank() && entry.number != selectedGroup.displayName) {
                                                    Text(
                                                        text = entry.number,
                                                        color = IosSecondaryText.copy(alpha = 0.8f),
                                                        fontSize = 12.sp
                                                    )
                                                }
                                            }
                                            val dur = entry.formattedDuration()
                                            if (dur.isNotBlank()) {
                                                Text(dur, color = IosSecondaryText, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                                            }
                                        }
                                        if (idx < selectedGroup.calls.lastIndex) {
                                            HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 14.dp))
                                        }
                                    }
                                }
                            }
                        }

                        if (selectedGroup.primaryNumber.isNotBlank()) {
                            Spacer(modifier = Modifier.height(10.dp))
                            if (!selectedGroup.isSavedContact) {
                                Button(
                                    onClick = {
                                        val num = selectedGroup.primaryNumber
                                        selectedGroupKey = null
                                        onSaveContactClick(num)
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = IosBlue),
                                    shape = RoundedCornerShape(14.dp),
                                    modifier = Modifier.fillMaxWidth().height(48.dp)
                                ) {
                                    Icon(Icons.Filled.Add, "Add to Contacts", tint = Color.White, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text("Add to Contacts", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                            }
                            Button(
                                onClick = {
                                    val num = selectedGroup.primaryNumber
                                    selectedGroupKey = null
                                    onCallClick(num)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = IosGreen),
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier.fillMaxWidth().height(50.dp)
                            ) {
                                Icon(Icons.Filled.Call, "Call", tint = Color.White, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Call \${selectedGroup.displayName}", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AppSettingsSheet(
    sheetBg: Color,
    innerCardBg: Color,
    primaryText: Color,
    dividerColor: Color,
    isDefaultDialer: Boolean,
    themeMode: String,
    onSelectThemeMode: (String) -> Unit,
    voicePersona: String,
    onSelectVoicePersona: (String) -> Unit,
    onOpenVoiceDialer: () -> Unit,
    autoCallRecordEnabled: Boolean,
    recordings: List<CallRecordingFile>,
    onToggleAutoRecord: (Boolean) -> Unit,
    onDeleteRecording: (CallRecordingFile) -> Unit,
    onRequestDefaultDialer: () -> Unit,
    onOpenAppSettings: () -> Unit,
    updateState: UpdateUiState,
    onCheckForUpdates: () -> Unit,
    onInstallUpdate: () -> Unit,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    var playingId by remember { mutableStateOf<String?>(null) }
    var activePlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    val fmt = remember { SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()) }

    fun stopPlayback() {
        try { activePlayer?.stop() } catch (_: Exception) {}
        try { activePlayer?.release() } catch (_: Exception) {}
        activePlayer = null
        playingId = null
    }

    DisposableEffect(Unit) {
        onDispose { stopPlayback() }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.45f))
            .clickable {
                stopPlayback()
                onClose()
            },
        contentAlignment = Alignment.BottomCenter
    ) {
        Surface(
            color = sheetBg,
            shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 640.dp)
                .clickable(enabled = false) {}
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 14.dp)
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(40.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(IosSecondaryText.copy(alpha = 0.45f))
                )
                Spacer(modifier = Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Settings", color = primaryText, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    TextButton(onClick = {
                        stopPlayback()
                        onClose()
                    }) {
                        Text("Done", color = IosBlue, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(bottom = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // 1. Call Recording (Optional)
                    Column {
                        Text("Call Recording (Optional)", color = IosSecondaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 6.dp))
                        Surface(color = innerCardBg, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Column {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                                        Text("Auto Call Record", color = primaryText, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = if (autoCallRecordEnabled) "Records automatically when a call connects" else "Off by default — enable anytime",
                                            color = IosSecondaryText,
                                            fontSize = 12.sp
                                        )
                                    }
                                    Switch(
                                        checked = autoCallRecordEnabled,
                                        onCheckedChange = onToggleAutoRecord,
                                        colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = IosGreen)
                                    )
                                }
                                if (recordings.isNotEmpty()) {
                                    HorizontalDivider(color = dividerColor, thickness = 0.5.dp)
                                    Text(
                                        text = "Saved Recordings (\${recordings.size})",
                                        color = IosSecondaryText,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                    )
                                    recordings.forEachIndexed { idx, rec ->
                                        val isPlaying = playingId == rec.id
                                        val sizeKb = (rec.sizeBytes / 1024L).coerceAtLeast(1L)
                                        val sizeLabel = if (sizeKb >= 1024L) {
                                            String.format(Locale.US, "%.1f MB", sizeKb / 1024f)
                                        } else {
                                            "\${sizeKb} KB"
                                        }
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 9.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            IconButton(
                                                onClick = {
                                                    if (isPlaying) {
                                                        stopPlayback()
                                                    } else {
                                                        stopPlayback()
                                                        try {
                                                            val mp = MediaPlayer().apply {
                                                                if (rec.uri != null) {
                                                                    setDataSource(context, rec.uri)
                                                                } else if (rec.file != null) {
                                                                    setDataSource(rec.file.absolutePath)
                                                                }
                                                                prepare()
                                                                setOnCompletionListener { stopPlayback() }
                                                                start()
                                                            }
                                                            activePlayer = mp
                                                            playingId = rec.id
                                                        } catch (_: Exception) {
                                                            stopPlayback()
                                                        }
                                                    }
                                                },
                                                modifier = Modifier
                                                    .size(34.dp)
                                                    .clip(CircleShape)
                                                    .background(if (isPlaying) IosRed.copy(alpha = 0.16f) else IosBlue.copy(alpha = 0.14f))
                                            ) {
                                                Icon(
                                                    imageVector = if (isPlaying) Icons.Filled.Clear else Icons.Filled.PlayArrow,
                                                    contentDescription = if (isPlaying) "Stop" else "Play",
                                                    tint = if (isPlaying) IosRed else IosBlue,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(12.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(rec.number, color = primaryText, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                Text("\${fmt.format(Date(rec.dateMillis))} \\u00B7 \$sizeLabel", color = IosSecondaryText, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                            IconButton(
                                                onClick = {
                                                    if (isPlaying) stopPlayback()
                                                    onDeleteRecording(rec)
                                                },
                                                modifier = Modifier.size(34.dp)
                                            ) {
                                                Icon(Icons.Filled.Delete, contentDescription = "Delete recording", tint = IosRed, modifier = Modifier.size(18.dp))
                                            }
                                        }
                                        if (idx < recordings.lastIndex) {
                                            HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 60.dp))
                                        }
                                    }
                                }
                            }
                        }
                        Text(
                            text = "Saved as .wav in folder: \${getCallRecordingsDisplayPath()}. Note: stock Android 10–14 blocks non-system call audio on some phones (Speaker mode may help).",
                            color = IosSecondaryText,
                            fontSize = 11.sp,
                            modifier = Modifier.padding(start = 4.dp, top = 5.dp)
                        )
                    }

                    // 2. Voice Assistant
                    Column {
                        Text("Voice Assistant", color = IosSecondaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 6.dp))
                        Surface(color = innerCardBg, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text("Voice Persona", color = primaryText, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                Spacer(modifier = Modifier.height(8.dp))
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    listOf("Breeze", "Sol", "Cove").forEach { p ->
                                        val selected = voicePersona == p
                                        Box(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(if (selected) IosBlue else sheetBg)
                                                .clickable { onSelectVoicePersona(p) }
                                                .padding(vertical = 9.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(p, color = if (selected) Color.White else primaryText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                                Spacer(modifier = Modifier.height(10.dp))
                                Button(
                                    onClick = {
                                        stopPlayback()
                                        onOpenVoiceDialer()
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = IosBlue.copy(alpha = 0.14f), contentColor = IosBlue),
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.fillMaxWidth().height(42.dp)
                                ) {
                                    Text("Open Voice Dialer", fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }

                    // 3. Appearance (Day-Night Mode)
                    Column {
                        Text("Day-Night Mode", color = IosSecondaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 6.dp))
                        Surface(color = innerCardBg, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Row(modifier = Modifier.fillMaxWidth().padding(6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                listOf("system" to "Auto", "light" to "Light", "dark" to "Dark").forEach { (mode, label) ->
                                    val active = themeMode == mode
                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(if (active) IosBlue else Color.Transparent)
                                            .clickable { onSelectThemeMode(mode) }
                                            .padding(vertical = 9.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(label, color = if (active) Color.White else primaryText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        }
                    }

                    // 4. Phone & Permissions
                    Column {
                        Text("Phone & Permissions", color = IosSecondaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 6.dp))
                        Surface(color = innerCardBg, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Column {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text("Default Phone App", color = primaryText, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                                        Text(
                                            text = if (isDefaultDialer) "Active" else "Not set as default",
                                            color = if (isDefaultDialer) IosGreen else IosSecondaryText,
                                            fontSize = 12.sp
                                        )
                                    }
                                    if (!isDefaultDialer) {
                                        TextButton(onClick = onRequestDefaultDialer) {
                                            Text("Set Default", color = IosBlue, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                                HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 14.dp))
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onOpenAppSettings() }
                                        .padding(horizontal = 14.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("App Info & Permissions", color = IosBlue, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                                }
                            }
                        }
                    }

                    // 5. App Updates
                    Column {
                        Text("App Updates", color = IosSecondaryText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 4.dp, bottom = 6.dp))
                        Surface(color = innerCardBg, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                            Column {
                                val available = updateState.available
                                if (available != null) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text("Update Available", color = primaryText, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                            Text("iDialer v\${available.versionName}", color = IosSecondaryText, fontSize = 12.sp)
                                        }
                                        Button(
                                            onClick = onInstallUpdate,
                                            colors = ButtonDefaults.buttonColors(containerColor = IosGreen),
                                            shape = RoundedCornerShape(999.dp),
                                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                                            modifier = Modifier.height(34.dp)
                                        ) {
                                            Text("Update", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                    HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 14.dp))
                                }
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onCheckForUpdates() }
                                        .padding(horizontal = 14.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("Check for Updates", color = IosBlue, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactsScreen(darkTheme: Boolean, contacts: List<Contact>, onCallClick: (String) -> Unit) {
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val primaryText = if (darkTheme) Color.White else Color.Black
    val dividerColor = if (darkTheme) Color(0xFF2C2C2E) else Color(0xFFE5E5EA)
    val searchBg = if (darkTheme) Color(0xFF1C1C1E) else Color(0xFFE5E5EA)
    var query by remember { mutableStateOf("") }
    BackHandler(enabled = query.isNotEmpty()) {
        query = ""
    }
    val filtered = remember(contacts, query) {
        val q = query.trim()
        if (q.isEmpty()) contacts else {
            val qDigits = q.filter { it.isDigit() }
            contacts.filter { it.name.contains(q, true) || it.number.contains(q, true) || (qDigits.isNotEmpty() && it.number.filter { ch -> ch.isDigit() }.contains(qDigits)) }
        }
    }
    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Text("Contacts", fontSize = 34.sp, fontWeight = FontWeight.Bold, color = primaryText, modifier = Modifier.padding(top = 18.dp, bottom = 10.dp))
        Row(modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).background(searchBg).padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Search, "Search", tint = IosSecondaryText, modifier = Modifier.size(20.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Box(modifier = Modifier.weight(1f)) {
                if (query.isEmpty()) Text("Search", color = IosSecondaryText, fontSize = 16.sp)
                BasicTextField(value = query, onValueChange = { query = it }, singleLine = true, textStyle = TextStyle(color = primaryText, fontSize = 16.sp), cursorBrush = SolidColor(IosBlue), modifier = Modifier.fillMaxWidth())
            }
            if (query.isNotEmpty()) Icon(Icons.Filled.Clear, "Clear", tint = IosSecondaryText, modifier = Modifier.size(20.dp).clickable { query = "" })
        }
        Spacer(modifier = Modifier.height(14.dp))
        if (filtered.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("No contacts found", color = IosSecondaryText, fontSize = 16.sp) }
        } else {
            LazyColumn(contentPadding = PaddingValues(bottom = 96.dp)) {
                itemsIndexed(filtered, key = { idx, item -> "\${item.id}_\${item.number}_\$idx" }) { index, contact ->
                    Surface(color = cardColor, shape = groupedItemShape(index, filtered.size), modifier = Modifier.fillMaxWidth()) {
                        Column {
                            Column(modifier = Modifier.fillMaxWidth().clickable { onCallClick(contact.number) }.padding(horizontal = 16.dp, vertical = 12.dp)) {
                                Text(contact.name, color = primaryText, fontSize = 17.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(contact.number, color = IosSecondaryText, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            if (index < filtered.lastIndex) HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 16.dp))
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun KeypadScreen(
    darkTheme: Boolean,
    number: String,
    copiedNumber: String?,
    onPasteCopied: () -> Unit,
    onDismissCopied: () -> Unit,
    onNumberChange: (String) -> Unit,
    onCallClick: (String) -> Unit,
    onOpenSettings: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    val primaryText = if (darkTheme) Color.White else Color.Black
    val keyBg = if (darkTheme) Color(0xFF333333) else Color(0xFFE5E5EA)
    val settingsChipBg = if (darkTheme) Color(0xFF1C1C1E) else Color(0xFFE5E5EA)
    val showCopiedChip = !copiedNumber.isNullOrBlank() && copiedNumber != number.trim()
    val rows = listOf(listOf("1" to "", "2" to "ABC", "3" to "DEF"), listOf("4" to "GHI", "5" to "JKL", "6" to "MNO"), listOf("7" to "PQRS", "8" to "TUV", "9" to "WXYZ"), listOf("*" to "", "0" to "+", "#" to ""))
    Column(
        modifier = Modifier.fillMaxSize().padding(start = 24.dp, end = 24.dp, top = 8.dp, bottom = 86.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    color = settingsChipBg,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .clickable { onOpenSettings() }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Filled.Settings,
                            contentDescription = "Settings",
                            tint = IosBlue,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }
            Box(modifier = Modifier.fillMaxWidth().height(54.dp), contentAlignment = Alignment.Center) {
                Text(number, color = primaryText, fontSize = 36.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
            }
            if (showCopiedChip) {
                Spacer(modifier = Modifier.height(4.dp))
                Surface(
                    color = IosBlue.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.clickable {
                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                        onPasteCopied()
                    }
                ) {
                    Row(
                        modifier = Modifier.padding(start = 14.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Paste copied number",
                                color = IosBlue,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = copiedNumber.orEmpty(),
                                color = primaryText,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Surface(color = IosBlue, shape = RoundedCornerShape(999.dp)) {
                            Text(
                                text = "Paste",
                                color = Color.White,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                            )
                        }
                        IconButton(
                            onClick = onDismissCopied,
                            modifier = Modifier.size(30.dp)
                        ) {
                            Icon(Icons.Filled.Clear, "Dismiss", tint = IosSecondaryText, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            for (row in rows) {
                Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                    for ((digit, letters) in row) {
                        Box(
                            modifier = Modifier.size(74.dp).clip(CircleShape).background(keyBg)
                                .combinedClickable(
                                    onClick = {
                                        DtmfPlayer.playDigit(digit)
                                        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        onNumberChange(number + digit)
                                    },
                                    onLongClick = {
                                        if (digit == "0") {
                                            DtmfPlayer.playDigit("+")
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            onNumberChange("\$number+")
                                        }
                                    }
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(digit, color = primaryText, fontSize = 30.sp, lineHeight = 32.sp)
                                if (letters.isNotEmpty()) Text(letters, color = primaryText.copy(alpha = 0.75f), fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.4.sp)
                            }
                        }
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(20.dp), verticalAlignment = Alignment.CenterVertically) {
                Spacer(modifier = Modifier.size(74.dp))
                Box(modifier = Modifier.size(74.dp).clip(CircleShape).background(IosGreen).clickable { if (number.isNotBlank()) onCallClick(number) }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Call, "Call", tint = Color.White, modifier = Modifier.size(32.dp))
                }
                Box(modifier = Modifier.size(74.dp), contentAlignment = Alignment.Center) {
                    if (number.isNotEmpty()) {
                        Box(modifier = Modifier.size(54.dp).clip(CircleShape).combinedClickable(onClick = { onNumberChange(number.dropLast(1)) }, onLongClick = { onNumberChange("") }), contentAlignment = Alignment.Center) {
                            Text("\\u232B", color = IosSecondaryText, fontSize = 25.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChatGptVoiceOrb(
    isListening: Boolean,
    isSpeaking: Boolean,
    isCalling: Boolean,
    onClick: () -> Unit
) {
    val infinite = rememberInfiniteTransition(label = "chatgpt_orb")
    val breatheScale by infinite.animateFloat(
        initialValue = 0.96f,
        targetValue = if (isSpeaking) 1.09f else if (isListening) 1.05f else 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = if (isSpeaking) 780 else 1900,
                easing = FastOutSlowInEasing
            ),
            repeatMode = RepeatMode.Reverse
        ),
        label = "orb_scale"
    )
    val swirlAngle by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 6.283185f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = if (isSpeaking) 3200 else 6500,
                easing = LinearEasing
            ),
            repeatMode = RepeatMode.Restart
        ),
        label = "orb_swirl"
    )
    val rippleProgress by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2100, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "orb_ripple"
    )

    Box(
        modifier = Modifier
            .size(168.dp)
            .clickable(enabled = !isCalling, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = Offset(size.width / 2f, size.height / 2f)
            val baseRadius = size.minDimension * 0.34f * breatheScale

            // Outer ambient halo
            val haloColor = if (isCalling) IosGreen else Color(0xFF38BDF8)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(haloColor.copy(alpha = 0.34f), Color.Transparent),
                    center = center,
                    radius = baseRadius * 1.65f
                ),
                radius = baseRadius * 1.65f,
                center = center
            )

            // Reactive ripple ring when listening or speaking
            if (isListening || isSpeaking) {
                val rRadius = baseRadius * (1.02f + 0.56f * rippleProgress)
                val rAlpha = (1f - rippleProgress) * 0.42f
                drawCircle(
                    color = if (isCalling) IosGreen.copy(alpha = rAlpha) else Color(0xFF7DD3FC).copy(alpha = rAlpha),
                    radius = rRadius,
                    center = center,
                    style = Stroke(width = 2.dp.toPx())
                )
            }

            // Main ChatGPT sky-blue/emerald luminous orb
            val coreColors = if (isCalling) {
                listOf(Color(0xFFDCFCE7), Color(0xFF34C759), Color(0xFF047857))
            } else {
                listOf(Color(0xFFF8FAFC), Color(0xFFBAE6FD), Color(0xFF38BDF8), Color(0xFF1D4ED8))
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = coreColors,
                    center = Offset(center.x - baseRadius * 0.25f, center.y - baseRadius * 0.28f),
                    radius = baseRadius * 1.25f
                ),
                radius = baseRadius,
                center = center
            )

            // Swirling cloudy highlight blobs inside orb
            val drift = baseRadius * 0.26f
            val blob1 = Offset(
                center.x + cos(swirlAngle) * drift,
                center.y + sin(swirlAngle) * drift
            )
            val blob2 = Offset(
                center.x + cos(swirlAngle + 3.14159f) * drift * 0.85f,
                center.y + sin(swirlAngle + 3.14159f) * drift * 0.85f
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color.White.copy(alpha = 0.62f), Color.Transparent),
                    center = blob1,
                    radius = baseRadius * 0.68f
                ),
                radius = baseRadius * 0.68f,
                center = blob1
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        (if (isCalling) Color(0xFF6EE7B7) else Color(0xFF7DD3FC)).copy(alpha = 0.48f),
                        Color.Transparent
                    ),
                    center = blob2,
                    radius = baseRadius * 0.62f
                ),
                radius = baseRadius * 0.62f,
                center = blob2
            )
        }

        if (isCalling) {
            Icon(Icons.Filled.Call, null, tint = Color.White, modifier = Modifier.size(34.dp))
        }
    }
}

@Composable
private fun VoiceOverlaySheet(
    state: VoiceUiState,
    onMicClick: () -> Unit,
    onSelectVoicePersona: (String) -> Unit,
    onRetry: () -> Unit,
    onClose: () -> Unit,
    onCallDirect: (String, String?) -> Unit
) {
    val sheetBg = Color(0xFF090B10)
    val cardColor = Color(0xFF141822)
    val primaryText = Color.White
    val mutedText = Color(0xFF94A3B8)
    val dividerColor = Color(0xFF232938)
    val skyAccent = Color(0xFF38BDF8)

    val isListening = state.stage == "listening_command" ||
        state.stage == "listening_confirm" ||
        state.stage == "speaking_and_listening"
    val isSpeaking = state.stage == "speaking" ||
        state.stage == "speaking_and_listening" ||
        state.stage == "calling"
    val isCalling = state.stage == "calling"

    BackHandler(enabled = !isCalling) {
        onClose()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.72f))
            .clickable(onClick = { if (!isCalling) onClose() }),
        contentAlignment = Alignment.BottomCenter
    ) {
        Surface(
            color = sheetBg,
            shape = RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp)
                .clickable(enabled = false, onClick = {})
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .width(40.dp)
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.2f))
                )
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (!isCalling && (state.pendingResult != null || state.heardEnglish.isNotEmpty())) {
                        Surface(
                            color = Color.White.copy(alpha = 0.1f),
                            shape = CircleShape,
                            modifier = Modifier.clickable(onClick = onRetry)
                        ) {
                            Text(
                                "Retry",
                                color = Color.White,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                            )
                        }
                    } else {
                        Text(
                            "Voice Mode",
                            color = skyAccent.copy(alpha = 0.9f),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    if (!isCalling) {
                        Surface(color = Color.White.copy(alpha = 0.08f), shape = CircleShape) {
                            Row(modifier = Modifier.padding(2.dp)) {
                                listOf("Breeze", "Sol", "Cove").forEach { persona ->
                                    val selected = state.voicePersona == persona
                                    Box(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(if (selected) skyAccent.copy(alpha = 0.25f) else Color.Transparent)
                                            .clickable { onSelectVoicePersona(persona) }
                                            .padding(horizontal = 10.dp, vertical = 5.dp)
                                    ) {
                                        Text(
                                            text = persona,
                                            color = if (selected) Color(0xFFBAE6FD) else mutedText,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.1f))
                            .clickable(onClick = onClose),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Filled.Clear, "Close", tint = Color.White.copy(alpha = 0.8f), modifier = Modifier.size(18.dp))
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))

                if (!state.callingMessage.isNullOrBlank()) {
                    Surface(
                        color = IosGreen.copy(alpha = 0.2f),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(Icons.Filled.Call, null, tint = Color(0xFF6EE7B7), modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(state.callingMessage, color = Color(0xFF6EE7B7), fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                ChatGptVoiceOrb(
                    isListening = isListening,
                    isSpeaking = isSpeaking,
                    isCalling = isCalling,
                    onClick = onMicClick
                )

                val headline = when (state.stage) {
                    "listening_command" -> "Listening\\u2026 say a name or number"
                    "speaking" -> "Speaking\\u2026"
                    "speaking_and_listening" -> "Speaking \\u00B7 interrupt anytime"
                    "listening_confirm" -> "Who would you like to call?"
                    "calling" -> state.callingMessage ?: "Calling\\u2026"
                    else -> if (state.pendingResult != null && state.pendingResult !is VoiceResult.NoMatch) {
                        "Tap orb & say a name"
                    } else {
                        "Tap orb to speak"
                    }
                }
                Text(
                    text = headline,
                    color = primaryText,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Medium,
                    textAlign = TextAlign.Center
                )

                if (state.bgListeningActive &&
                    (state.stage == "speaking_and_listening" || state.stage == "listening_confirm")
                ) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Live listening active",
                        color = skyAccent.copy(alpha = 0.85f),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        textAlign = TextAlign.Center
                    )
                }

                if (state.interimEnglish.isNotEmpty() && isListening) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Surface(color = skyAccent.copy(alpha = 0.16f), shape = CircleShape) {
                        Text(
                            text = "\\"\${state.interimEnglish}\\"",
                            color = Color(0xFFBAE6FD),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
                        )
                    }
                }

                if (state.promptText.isNotEmpty() && !isCalling) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = state.promptText,
                        color = Color.White.copy(alpha = 0.78f),
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 8.dp)
                    )
                }

                if (state.heardEnglish.isNotEmpty() && state.stage != "listening_command" && !isCalling) {
                    Spacer(modifier = Modifier.height(6.dp))
                    val sub = if (state.replyEnglish.isNotEmpty()) {
                        "Heard: \\"\${state.heardEnglish}\\" \\u00B7 You: \\"\${state.replyEnglish}\\""
                    } else {
                        "Heard: \\"\${state.heardEnglish}\\""
                    }
                    Text(
                        text = sub,
                        color = mutedText,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center
                    )
                }

                if (!state.statusNote.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = state.statusNote,
                        color = Color(0xFFFCD34D),
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                if (!isCalling) {
                    when (val result = state.pendingResult) {
                        is VoiceResult.Number -> {
                            Surface(color = cardColor, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(16.dp)) {
                                    Text("Detected Number", color = mutedText, fontSize = 12.sp)
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(result.number, color = primaryText, fontSize = 24.sp, fontWeight = FontWeight.SemiBold)
                                    Spacer(modifier = Modifier.height(14.dp))
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Button(
                                            onClick = onClose,
                                            shape = RoundedCornerShape(12.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = Color.White.copy(alpha = 0.1f), contentColor = Color.White),
                                            modifier = Modifier.weight(1f).height(46.dp)
                                        ) {
                                            Text("Cancel", fontWeight = FontWeight.SemiBold)
                                        }
                                        Button(
                                            onClick = { onCallDirect(result.number, null) },
                                            shape = RoundedCornerShape(12.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = IosGreen, contentColor = Color.White),
                                            modifier = Modifier.weight(1f).height(46.dp)
                                        ) {
                                            Text("Call", fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }
                        }
                        is VoiceResult.Matches -> {
                            Surface(color = cardColor, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                                Column {
                                    result.contacts.forEachIndexed { idx, contact ->
                                        val engName = toEnglishScript(contact.name)
                                        val isBeingSpoken = state.speakingIndex == idx
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .background(if (isBeingSpoken) skyAccent.copy(alpha = 0.16f) else Color.Transparent)
                                                .clickable { onCallDirect(contact.number, contact.name) }
                                                .padding(horizontal = 14.dp, vertical = 12.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(32.dp)
                                                    .clip(CircleShape)
                                                    .background(if (isBeingSpoken) skyAccent else Color.White.copy(alpha = 0.12f)),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Text(
                                                    "\${idx + 1}",
                                                    color = if (isBeingSpoken) sheetBg else Color(0xFF7DD3FC),
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(12.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(engName, color = primaryText, fontSize = 16.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                Text(contact.number, color = mutedText, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                            }
                                            Box(
                                                modifier = Modifier.size(36.dp).clip(CircleShape).background(IosGreen),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(Icons.Filled.Call, "Call", tint = Color.White, modifier = Modifier.size(18.dp))
                                            }
                                        }
                                        if (idx < result.contacts.lastIndex) {
                                            HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 58.dp))
                                        }
                                    }
                                }
                            }
                        }
                        is VoiceResult.NoMatch -> {
                            Surface(color = cardColor, shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("No matching contact found", color = primaryText, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = "Heard: \\"\${state.heardEnglish.ifBlank { "nothing" }}\\" \\u00B7 Tap the orb to try again",
                                        color = mutedText,
                                        fontSize = 12.sp,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        }
                        null -> Unit
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))
            }
        }
    }
}

private fun groupedItemShape(index: Int, total: Int): Shape = when {
    total <= 1 -> RoundedCornerShape(12.dp)
    index == 0 -> RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp)
    index == total - 1 -> RoundedCornerShape(bottomStart = 12.dp, bottomEnd = 12.dp)
    else -> RectangleShape
}

@Composable
fun MicCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.085f
        drawRoundRect(tint, Offset(w * 0.35f, h * 0.12f), Size(w * 0.30f, h * 0.46f), CornerRadius(w * 0.15f))
        drawArc(tint, 0f, 180f, false, Offset(w * 0.20f, h * 0.34f), Size(w * 0.60f, h * 0.38f), style = Stroke(stroke, cap = StrokeCap.Round))
        drawLine(tint, Offset(w * 0.50f, h * 0.72f), Offset(w * 0.50f, h * 0.88f), stroke, StrokeCap.Round)
        drawLine(tint, Offset(w * 0.32f, h * 0.88f), Offset(w * 0.68f, h * 0.88f), stroke, StrokeCap.Round)
    }
}

@Composable
private fun VoiceSpeakerCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height; val stroke = w * 0.08f
        val p = Path().apply {
            moveTo(w * 0.14f, h * 0.38f); lineTo(w * 0.34f, h * 0.38f); lineTo(w * 0.56f, h * 0.20f)
            lineTo(w * 0.56f, h * 0.80f); lineTo(w * 0.34f, h * 0.62f); lineTo(w * 0.14f, h * 0.62f); close()
        }
        drawPath(p, tint)
        drawArc(tint, -42f, 84f, false, Offset(w * 0.44f, h * 0.32f), Size(w * 0.30f, h * 0.36f), style = Stroke(stroke, cap = StrokeCap.Round))
        drawArc(tint, -45f, 90f, false, Offset(w * 0.46f, h * 0.18f), Size(w * 0.44f, h * 0.64f), style = Stroke(stroke, cap = StrokeCap.Round))
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/MainActivity.kt',
    content: `package com.pahar.iosdialer

import android.Manifest
import android.app.Activity
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.content.ClipboardManager
import android.os.Looper
import android.provider.ContactsContract
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import java.io.File
import java.util.Locale
import java.util.concurrent.Executors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private data class TtsSpeechChunk(val text: String, val contactIndex: Int)

class MainActivity : ComponentActivity() {
    private val requiredPermissions = arrayOf(
        Manifest.permission.CALL_PHONE,
        Manifest.permission.READ_CONTACTS,
        Manifest.permission.READ_CALL_LOG
    )
    private val requestPermissionsList: Array<String>
        get() = buildList {
            add(Manifest.permission.CALL_PHONE)
            add(Manifest.permission.READ_CONTACTS)
            add(Manifest.permission.READ_CALL_LOG)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }.toTypedArray()

    private var hasAllPermissions by mutableStateOf(false)
    private var isDefaultDialer by mutableStateOf(false)
    private var selectedTab by mutableIntStateOf(2)
    private val tabBackStack = ArrayDeque<Int>()
    private var dialNumber by mutableStateOf("")
    private var copiedPhoneNumber by mutableStateOf<String?>(null)
    private var dismissedCopiedNumber: String? = null
    private var recentsList by mutableStateOf<List<RecentCall>>(emptyList())
    private var contactsList by mutableStateOf<List<Contact>>(emptyList())
    private var voicePersona by mutableStateOf("Breeze")
    private var themeMode by mutableStateOf("system")
    private var voiceState by mutableStateOf(VoiceUiState())
    private var autoCallRecordEnabled by mutableStateOf(false)
    private var savedRecordings by mutableStateOf<List<CallRecordingFile>>(emptyList())
    private var refreshTick by mutableIntStateOf(0)
    private var rolePromptShown = false
    private var optionalPermsPromptShown = false
    private var updateState by mutableStateOf(UpdateUiState())
    private var lastUpdateCheckMs = 0L
    private val updateExecutor = Executors.newSingleThreadExecutor()

    private var isListeningForConfirmation = false
    private var confirmRetryCount = 0
    private var bgRestartCount = 0
    private var voiceSessionId = 0
    private var pendingCallNumber: String? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private var activeUtteranceId: String? = null
    private var ttsFallbackRunnable: Runnable? = null

    private var speechRecognizer: SpeechRecognizer? = null
    private var pendingMicActionForConfirm: Boolean? = null
    private var isTtsSpeakingNow = false
    private var activeSpokenIndex = -1
    private var activeChunkStartedAtMs = 0L
    private var activeSpeechChunks: List<TtsSpeechChunk> = emptyList()
    private var activeSpeechChunkPos = 0
    private var needsBgListenRestartAfterChunk = false
    private val mutedStreams = LinkedHashSet<Int>()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val allGranted = requiredPermissions.all { perm ->
            results[perm] == true ||
                ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED
        }
        hasAllPermissions = allGranted
        isDefaultDialer = checkIsDefaultDialer()
        if (allGranted) {
            refreshTick++
        }
    }

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val forConfirm = pendingMicActionForConfirm ?: false
        pendingMicActionForConfirm = null
        if (!voiceState.isOpen) return@registerForActivityResult
        if (granted && SpeechRecognizer.isRecognitionAvailable(this)) {
            startHeadlessListening(forConfirmation = forConfirm, expectedSession = voiceSessionId)
        } else {
            launchFallbackSpeechPopup(forConfirmation = forConfirm)
        }
    }

    private val autoRecordMicLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            autoCallRecordEnabled = true
            CallHolder.setAutoRecordEnabled(this, true)
            Toast.makeText(this, "Auto call recording enabled", Toast.LENGTH_SHORT).show()
        } else {
            autoCallRecordEnabled = false
            CallHolder.setAutoRecordEnabled(this, false)
            Toast.makeText(this, "Microphone permission needed for call recording", Toast.LENGTH_SHORT).show()
        }
    }

    private val roleLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        isDefaultDialer = checkIsDefaultDialer()
        hasAllPermissions = checkAllPermissionsGranted()
        if (hasAllPermissions) {
            refreshTick++
        } else {
            permissionLauncher.launch(requestPermissionsList)
        }
    }

    private val speechLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode != Activity.RESULT_OK) {
            if (!isListeningForConfirmation && voiceState.pendingResult == null) {
                voiceState = VoiceUiState(isOpen = false)
            } else {
                voiceState = voiceState.copy(stage = "idle", bgListeningActive = false)
            }
            return@registerForActivityResult
        }
        val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS).orEmpty()
        if (isListeningForConfirmation) {
            handleVoiceConfirmationResult(spoken, isPartial = false, fromBackground = false)
        } else {
            handleInitialVoiceResult(spoken)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleDialIntent(intent)
        val prefs = getSharedPreferences("idialer_prefs", MODE_PRIVATE)
        voicePersona = prefs.getString("voice_persona", "Breeze") ?: "Breeze"
        themeMode = prefs.getString("theme_mode", "system") ?: "system"
        autoCallRecordEnabled = CallHolder.isAutoRecordEnabled(this)
        initTextToSpeech()

        isDefaultDialer = checkIsDefaultDialer()
        hasAllPermissions = checkAllPermissionsGranted()

        // Android 13/14+ me pehle ROLE_DIALER mangna zaroori hai taaki READ_CALL_LOG block na ho
        if (!isDefaultDialer) {
            requestDefaultDialerRole(force = false)
        } else if (!hasAllPermissions) {
            permissionLauncher.launch(requestPermissionsList)
        } else if (!optionalPermsPromptShown &&
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            optionalPermsPromptShown = true
            permissionLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
        }

        setContent {
            val systemDark = androidx.compose.foundation.isSystemInDarkTheme()
            val resolvedDark = when (themeMode) {
                "dark" -> true
                "light" -> false
                else -> systemDark
            }
            IDialerTheme(darkTheme = resolvedDark) {
                LaunchedEffect(hasAllPermissions, refreshTick) {
                    if (hasAllPermissions) {
                        recentsList = withContext(Dispatchers.IO) { loadRecentCalls(this@MainActivity) }
                        contactsList = withContext(Dispatchers.IO) { loadContacts(this@MainActivity) }
                    }
                }
                LaunchedEffect(refreshTick, CallHolder.recordingsTick) {
                    savedRecordings = withContext(Dispatchers.IO) { listSavedRecordings(this@MainActivity) }
                }

                IDialerApp(
                    hasPermissions = hasAllPermissions,
                    isDefaultDialer = isDefaultDialer,
                    darkTheme = resolvedDark,
                    themeMode = themeMode,
                    onSelectThemeMode = { mode -> updateThemeMode(mode) },
                    selectedTab = selectedTab,
                    onSelectTab = { navigateToTab(it) },
                    onStepBackTab = { stepBackTab() },
                    dialNumber = dialNumber,
                    onDialNumberChange = { dialNumber = it },
                    copiedPhoneNumber = copiedPhoneNumber,
                    onPasteCopiedNumber = {
                        val num = copiedPhoneNumber
                        if (!num.isNullOrBlank()) {
                            dialNumber = num
                            dismissedCopiedNumber = num
                            copiedPhoneNumber = null
                        }
                    },
                    onDismissCopiedNumber = {
                        dismissedCopiedNumber = copiedPhoneNumber
                        copiedPhoneNumber = null
                    },
                    recents = recentsList,
                    contacts = contactsList,
                    voiceState = voiceState.copy(voicePersona = voicePersona),
                    onVoiceFabClick = { startInstantVoiceSession() },
                    onVoiceMicClick = { handleVoiceMicClick() },
                    onSelectVoicePersona = { persona -> updateVoicePersona(persona) },
                    onCloseVoice = { resetVoiceFlow() },
                    onVoiceDirectCall = { number, name ->
                        announceAndPlaceCall(number, name, name ?: number)
                    },
                    onRequestPermissions = { permissionLauncher.launch(requestPermissionsList) },
                    onRequestDefaultDialer = { requestDefaultDialerRole(force = true) },
                    onOpenAppSettings = { openAppSettings() },
                    onPlaceCall = { number -> placeCall(this@MainActivity, number) },
                    onSaveContact = { number -> openAddContactIntent(number) },
                    onReturnToCall = { openInCallScreen() },
                    updateState = updateState,
                    onCheckForUpdates = {
                        Toast.makeText(this@MainActivity, "Checking for updates\\u2026", Toast.LENGTH_SHORT).show()
                        checkRemoteUpdateInBackground(force = true)
                    },
                    onInstallUpdate = { startRemoteUpdateDownload() },
                    onDismissUpdate = {
                        val code = updateState.available?.versionCode
                        updateState = updateState.copy(dismissedVersionCode = code)
                    },
                    autoCallRecordEnabled = autoCallRecordEnabled,
                    savedRecordings = savedRecordings,
                    onToggleAutoCallRecord = { enabled -> toggleAutoCallRecord(enabled) },
                    onDeleteRecording = { rec -> deleteSavedRecording(rec) },
                    onRefreshRecordings = { refreshTick++ }
                )
            }
        }

        checkRemoteUpdateInBackground(force = true)
    }

    private fun updateThemeMode(mode: String) {
        themeMode = mode
        try {
            getSharedPreferences("idialer_prefs", MODE_PRIVATE)
                .edit()
                .putString("theme_mode", mode)
                .apply()
        } catch (_: Exception) {}
    }

    private fun toggleAutoCallRecord(enabled: Boolean) {
        if (enabled && !hasRecordAudioPermission()) {
            autoRecordMicLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        autoCallRecordEnabled = enabled
        CallHolder.setAutoRecordEnabled(this, enabled)
    }

    private fun deleteSavedRecording(entry: CallRecordingFile) {
        deleteCallRecordingEntry(this, entry)
        refreshTick++
    }

    private fun navigateToTab(nextTab: Int) {
        if (nextTab == selectedTab) return
        if (nextTab == 2) {
            tabBackStack.clear()
        } else {
            if (tabBackStack.lastOrNull() != selectedTab) {
                tabBackStack.addLast(selectedTab)
                while (tabBackStack.size > 6) {
                    tabBackStack.removeFirst()
                }
            }
        }
        selectedTab = nextTab
    }

    private fun stepBackTab() {
        if (tabBackStack.isNotEmpty()) {
            selectedTab = tabBackStack.removeLast()
        } else if (selectedTab != 2) {
            selectedTab = 2
        }
    }

    private fun refreshClipboardPhoneNumber() {
        try {
            val cm = getSystemService(ClipboardManager::class.java) ?: return
            if (!cm.hasPrimaryClip()) {
                copiedPhoneNumber = null
                return
            }
            val clip = cm.primaryClip ?: return
            if (clip.itemCount <= 0) return
            val rawText = clip.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
            val extracted = extractClipboardPhoneNumber(rawText)
            if (extracted != null) {
                if (extracted != dismissedCopiedNumber && extracted != dialNumber.trim()) {
                    copiedPhoneNumber = extracted
                }
            } else {
                copiedPhoneNumber = null
            }
        } catch (_: Exception) {
        }
    }

    private fun openAddContactIntent(rawNumber: String) {
        val cleanNumber = rawNumber.trim()
        if (cleanNumber.isBlank()) return
        val insertIntent = Intent(ContactsContract.Intents.Insert.ACTION).apply {
            type = ContactsContract.RawContacts.CONTENT_TYPE
            putExtra(ContactsContract.Intents.Insert.PHONE, cleanNumber)
        }
        try {
            startActivity(insertIntent)
        } catch (_: ActivityNotFoundException) {
            val fallback = Intent(Intent.ACTION_INSERT_OR_EDIT).apply {
                type = ContactsContract.Contacts.CONTENT_ITEM_TYPE
                putExtra(ContactsContract.Intents.Insert.PHONE, cleanNumber)
            }
            try {
                startActivity(fallback)
            } catch (_: Exception) {
                Toast.makeText(this, "Could not open Contacts app", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun openInCallScreen() {
        val intent = Intent(this, InCallActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        try { startActivity(intent) } catch (_: Exception) {}
    }

    private fun checkRemoteUpdateInBackground(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastUpdateCheckMs < 120_000L) return
        lastUpdateCheckMs = now
        updateExecutor.execute {
            val info = checkForRemoteUpdate(applicationContext)
            mainHandler.post {
                if (isFinishing || isDestroyed) return@post
                if (info != null) {
                    val keepDismissed = if (updateState.dismissedVersionCode == info.versionCode) {
                        info.versionCode
                    } else {
                        null
                    }
                    updateState = UpdateUiState(
                        available = info,
                        dismissedVersionCode = keepDismissed
                    )
                } else {
                    updateState = UpdateUiState()
                }
            }
        }
    }

    private fun startRemoteUpdateDownload() {
        val info = updateState.available ?: return
        openUpdateDownloadInBrowser(this, info.downloadUrl)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            refreshClipboardPhoneNumber()
        }
    }

    override fun onResume() {
        super.onResume()
        isDefaultDialer = checkIsDefaultDialer()
        hasAllPermissions = checkAllPermissionsGranted()
        if (hasAllPermissions) refreshTick++
        checkRemoteUpdateInBackground(force = false)
        mainHandler.postDelayed({
            if (!isFinishing && !isDestroyed) {
                refreshClipboardPhoneNumber()
            }
        }, 180L)
    }

    override fun onPause() {
        if (voiceState.isOpen && voiceState.stage != "calling") {
            clearVoiceTimers()
            stopTtsPlaybackOnly()
            destroySpeechRecognizer()
            voiceSessionId++
            voiceState = voiceState.copy(stage = "idle", bgListeningActive = false)
        }
        restoreAllMutedStreams()
        super.onPause()
    }

    override fun onDestroy() {
        clearVoiceTimers()
        destroySpeechRecognizer()
        restoreAllMutedStreams()
        try { updateExecutor.shutdownNow() } catch (_: Exception) {}
        tts?.stop()
        tts?.shutdown()
        tts = null
        super.onDestroy()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleDialIntent(intent)
    }

    private fun muteBeepStreams(includeMusic: Boolean) {
        val am = getSystemService(AudioManager::class.java) ?: return
        val targets = if (includeMusic) {
            intArrayOf(
                AudioManager.STREAM_NOTIFICATION,
                AudioManager.STREAM_SYSTEM,
                AudioManager.STREAM_MUSIC
            )
        } else {
            intArrayOf(
                AudioManager.STREAM_NOTIFICATION,
                AudioManager.STREAM_SYSTEM
            )
        }
        for (stream in targets) {
            if (stream !in mutedStreams) {
                try {
                    if (!am.isStreamMute(stream)) {
                        am.adjustStreamVolume(stream, AudioManager.ADJUST_MUTE, 0)
                        mutedStreams.add(stream)
                    }
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun unmuteMusicStreamForTts() {
        val am = getSystemService(AudioManager::class.java) ?: return
        if (AudioManager.STREAM_MUSIC in mutedStreams) {
            try {
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0)
            } catch (_: Exception) {
            }
            mutedStreams.remove(AudioManager.STREAM_MUSIC)
        }
    }

    private fun restoreAllMutedStreams() {
        if (mutedStreams.isEmpty()) return
        val am = getSystemService(AudioManager::class.java)
        val snapshot = mutedStreams.toList()
        mutedStreams.clear()
        if (am == null) return
        for (stream in snapshot) {
            try {
                am.adjustStreamVolume(stream, AudioManager.ADJUST_UNMUTE, 0)
            } catch (_: Exception) {
            }
        }
    }

    private fun scheduleRestoreMutedStreamsIfIdle() {
        mainHandler.postDelayed({
            if (!voiceState.isOpen || voiceState.stage == "idle") {
                restoreAllMutedStreams()
            }
        }, 260L)
    }

    private fun clearVoiceTimers() {
        activeUtteranceId = null
        ttsFallbackRunnable?.let { mainHandler.removeCallbacks(it) }
        ttsFallbackRunnable = null
        mainHandler.removeCallbacksAndMessages(null)
    }

    private fun stopTtsPlaybackOnly() {
        activeUtteranceId = null
        ttsFallbackRunnable?.let { mainHandler.removeCallbacks(it) }
        ttsFallbackRunnable = null
        isTtsSpeakingNow = false
        activeSpokenIndex = -1
        activeSpeechChunks = emptyList()
        activeSpeechChunkPos = 0
        needsBgListenRestartAfterChunk = false
        try { tts?.stop() } catch (_: Exception) {}
        if (voiceState.speakingIndex != -1) {
            voiceState = voiceState.copy(speakingIndex = -1)
        }
    }

    private fun destroySpeechRecognizer() {
        val sr = speechRecognizer
        speechRecognizer = null
        if (sr != null) {
            if (!isTtsSpeakingNow) {
                muteBeepStreams(includeMusic = true)
            }
            try { sr.cancel() } catch (_: Exception) {}
            try { sr.destroy() } catch (_: Exception) {}
        }
        if (voiceState.bgListeningActive) {
            voiceState = voiceState.copy(bgListeningActive = false)
        }
    }

    private fun hasRecordAudioPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun canUseHeadlessRecognizer(): Boolean =
        hasRecordAudioPermission() && SpeechRecognizer.isRecognitionAvailable(this)

    private fun isNetworkConnected(): Boolean {
        return try {
            val cm = getSystemService(ConnectivityManager::class.java) ?: return true
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } catch (_: Exception) {
            true
        }
    }

    private fun updateVoicePersona(persona: String) {
        if (persona == voicePersona) return
        voicePersona = persona
        voiceState = voiceState.copy(voicePersona = persona)
        try {
            getSharedPreferences("idialer_prefs", MODE_PRIVATE)
                .edit()
                .putString("voice_persona", persona)
                .apply()
        } catch (_: Exception) {
        }
        tts?.let { engine ->
            if (ttsReady) {
                applyChatGptNeuralVoice(engine, persona)
            }
        }
    }

    private fun applyChatGptNeuralVoice(engine: TextToSpeech, persona: String) {
        try {
            val online = isNetworkConnected()
            val available = engine.voices.orEmpty()
            val preferredNames = when (persona) {
                "Sol" -> listOf("en-in-x-end-network", "en-in-x-ahp-network", "en-in-x-end-local", "en-in-x-ahp-local", "en-in-x-ene-network")
                "Cove" -> listOf("en-in-x-cxx-network", "en-in-x-eef-network", "en-in-x-cxx-local", "en-in-x-eef-local", "en-in-x-end-network")
                else -> listOf("en-in-x-enc-network", "en-in-x-ene-network", "en-in-x-enc-local", "en-in-x-ene-local", "en-in-x-ahp-network")
            }

            var bestVoice: Voice? = null
            var bestScore = Int.MIN_VALUE

            for (v in available) {
                val loc = v.locale ?: continue
                if (!loc.language.equals("en", ignoreCase = true)) continue
                val features = v.features.orEmpty()
                if (features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue
                if (!online && v.isNetworkConnectionRequired) continue

                val n = v.name.lowercase()
                var score = 0

                val exactIdx = preferredNames.indexOfFirst { n.contains(it) }
                if (exactIdx >= 0) {
                    score += 130 - (exactIdx * 12)
                }

                // Strictly prioritize authentic Indian English (en-IN) accent over US/UK accents
                if (loc.country.equals("IN", ignoreCase = true) || n.startsWith("en-in")) score += 120
                else if (loc.country.equals("GB", ignoreCase = true)) score += 26
                else if (loc.country.equals("US", ignoreCase = true)) score += 18
                else score += 8

                when {
                    v.quality >= Voice.QUALITY_VERY_HIGH -> score += 52
                    v.quality >= Voice.QUALITY_HIGH -> score += 36
                    v.quality >= Voice.QUALITY_NORMAL -> score += 12
                }

                // Prefer Google's rich cloud Neural/WaveNet voices when online for ChatGPT-like warmth
                if (online && (v.isNetworkConnectionRequired || n.contains("network"))) {
                    score += 42
                } else if (!online && !v.isNetworkConnectionRequired) {
                    score += 24
                }

                if (n.contains("neural") || n.contains("natural") || n.contains("wavenet") || n.contains("studio") || n.contains("hd")) {
                    score += 28
                }
                if (n.contains("espeak") || n.contains("pico") || n.contains("legacy") || n.contains("compact")) {
                    score -= 60
                }

                if (score > bestScore) {
                    bestScore = score
                    bestVoice = v
                }
            }

            if (bestVoice != null) {
                engine.voice = bestVoice
            }

            // Natural human pitch & cadence (avoid artificial pitch-warping on neural voices)
            when (persona) {
                "Sol" -> {
                    engine.setPitch(0.98f)
                    engine.setSpeechRate(0.96f)
                }
                "Cove" -> {
                    engine.setPitch(0.97f)
                    engine.setSpeechRate(0.99f)
                }
                else -> {
                    engine.setPitch(1.0f)
                    engine.setSpeechRate(0.99f)
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun configureTtsEngine(engine: TextToSpeech) {
        val res = engine.setLanguage(Locale("en", "IN"))
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.setLanguage(Locale.US)
        }
        applyChatGptNeuralVoice(engine, voicePersona)
        engine.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
        )
        ttsReady = true
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                runOnUiThread { handleTtsFinished(utteranceId) }
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                runOnUiThread { handleTtsFinished(utteranceId) }
            }
            override fun onError(utteranceId: String?, errorCode: Int) {
                runOnUiThread { handleTtsFinished(utteranceId) }
            }
        })
    }

    private fun initTextToSpeech(useDefaultFallback: Boolean = false) {
        val listener = TextToSpeech.OnInitListener { status ->
            if (status == TextToSpeech.SUCCESS) {
                val engine = tts ?: return@OnInitListener
                configureTtsEngine(engine)
            } else if (!useDefaultFallback) {
                try { tts?.shutdown() } catch (_: Exception) {}
                tts = null
                initTextToSpeech(useDefaultFallback = true)
            }
        }
        // Prefer Google Speech Services (far warmer neural voices than OEM engines) with clean fallback
        tts = if (!useDefaultFallback) {
            try {
                TextToSpeech(this, listener, "com.google.android.tts")
            } catch (_: Exception) {
                TextToSpeech(this, listener)
            }
        } else {
            TextToSpeech(this, listener)
        }
    }

    private fun handleTtsFinished(utteranceId: String?) {
        if (utteranceId == null || utteranceId != activeUtteranceId) return
        activeUtteranceId = null
        ttsFallbackRunnable?.let { mainHandler.removeCallbacks(it) }
        ttsFallbackRunnable = null

        when {
            utteranceId.startsWith("DO_CALL_") -> {
                isTtsSpeakingNow = false
                restoreAllMutedStreams()
                val numberToCall = pendingCallNumber
                pendingCallNumber = null
                voiceState = VoiceUiState(isOpen = false)
                if (!numberToCall.isNullOrBlank()) {
                    placeCall(this@MainActivity, numberToCall)
                }
            }
            utteranceId.startsWith("CLOSE_AFTER_") -> {
                isTtsSpeakingNow = false
                restoreAllMutedStreams()
                voiceState = VoiceUiState(isOpen = false)
            }
            utteranceId.startsWith("CHUNK_") -> {
                val expectedSession = voiceSessionId
                activeSpeechChunkPos++
                if (activeSpeechChunkPos < activeSpeechChunks.size) {
                    val needRestart = needsBgListenRestartAfterChunk && canUseHeadlessRecognizer()
                    if (needRestart) {
                        needsBgListenRestartAfterChunk = false
                        startHeadlessListening(forConfirmation = true, expectedSession = expectedSession)
                    }
                    mainHandler.postDelayed({
                        if (!isFinishing && voiceSessionId == expectedSession && voiceState.isOpen) {
                            playNextSpeechChunk(expectedSession)
                        }
                    }, if (needRestart) 420L else 160L)
                } else {
                    isTtsSpeakingNow = false
                    activeSpokenIndex = -1
                    needsBgListenRestartAfterChunk = false
                    val pending = voiceState.pendingResult
                    if (pending != null && pending !is VoiceResult.NoMatch) {
                        voiceState = voiceState.copy(
                            stage = "listening_confirm",
                            speakingIndex = -1
                        )
                        if (canUseHeadlessRecognizer()) {
                            // Keep beep streams muted while waiting silently for user reply
                            muteBeepStreams(includeMusic = true)
                            if (speechRecognizer == null) {
                                startHeadlessListening(forConfirmation = true, expectedSession = expectedSession)
                            }
                        } else {
                            restoreAllMutedStreams()
                            mainHandler.postDelayed({
                                if (!isFinishing && voiceSessionId == expectedSession && voiceState.isOpen && voiceState.pendingResult != null) {
                                    launchFallbackSpeechPopup(forConfirmation = true)
                                }
                            }, 240L)
                        }
                    } else {
                        voiceState = voiceState.copy(stage = "idle", speakingIndex = -1)
                        scheduleRestoreMutedStreamsIfIdle()
                    }
                }
            }
            utteranceId.startsWith("INFO_ONLY_") -> {
                isTtsSpeakingNow = false
                restoreAllMutedStreams()
                voiceState = voiceState.copy(stage = "idle")
            }
        }
    }

    private fun speakSingleTts(text: String, prefix: String, isCallingAnnouncement: Boolean, settleDelayMs: Long) {
        val utteranceId = "\${prefix}_\${System.currentTimeMillis()}"
        activeUtteranceId = utteranceId
        isTtsSpeakingNow = true

        mainHandler.postDelayed({
            if (isFinishing || activeUtteranceId != utteranceId) return@postDelayed
            unmuteMusicStreamForTts()
            val engine = tts
            if (ttsReady && engine != null) {
                val params = Bundle().apply {
                    putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
                    putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f)
                }
                val fallbackDelay = if (isCallingAnnouncement) {
                    (text.length * 80L + 900L).coerceIn(1400L, 3000L)
                } else {
                    (text.length * 95L + 1100L).coerceIn(1600L, 5000L)
                }
                val fallback = Runnable { handleTtsFinished(utteranceId) }
                ttsFallbackRunnable = fallback
                mainHandler.postDelayed(fallback, fallbackDelay)

                val status = engine.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
                if (status != TextToSpeech.SUCCESS) {
                    handleTtsFinished(utteranceId)
                }
            } else {
                val fallback = Runnable { handleTtsFinished(utteranceId) }
                ttsFallbackRunnable = fallback
                mainHandler.postDelayed(fallback, if (isCallingAnnouncement) 750L else 950L)
            }
        }, settleDelayMs)
    }

    private fun speakPrompt(text: String, prefix: String, isCallingAnnouncement: Boolean = false) {
        clearVoiceTimers()
        destroySpeechRecognizer()
        activeSpeechChunks = emptyList()
        activeSpeechChunkPos = 0
        activeSpokenIndex = -1
        needsBgListenRestartAfterChunk = false
        voiceState = voiceState.copy(
            isOpen = true,
            stage = if (isCallingAnnouncement) "calling" else "speaking",
            promptText = text,
            speakingIndex = -1,
            bgListeningActive = false,
            callingMessage = if (isCallingAnnouncement) text else null
        )
        speakSingleTts(text, prefix, isCallingAnnouncement, if (isCallingAnnouncement) 240L else 320L)
    }

    private fun playNextSpeechChunk(expectedSession: Int) {
        if (voiceSessionId != expectedSession || activeSpeechChunkPos >= activeSpeechChunks.size) return
        val chunk = activeSpeechChunks[activeSpeechChunkPos]
        activeSpokenIndex = chunk.contactIndex
        activeChunkStartedAtMs = System.currentTimeMillis()
        voiceState = voiceState.copy(speakingIndex = chunk.contactIndex)
        speakSingleTts(chunk.text, "CHUNK", isCallingAnnouncement = false, settleDelayMs = 80L)
    }

    private fun speakChunksWithBackgroundListening(
        chunks: List<TtsSpeechChunk>,
        displayPrompt: String
    ) {
        clearVoiceTimers()
        destroySpeechRecognizer()
        val mySession = ++voiceSessionId
        confirmRetryCount = 0
        bgRestartCount = 0
        activeSpeechChunks = chunks
        activeSpeechChunkPos = 0
        needsBgListenRestartAfterChunk = false
        isTtsSpeakingNow = true

        val liveBgAvailable = canUseHeadlessRecognizer()
        voiceState = voiceState.copy(
            isOpen = true,
            stage = if (liveBgAvailable) "speaking_and_listening" else "speaking",
            promptText = displayPrompt,
            interimEnglish = "",
            statusNote = null,
            bgListeningActive = liveBgAvailable
        )

        // Turn ON background listening while beep streams are muted, then start speaking after chime window
        if (liveBgAvailable) {
            startHeadlessListening(forConfirmation = true, expectedSession = mySession)
            mainHandler.postDelayed({
                if (!isFinishing && voiceSessionId == mySession && voiceState.isOpen) {
                    playNextSpeechChunk(mySession)
                }
            }, 420L)
        } else {
            playNextSpeechChunk(mySession)
        }
    }

    private fun startInstantVoiceSession() {
        clearVoiceTimers()
        stopTtsPlaybackOnly()
        destroySpeechRecognizer()
        voiceSessionId++
        confirmRetryCount = 0
        bgRestartCount = 0
        pendingCallNumber = null
        voiceState = VoiceUiState(isOpen = true, stage = "listening_command")
        launchVoiceRecognition(forConfirmation = false)
    }

    private fun handleVoiceMicClick() {
        if (voiceState.stage == "calling") return
        if (voiceState.stage == "speaking_and_listening") {
            // Stop reading names and stay in active silent listening mode
            stopTtsPlaybackOnly()
            muteBeepStreams(includeMusic = true)
            voiceState = voiceState.copy(stage = "listening_confirm")
            if (speechRecognizer == null) {
                bgRestartCount = 0
                launchVoiceRecognition(forConfirmation = true)
            }
            return
        }
        if (voiceState.stage == "speaking" || voiceState.stage == "listening_command" || voiceState.stage == "listening_confirm") {
            clearVoiceTimers()
            stopTtsPlaybackOnly()
            destroySpeechRecognizer()
            voiceSessionId++
            voiceState = voiceState.copy(stage = "idle", bgListeningActive = false)
            scheduleRestoreMutedStreamsIfIdle()
            return
        }
        val pending = voiceState.pendingResult
        if (pending != null && pending !is VoiceResult.NoMatch) {
            bgRestartCount = 0
            launchVoiceRecognition(forConfirmation = true)
        } else {
            launchVoiceRecognition(forConfirmation = false)
        }
    }

    private fun resetVoiceFlow() {
        clearVoiceTimers()
        stopTtsPlaybackOnly()
        destroySpeechRecognizer()
        voiceSessionId++
        confirmRetryCount = 0
        bgRestartCount = 0
        pendingCallNumber = null
        voiceState = VoiceUiState(isOpen = false)
        scheduleRestoreMutedStreamsIfIdle()
    }

    private fun announceAndPlaceCall(number: String, name: String?, replyText: String) {
        clearVoiceTimers()
        stopTtsPlaybackOnly()
        destroySpeechRecognizer()
        voiceSessionId++
        val label = name?.let { toEnglishScript(it) }?.takeIf { it.isNotBlank() } ?: number
        val spokenLabel = if (name != null && toEnglishScript(name).isNotBlank()) label else formatNumberForSpeech(number)
        val callMsg = "Calling \$label"
        pendingCallNumber = number
        voiceState = voiceState.copy(
            isOpen = true,
            stage = "calling",
            interimEnglish = "",
            replyEnglish = replyText,
            callingMessage = callMsg,
            pendingResult = null,
            statusNote = null,
            speakingIndex = -1,
            bgListeningActive = false
        )
        speakPrompt("Calling \$spokenLabel now.", "DO_CALL", isCallingAnnouncement = true)
    }

    private fun handleInitialVoiceResult(spoken: List<String>) {
        confirmRetryCount = 0
        bgRestartCount = 0
        val englishHeard = toEnglishScript(spoken.firstOrNull().orEmpty())
        val parsed = parseVoiceCommand(spoken, contactsList)
        voiceState = VoiceUiState(
            isOpen = true,
            heardEnglish = englishHeard,
            pendingResult = parsed,
            voicePersona = voicePersona
        )

        when (parsed) {
            is VoiceResult.NoMatch -> {
                speakPrompt("Sorry, I couldn't find that contact. Please say the name once more.", "INFO_ONLY")
            }
            is VoiceResult.Number -> {
                val chunks = listOf(
                    TtsSpeechChunk(formatNumberForSpeech(parsed.number), 0),
                    TtsSpeechChunk("Should I dial this number?", -1)
                )
                speakChunksWithBackgroundListening(
                    chunks,
                    "\${parsed.number} — Should I dial this number?"
                )
            }
            is VoiceResult.Matches -> {
                if (parsed.contacts.size == 1) {
                    val engName = toEnglishScript(parsed.contacts.first().name)
                    val chunks = listOf(
                        TtsSpeechChunk("I found \$engName.", 0),
                        TtsSpeechChunk("Should I call \$engName?", -1)
                    )
                    speakChunksWithBackgroundListening(
                        chunks,
                        "I found \$engName — Should I call them?"
                    )
                } else {
                    val nameList = parsed.contacts.map { toEnglishScript(it.name) }
                    val chunks = buildList {
                        nameList.forEachIndexed { idx, name ->
                            val spokenChunk = when (idx) {
                                0 -> "I found \$name"
                                nameList.lastIndex -> "and \$name."
                                else -> name
                            }
                            add(TtsSpeechChunk(spokenChunk, idx))
                        }
                        add(TtsSpeechChunk("Who would you like to call?", -1))
                    }
                    speakChunksWithBackgroundListening(
                        chunks,
                        "\${nameList.joinToString(", ")} — Who would you like to call?"
                    )
                }
            }
        }
    }

    private fun handleVoiceConfirmationResult(
        spoken: List<String>,
        isPartial: Boolean,
        fromBackground: Boolean
    ): Boolean {
        val pending = voiceState.pendingResult
        if (pending == null || pending is VoiceResult.NoMatch) {
            if (!isPartial) voiceState = voiceState.copy(stage = "idle", bgListeningActive = false)
            return false
        }

        val outcome = parseVoiceConfirmation(spoken, pending)
        val speakingNow = isTtsSpeakingNow

        when (outcome) {
            is VoiceConfirmOutcome.Call -> {
                if (speakingNow) {
                    val ageMs = System.currentTimeMillis() - activeChunkStartedAtMs
                    if (isLikelyTtsPromptEcho(spoken, pending, activeSpokenIndex, ageMs, outcome.matchedIndex)) {
                        return false
                    }
                }
                announceAndPlaceCall(outcome.number, outcome.name, outcome.heardEnglish)
                return true
            }
            is VoiceConfirmOutcome.Cancel -> {
                if (speakingNow && isLikelyTtsPromptEcho(spoken, pending, -1, 0L, -1)) {
                    return false
                }
                clearVoiceTimers()
                stopTtsPlaybackOnly()
                destroySpeechRecognizer()
                voiceSessionId++
                voiceState = VoiceUiState(
                    isOpen = true,
                    heardEnglish = voiceState.heardEnglish,
                    replyEnglish = outcome.heardEnglish,
                    voicePersona = voicePersona
                )
                speakPrompt("Alright, cancelled.", "CLOSE_AFTER")
                return true
            }
            is VoiceConfirmOutcome.Unclear -> {
                if (isPartial || speakingNow) return false
                val lower = spoken.joinToString(" ").lowercase()
                if (lower.contains("who would you like") ||
                    lower.contains("would you like to call") ||
                    lower.contains("would you like me to call") ||
                    lower.contains("should i call") ||
                    lower.contains("should i dial") ||
                    lower.contains("call this number")
                ) {
                    return false
                }
                if (fromBackground) {
                    if (confirmRetryCount < 2) {
                        confirmRetryCount++
                        voiceState = voiceState.copy(
                            replyEnglish = outcome.heardEnglish,
                            statusNote = "Didn't catch that — say a contact name\\u2026"
                        )
                    }
                    return false
                }
                if (confirmRetryCount < 1) {
                    confirmRetryCount++
                    voiceState = voiceState.copy(
                        replyEnglish = outcome.heardEnglish,
                        statusNote = "Reply wasn't clear, listening again\\u2026"
                    )
                    speakChunksWithBackgroundListening(
                        listOf(TtsSpeechChunk("Who would you like to call?", -1)),
                        "Who would you like to call?"
                    )
                } else {
                    voiceState = voiceState.copy(
                        stage = "idle",
                        replyEnglish = outcome.heardEnglish,
                        bgListeningActive = false,
                        statusNote = "Reply wasn't clear. Tap the mic and say a name."
                    )
                }
                return false
            }
        }
    }

    private fun checkAllPermissionsGranted(): Boolean = requiredPermissions.all {
        ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
    }

    private fun checkIsDefaultDialer(): Boolean {
        val roleManager = getSystemService(RoleManager::class.java) ?: return false
        return roleManager.isRoleHeld(RoleManager.ROLE_DIALER)
    }

    private fun requestDefaultDialerRole(force: Boolean) {
        if (!force && rolePromptShown) return
        val roleManager = getSystemService(RoleManager::class.java)
        if (roleManager != null &&
            roleManager.isRoleAvailable(RoleManager.ROLE_DIALER) &&
            !roleManager.isRoleHeld(RoleManager.ROLE_DIALER)
        ) {
            rolePromptShown = true
            try {
                roleLauncher.launch(roleManager.createRequestRoleIntent(RoleManager.ROLE_DIALER))
                return
            } catch (_: Exception) {
            }
        }
        if (force) {
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
            } catch (_: Exception) {
                openAppSettings()
            }
        }
    }

    private fun openAppSettings() {
        try {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", packageName, null)
            )
            startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun handleDialIntent(incomingIntent: Intent?) {
        val data = incomingIntent?.data ?: return
        if (data.scheme.equals("tel", ignoreCase = true)) {
            val cleaned = Uri.decode(data.schemeSpecificPart.orEmpty())
                .filter { it.isDigit() || it == '+' || it == '*' || it == '#' }
            if (cleaned.isNotEmpty()) {
                dialNumber = cleaned
                selectedTab = 2
            }
        }
    }

    private fun launchVoiceRecognition(forConfirmation: Boolean) {
        isListeningForConfirmation = forConfirmation
        if (canUseHeadlessRecognizer()) {
            val mySession = if (forConfirmation) voiceSessionId else ++voiceSessionId
            startHeadlessListening(forConfirmation = forConfirmation, expectedSession = mySession)
            return
        }
        if (!hasRecordAudioPermission() && SpeechRecognizer.isRecognitionAvailable(this)) {
            pendingMicActionForConfirm = forConfirmation
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        launchFallbackSpeechPopup(forConfirmation = forConfirmation)
    }

    private fun startHeadlessListening(forConfirmation: Boolean, expectedSession: Int) {
        if (isFinishing || isDestroyed || voiceSessionId != expectedSession) return
        destroySpeechRecognizer()
        isListeningForConfirmation = forConfirmation

        // Silence Android SpeechRecognizer start/stop/restart toggle chime
        muteBeepStreams(includeMusic = true)

        val recognizer = try {
            SpeechRecognizer.createSpeechRecognizer(this)
        } catch (_: Exception) {
            restoreAllMutedStreams()
            launchFallbackSpeechPopup(forConfirmation = forConfirmation)
            return
        }
        speechRecognizer = recognizer

        voiceState = voiceState.copy(
            stage = when {
                forConfirmation && isTtsSpeakingNow -> "speaking_and_listening"
                forConfirmation -> "listening_confirm"
                else -> "listening_command"
            },
            bgListeningActive = forConfirmation,
            statusNote = if (forConfirmation) voiceState.statusNote else null
        )

        val restartOrStop = { errorCode: Int ->
            if (voiceSessionId == expectedSession && voiceState.isOpen) {
                destroySpeechRecognizer()
                if (errorCode == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    restoreAllMutedStreams()
                    launchFallbackSpeechPopup(forConfirmation = forConfirmation)
                } else if (forConfirmation && voiceState.pendingResult != null && voiceState.pendingResult !is VoiceResult.NoMatch) {
                    if (isTtsSpeakingNow) {
                        // Avoid restarting mid-TTS-word; restart silently right after current chunk finishes
                        needsBgListenRestartAfterChunk = true
                    } else if (bgRestartCount < 4) {
                        bgRestartCount++
                        mainHandler.postDelayed({
                            if (!isFinishing && voiceSessionId == expectedSession && voiceState.isOpen && voiceState.stage != "calling") {
                                startHeadlessListening(forConfirmation = true, expectedSession = expectedSession)
                            }
                        }, 240L)
                    } else {
                        voiceState = voiceState.copy(
                            stage = "idle",
                            bgListeningActive = false,
                            statusNote = "Tap the mic and say a contact name."
                        )
                        scheduleRestoreMutedStreamsIfIdle()
                    }
                } else if (!forConfirmation) {
                    voiceState = voiceState.copy(
                        stage = "idle",
                        bgListeningActive = false,
                        statusNote = "Didn't hear anything — tap the mic and try again."
                    )
                    scheduleRestoreMutedStreamsIfIdle()
                }
            }
        }

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(eventType: Int, params: Bundle?) {}

            override fun onPartialResults(partialResults: Bundle?) {
                if (voiceSessionId != expectedSession || !voiceState.isOpen) return
                val partials = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
                if (partials.isEmpty()) return
                voiceState = voiceState.copy(interimEnglish = toEnglishScript(partials.first()))
                if (forConfirmation) {
                    // Instant barge-in while app is still reading names ("bolte bolte")
                    handleVoiceConfirmationResult(partials, isPartial = true, fromBackground = true)
                }
            }

            override fun onResults(results: Bundle?) {
                if (voiceSessionId != expectedSession || !voiceState.isOpen) return
                val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
                    .map { it.trim() }
                    .filter { it.isNotEmpty() }
                destroySpeechRecognizer()
                if (spoken.isEmpty()) {
                    restartOrStop(SpeechRecognizer.ERROR_NO_MATCH)
                    return
                }
                if (forConfirmation) {
                    val matched = handleVoiceConfirmationResult(spoken, isPartial = false, fromBackground = true)
                    if (!matched && voiceSessionId == expectedSession && voiceState.isOpen && voiceState.stage != "calling") {
                        restartOrStop(SpeechRecognizer.ERROR_NO_MATCH)
                    }
                } else {
                    handleInitialVoiceResult(spoken)
                }
            }

            override fun onError(error: Int) {
                restartOrStop(error)
            }
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
                if (forConfirmation) 5500L else 1800L
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
                if (forConfirmation) 4200L else 1400L
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,
                if (forConfirmation) 10000L else 3500L
            )
        }
        try {
            recognizer.startListening(intent)
        } catch (_: Exception) {
            destroySpeechRecognizer()
            restoreAllMutedStreams()
            launchFallbackSpeechPopup(forConfirmation = forConfirmation)
        }
    }

    private fun launchFallbackSpeechPopup(forConfirmation: Boolean) {
        clearVoiceTimers()
        stopTtsPlaybackOnly()
        destroySpeechRecognizer()
        restoreAllMutedStreams()
        isListeningForConfirmation = forConfirmation
        voiceState = voiceState.copy(
            stage = if (forConfirmation) "listening_confirm" else "listening_command",
            bgListeningActive = false,
            statusNote = null
        )
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
            putExtra(
                RecognizerIntent.EXTRA_PROMPT,
                if (forConfirmation) "Who would you like to call?" else "Say a name or number"
            )
        }
        try {
            speechLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            voiceState = voiceState.copy(stage = "idle")
            Toast.makeText(this, "Voice recognition is unavailable on this phone", Toast.LENGTH_SHORT).show()
        }
    }
}
`,
  },
  {
    path: 'idialer-debug.p12.b64',
    content: `MIIKfgIBAzCCCjQGCSqGSIb3DQEHAaCCCiUEggohMIIKHTCCBGIGCSqGSIb3DQEHBqCCBFMwggRP
AgEAMIIESAYJKoZIhvcNAQcBMFcGCSqGSIb3DQEFDTBKMCkGCSqGSIb3DQEFDDAcBAjSV4IygWLb
swICCAAwDAYIKoZIhvcNAgkFADAdBglghkgBZQMEASoEECQczSQDTCE1pkCziYYUIFCAggPgojj4
BRF5h+F01LCb7XortAzFtKPhjrTMFh+QrAFYpMGiJz8hV3+gXR461N5RGGjhSh3PUiy3TVuD1fFL
e24WKucHWEYvpyfsYwlGP35iZkcXPBH7vxzGc/j+9o3EB73jszadBzmA7XLuywSGJZ+0E1BJ5FNk
Nw8vN4DQAT9iqbJ7UkoN0h8cZEjzmu7Uf/4fuUNp1mOLQoFs/AknEjyHFjluEhiVgrreVrtoKYOx
vQRl5XNkyjK20Dau0drYdSfN9iAHISUDrCUxHBPDBbts1JWyNJY0Wa6f1vXLY7iPkXTLVYte80rb
7FDVIllmjhzojRc3UkkkmjJ0hP+5sOJNgXgQQbANMhaeVa7pHDdPVCLX8NoEetPHPp+lbSwcHf91
ReEsxvblGeBCEG6+6WFhtIqyzkgrXYYOFNuwUbKwhIJyHiMYpdx1RCJFHsv54C9LExpOuVuT4Oyh
YilxEyUhdYDcMJJjZWWXEzF6+hUhWg1ZhxSOdb8DzUDJ66Pw4G9uwUYsPhYJ4cCmiyRdomJf7YVn
rcHXWjW7WcAirBOcneVLMCdnuhE7/oh8a9iVhF2iEBsN8/tEIHgY3h7x3WL5wVtjyzPKT+CVbNy7
ZWF5Mgl1fgkJ53eaeurRL9EnwYc8YS1O+kxg3K+dDeJv2Er3Bml0EryCljroqMOD1reGM/EOw4LWU
SPCTuniABi4C1j7vSi8wPK4RhhO7CXh/tKXqsYKveoWsee/CiGnvqRYOZRSk9ukEcCysgynnEJxr
NG3mMZFqEhCLpMFpUPUnmEtZm981O2bJu42Ho4hTv8KjTBkJEsEJweNd7l4/w5hu+dV+rCzbV0L4
V2f5QNP+LChQh9l0UVr6BQu0O2XHPvTEBCm5DAydAytxffSEogA2ejV7CjiWq2JVJm8mUow7fDG8
P10/ouXC9LXu0snmXa3CofpO6jeNIkaUM51JP1StY4gu2ShjSvD3LGMequdZmQeNl50w0//uHrHjt
SBXxFDgSI1+he++CY+ex1/fHqLjIqClzhsW5vhUqnxDbOA49kJhsRNoT+YsvwvaFPVM6UyBUrxJI
5ZL7slRpczXhd7nSKwBGduKdgeL4nGCclh99RSne1rtjKGBL6tdXhRRsS0Z3eaRjApKweTKXoPHI
4CZ5QavZM5oa29XDGaDi3ZdPkf7wZ7e0p3ORc3cpGXyqjWVKDUa03uBgNtd5iGzIqv6R4lBK2ZL3
JxZd7cG45niY98irWMLlyWOIFOwgu7XHjxQjubiaOF8PoOAKR+5AibvAjhJXr+eFbjzC6kO/zQj2
raceXxYGxLB1sPNHXmwInV2SswggWzBgkqhkiG9w0BBwGgggWkBIIFoDCCBZwwggWYBgsqhkiG9w
0BDAoBAqCCBTEwggUtMFcGCSqGSIb3DQEFDTBKMCkGCSqGSIb3DQEFDDAcBAjYGIjGpWp28QICCA
AwDAYIKoZIhvcNAgkFADAdBglghkgBZQMEASoEELJ5bnBqWk7/MM0pjyw2xQcEggTQSKgb/6A/6z
WgQkMY6Tf2f//kcK5CDoQmYZfxnsdMUEyhH33IFvdDIxwMBhF1yNd4z3XIS9hX2CYMlahhW9glbK
qRWOXidChqZhucpFRT/gqmSNVqjfEQ7gGlAurRRFR2nR3Uzi2tGlgBAzGzSNLCXN220z16zGNPMT
DAEcol+3POf7wqGkp/pPnsCt1gLwNQ/mwTP1VzD4h1fAOHAZ5dOEXWhLxeijsellm9pjU2G9ZF80
ELYepM7rnRGCVvIZnBir45kLy4r5z59PqfiE3/XZZPWGCVmQv2ZxsO6wb6jgQVqgV/NVDk+KiuT8
otL73dLSoWEnq0sbTUv0RsAqqAcHOWpgipvJnT/JJmDAfu/7WTdXYEmVc1OeWYiWR9unf93Irk3r
eqKdYrSx6/+rbKs9OpBO/mYmI/Ufwk7TWcSoBYJv4lz/HWTlT+kZ/FD5GBIoC8XzmZKXAzV8j33r
YvFyo1pldKFGFUky/P/gBY2ZyliyUEsNAVeVss3jvEGUTNsUm1+zrOuaPkYaUyC89dEt41l+jCl1
d2rX2wmOwXFK0Q6bLN3k0Ebigay+VHikWdd8Gowk6+RGG+r2S7gLNL1myMS1/FIKJglMLj9ZmcFg
f1uTqB5RKW01rEtu+XS9BAb7Rd+rnZ6ux5kIvDVpRVTUhDFh37SarPR5IBoe1wx7ejrGb9h57Ypv
fh7EmUkOgQB5lZmz9V5bP9S1HEVoCixJ1PAf/zXDDRhhwamftJPGrotTIG5Rv6fDDE5QWeVpeC2v
KuLxZPKmC81qMuAp9MWURXl0c99GzjQrzsFU4K+UVCSbaPYsKBai0HFSh53P9K1/WxzllS5YywbO
REMsbXyCrwv5eGdRD+tsRqQ14La+Qii/MRLXmYpwXrR4o53NaxyWB4AbPTCZgnoGwuWYuJKU+LSr
OMKq3jyAdoXdwxhhcelIXSXP/f/krUGI/s88xbJDq5pBLYAfzUq8/SeMIOJC1D9ql4pl6V8nl6gY
l5fjoOE0EUV9+J9pU+o5Z7HRIFqkHHQgepyCCcRIEtXMY/64iMqtJp3vfg4jka7/WGegsYraefYm
jxtBuG6V3N2SRL40lbCIFpYHGnFJzOOHNri1cEgKZ5laMThmBUnO6l+eCcfI0y5z3SOtpA2suK0w
j7sO4UQXNAHx+mXEerYCUSz88kw4ni82ERr5TG5M610b20UgvbRzUYB1m2qL1ym3XVMNjHASpd1d
XDKKwYAVPgZf7es72Q7XQ17Vxo+QcuCQT8jQS4rZIbIK3KtwoP49UHsZx7M7iZ000CbiyaFS3pzx
PuDGfu3PLgB2deAUbsy1dXBiSueB8RJv7qxD19qkcc2OezpcompODlpyz3x0F5YswlbqwNsgZppeL
Tsrw8m7umn+RsHd24HOAQVWFnP4iTmLDemWjcVcvn2wnfl5uzKjrfRIj4jMj+KgHM0Wr4Z2+cvrj
8ggPxfYKpOO0C+9aG2IKb0vJe2DjS1Q44P0IGQT03qcEU59al8FqPD9XAh1f6k7RnRqsdIKKxgsN+
UMPOXyyBoUI+IARk1fVjaD/4oOEUk65uaUBdHUUujI0mD+BX6MYHKTK7Cx/yfAJzWB0PQCkrAqWD
+7Xr9n6fpXbbmYLO1thl13tXhHkCZnxAftkxVDAjBgkqhkiG9w0BCRUxFgQUmOLIYc64VxK9x2CQ
e4nDS8fwgP8wLQYJKoZIhvcNAQkUMSAeHgBhAG4AZAByAG8AaQBkAGQAZQBiAHUAZwBrAGUAeTBB
MDEwDQYJYIZIAWUDBAIBBQAEIDKBpSkW8+iOh8duv3iill1WqFpdpD1XbGbWANkDF2zrBAg2gOz6
svdcdwICCAA=
`,
  },
  {
    path: '.github/workflows/build-apk.yml',
    content: `name: Build iDialer Android APK

on:
  push:
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Set up Gradle 8.7
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.7

      - name: Prepare Persistent Signing Key & Version
        env:
          KEYSTORE_B64: \${{ secrets.IDIALER_KEYSTORE_BASE64 }}
          RUN_NUM: \${{ github.run_number }}
        run: |
          if [ -n "$KEYSTORE_B64" ]; then
            printf '%s' "$KEYSTORE_B64" | tr -d '\\n\\r ' | base64 -d > idialer-signing.keystore
            echo "IDIALER_KEYSTORE_PATH=$PWD/idialer-signing.keystore" >> "$GITHUB_ENV"
          elif [ -f "idialer-debug.p12.b64" ]; then
            tr -d '\\n\\r ' < idialer-debug.p12.b64 | base64 -d > idialer-debug.p12
            echo "IDIALER_KEYSTORE_PATH=$PWD/idialer-debug.p12" >> "$GITHUB_ENV"
          fi
          VERSION_CODE=$((100 + RUN_NUM))
          echo "IDIALER_VERSION_CODE=$VERSION_CODE" >> "$GITHUB_ENV"
          echo "IDIALER_VERSION_NAME=1.0.$VERSION_CODE" >> "$GITHUB_ENV"

      - name: Build Release APK
        env:
          IDIALER_GITHUB_REPO: \${{ github.repository }}
          IDIALER_STORE_PASSWORD: \${{ secrets.IDIALER_STORE_PASSWORD }}
          IDIALER_KEY_ALIAS: \${{ secrets.IDIALER_KEY_ALIAS }}
          IDIALER_KEY_PASSWORD: \${{ secrets.IDIALER_KEY_PASSWORD }}
        run: gradle assembleRelease

      - name: Upload iDialer APK
        uses: actions/upload-artifact@v4
        with:
          name: iDialer-APK
          path: app/build/outputs/apk/release/app-release.apk

      - name: Publish Remote Update Release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          TAG="v\${IDIALER_VERSION_NAME}"
          APK_OUT="iDialer-\${TAG}.apk"
          cp "app/build/outputs/apk/release/app-release.apk" "$APK_OUT"
          if gh release view "$TAG" >/dev/null 2>&1; then
            gh release upload "$TAG" "$APK_OUT" --clobber
          else
            gh release create "$TAG" "$APK_OUT" \\
              --title "iDialer \${TAG}" \\
              --notes "versionCode: \${IDIALER_VERSION_CODE}" \\
              --latest
          fi
`,
  },
  {
    path: 'README.md',
    content: `# iDialer (Native Android Phone Dialer)

## Option 1: Build APK without a PC (GitHub Actions - Free)
1. Create a new repository on GitHub.com (name: iDialer) and upload all files from this ZIP.
2. Open the **Actions** tab in your repository -> **Build iDialer Android APK** runs automatically (or click Run workflow).
3. After about 2 minutes, download \`iDialer-APK\` from **Artifacts** or **Releases** and install it on your Android phone.

## Direct In-Place Updates (No Uninstall Needed)
- Every build uses the fixed signing certificate (\`idialer-debug.p12\`) and auto-incrementing \`versionCode\`.
- Once installed, every future APK updates smoothly right over the existing app.

## Option 2: Run in Android Studio
1. Open this folder in Android Studio.
2. Wait for Gradle sync (JDK 17).
3. Connect your Android phone with USB debugging enabled and click **Run**.

## Set as Default Dialer
1. Open the app and allow Contacts, Phone, and Call Log permissions.
2. When prompted with "Set iDialer as default phone app?", select **iDialer** and tap **Set as default**.
3. Call recordings are stored as .wav files inside the **i-dialer record** folder (under Recordings on Android 12+ or Music on Android 10–11). Note: stock Android 10–14 blocks third-party call audio capture on some OEM ROMs unless Speaker is ON or the ROM allows mic capture during calls.
`,
  },
];

// Minimal CRC-32 + uncompressed Store ZIP generator (zero external dependencies)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildAndroidProjectZipBlob(): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of ANDROID_PROJECT_FILES) {
    const nameBytes = encoder.encode(`iDialer/${file.path}`);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, ANDROID_PROJECT_FILES.length, true);
  ev.setUint16(10, ANDROID_PROJECT_FILES.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const allParts = [...localParts, ...centralParts, eocd];
  const totalBytes = allParts.reduce((acc, part) => acc + part.length, 0);
  const combined = new Uint8Array(new ArrayBuffer(totalBytes));
  let cursor = 0;
  for (const part of allParts) {
    combined.set(part, cursor);
    cursor += part.length;
  }

  return new Blob([combined], {
    type: 'application/zip',
  });
}

export function downloadAndroidProjectZip(): void {
  const blob = buildAndroidProjectZipBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'iDialer-AndroidStudio.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
