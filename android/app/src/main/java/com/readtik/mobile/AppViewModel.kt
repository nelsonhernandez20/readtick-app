package com.readtik.mobile

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.readtik.mobile.audio.SoundEngine
import com.readtik.mobile.audio.TtsEngine
import com.readtik.mobile.audio.requestBatteryExemption
import com.readtik.mobile.data.AuthRepository
import com.readtik.mobile.data.Catalog
import com.readtik.mobile.data.ConnectionState
import com.readtik.mobile.data.ConnectionStatus
import com.readtik.mobile.data.CustomGiftSoundRule
import com.readtik.mobile.data.EventDispatcher
import com.readtik.mobile.data.LiveEvent
import com.readtik.mobile.data.LiveStats
import com.readtik.mobile.data.SettingsStore
import com.readtik.mobile.data.SoundSettings
import com.readtik.mobile.data.SpotifyIntegrationSettings
import com.readtik.mobile.data.SpotifyRemote
import com.readtik.mobile.data.StoredSound
import com.readtik.mobile.data.SubscriptionInfo
import com.readtik.mobile.data.TtsSettings
import com.readtik.mobile.live.LiveForegroundService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

data class UiState(
    val ready: Boolean = false,
    val userEmail: String? = null,
    val authError: String = "",
    val authSuccess: String = "",
    val authLoading: Boolean = false,
    val isSignUp: Boolean = false,
    val connection: ConnectionState = ConnectionState(),
    val stats: LiveStats = LiveStats(),
    val events: List<LiveEvent> = emptyList(),
    val lastAlert: LiveEvent? = null,
    val tts: TtsSettings = TtsSettings(),
    val sounds: SoundSettings = SoundSettings(),
    val spotify: SpotifyIntegrationSettings = SpotifyIntegrationSettings(),
    val subscription: SubscriptionInfo = SubscriptionInfo(),
    val userSounds: List<StoredSound> = emptyList(),
    val soundsBusy: Boolean = false,
    val soundsStatus: String = "",
    val showSettings: Boolean = false,
    val showSimulator: Boolean = false,
    val showPro: Boolean = false,
    val settingsTab: String = "tts",
)

class AppViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SettingsStore(application)
    val auth = AuthRepository()
    val ttsEngine = TtsEngine(application)
    val soundEngine = SoundEngine()
    private val dispatcher = EventDispatcher(ttsEngine, soundEngine)

    private val _ui = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _ui

    init {
        viewModelScope.launch {
            store.tts.collect { settings ->
                dispatcher.ttsSettings = settings
                _ui.update { it.copy(tts = settings) }
            }
        }
        viewModelScope.launch {
            store.sounds.collect { settings ->
                dispatcher.soundSettings = settings
                _ui.update { it.copy(sounds = settings) }
            }
        }
        viewModelScope.launch {
            store.spotify.collect { settings ->
                dispatcher.spotifySettings = settings
                _ui.update { it.copy(spotify = settings) }
            }
        }
        dispatcher.onSpotifySongRequest = { query ->
            viewModelScope.launch {
                val token = auth.currentAccessToken()
                val msg = SpotifyRemote.control(token, "request", query)
                if (!msg.isNullOrBlank()) {
                    ttsEngine.speak("Spotify: $msg", bypassDisabled = false)
                }
            }
        }
        viewModelScope.launch {
            val email = auth.currentEmail()
            applySession(email)
            auth.emailFlow?.collect { applySession(it) }
        }
        _ui.update { it.copy(ready = true) }
    }

    private suspend fun applySession(email: String?) {
        val sub = auth.loadSubscription(email)
        dispatcher.isPro = sub.isPro
        val sounds = auth.loadUserSounds(email)
        _ui.update { it.copy(userEmail = email, subscription = sub, userSounds = sounds) }
    }

    fun refreshSounds() = viewModelScope.launch {
        val email = _ui.value.userEmail ?: return@launch
        val sounds = auth.loadUserSounds(email)
        _ui.update { it.copy(userSounds = sounds) }
    }

    fun uploadSound(uri: Uri) = viewModelScope.launch {
        _ui.update { it.copy(soundsBusy = true, soundsStatus = "Subiendo audio...") }
        runCatching {
            val email = _ui.value.userEmail ?: error("Inicia sesión para subir audios.")
            if (!_ui.value.subscription.isPro) error("El audio personalizado es exclusivo PRO.")
            val sound = auth.uploadSound(getApplication(), email, uri)
            _ui.update { state ->
                state.copy(
                    userSounds = listOf(sound) + state.userSounds.filterNot { it.audio_url == sound.audio_url },
                    soundsStatus = "\"${sound.nombre}\" subido y vinculado a regalos.",
                )
            }
            updateSounds { it.copy(giftSound = "custom", customGiftSoundUrl = sound.audio_url) }
        }.onFailure { err ->
            _ui.update { it.copy(soundsStatus = err.message ?: "No se pudo subir el audio.") }
        }
        _ui.update { it.copy(soundsBusy = false) }
    }

    fun deleteSound(sound: StoredSound) = viewModelScope.launch {
        val email = _ui.value.userEmail ?: return@launch
        _ui.update { it.copy(soundsBusy = true, soundsStatus = "Eliminando audio...") }
        runCatching { auth.deleteSound(email, sound) }
            .onSuccess {
                _ui.update { state ->
                    state.copy(
                        userSounds = state.userSounds.filterNot { it.id == sound.id && it.audio_url == sound.audio_url },
                        soundsStatus = "Audio eliminado.",
                    )
                }
                updateSounds { settings ->
                    var next = settings
                    if (next.customGiftSoundUrl == sound.audio_url) {
                        next = next.copy(customGiftSoundUrl = "", giftSound = if (next.giftSound == "custom") "coin" else next.giftSound)
                    }
                    if (next.customFollowSoundUrl == sound.audio_url) {
                        next = next.copy(customFollowSoundUrl = "", followSound = "levelup")
                    }
                    if (next.customShareSoundUrl == sound.audio_url) {
                        next = next.copy(customShareSoundUrl = "", shareSound = "chime")
                    }
                    if (next.customLikeSoundUrl == sound.audio_url) {
                        next = next.copy(customLikeSoundUrl = "", likeMilestoneSound = "ding")
                    }
                    next.copy(
                        customGiftRules = next.customGiftRules.map { rule ->
                            if (rule.soundUrl == sound.audio_url) {
                                rule.copy(soundKey = "coin", soundUrl = "", soundName = "Moneda (Coin)")
                            } else rule
                        },
                    )
                }
            }
            .onFailure { err ->
                _ui.update { it.copy(soundsStatus = err.message ?: "No se pudo eliminar el audio.") }
            }
        _ui.update { it.copy(soundsBusy = false) }
    }

    fun useSoundForGifts(sound: StoredSound) = useSoundFor(sound, "gift")

    fun selectEventSound(target: String, key: String) {
        if (key == "custom" && !_ui.value.subscription.isPro) {
            togglePro(true)
            return
        }
        updateSounds { s ->
            when (target) {
                "follow" -> s.copy(followSound = key)
                "share" -> s.copy(shareSound = key)
                "like" -> s.copy(likeMilestoneSound = key)
                else -> s.copy(giftSound = key)
            }
        }
        if (key == "custom") {
            val url = customUrlFor(target)
            if (url.isNotBlank()) playSound("custom", url)
            else _ui.update { it.copy(soundsStatus = "Sube un audio abajo y pulsa Usar para asignarlo a ${targetLabel(target)}.") }
        } else {
            playSound(key)
        }
    }

    fun useSoundFor(sound: StoredSound, target: String) {
        if (target.startsWith("rule:")) {
            updateGiftRuleSound(target.removePrefix("rule:"), "custom", sound.audio_url, sound.nombre)
            _ui.update { it.copy(soundsStatus = "\"${sound.nombre}\" vinculado a este regalo.") }
            return
        }
        updateSounds { s ->
            when (target) {
                "follow" -> s.copy(followSound = "custom", customFollowSoundUrl = sound.audio_url)
                "share" -> s.copy(shareSound = "custom", customShareSoundUrl = sound.audio_url)
                "like" -> s.copy(likeMilestoneSound = "custom", customLikeSoundUrl = sound.audio_url)
                else -> s.copy(giftSound = "custom", customGiftSoundUrl = sound.audio_url)
            }
        }
        playSound("custom", sound.audio_url)
        _ui.update { it.copy(soundsStatus = "\"${sound.nombre}\" vinculado a ${targetLabel(target)}.") }
    }

    private fun customUrlFor(target: String): String = when (target) {
        "follow" -> _ui.value.sounds.customFollowSoundUrl
        "share" -> _ui.value.sounds.customShareSoundUrl
        "like" -> _ui.value.sounds.customLikeSoundUrl
        else -> _ui.value.sounds.customGiftSoundUrl
    }

    private fun targetLabel(target: String) = when (target) {
        "follow" -> "follows"
        "share" -> "shares"
        "like" -> "likes"
        else -> "regalos"
    }

    fun setSignUp(value: Boolean) = _ui.update { it.copy(isSignUp = value, authError = "", authSuccess = "") }

    fun signIn(email: String, password: String) = authAction {
        auth.signIn(email, password)
        _ui.update { it.copy(authSuccess = "¡Inicio de sesión exitoso!") }
    }

    fun signUp(email: String, password: String, confirm: String) = authAction {
        if (password != confirm) error("Las contraseñas no coinciden.")
        if (password.length < 6) error("La contraseña debe tener al menos 6 caracteres.")
        val sessionNow = auth.signUp(email, password)
        _ui.update {
            it.copy(
                authSuccess = if (sessionNow) {
                    "¡Cuenta creada exitosamente!"
                } else {
                    "¡Registro completado! Revisa tu correo para confirmar la cuenta."
                },
            )
        }
    }

    fun signOut() = viewModelScope.launch {
        LiveForegroundService.stop(getApplication())
        auth.signOut()
        _ui.update { it.copy(userEmail = null, subscription = SubscriptionInfo()) }
    }

    private fun authAction(block: suspend () -> Unit) = viewModelScope.launch {
        _ui.update { it.copy(authLoading = true, authError = "", authSuccess = "") }
        runCatching { block() }
            .onFailure { err ->
                val msg = err.message.orEmpty()
                _ui.update {
                    it.copy(
                        authError = when {
                            msg.contains("Invalid login", true) -> "Correo o contraseña incorrectos."
                            msg.contains("Email not confirmed", true) -> "Debes confirmar tu correo antes de iniciar sesión."
                            else -> msg.ifBlank { "Error de autenticación." }
                        },
                    )
                }
            }
        _ui.update { it.copy(authLoading = false) }
    }

    fun connect(username: String) {
        val clean = username.trim().removePrefix("@")
        if (clean.isBlank()) return
        requestBatteryExemption(getApplication())
        LiveForegroundService.start(getApplication(), clean)
    }

    fun disconnect() {
        LiveForegroundService.stop(getApplication())
    }

    fun onConnecting(username: String, message: String? = null) {
        val firstAttempt = _ui.value.connection.username != username ||
            _ui.value.connection.status != ConnectionStatus.CONNECTING
        if (firstAttempt) dispatcher.lastLikeMilestone = 0
        _ui.update {
            it.copy(
                connection = ConnectionState(
                    ConnectionStatus.CONNECTING,
                    message ?: "Conectando con @$username...",
                    username,
                ),
                stats = if (firstAttempt) LiveStats() else it.stats,
            )
        }
    }

    fun onDisconnected() {
        ttsEngine.stop()
        soundEngine.stopAll()
        dispatcher.clearChatReplayBuffer()
        _ui.update {
            it.copy(connection = ConnectionState(ConnectionStatus.DISCONNECTED, "Desconectado.", it.connection.username))
        }
    }

    fun onAppForeground() {
        val state = _ui.value
        if (state.connection.status != ConnectionStatus.CONNECTED) return
        ttsEngine.stop()
        if (state.tts.enabled) {
            dispatcher.replayLastChats()
        } else {
            dispatcher.clearChatReplayBuffer()
        }
        ttsEngine.recoverStuckQueue()
    }

    fun onLiveEvent(event: LiveEvent) {
        val result = dispatcher.dispatch(event, _ui.value.stats)
        _ui.update { state ->
            val events = if (result.keepInFeed && event.type !in listOf("status", "roomUser")) {
                listOf(event) + state.events.take(99)
            } else state.events
            state.copy(
                events = events,
                stats = result.stats ?: state.stats.copy(viewers = result.viewers ?: state.stats.viewers),
                lastAlert = result.alert ?: state.lastAlert,
                connection = state.connection.copy(
                    status = result.status ?: state.connection.status,
                    message = result.statusMessage ?: state.connection.message,
                ),
            )
        }
    }

    fun clearEvents() = _ui.update { it.copy(events = emptyList()) }

    fun replayTts(text: String) = ttsEngine.speak(text, forcePriority = true, bypassDisabled = true)

    fun playSound(key: String, url: String? = null) = soundEngine.playNow(key, _ui.value.sounds.volume, url)

    fun updateTts(transform: (TtsSettings) -> TtsSettings) = viewModelScope.launch {
        val next = transform(_ui.value.tts)
        dispatcher.ttsSettings = next
        store.saveTts(next)
        _ui.update { it.copy(tts = next) }
    }

    fun updateSpotify(transform: (SpotifyIntegrationSettings) -> SpotifyIntegrationSettings) = viewModelScope.launch {
        val next = transform(_ui.value.spotify)
        store.saveSpotify(next)
    }

    fun updateSounds(transform: (SoundSettings) -> SoundSettings) = viewModelScope.launch {
        val next = transform(_ui.value.sounds)
        dispatcher.soundSettings = next
        store.saveSounds(next)
        _ui.update { it.copy(sounds = next) }
    }

    fun cycleEffectsMode() {
        val state = _ui.value
        val mode = Catalog.nextEffectsMode(state.tts.enabled, state.sounds.enabled)
        val (ttsOn, soundsOn) = Catalog.flagsFrom(mode)
        updateTts { it.copy(enabled = ttsOn) }
        updateSounds { it.copy(enabled = soundsOn) }
    }

    fun applyVoiceEffect(id: String) {
        val effect = Catalog.voiceEffects.find { it.id == id } ?: return
        updateTts { it.copy(voiceEffect = id, pitch = effect.pitch, rate = effect.rate) }
    }

    fun addGiftRule(rule: CustomGiftSoundRule) = updateSounds { it.copy(customGiftRules = it.customGiftRules + rule) }
    fun removeGiftRule(id: String) = updateSounds { it.copy(customGiftRules = it.customGiftRules.filterNot { r -> r.id == id }) }

    fun addGiftByName(spanishName: String, englishName: String = "") {
        val exists = _ui.value.sounds.customGiftRules.any { rule ->
            rule.giftName.equals(spanishName, ignoreCase = true) ||
                (englishName.isNotBlank() && rule.giftName.equals(englishName, ignoreCase = true))
        }
        if (exists) return
        val first = _ui.value.userSounds.firstOrNull()
        addGiftRule(
            CustomGiftSoundRule(
                id = UUID.randomUUID().toString(),
                giftName = spanishName,
                soundKey = if (first != null) "custom" else "coin",
                soundUrl = first?.audio_url.orEmpty(),
                soundName = first?.nombre ?: "Moneda (Coin)",
            ),
        )
    }

    fun updateGiftRuleSound(id: String, key: String, url: String = "", name: String = "") {
        val libraryName = _ui.value.userSounds.find { it.audio_url == url }?.nombre
        val catalogName = Catalog.sounds.find { it.id == key }?.name
        updateSounds { settings ->
            settings.copy(
                customGiftRules = settings.customGiftRules.map { rule ->
                    if (rule.id != id) rule
                    else {
                        val nextUrl = when {
                            key != "custom" -> ""
                            url.isNotBlank() -> url
                            else -> rule.soundUrl
                        }
                        rule.copy(
                            soundKey = key,
                            soundUrl = nextUrl,
                            soundName = libraryName ?: name.ifBlank { catalogName ?: rule.soundName },
                        )
                    }
                },
            )
        }
        if (key == "custom") {
            val playUrl = url.ifBlank {
                _ui.value.sounds.customGiftRules.find { it.id == id }?.soundUrl.orEmpty()
            }
            if (playUrl.isNotBlank()) playSound("custom", playUrl)
            else _ui.update { it.copy(soundsStatus = "Sube un audio y pulsa Usar para este regalo.") }
        } else {
            playSound(key)
        }
    }

    fun toggleSettings(open: Boolean = !_ui.value.showSettings) = _ui.update { it.copy(showSettings = open) }
    fun toggleSimulator(open: Boolean = !_ui.value.showSimulator) = _ui.update { it.copy(showSimulator = open) }
    fun togglePro(open: Boolean = !_ui.value.showPro) = _ui.update { it.copy(showPro = open) }
    fun setSettingsTab(tab: String) = _ui.update { it.copy(settingsTab = tab) }

    fun simulate(event: LiveEvent) = onLiveEvent(event)

    suspend fun submitPayment(reference: String, bytes: ByteArray?, mime: String?) {
        val email = _ui.value.userEmail ?: error("Inicia sesión antes de reportar un pago.")
        auth.reportPayment(email, reference, bytes, mime)
    }

    override fun onCleared() {
        ttsEngine.shutdown()
        soundEngine.stopAll()
        super.onCleared()
    }
}
