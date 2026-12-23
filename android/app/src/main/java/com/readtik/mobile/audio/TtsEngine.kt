package com.readtik.mobile.audio

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import com.readtik.mobile.data.Catalog
import com.readtik.mobile.data.TtsSettings
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentLinkedQueue

data class TtsEngineInfo(val packageName: String, val label: String)

class TtsEngine(context: Context) : TextToSpeech.OnInitListener {
    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var activeEnginePackage: String? = null
    private val queue = ConcurrentLinkedQueue<String>()
    @Volatile private var speaking = false
    @Volatile private var ready = false
    @Volatile var settings: TtsSettings = TtsSettings()
        set(value) {
            val engineChanged = field.enginePackage != value.enginePackage
            field = value
            if (engineChanged) {
                recreateEngine(value.enginePackage.ifBlank { null })
            }
        }

    private var pendingStartWatchdog: Runnable? = null
    private var pendingEndWatchdog: Runnable? = null
    private var consecutiveFailures = 0

    init {
        recreateEngine(null)
    }

    fun availableEngines(): List<TtsEngineInfo> {
        val engine = tts ?: return emptyList()
        return engine.engines.orEmpty().mapNotNull { info ->
            val pkg = info.name ?: return@mapNotNull null
            TtsEngineInfo(pkg, info.label?.toString() ?: pkg)
        }.distinctBy { it.packageName }
    }

    fun availableVoices(): List<Voice> {
        return tts?.voices?.toList().orEmpty().sortedWith(
            compareBy<Voice> { !it.locale.language.startsWith("es") }.thenBy { it.name },
        )
    }

    override fun onInit(status: Int) {
        ready = status == TextToSpeech.SUCCESS
        if (!ready) {
            consecutiveFailures++
            if (consecutiveFailures >= 2) {
                main.postDelayed({ recreateEngine(activeEnginePackage) }, 500)
            }
            return
        }
        consecutiveFailures = 0
        tts?.let { engine ->
            engine.language = Locale("es", "ES")
            engine.setAudioAttributes(BackgroundPlaybackKeeper.mediaAttrs())
            engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {
                    cancelWatchdogs()
                    speaking = true
                }

                override fun onDone(utteranceId: String?) {
                    cancelWatchdogs()
                    speaking = false
                    processQueue()
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    onUtteranceFailed()
                }

                override fun onError(utteranceId: String?, errorCode: Int) {
                    onUtteranceFailed()
                }
            })
        }
        processQueue()
    }

    private fun onUtteranceFailed() {
        cancelWatchdogs()
        speaking = false
        consecutiveFailures++
        if (consecutiveFailures >= 3) {
            consecutiveFailures = 0
            recreateEngine(activeEnginePackage)
        }
        processQueue()
    }

    fun speak(text: String, forcePriority: Boolean = false, bypassDisabled: Boolean = false) {
        if ((!settings.enabled && !bypassDisabled) || text.isBlank()) return
        if (forcePriority) {
            val rest = queue.toList()
            queue.clear()
            queue.add(text)
            rest.forEach { queue.add(it) }
        } else {
            if (queue.size > 15) repeat(5) { queue.poll() }
            queue.add(text)
        }
        processQueue()
    }

    fun stop() {
        queue.clear()
        cancelWatchdogs()
        speaking = false
        main.post { tts?.stop() }
    }

    fun shutdown() {
        stop()
        main.post {
            tts?.shutdown()
            tts = null
            ready = false
            activeEnginePackage = null
        }
    }

    fun recoverStuckQueue() {
        cancelWatchdogs()
        speaking = false
        main.post {
            tts?.stop()
            processQueue()
        }
    }

    private fun recreateEngine(packageName: String?) {
        ready = false
        speaking = false
        cancelWatchdogs()
        val prev = tts
        main.post {
            prev?.shutdown()
            tts = null
            activeEnginePackage = packageName
            tts = if (packageName.isNullOrBlank()) {
                TextToSpeech(appContext, this@TtsEngine)
            } else {
                TextToSpeech(appContext, this@TtsEngine, packageName)
            }
        }
    }

    private fun processQueue() {
        main.post {
            if (!ready || speaking) return@post
            val next = queue.poll() ?: return@post
            val engine = tts ?: return@post
            applyVoice(engine)
            val params = Bundle().apply {
                putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, settings.volume.coerceIn(0.1f, 1f))
                putString(TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_MUSIC.toString())
            }
            val utteranceId = UUID.randomUUID().toString()
            val result = engine.speak(next, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
            if (result == TextToSpeech.ERROR) {
                onUtteranceFailed()
                return@post
            }
            speaking = true
            scheduleWatchdogs()
        }
    }

    private fun scheduleWatchdogs() {
        cancelWatchdogs()
        pendingStartWatchdog = Runnable {
            if (speaking && ready) {
                main.post { tts?.stop() }
                onUtteranceFailed()
            }
        }.also { main.postDelayed(it, 2_500) }
        pendingEndWatchdog = Runnable {
            if (speaking) {
                main.post { tts?.stop() }
                onUtteranceFailed()
            }
        }.also { main.postDelayed(it, 12_000) }
    }

    private fun cancelWatchdogs() {
        pendingStartWatchdog?.let { main.removeCallbacks(it) }
        pendingEndWatchdog?.let { main.removeCallbacks(it) }
        pendingStartWatchdog = null
        pendingEndWatchdog = null
    }

    private fun applyVoice(engine: TextToSpeech) {
        val effect = Catalog.voiceEffects.find { it.id == settings.voiceEffect }
        val rate = if (settings.voiceEffect == "personalizado" || effect == null) settings.rate else effect.rate
        val pitch = if (settings.voiceEffect == "personalizado" || effect == null) settings.pitch else effect.pitch
        engine.setSpeechRate(rate.coerceIn(0.2f, 2.5f))
        engine.setPitch(pitch.coerceIn(0.1f, 2.0f))

        val voices = engine.voices.orEmpty()
        val selected = when {
            settings.voiceName.isNotBlank() -> voices.find { it.name == settings.voiceName }
            settings.voiceEffect == "ardilla" -> voices.find {
                it.locale.language.startsWith("es") && it.name.contains("female", true)
            } ?: voices.find { it.locale.language.startsWith("es") }
            settings.voiceEffect == "monstruo" -> voices.find {
                it.locale.language.startsWith("es") && it.name.contains("male", true)
            } ?: voices.find { it.locale.language.startsWith("es") }
            else -> voices.find { it.locale.language.startsWith("es") }
        }
        if (selected != null) engine.voice = selected
    }
}