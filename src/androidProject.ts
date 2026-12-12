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

android {
    namespace = "com.pahar.iosdialer"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.pahar.iosdialer"
        minSdk = 29
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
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

    <queries>
        <intent>
            <action android:name="android.speech.action.RECOGNIZE_SPEECH" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:icon="@android:drawable/sym_action_call"
        android:label="iDialer"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.NoActionBar">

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
            android:permission="android.permission.BIND_INCALL_SERVICE">
            <meta-data
                android:name="android.telecom.IN_CALL_SERVICE_UI"
                android:value="true" />
            <intent-filter>
                <action android:name="android.telecom.InCallService" />
            </intent-filter>
        </service>

    </application>

</manifest>
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/Data.kt',
    content: `package com.pahar.iosdialer

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.CallLog
import android.provider.ContactsContract
import android.telecom.TelecomManager
import android.text.format.DateUtils
import android.widget.Toast
import androidx.core.content.ContextCompat

data class RecentCall(
    val id: Long,
    val name: String?,
    val number: String,
    val type: Int,
    val dateMillis: Long
) {
    val isMissed: Boolean
        get() = type == CallLog.Calls.MISSED_TYPE

    val displayTitle: String
        get() = when {
            !name.isNullOrBlank() -> name
            number.isNotBlank() -> number
            else -> "Unknown"
        }

    val subtitle: String
        get() = if (isMissed) "Missed call" else "mobile"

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
        CallLog.Calls.DATE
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

            while (cursor.moveToNext() && results.size < 100) {
                val id = if (idIdx >= 0) cursor.getLong(idIdx) else results.size.toLong()
                val cachedName = if (nameIdx >= 0) cursor.getString(nameIdx) else null
                val number = if (numIdx >= 0) cursor.getString(numIdx).orEmpty() else ""
                val type = if (typeIdx >= 0) cursor.getInt(typeIdx) else CallLog.Calls.OUTGOING_TYPE
                val date = if (dateIdx >= 0) cursor.getLong(dateIdx) else 0L

                results.add(
                    RecentCall(
                        id = id,
                        name = cachedName,
                        number = number,
                        type = type,
                        dateMillis = date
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
        Toast.makeText(context, "Number khali hai", Toast.LENGTH_SHORT).show()
        return
    }

    val telecomManager = context.getSystemService(TelecomManager::class.java)
    if (telecomManager == null) {
        Toast.makeText(context, "Calling service available nahi hai", Toast.LENGTH_SHORT).show()
        return
    }

    try {
        val uri = Uri.fromParts("tel", cleaned, null)
        telecomManager.placeCall(uri, Bundle())
    } catch (_: SecurityException) {
        Toast.makeText(context, "Call permission nahi mili", Toast.LENGTH_SHORT).show()
    } catch (_: Exception) {
        Toast.makeText(context, "Call nahi lag paaya", Toast.LENGTH_SHORT).show()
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
        .take(4)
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
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/CallService.kt',
    content: `package com.pahar.iosdialer

import android.content.Intent
import android.os.Build
import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService
import android.telecom.VideoProfile
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

object CallHolder {
    var currentCall by mutableStateOf<Call?>(null)
        private set
    var callState by mutableIntStateOf(Call.STATE_DISCONNECTED)
        private set
    var isMuted by mutableStateOf(false)
        private set
    var isSpeakerOn by mutableStateOf(false)
        private set
    var connectTimeMillis by mutableLongStateOf(0L)
        private set

    private var serviceRef: CallService? = null

    private val callCallback = object : Call.Callback() {
        override fun onStateChanged(call: Call, state: Int) {
            if (call == currentCall) {
                callState = state
                if (state == Call.STATE_ACTIVE && connectTimeMillis == 0L) {
                    val detailsConnect = call.details?.connectTimeMillis ?: 0L
                    connectTimeMillis = if (detailsConnect > 0L) detailsConnect else System.currentTimeMillis()
                }
            }
        }
    }

    fun attachService(service: CallService) { serviceRef = service }
    fun detachService(service: CallService) { if (serviceRef == service) serviceRef = null }

    fun setCall(call: Call, service: CallService) {
        currentCall?.let { oldCall ->
            try { oldCall.unregisterCallback(callCallback) } catch (_: Exception) {}
        }
        serviceRef = service
        currentCall = call
        val state = readCallState(call)
        callState = state
        connectTimeMillis = if (state == Call.STATE_ACTIVE) {
            val t = call.details?.connectTimeMillis ?: 0L
            if (t > 0L) t else System.currentTimeMillis()
        } else 0L
        call.registerCallback(callCallback)
    }

    fun clearCall(call: Call) {
        try { call.unregisterCallback(callCallback) } catch (_: Exception) {}
        if (currentCall == call) {
            currentCall = null
            callState = Call.STATE_DISCONNECTED
            isMuted = false
            isSpeakerOn = false
            connectTimeMillis = 0L
        }
    }

    fun updateAudioState(audioState: CallAudioState?) {
        if (audioState == null) return
        isMuted = audioState.isMuted
        isSpeakerOn = audioState.route == CallAudioState.ROUTE_SPEAKER
    }

    fun toggleMute() {
        val next = !isMuted
        try { serviceRef?.setMuted(next); isMuted = next } catch (_: Exception) {}
    }

    @Suppress("DEPRECATION")
    fun toggleSpeaker() {
        val next = !isSpeakerOn
        val route = if (next) CallAudioState.ROUTE_SPEAKER else CallAudioState.ROUTE_EARPIECE
        try { serviceRef?.setAudioRoute(route); isSpeakerOn = next } catch (_: Exception) {}
    }

    fun answerCall() { try { currentCall?.answer(VideoProfile.STATE_AUDIO_ONLY) } catch (_: Exception) {} }
    fun rejectCall() { try { currentCall?.reject(false, null) } catch (_: Exception) {} }
    fun disconnectCall() { try { currentCall?.disconnect() } catch (_: Exception) {} }

    @Suppress("DEPRECATION")
    private fun readCallState(call: Call): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) call.details.state else call.state
}

class CallService : InCallService() {
    override fun onCreate() { super.onCreate(); CallHolder.attachService(this) }
    override fun onDestroy() { CallHolder.detachService(this); super.onDestroy() }

    override fun onCallAdded(call: Call) {
        super.onCallAdded(call)
        CallHolder.setCall(call, this)
        val intent = Intent(this, InCallActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }

    override fun onCallRemoved(call: Call) {
        super.onCallRemoved(call)
        CallHolder.clearCall(call)
    }

    @Suppress("DEPRECATION")
    override fun onCallAudioStateChanged(audioState: CallAudioState?) {
        super.onCallAudioStateChanged(audioState)
        CallHolder.updateAudioState(audioState)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/InCallActivity.kt',
    content: `package com.pahar.iosdialer

import android.os.Bundle
import android.telecom.Call
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Call
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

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
    val call = CallHolder.currentCall
    val callState = CallHolder.callState
    val isMuted = CallHolder.isMuted
    val isSpeakerOn = CallHolder.isSpeakerOn
    val connectTimeMillis = CallHolder.connectTimeMillis

    LaunchedEffect(call) { if (call == null) onFinish() }

    val rawNumber = call?.details?.handle?.schemeSpecificPart.orEmpty()
    var displayName by remember(rawNumber) { mutableStateOf(rawNumber.ifBlank { "Unknown" }) }
    LaunchedEffect(rawNumber) {
        if (rawNumber.isNotBlank()) {
            displayName = withContext(Dispatchers.IO) { lookupContactName(context, rawNumber) }
        }
    }

    var elapsedSeconds by remember(connectTimeMillis, callState) { mutableLongStateOf(0L) }
    LaunchedEffect(callState, connectTimeMillis) {
        if (callState == Call.STATE_ACTIVE) {
            val start = if (connectTimeMillis > 0L) connectTimeMillis else System.currentTimeMillis()
            while (true) {
                elapsedSeconds = ((System.currentTimeMillis() - start) / 1000L).coerceAtLeast(0L)
                delay(1000L)
            }
        } else elapsedSeconds = 0L
    }

    val statusText = when (callState) {
        Call.STATE_RINGING -> "mobile"
        Call.STATE_ACTIVE -> String.format("%d:%02d", elapsedSeconds / 60L, elapsedSeconds % 60L)
        Call.STATE_HOLDING -> "on hold"
        Call.STATE_DISCONNECTING, Call.STATE_DISCONNECTED -> "call ended"
        else -> "calling\\u2026"
    }

    val backgroundBrush = Brush.verticalGradient(
        listOf(Color(0xFF3A3A3C), Color(0xFF1C1C1E), Color.Black)
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(backgroundBrush)
            .systemBarsPadding()
            .padding(horizontal = 28.dp, vertical = 32.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(top = 40.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = displayName,
                    color = Color.White,
                    fontSize = 34.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(text = statusText, color = Color(0xFFAEAEB2), fontSize = 18.sp)
            }

            if (callState == Call.STATE_RINGING) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 36.dp, start = 20.dp, end = 20.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier.size(80.dp).clip(CircleShape).background(IosRed)
                                .clickable { CallHolder.rejectCall() },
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
                                .clickable { CallHolder.answerCall() },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Filled.Call, "Accept", tint = Color.White, modifier = Modifier.size(34.dp))
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Accept", color = Color.White, fontSize = 15.sp)
                    }
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(bottom = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        InCallActionButton("mute", isMuted, true, { CallHolder.toggleMute() }) { t ->
                            MuteCanvasIcon(t, Modifier.size(30.dp))
                        }
                        InCallActionButton("keypad", false, false, {}) { t ->
                            KeypadDotsIcon(t, Modifier.size(28.dp))
                        }
                        InCallActionButton("speaker", isSpeakerOn, true, { CallHolder.toggleSpeaker() }) { t ->
                            SpeakerCanvasIcon(t, Modifier.size(30.dp))
                        }
                    }
                    Spacer(modifier = Modifier.height(24.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        InCallActionButton("add call", false, false, {}) { t ->
                            Icon(Icons.Filled.Add, "add call", tint = t, modifier = Modifier.size(32.dp))
                        }
                        InCallActionButton("video", false, false, {}) { t ->
                            VideoCanvasIcon(t, Modifier.size(30.dp))
                        }
                        InCallActionButton("contacts", false, false, {}) { t ->
                            Icon(Icons.Filled.AccountCircle, "contacts", tint = t, modifier = Modifier.size(32.dp))
                        }
                    }
                    Spacer(modifier = Modifier.height(48.dp))
                    Box(
                        modifier = Modifier.size(80.dp).clip(CircleShape).background(IosRed)
                            .clickable { CallHolder.disconnectCall() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Filled.Call, "End Call", tint = Color.White, modifier = Modifier.size(34.dp).rotate(135f))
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
private fun VideoCanvasIcon(tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width; val h = size.height
        drawRoundRect(tint, Offset(w * 0.12f, h * 0.28f), Size(w * 0.54f, h * 0.44f), CornerRadius(w * 0.10f))
        val lens = Path().apply {
            moveTo(w * 0.68f, h * 0.42f); lineTo(w * 0.90f, h * 0.28f); lineTo(w * 0.90f, h * 0.72f); lineTo(w * 0.68f, h * 0.58f); close()
        }
        drawPath(lens, tint)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/pahar/iosdialer/Screens.kt',
    content: `package com.pahar.iosdialer

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

val IosGreen = Color(0xFF34C759)
val IosRed = Color(0xFFFF3B30)
val IosBlue = Color(0xFF0A84FF)
val IosLightBg = Color(0xFFF2F2F7)
val IosDarkCard = Color(0xFF1C1C1E)
val IosSecondaryText = Color(0xFF8E8E93)

@Composable
fun IDialerTheme(darkTheme: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val scheme = if (darkTheme) {
        darkColorScheme(primary = IosBlue, background = Color.Black, surface = IosDarkCard, onBackground = Color.White, onSurface = Color.White)
    } else {
        lightColorScheme(primary = IosBlue, background = IosLightBg, surface = Color.White, onBackground = Color.Black, onSurface = Color.Black)
    }
    MaterialTheme(colorScheme = scheme, content = content)
}

@Composable
fun IDialerApp(
    hasPermissions: Boolean,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
    dialNumber: String,
    onDialNumberChange: (String) -> Unit,
    recents: List<RecentCall>,
    contacts: List<Contact>,
    voiceResult: VoiceResult?,
    onDismissVoiceResult: () -> Unit,
    onStartVoiceCommand: () -> Unit,
    onRequestPermissions: () -> Unit,
    onPlaceCall: (String) -> Unit
) {
    val darkTheme = isSystemInDarkTheme()
    val bgColor = if (darkTheme) Color.Black else IosLightBg
    val barColor = if (darkTheme) IosDarkCard else Color.White

    if (!hasPermissions) {
        PermissionNeededScreen(bgColor = bgColor, onRequestPermissions = onRequestPermissions)
        return
    }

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
        },
        floatingActionButton = {
            if (selectedTab == 0 || selectedTab == 1) {
                FloatingActionButton(onClick = onStartVoiceCommand, shape = CircleShape, containerColor = IosBlue, contentColor = Color.White) {
                    MicCanvasIcon(tint = Color.White, modifier = Modifier.size(26.dp))
                }
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            when (selectedTab) {
                0 -> RecentsScreen(recents = recents, onCallClick = onPlaceCall)
                1 -> ContactsScreen(contacts = contacts, onCallClick = onPlaceCall)
                else -> KeypadScreen(number = dialNumber, onNumberChange = onDialNumberChange, onCallClick = onPlaceCall, onVoiceClick = onStartVoiceCommand)
            }
        }
    }

    if (voiceResult != null) {
        VoiceResultDialog(result = voiceResult, onDismiss = onDismissVoiceResult, onConfirmCall = { num -> onDismissVoiceResult(); onPlaceCall(num) })
    }
}

@Composable
private fun PermissionNeededScreen(bgColor: Color, onRequestPermissions: () -> Unit) {
    val darkTheme = isSystemInDarkTheme()
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val titleColor = if (darkTheme) Color.White else Color.Black
    Box(modifier = Modifier.fillMaxSize().background(bgColor).padding(24.dp), contentAlignment = Alignment.Center) {
        Surface(shape = RoundedCornerShape(16.dp), color = cardColor, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Filled.Call, null, tint = IosBlue, modifier = Modifier.size(48.dp))
                Spacer(modifier = Modifier.height(16.dp))
                Text("Permission do", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = titleColor)
                Spacer(modifier = Modifier.height(10.dp))
                Text("iDialer ko call lagane, contacts dikhane aur recent call log padhne ke liye Phone, Contacts aur Call Log permission chahiye.", fontSize = 15.sp, color = IosSecondaryText, textAlign = TextAlign.Center)
                Spacer(modifier = Modifier.height(22.dp))
                Button(onClick = onRequestPermissions, shape = RoundedCornerShape(12.dp), colors = ButtonDefaults.buttonColors(containerColor = IosBlue, contentColor = Color.White), modifier = Modifier.fillMaxWidth().height(50.dp)) {
                    Text("Permission Allow Karo", fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun RecentsScreen(recents: List<RecentCall>, onCallClick: (String) -> Unit) {
    val darkTheme = isSystemInDarkTheme()
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val primaryText = if (darkTheme) Color.White else Color.Black
    val dividerColor = if (darkTheme) Color(0xFF2C2C2E) else Color(0xFFE5E5EA)
    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Text("Recents", fontSize = 34.sp, fontWeight = FontWeight.Bold, color = primaryText, modifier = Modifier.padding(top = 18.dp, bottom = 12.dp))
        if (recents.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Koi recent call nahi hai", color = IosSecondaryText, fontSize = 16.sp) }
        } else {
            LazyColumn(contentPadding = PaddingValues(bottom = 96.dp)) {
                itemsIndexed(recents, key = { idx, item -> "\${item.id}_\$idx" }) { index, item ->
                    Surface(color = cardColor, shape = groupedItemShape(index, recents.size), modifier = Modifier.fillMaxWidth()) {
                        Column {
                            Row(
                                modifier = Modifier.fillMaxWidth().clickable { if (item.number.isNotBlank()) onCallClick(item.number) }.padding(horizontal = 16.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(item.displayTitle, color = if (item.isMissed) IosRed else primaryText, fontSize = 17.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(item.subtitle, color = if (item.isMissed) IosRed.copy(alpha = 0.85f) else IosSecondaryText, fontSize = 14.sp)
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Text(item.relativeTime(), color = IosSecondaryText, fontSize = 14.sp)
                            }
                            if (index < recents.lastIndex) HorizontalDivider(color = dividerColor, thickness = 0.5.dp, modifier = Modifier.padding(start = 16.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ContactsScreen(contacts: List<Contact>, onCallClick: (String) -> Unit) {
    val darkTheme = isSystemInDarkTheme()
    val cardColor = if (darkTheme) IosDarkCard else Color.White
    val primaryText = if (darkTheme) Color.White else Color.Black
    val dividerColor = if (darkTheme) Color(0xFF2C2C2E) else Color(0xFFE5E5EA)
    val searchBg = if (darkTheme) Color(0xFF1C1C1E) else Color(0xFFE5E5EA)
    var query by remember { mutableStateOf("") }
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
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { Text("Koi contact nahi mila", color = IosSecondaryText, fontSize = 16.sp) }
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
private fun KeypadScreen(number: String, onNumberChange: (String) -> Unit, onCallClick: (String) -> Unit, onVoiceClick: () -> Unit) {
    val darkTheme = isSystemInDarkTheme()
    val primaryText = if (darkTheme) Color.White else Color.Black
    val keyBg = if (darkTheme) Color(0xFF333333) else Color(0xFFE5E5EA)
    val rows = listOf(listOf("1" to "", "2" to "ABC", "3" to "DEF"), listOf("4" to "GHI", "5" to "JKL", "6" to "MNO"), listOf("7" to "PQRS", "8" to "TUV", "9" to "WXYZ"), listOf("*" to "", "0" to "+", "#" to ""))
    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 24.dp, vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.SpaceBetween) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            IconButton(onClick = onVoiceClick) { MicCanvasIcon(tint = IosBlue, modifier = Modifier.size(26.dp)) }
        }
        Box(modifier = Modifier.fillMaxWidth().height(64.dp), contentAlignment = Alignment.Center) {
            Text(number, color = primaryText, fontSize = 38.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        }
        Column(modifier = Modifier.padding(bottom = 16.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            for (row in rows) {
                Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
                    for ((digit, letters) in row) {
                        Box(
                            modifier = Modifier.size(80.dp).clip(CircleShape).background(keyBg)
                                .combinedClickable(onClick = { onNumberChange(number + digit) }, onLongClick = { if (digit == "0") onNumberChange("\$number+") }),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(digit, color = primaryText, fontSize = 32.sp, lineHeight = 34.sp)
                                if (letters.isNotEmpty()) Text(letters, color = primaryText.copy(alpha = 0.75f), fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.5.sp)
                            }
                        }
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(22.dp), verticalAlignment = Alignment.CenterVertically) {
                Spacer(modifier = Modifier.size(80.dp))
                Box(modifier = Modifier.size(80.dp).clip(CircleShape).background(IosGreen).clickable { if (number.isNotBlank()) onCallClick(number) }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Filled.Call, "Call", tint = Color.White, modifier = Modifier.size(34.dp))
                }
                Box(modifier = Modifier.size(80.dp), contentAlignment = Alignment.Center) {
                    if (number.isNotEmpty()) {
                        Box(modifier = Modifier.size(56.dp).clip(CircleShape).combinedClickable(onClick = { onNumberChange(number.dropLast(1)) }, onLongClick = { onNumberChange("") }), contentAlignment = Alignment.Center) {
                            Text("\\u232B", color = IosSecondaryText, fontSize = 26.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun VoiceResultDialog(result: VoiceResult, onDismiss: () -> Unit, onConfirmCall: (String) -> Unit) {
    when (result) {
        is VoiceResult.Number -> AlertDialog(onDismissRequest = onDismiss, title = { Text("Call this number?") }, text = { Text(result.number, fontSize = 20.sp, fontWeight = FontWeight.Medium) }, confirmButton = { TextButton(onClick = { onConfirmCall(result.number) }) { Text("Call", color = IosGreen, fontWeight = FontWeight.Bold) } }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
        is VoiceResult.Matches -> if (result.contacts.size == 1) {
            val c = result.contacts.first()
            AlertDialog(onDismissRequest = onDismiss, title = { Text("Call \${c.name}?") }, text = { Text(c.number, fontSize = 17.sp) }, confirmButton = { TextButton(onClick = { onConfirmCall(c.number) }) { Text("Call", color = IosGreen, fontWeight = FontWeight.Bold) } }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
        } else {
            AlertDialog(onDismissRequest = onDismiss, title = { Text("Kisko call karein?") }, text = {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    result.contacts.forEachIndexed { idx, c ->
                        Row(modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable { onConfirmCall(c.number) }.padding(vertical = 12.dp, horizontal = 8.dp)) {
                            Text("\${c.name} \\u00B7 \${c.number}", fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        if (idx < result.contacts.lastIndex) HorizontalDivider(thickness = 0.5.dp)
                    }
                }
            }, confirmButton = {}, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } })
        }
        is VoiceResult.NoMatch -> AlertDialog(onDismissRequest = onDismiss, title = { Text("Contact nahi mila") }, text = { Text("Suna: \\"\${result.spokenText.ifBlank { "(kuch sunai nahi diya)" }}\\"\\n\\nAise bolo: \\"Rahul ko call karo\\"") }, confirmButton = { TextButton(onClick = onDismiss) { Text("OK", color = IosBlue) } })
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
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    private val requiredPermissions = arrayOf(
        Manifest.permission.CALL_PHONE,
        Manifest.permission.READ_CONTACTS,
        Manifest.permission.READ_CALL_LOG
    )

    private var hasAllPermissions by mutableStateOf(false)
    private var selectedTab by mutableIntStateOf(0)
    private var dialNumber by mutableStateOf("")
    private var recentsList by mutableStateOf<List<RecentCall>>(emptyList())
    private var contactsList by mutableStateOf<List<Contact>>(emptyList())
    private var voiceResult by mutableStateOf<VoiceResult?>(null)
    private var refreshTick by mutableIntStateOf(0)
    private var rolePromptShown = false

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val allGranted = requiredPermissions.all { perm ->
            results[perm] == true ||
                ContextCompat.checkSelfPermission(this, perm) == PackageManager.PERMISSION_GRANTED
        }
        hasAllPermissions = allGranted
        if (allGranted) {
            refreshTick++
            requestDefaultDialerRoleIfNeeded()
        }
    }

    private val roleLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {}

    private val speechLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS).orEmpty()
            voiceResult = parseVoiceCommand(spoken, contactsList)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleDialIntent(intent)

        hasAllPermissions = checkAllPermissionsGranted()
        if (hasAllPermissions) requestDefaultDialerRoleIfNeeded()
        else permissionLauncher.launch(requiredPermissions)

        setContent {
            IDialerTheme {
                LaunchedEffect(hasAllPermissions, refreshTick) {
                    if (hasAllPermissions) {
                        recentsList = withContext(Dispatchers.IO) { loadRecentCalls(this@MainActivity) }
                        contactsList = withContext(Dispatchers.IO) { loadContacts(this@MainActivity) }
                    }
                }

                IDialerApp(
                    hasPermissions = hasAllPermissions,
                    selectedTab = selectedTab,
                    onSelectTab = { selectedTab = it },
                    dialNumber = dialNumber,
                    onDialNumberChange = { dialNumber = it },
                    recents = recentsList,
                    contacts = contactsList,
                    voiceResult = voiceResult,
                    onDismissVoiceResult = { voiceResult = null },
                    onStartVoiceCommand = { launchVoiceRecognition() },
                    onRequestPermissions = { permissionLauncher.launch(requiredPermissions) },
                    onPlaceCall = { number -> placeCall(this@MainActivity, number) }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        hasAllPermissions = checkAllPermissionsGranted()
        if (hasAllPermissions) refreshTick++
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleDialIntent(intent)
    }

    private fun checkAllPermissionsGranted(): Boolean = requiredPermissions.all {
        ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
    }

    private fun requestDefaultDialerRoleIfNeeded() {
        if (rolePromptShown) return
        val roleManager = getSystemService(RoleManager::class.java) ?: return
        if (roleManager.isRoleAvailable(RoleManager.ROLE_DIALER) &&
            !roleManager.isRoleHeld(RoleManager.ROLE_DIALER)
        ) {
            rolePromptShown = true
            try { roleLauncher.launch(roleManager.createRequestRoleIntent(RoleManager.ROLE_DIALER)) } catch (_: Exception) {}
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

    private fun launchVoiceRecognition() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hi-IN")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Bolo: Rahul ko call karo")
        }
        try {
            speechLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "Voice recognition is phone me available nahi hai", Toast.LENGTH_SHORT).show()
        }
    }
}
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

      - name: Build Debug APK
        run: gradle assembleDebug

      - name: Upload iDialer APK
        uses: actions/upload-artifact@v4
        with:
          name: iDialer-APK
          path: app/build/outputs/apk/debug/app-debug.apk
`,
  },
  {
    path: 'README.md',
    content: `# iDialer (Native Android Phone Dialer)

## Option 1: Bina PC ke APK banao (GitHub Actions - Free)
1. GitHub.com par naya repository banao (naam: iDialer) aur is ZIP ke andar ki sabhi files upload kar do.
2. Repository me **Actions** tab kholo -> **Build iDialer Android APK** run hoga (ya Run workflow dabao).
3. 2 minute me **Artifacts** me \`iDialer-APK\` milega -> download karke apne Android phone me install kar lo!

## Option 2: Android Studio se Run karo
1. Is folder ko Android Studio me **Open** karo.
2. Gradle sync hone do (JDK 17).
3. Phone USB debugging on karke connect karo aur **Run** dabao.

## Phone par Default Dialer kaise set karein
1. App open karo -> Contacts, Phone aur Call Log permission **Allow** karo.
2. "Set iDialer as default phone app?" popup par **iDialer** select karke **Set as default** tap karo.
3. Ab saare contacts, recent calls, voice call aur iPhone-style call screen seedha iDialer me chalegi!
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
