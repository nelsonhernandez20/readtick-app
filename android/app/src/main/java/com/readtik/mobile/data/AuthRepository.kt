package com.readtik.mobile.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.readtik.mobile.BuildConfig
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import io.github.jan.supabase.auth.status.SessionStatus
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.storage.Storage
import io.github.jan.supabase.storage.storage
import io.ktor.http.ContentType
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.net.URLDecoder
import java.time.Instant
import java.time.temporal.ChronoUnit

class AuthRepository {
    val configured: Boolean
        get() = BuildConfig.SUPABASE_URL.isNotBlank() && BuildConfig.SUPABASE_ANON_KEY.isNotBlank()

    val client: SupabaseClient? = if (configured) {
        createSupabaseClient(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_ANON_KEY) {
            install(Auth) {
                enableLifecycleCallbacks = false
            }
            install(Postgrest)
            install(Storage)
        }
    } else null

    val emailFlow: Flow<String?>? = client?.auth?.sessionStatus?.map { status ->
        when (status) {
            is SessionStatus.Authenticated -> status.session.user?.email
            else -> null
        }
    }

    suspend fun currentAccessToken(): String? = try {
        client?.auth?.currentSessionOrNull()?.accessToken
    } catch (_: Exception) {
        null
    }

    suspend fun signIn(email: String, password: String) {
        val supabase = requireClient()
        supabase.auth.signInWith(Email) {
            this.email = email.trim()
            this.password = password
        }
    }

    suspend fun signUp(email: String, password: String): Boolean {
        val supabase = requireClient()
        supabase.auth.signUpWith(Email) {
            this.email = email.trim()
            this.password = password
        }
        return supabase.auth.currentSessionOrNull() != null
    }

    suspend fun signOut() {
        client?.auth?.signOut()
    }

    suspend fun currentEmail(): String? {
        val supabase = client ?: return null
        runCatching { supabase.auth.awaitInitialization() }
        return supabase.auth.currentUserOrNull()?.email
    }

    suspend fun loadSubscription(email: String?): SubscriptionInfo {
        val fallback = SubscriptionInfo()
        val supabase = client ?: return fallback
        if (email.isNullOrBlank()) return fallback
        return runCatching {
            val rows = supabase.postgrest.from("reportes_pago").select {
                filter {
                    or {
                        eq("sender_user", email.trim().lowercase())
                        eq("user_identifier", email.trim().lowercase())
                    }
                    isIn("status", listOf("confirmado", "aprobado"))
                }
            }.decodeList<PaymentReportRow>()
            val latest = rows.maxByOrNull { it.created_at.orEmpty() } ?: return fallback
            val created = Instant.parse(latest.created_at)
            val expires = created.plus(30, ChronoUnit.DAYS)
            val remaining = ChronoUnit.DAYS.between(Instant.now(), expires)
            val isPro = remaining > 0
            SubscriptionInfo(
                isPro = isPro,
                plan = if (isPro) "mensual" else "free",
                status = if (isPro) "activo" else "expirado",
                daysRemaining = if (isPro) remaining.toInt().coerceAtLeast(1) else 0,
                expiresAt = expires.toString(),
            )
        }.getOrDefault(fallback)
    }

    suspend fun reportPayment(email: String, reference: String, imageBytes: ByteArray?, mime: String?): String? {
        val supabase = requireClient()
        var screenshotUrl: String? = null
        if (imageBytes != null) {
            val ext = when {
                mime?.contains("png") == true -> "png"
                mime?.contains("webp") == true -> "webp"
                else -> "jpg"
            }
            val path = "${System.currentTimeMillis()}-${(100000..999999).random()}.$ext"
            supabase.storage.from("comprobantes").upload(path, imageBytes)
            screenshotUrl = supabase.storage.from("comprobantes").publicUrl(path)
        }
        supabase.postgrest.from("reportes_pago").insert(
            buildJsonObject {
                put("user_identifier", email)
                put("sender_user", email)
                put("reference_number", reference.trim())
                put("plan_type", "mensual")
                put("payment_method", "banco")
                screenshotUrl?.let { put("screenshot_url", it) }
                put("status", "pendiente")
            },
        )
        return screenshotUrl
    }

    suspend fun loadBannedWords(email: String): List<String> {
        val supabase = client ?: return emptyList()
        return runCatching {
            supabase.postgrest.from("biblioteca_palabras").select {
                filter { eq("user_email", email.trim().lowercase()) }
            }.decodeList<BannedRow>().firstOrNull()?.palabras.orEmpty()
        }.getOrDefault(emptyList())
    }

    suspend fun loadUserSounds(email: String?): List<StoredSound> {
        val supabase = client ?: return emptyList()
        if (email.isNullOrBlank()) return emptyList()
        return runCatching {
            supabase.postgrest.from("biblioteca_sonidos").select {
                filter { eq("user_email", email.trim().lowercase()) }
            }.decodeList<StoredSound>().sortedByDescending { it.created_at.orEmpty() }
        }.getOrDefault(emptyList())
    }

    suspend fun uploadSound(context: Context, email: String, uri: Uri): StoredSound {
        val supabase = requireClient()
        val resolver = context.contentResolver
        var fileName = "audio.mp3"
        var size = 0L
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (nameIdx >= 0) fileName = cursor.getString(nameIdx) ?: fileName
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
            ?: error("No se pudo leer el archivo de audio.")
        if (size <= 0L) size = bytes.size.toLong()
        if (size > 1 * 1024 * 1024) error("El archivo supera 1 MB. Sube un MP3 o WAV más corto.")

        val ext = fileName.substringAfterLast('.', missingDelimiterValue = "").lowercase().ifBlank {
            when (resolver.getType(uri).orEmpty()) {
                "audio/wav", "audio/x-wav", "audio/wave" -> "wav"
                "audio/ogg", "audio/opus" -> "ogg"
                "audio/mp4", "audio/aac", "audio/x-m4a" -> "m4a"
                else -> "mp3"
            }
        }
        if (ext !in setOf("mp3", "wav", "ogg", "m4a", "aac")) {
            error("Formato no permitido. Usa MP3, WAV, OGG o M4A.")
        }

        val mime = resolver.getType(uri).orEmpty().ifBlank {
            when (ext) {
                "wav" -> "audio/wav"
                "ogg" -> "audio/ogg"
                "m4a", "aac" -> "audio/mp4"
                else -> "audio/mpeg"
            }
        }
        val contentType = runCatching { ContentType.parse(mime) }.getOrElse { ContentType.Audio.MPEG }
        val cleanEmail = email.trim().lowercase()
        val prefix = cleanEmail.replace(Regex("[^a-zA-Z0-9]"), "_")
        val suffix = (100000..999999).random()
        val path = "$prefix/${System.currentTimeMillis()}-$suffix.$ext"
        supabase.storage.from("sonidos").upload(path, bytes) {
            upsert = false
            this.contentType = contentType
        }
        val publicUrl = supabase.storage.from("sonidos").publicUrl(path)
        val displayName = fileName.substringBeforeLast('.').ifBlank { "Audio" }
        runCatching {
            supabase.postgrest.from("biblioteca_sonidos").insert(
                StoredSoundInsert(
                    user_email = cleanEmail,
                    nombre = displayName,
                    audio_url = publicUrl,
                    file_size = size,
                ),
            )
        }
        return loadUserSounds(cleanEmail).firstOrNull { it.audio_url == publicUrl }
            ?: StoredSound(
                id = "s-${System.currentTimeMillis()}",
                user_email = cleanEmail,
                nombre = displayName,
                audio_url = publicUrl,
                file_size = size,
                created_at = Instant.now().toString(),
            )
    }

    suspend fun deleteSound(email: String, sound: StoredSound) {
        val supabase = requireClient()
        val cleanEmail = email.trim().lowercase()
        runCatching {
            supabase.postgrest.from("biblioteca_sonidos").delete {
                filter {
                    eq("id", sound.id)
                    eq("user_email", cleanEmail)
                }
            }
        }
        val marker = "/sonidos/"
        val idx = sound.audio_url.indexOf(marker)
        if (idx >= 0) {
            val raw = sound.audio_url.substring(idx + marker.length).substringBefore("?")
            val path = URLDecoder.decode(raw, "UTF-8")
            runCatching { supabase.storage.from("sonidos").delete(listOf(path)) }
        }
    }

    private fun requireClient(): SupabaseClient {
        return client ?: error("Supabase no está configurado. Completa SUPABASE_URL y SUPABASE_ANON_KEY en android/local.properties")
    }
}

@kotlinx.serialization.Serializable
private data class PaymentReportRow(
    val id: String? = null,
    val created_at: String? = null,
    val status: String? = null,
    val plan_type: String? = null,
)

@kotlinx.serialization.Serializable
private data class BannedRow(
    val user_email: String? = null,
    val palabras: List<String> = emptyList(),
)

@kotlinx.serialization.Serializable
private data class StoredSoundInsert(
    val user_email: String,
    val nombre: String,
    val audio_url: String,
    val file_size: Long,
)
