package com.readtik.mobile.data

import com.readtik.mobile.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

object SpotifyRemote {
    private val client = OkHttpClient()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    suspend fun control(accessToken: String?, action: String, query: String? = null): String? =
        withContext(Dispatchers.IO) {
            if (accessToken.isNullOrBlank()) return@withContext "Inicia sesión"
            val body = JSONObject().apply {
                put("action", action)
                if (!query.isNullOrBlank()) put("query", query)
            }
            val req = Request.Builder()
                .url("${BuildConfig.API_BASE_URL.trimEnd('/')}/api/integrations/spotify/control")
                .post(body.toString().toRequestBody(jsonType))
                .header("Authorization", "Bearer $accessToken")
                .build()
            client.newCall(req).execute().use { res ->
                val text = res.body?.string().orEmpty()
                if (res.isSuccessful) {
                    runCatching {
                        JSONObject(text).optString("message").takeIf { it.isNotBlank() }
                            ?: JSONObject(text).optString("trackName")
                    }.getOrNull()
                } else {
                    runCatching { JSONObject(text).optString("error") }.getOrNull() ?: "Spotify error"
                }
            }
        }
}