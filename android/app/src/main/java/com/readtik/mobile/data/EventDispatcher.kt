package com.readtik.mobile.data

import com.readtik.mobile.audio.SoundEngine
import com.readtik.mobile.audio.TtsEngine
import java.util.ArrayDeque

class EventDispatcher(
    private val tts: TtsEngine,
    private val sounds: SoundEngine,
) {
    var ttsSettings: TtsSettings = TtsSettings()
        set(value) {
            field = value
            tts.settings = value
        }
    var soundSettings: SoundSettings = SoundSettings()
        set(value) {
            field = value
            sounds.enabled = value.enabled
            sounds.masterVolume = value.volume
        }
    var isPro: Boolean = false
    var spotifySettings: SpotifyIntegrationSettings = SpotifyIntegrationSettings()
    var onSpotifySongRequest: ((String) -> Unit)? = null
    var lastLikeMilestone: Int = 0
    private val lastChatSpoken = ArrayDeque<Pair<String, String>>(2)
    private val spotifyPending = mutableMapOf<String, Pair<Long, String>>()

    data class DispatchResult(
        val stats: LiveStats? = null,
        val alert: LiveEvent? = null,
        val keepInFeed: Boolean = true,
        val status: ConnectionStatus? = null,
        val statusMessage: String? = null,
        val viewers: Int? = null,
    )

    fun dispatch(event: LiveEvent, current: LiveStats): DispatchResult {
        when (event.type) {
            "status" -> {
                val status = when (event.status) {
                    "connected" -> ConnectionStatus.CONNECTED
                    "connecting" -> ConnectionStatus.CONNECTING
                    "ended" -> ConnectionStatus.ENDED
                    "error" -> ConnectionStatus.ERROR
                    else -> ConnectionStatus.DISCONNECTED
                }
                return DispatchResult(
                    keepInFeed = false,
                    status = status,
                    statusMessage = event.message,
                )
            }
            "roomUser" -> return DispatchResult(keepInFeed = false, viewers = event.viewerCount)
            "chat" -> {
                maybeSpeakChat(event)
                return DispatchResult()
            }
            "gift" -> {
                val announce = shouldAnnounceGift(event)
                if (announce) {
                    playGift(event)
                    speakGift(event)
                }
                return DispatchResult(
                    stats = if (announce) {
                        current.copy(
                            giftsCount = current.giftsCount + 1,
                            diamonds = current.diamonds + event.diamondCount.coerceAtLeast(1),
                        )
                    } else {
                        current
                    },
                    alert = if (announce) event else null,
                )
            }
            "like" -> {
                val total = if (event.totalLikeCount > 0) event.totalLikeCount else current.likes + event.likeCount
                playLike(event, total)
                return DispatchResult(stats = current.copy(likes = total))
            }
            "follow" -> {
                playConfigured(soundSettings.followSound, soundSettings.customFollowSoundUrl, "levelup", event.isSimulated)
                if (ttsSettings.enabled || event.isSimulated) {
                    if (ttsSettings.readFollows || event.isSimulated) {
                        tts.speak(
                            (ttsSettings.followTemplate.ifBlank { "¡Gracias {user} por seguirme!" })
                                .replace("{user}", event.nickname),
                            bypassDisabled = event.isSimulated,
                        )
                    }
                }
                return DispatchResult(alert = event)
            }
            "share" -> {
                playConfigured(soundSettings.shareSound, soundSettings.customShareSoundUrl, "chime", event.isSimulated)
                if ((ttsSettings.enabled || event.isSimulated) && (ttsSettings.readShares || event.isSimulated)) {
                    tts.speak(
                        (ttsSettings.shareTemplate.ifBlank { "¡{user} compartió el directo!" })
                            .replace("{user}", event.nickname),
                        bypassDisabled = event.isSimulated,
                    )
                }
                return DispatchResult(alert = event)
            }
            else -> return DispatchResult(keepInFeed = false)
        }
    }

    private fun maybeSpeakChat(event: LiveEvent) {
        val comment = event.comment.trim()
        if (comment.isEmpty()) return

        if (
            (isPro || event.isSimulated) &&
            spotifySettings.enabled &&
            event.uniqueId.isNotBlank()
        ) {
            val pending = spotifyPending[event.uniqueId]
            if (pending != null && System.currentTimeMillis() <= pending.first) {
                val query = SpotifyIntegration.parseSongQuery(comment, spotifySettings)
                if (query != null) {
                    spotifyPending.remove(event.uniqueId)
                    onSpotifySongRequest?.invoke(query)
                    return
                }
            }
        }

        if (!(ttsSettings.enabled || event.isSimulated) || !(ttsSettings.readChat || event.isSimulated)) return
        if (ttsSettings.ignoreCommands && (comment.startsWith("!") || comment.startsWith("/")) && !event.isSimulated) return
        val filterOn = (isPro || event.isSimulated) && ttsSettings.filterEnabled
        if (filterOn && (
                TextFilters.containsBannedWord(comment, ttsSettings.bannedWords) ||
                    TextFilters.containsBannedWord(event.nickname, ttsSettings.bannedWords)
                )
        ) return
        var formatted = (ttsSettings.chatTemplate.ifBlank { "{user} dice: {comment}" })
            .replace("{user}", event.nickname)
            .replace("{comment}", comment)
        if (formatted.length > ttsSettings.maxCommentLength) {
            formatted = formatted.take(ttsSettings.maxCommentLength) + "..."
        }
        tts.speak(formatted, bypassDisabled = event.isSimulated)
        rememberChatLine(event.id, formatted)
    }

    fun replayLastChats() {
        lastChatSpoken.forEach { (_, line) -> tts.speak(line) }
    }

    fun clearChatReplayBuffer() {
        lastChatSpoken.clear()
    }

    private fun rememberChatLine(id: String, line: String) {
        if (id.isBlank() || lastChatSpoken.any { it.first == id }) return
        if (lastChatSpoken.size >= 2) {
            lastChatSpoken.removeFirst()
        }
        lastChatSpoken.addLast(id to line)
    }

    private fun playGift(event: LiveEvent) {
        if (!(soundSettings.enabled || event.isSimulated)) return
        val customAllowed = isPro || event.isSimulated
        val matched = if (customAllowed) soundSettings.customGiftRules.find { matchesGift(it, event) } else null
        if (matched != null && matched.actionType == "spotify_song") {
            if (spotifySettings.enabled && event.uniqueId.isNotBlank()) {
                val until = System.currentTimeMillis() + spotifySettings.requestWindowSec * 1000L
                spotifyPending[event.uniqueId] = until to event.giftName
            }
            return
        }
        if (matched != null) {
            val ruleKey = if (matched.soundKey == "custom" && matched.soundUrl.isBlank()) "coin" else matched.soundKey
            sounds.enqueue(
                ruleKey,
                matched.volume,
                matched.soundUrl,
                matched.interruptPrevious,
                matched.maxDuration,
            )
            return
        }
        playConfigured(soundSettings.giftSound, soundSettings.customGiftSoundUrl, "coin", event.isSimulated)
    }

    private fun speakGift(event: LiveEvent) {
        if (!(ttsSettings.enabled || event.isSimulated)) return
        if (!(ttsSettings.readGifts || event.isSimulated)) return
        if (event.diamondCount < ttsSettings.minGiftDiamonds && !event.isSimulated) return
        val matched = soundSettings.customGiftRules.find { matchesGift(it, event) }
        if (matched?.actionType == "spotify_song" && spotifySettings.enabled) {
            val template = spotifySettings.giftPromptTemplate
                .replace("{user}", event.nickname)
                .replace("{gift}", event.giftName)
            tts.speak(template, forcePriority = event.diamondCount >= 100, bypassDisabled = event.isSimulated)
            return
        }
        val template = matched?.customTTS?.takeIf { it.isNotBlank() }
            ?: ttsSettings.giftTemplate.ifBlank { "¡{user} envió {gift}!" }
        val formatted = template
            .replace("{user}", event.nickname)
            .replace("{gift}", event.giftName)
            .replace("{count}", event.repeatCount.toString())
        tts.speak(formatted, forcePriority = event.diamondCount >= 100, bypassDisabled = event.isSimulated)
    }

    private fun playLike(event: LiveEvent, total: Int) {
        if (!(soundSettings.enabled || event.isSimulated)) return
        val step = soundSettings.likeMilestoneStep.coerceAtLeast(1)
        if (event.isSimulated || total - lastLikeMilestone >= step) {
            lastLikeMilestone = total
            playConfigured(
                soundSettings.likeMilestoneSound,
                soundSettings.customLikeSoundUrl,
                "ding",
                event.isSimulated,
                volumeScale = 0.7f,
            )
        }
    }

    private fun playConfigured(
        configured: String,
        customUrl: String?,
        fallback: String,
        simulated: Boolean,
        volumeScale: Float = 1f,
    ) {
        if (!(soundSettings.enabled || simulated)) return
        val allowCustom = isPro || simulated
        val url = customUrl?.trim().orEmpty()
        val key = when {
            configured == "none" -> return
            configured == "custom" && allowCustom && url.isNotEmpty() -> "custom"
            configured == "custom" -> fallback
            configured.isBlank() -> fallback
            else -> configured
        }
        sounds.enqueue(
            key,
            soundSettings.volume * volumeScale,
            url.takeIf { key == "custom" },
            false,
            soundSettings.maxAlertDuration,
        )
    }

    private fun matchesGift(rule: CustomGiftSoundRule, gift: LiveEvent): Boolean {
        fun norm(s: String) = TextFilters.normalize(s).trim()
        val rName = norm(rule.giftName)
        val gName = norm(gift.giftName)
        val popular = Catalog.popularGifts.any { p ->
            val en = norm(p.name)
            val es = norm(p.spanish)
            val r = rName == en || rName == es || rName.contains(en) || rName.contains(es)
            val g = gName == en || gName == es || gName.contains(en) || gName.contains(es)
            r && g
        }
        val idMatch = rule.giftId.isNotBlank() && gift.giftId.isNotBlank() && rule.giftId == gift.giftId
        val nameMatch = rName.isNotBlank() && gName.isNotBlank() && (rName == gName || gName.contains(rName) || rName.contains(gName))
        if (!(idMatch || popular || nameMatch)) return false
        if (gift.repeatCount < rule.minCount) return false
        if (rule.waitForComboEnd && !gift.repeatEnd) return false
        return true
    }
}
