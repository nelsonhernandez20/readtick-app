package com.readtik.mobile.data

object SpotifyIntegration {
    fun parseSongQuery(comment: String, settings: SpotifyIntegrationSettings): String? {
        val raw = comment.trim()
        if (raw.isEmpty()) return null
        if (settings.useChatPrefixes) {
            val lower = raw.lowercase()
            for (prefix in settings.chatPrefixes) {
                val p = prefix.trim().lowercase()
                if (p.isEmpty()) continue
                if (lower == p) return null
                if (lower.startsWith("$p ")) {
                    val q = raw.substring(prefix.length).trim()
                    if (q.length >= 2) return q
                }
            }
            return null
        }
        return if (raw.length >= 2) raw else null
    }
}