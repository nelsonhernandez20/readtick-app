package com.readtik.mobile.live

import android.os.Handler
import android.os.Looper
import com.readtik.mobile.BuildConfig
import com.readtik.mobile.data.LiveEvent
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class LiveSseClient(
    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(90, TimeUnit.SECONDS)
        // El servidor manda una señal cada 15 s: sin nada en 45 s, la conexión murió (p. ej. al pasar de WiFi a datos)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build(),
) {
    private val json = Json { ignoreUnknownKeys = true; isLenient = true }
    private val main = Handler(Looper.getMainLooper())
    private var source: EventSource? = null
    private val closed = AtomicBoolean(false)
    private val retryAttempt = AtomicInteger(0)

    /** Ya entró al directo: al volver, el servidor sabe que tiene que insistir. */
    private val wasLive = AtomicBoolean(false)

    fun connect(username: String): Flow<LiveEvent> = callbackFlow {
        closed.set(false)
        retryAttempt.set(0)
        wasLive.set(false)
        val factory = EventSources.createFactory(client)
        val url =
            "${BuildConfig.API_BASE_URL.trimEnd('/')}/api/tiktok/stream?username=${java.net.URLEncoder.encode(username, "UTF-8")}"
        fun request() = Request.Builder()
            .url(if (wasLive.get()) "$url&resume=1" else url)
            .header("Accept", "text/event-stream")
            .build()

        lateinit var openConnection: () -> Unit

        val scheduleReconnect: () -> Unit = scheduleReconnect@{
            if (closed.get()) return@scheduleReconnect
            source?.cancel()
            val attempt = retryAttempt.incrementAndGet().coerceAtMost(12)
            val delayMs = (1000L * attempt).coerceAtMost(12_000L)
            main.postDelayed({
                if (closed.get()) return@postDelayed
                openConnection()
            }, delayMs)
        }

        openConnection = openConnection@{
            if (closed.get()) return@openConnection
            source?.cancel()
            source = factory.newEventSource(
                request(),
                object : EventSourceListener() {
                    override fun onOpen(eventSource: EventSource, response: Response) {
                        retryAttempt.set(0)
                    }

                    override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                        val event = parse(data) ?: return
                        if (event.type == "status" && event.status != "connecting") {
                            wasLive.set(event.status == "connected")
                        }
                        trySend(event)
                    }

                    override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                        // Desconectar también corta: sin esto la pantalla quedaría en "Reconectando"
                        if (closed.get()) return
                        trySend(
                            LiveEvent(
                                type = "status",
                                status = "connecting",
                                message = "Se perdió la conexión con el servidor. Reconectando...",
                            ),
                        )
                        scheduleReconnect()
                    }

                    override fun onClosed(eventSource: EventSource) {
                        if (!closed.get()) scheduleReconnect()
                    }
                },
            )
        }

        openConnection()

        awaitClose {
            closed.set(true)
            main.removeCallbacksAndMessages(null)
            source?.cancel()
            source = null
        }
    }

    fun disconnect(username: String? = null) {
        closed.set(true)
        main.removeCallbacksAndMessages(null)
        source?.cancel()
        source = null
        if (!username.isNullOrBlank()) {
            val url =
                "${BuildConfig.API_BASE_URL.trimEnd('/')}/api/tiktok/stream?username=${java.net.URLEncoder.encode(username, "UTF-8")}"
            runCatching {
                client.newCall(
                    Request.Builder().url(url).post(okhttp3.RequestBody.create(null, ByteArray(0))).build(),
                ).execute().close()
            }
        }
    }

    private fun parse(data: String): LiveEvent? {
        return runCatching {
            val obj = json.parseToJsonElement(data) as? JsonObject ?: return null
            fun str(key: String) = obj[key]?.jsonPrimitive?.contentOrNull.orEmpty()
            fun int(key: String) = obj[key]?.jsonPrimitive?.intOrNull ?: 0
            fun long(key: String) = obj[key]?.jsonPrimitive?.longOrNull ?: System.currentTimeMillis()
            fun bool(key: String) = obj[key]?.jsonPrimitive?.booleanOrNull ?: false
            val giftType = obj["giftType"]?.jsonPrimitive?.intOrNull ?: -1
            LiveEvent(
                type = str("type"),
                id = str("id").ifBlank { "ev-${long("timestamp")}" },
                uniqueId = str("uniqueId"),
                nickname = str("nickname"),
                comment = str("comment").ifBlank { str("content") },
                profilePictureUrl = obj["profilePictureUrl"]?.jsonPrimitive?.contentOrNull,
                isModerator = bool("isModerator"),
                isSubscriber = bool("isSubscriber"),
                giftId = str("giftId").ifBlank { int("giftId").toString() },
                giftName = str("giftName"),
                diamondCount = int("diamondCount"),
                repeatCount = int("repeatCount").coerceAtLeast(1),
                giftType = giftType,
                repeatEnd = obj["repeatEnd"]?.jsonPrimitive?.booleanOrNull ?: (giftType != 1),
                likeCount = int("likeCount"),
                totalLikeCount = int("totalLikeCount"),
                viewerCount = int("viewerCount"),
                status = str("status"),
                message = str("message"),
                timestamp = long("timestamp"),
                raw = obj,
            )
        }.getOrNull()
    }
}