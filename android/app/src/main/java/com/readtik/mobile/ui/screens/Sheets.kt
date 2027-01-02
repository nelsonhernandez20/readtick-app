package com.readtik.mobile.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.readtik.mobile.AppViewModel
import com.readtik.mobile.UiState
import com.readtik.mobile.data.Catalog
import com.readtik.mobile.data.LiveEvent
import com.readtik.mobile.data.StoredSound
import com.readtik.mobile.ui.components.GhostButton
import com.readtik.mobile.ui.components.LimeButton
import com.readtik.mobile.ui.components.ReadField
import com.readtik.mobile.ui.theme.BrandBorder
import com.readtik.mobile.ui.theme.BrandDark
import com.readtik.mobile.ui.theme.BrandLight
import com.readtik.mobile.ui.theme.BrandLime
import com.readtik.mobile.ui.theme.BrandMuted
import com.readtik.mobile.ui.theme.BrandRose
import com.readtik.mobile.ui.theme.BrandSurface
import kotlinx.coroutines.launch

private val users = listOf(
    Triple("Carlos Gamer", "carlos_pro99", ""),
    Triple("Ana Streamer", "anita_live", ""),
    Triple("Mateo TikToker", "mateo_oficial", ""),
    Triple("Lucía Fans", "lucia_dance", ""),
)
private val comments = listOf(
    "¡Saludos desde México! Excelente directo crack.",
    "¿A qué hora juegas la siguiente partida?",
    "¡Qué buena música pusiste hoy!",
    "Te sigo desde hace un año, sigue así.",
    "¡Hola! Acabo de llegar al directo.",
    "Jajaja qué épica esa jugada hermano.",
)

@Composable
fun SimulatorSheet(state: UiState, vm: AppViewModel) {
    var customText by remember { mutableStateOf("") }
    var customUser by remember { mutableStateOf("EspectadorPro") }
    var giftName by remember { mutableStateOf("Rosa") }
    var giftCount by remember { mutableStateOf("1") }
    var giftDiamonds by remember { mutableStateOf("1") }

    fun randomUser() = users.random()

    SheetScaffold("Simulador de eventos", onClose = { vm.toggleSimulator(false) }) {
        ReadField(customUser, { customUser = it }, Modifier.fillMaxWidth(), "Usuario")
        Spacer(Modifier.height(8.dp))
        ReadField(customText, { customText = it }, Modifier.fillMaxWidth(), "Comentario personalizado")
        Spacer(Modifier.height(8.dp))
        LimeButton("Simular chat", Modifier.fillMaxWidth()) {
            val u = randomUser()
            vm.simulate(
                LiveEvent(
                    type = "chat",
                    id = "sim-chat-${System.currentTimeMillis()}",
                    uniqueId = u.second,
                    nickname = customUser.ifBlank { u.first },
                    comment = customText.ifBlank { comments.random() },
                ),
            )
        }
        Spacer(Modifier.height(10.dp))
        FlowButtons {
            GhostButton("Rosa") { vm.simulate(gift("Rosa", 1)) }
            GhostButton("Corona") { vm.simulate(gift("Corona", 99)) }
            GhostButton("Galaxia") { vm.simulate(gift("Galaxia", 1000)) }
            GhostButton("Seguidor") {
                val u = randomUser()
                vm.simulate(LiveEvent("follow", "sim-follow-${System.currentTimeMillis()}", u.second, u.first))
            }
            GhostButton("Share") {
                val u = randomUser()
                vm.simulate(LiveEvent("share", "sim-share-${System.currentTimeMillis()}", u.second, u.first))
            }
            GhostButton("+50 likes") {
                vm.simulate(LiveEvent("like", "sim-like-${System.currentTimeMillis()}", likeCount = 50, totalLikeCount = state.stats.likes + 50))
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("Regalo personalizado", color = BrandLight, fontWeight = FontWeight.Bold)
        ReadField(giftName, { giftName = it }, Modifier.fillMaxWidth(), "Nombre del regalo")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ReadField(giftCount, { giftCount = it }, Modifier.weight(1f), "Cantidad")
            ReadField(giftDiamonds, { giftDiamonds = it }, Modifier.weight(1f), "Diamantes")
        }
        LimeButton("Enviar regalo custom", Modifier.fillMaxWidth()) {
            vm.simulate(gift(giftName, giftDiamonds.toIntOrNull() ?: 1, giftCount.toIntOrNull() ?: 1))
        }
    }
}

private fun gift(name: String, diamonds: Int, count: Int = 1) = LiveEvent(
    type = "gift",
    id = "sim-gift-${System.currentTimeMillis()}",
    uniqueId = "sim_user",
    nickname = "Simulado",
    giftName = name,
    diamondCount = diamonds * count,
    repeatCount = count,
    repeatEnd = true,
)

@Composable
fun SettingsSheet(state: UiState, vm: AppViewModel) {
    SheetScaffold(
        title = "Configuración",
        onClose = { vm.toggleSettings(false) },
        footer = {
            LimeButton("Guardar y cerrar", Modifier.fillMaxWidth()) { vm.toggleSettings(false) }
        },
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = state.settingsTab == "tts",
                onClick = { vm.setSettingsTab("tts") },
                label = { Text("TTS") },
                colors = chipColors(),
            )
            FilterChip(
                selected = state.settingsTab == "sounds",
                onClick = {
                    vm.setSettingsTab("sounds")
                    vm.refreshSounds()
                },
                label = { Text("Sonidos") },
                colors = chipColors(),
            )
            FilterChip(
                selected = state.settingsTab == "integrations",
                onClick = { vm.setSettingsTab("integrations") },
                label = { Text("Integraciones") },
                colors = chipColors(),
            )
        }
        Spacer(Modifier.height(12.dp))
        when (state.settingsTab) {
            "tts" -> TtsSettingsPane(state, vm)
            "integrations" -> IntegrationsPane(state, vm)
            else -> SoundSettingsPane(state, vm)
        }
    }
}

@Composable
private fun TtsSettingsPane(state: UiState, vm: AppViewModel) {
    val t = state.tts
    ToggleRow("Activar TTS", t.enabled) { vm.updateTts { it.copy(enabled = t.enabled.not()) } }
    ToggleRow("Leer chat", t.readChat) { vm.updateTts { it.copy(readChat = t.readChat.not()) } }
    ToggleRow("Leer regalos", t.readGifts) { vm.updateTts { it.copy(readGifts = t.readGifts.not()) } }
    ToggleRow("Leer follows", t.readFollows) { vm.updateTts { it.copy(readFollows = t.readFollows.not()) } }
    ToggleRow("Leer shares", t.readShares) { vm.updateTts { it.copy(readShares = t.readShares.not()) } }
    ToggleRow("Ignorar comandos ! /", t.ignoreCommands) { vm.updateTts { it.copy(ignoreCommands = t.ignoreCommands.not()) } }
    ToggleRow("Filtro de palabras (PRO)", t.filterEnabled) { vm.updateTts { it.copy(filterEnabled = t.filterEnabled.not()) } }
    var engineMenu by remember { mutableStateOf(false) }
    val engines = remember(Unit) { vm.ttsEngine.availableEngines() }
    Text("Motor de voz (sistema)", color = BrandMuted, fontSize = 12.sp)
    Box {
        GhostButton(
            engines.find { it.packageName == t.enginePackage }?.label
                ?: "Predeterminado del dispositivo",
        ) { engineMenu = true }
        DropdownMenu(expanded = engineMenu, onDismissRequest = { engineMenu = false }) {
            DropdownMenuItem(
                text = { Text("Predeterminado del dispositivo") },
                onClick = {
                    engineMenu = false
                    vm.updateTts { it.copy(enginePackage = "", voiceName = "") }
                },
            )
            engines.forEach { eng ->
                DropdownMenuItem(
                    text = { Text(eng.label) },
                    onClick = {
                        engineMenu = false
                        vm.updateTts { it.copy(enginePackage = eng.packageName, voiceName = "") }
                    },
                )
            }
        }
    }
    var voiceMenu by remember { mutableStateOf(false) }
    val voices = remember(t.enginePackage, t.voiceName) { vm.ttsEngine.availableVoices() }
    Text("Voz del sintetizador", color = BrandMuted, fontSize = 12.sp)
    Box {
        GhostButton(t.voiceName.ifBlank { "Automática (español)" }) { voiceMenu = true }
        DropdownMenu(expanded = voiceMenu, onDismissRequest = { voiceMenu = false }) {
            DropdownMenuItem(
                text = { Text("Automática (español)") },
                onClick = {
                    voiceMenu = false
                    vm.updateTts { it.copy(voiceName = "") }
                },
            )
            voices.forEach { voice ->
                DropdownMenuItem(
                    text = { Text("${voice.name} (${voice.locale})") },
                    onClick = {
                        voiceMenu = false
                        vm.updateTts { it.copy(voiceName = voice.name) }
                    },
                )
            }
        }
    }
    Text("Efecto de voz", color = BrandMuted, fontSize = 12.sp)
    ChipWrap {
        Catalog.voiceEffects.forEach { effect ->
            val locked = effect.isPro && !state.subscription.isPro
            FilterChip(
                selected = t.voiceEffect == effect.id,
                onClick = { if (!locked) vm.applyVoiceEffect(effect.id) else vm.togglePro(true) },
                label = { Text(if (locked) "${effect.label} 🔒" else effect.label) },
                colors = chipColors(),
            )
        }
    }
    LabeledSlider("Velocidad", t.rate, 0.5f, 2f) { v -> vm.updateTts { it.copy(rate = v, voiceEffect = "personalizado") } }
    LabeledSlider("Tono", t.pitch, 0.1f, 2f) { v -> vm.updateTts { it.copy(pitch = v, voiceEffect = "personalizado") } }
    LabeledSlider("Volumen voz", t.volume, 0.1f, 1f) { v -> vm.updateTts { it.copy(volume = v) } }
    ReadField(t.chatTemplate, { v -> vm.updateTts { it.copy(chatTemplate = v) } }, Modifier.fillMaxWidth(), "Plantilla chat")
    ReadField(t.giftTemplate, { v -> vm.updateTts { it.copy(giftTemplate = v) } }, Modifier.fillMaxWidth(), "Plantilla regalos")
    ReadField(t.followTemplate, { v -> vm.updateTts { it.copy(followTemplate = v) } }, Modifier.fillMaxWidth(), "Plantilla follows")
    ReadField(t.shareTemplate, { v -> vm.updateTts { it.copy(shareTemplate = v) } }, Modifier.fillMaxWidth(), "Plantilla shares")
    var phrase by remember { mutableStateOf("") }
    Text("Palabras prohibidas", color = BrandLight, fontWeight = FontWeight.Bold)
    ReadField(phrase, { phrase = it }, Modifier.fillMaxWidth(), "Agregar palabra o frase")
    LimeButton("Agregar") {
        val incoming = phrase.split(Regex("[\\r\\n,;]+")).map { it.trim() }.filter { it.isNotEmpty() }
        vm.updateTts { it.copy(bannedWords = (it.bannedWords + incoming).distinct()) }
        phrase = ""
    }
    t.bannedWords.forEach { word ->
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Text(word, color = BrandMuted, modifier = Modifier.weight(1f), fontSize = 12.sp)
            IconButton(onClick = { vm.updateTts { it.copy(bannedWords = it.bannedWords.filterNot { w -> w == word }) } }) {
                Icon(Icons.Default.Close, null, tint = BrandRose)
            }
        }
    }
    LimeButton("Probar voz") { vm.replayTts("Hola, esto es una prueba de ReadTik.") }
}

@Composable
private fun IntegrationsPane(state: UiState, vm: AppViewModel) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
  val sp = state.spotify
    if (!state.subscription.isPro) {
        Text(
            "Spotify y pedidos de canción por regalo son función PRO.",
            color = BrandMuted,
            fontSize = 13.sp,
        )
        return
    }
    Text("Spotify (Premium)", color = BrandLight, fontWeight = FontWeight.Bold)
    Text(
        "Conecta tu cuenta en la web con la misma sesión, luego usa reglas «Pedir canción Spotify» en Sonidos.",
        color = BrandMuted,
        fontSize = 12.sp,
    )
    Spacer(Modifier.height(8.dp))
    LimeButton("Conectar Spotify (web)") {
        val url = com.readtik.mobile.BuildConfig.API_BASE_URL.trimEnd('/') +
            "/api/integrations/spotify/connect"
        val intent = android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))
        ctx.startActivity(intent)
    }
    Spacer(Modifier.height(12.dp))
    ToggleRow("Activar integración", sp.enabled) {
        vm.updateSpotify { it.copy(enabled = sp.enabled.not()) }
    }
    LabeledSlider(
        "Ventana chat tras regalo (s)",
        sp.requestWindowSec.toFloat(),
        30f,
        300f,
    ) { v ->
        vm.updateSpotify { it.copy(requestWindowSec = v.toInt()) }
    }
}

@Composable
private fun SoundSettingsPane(state: UiState, vm: AppViewModel) {
    val s = state.sounds
    ToggleRow("Activar sonidos", s.enabled) { vm.updateSounds { it.copy(enabled = s.enabled.not()) } }
    LabeledSlider("Volumen alertas", s.volume, 0f, 1f) { v -> vm.updateSounds { it.copy(volume = v) } }
    var assignTarget by remember { mutableStateOf("gift") }
    Text("Sonido de regalos", color = BrandMuted, fontSize = 12.sp)
    SoundPicker(s.giftSound) { key ->
        if (key == "custom") assignTarget = "gift"
        vm.selectEventSound("gift", key)
    }
    AssignedCustomHint(s.giftSound, s.customGiftSoundUrl, state.userSounds)
    Text("Follows", color = BrandMuted, fontSize = 12.sp)
    SoundPicker(s.followSound) { key ->
        if (key == "custom") assignTarget = "follow"
        vm.selectEventSound("follow", key)
    }
    AssignedCustomHint(s.followSound, s.customFollowSoundUrl, state.userSounds)
    Text("Shares", color = BrandMuted, fontSize = 12.sp)
    SoundPicker(s.shareSound) { key ->
        if (key == "custom") assignTarget = "share"
        vm.selectEventSound("share", key)
    }
    AssignedCustomHint(s.shareSound, s.customShareSoundUrl, state.userSounds)
    Text("Likes (hito)", color = BrandMuted, fontSize = 12.sp)
    SoundPicker(s.likeMilestoneSound) { key ->
        if (key == "custom") assignTarget = "like"
        vm.selectEventSound("like", key)
    }
    AssignedCustomHint(s.likeMilestoneSound, s.customLikeSoundUrl, state.userSounds)
    ReadField(s.likeMilestoneStep.toString(), { v -> vm.updateSounds { it.copy(likeMilestoneStep = v.toIntOrNull() ?: 50) } }, Modifier.fillMaxWidth(), "Cada cuántos likes")
    if (state.subscription.isPro) {
        SoundLibraryPane(state, vm, assignTarget)
        GiftRulesSection(state, vm) { assignTarget = it }
    } else {
        Text("Subir tu propio MP3 es PRO. Fanfarria, airhorn y el resto de efectos sí puedes elegirlos ahora.", color = BrandMuted, fontSize = 12.sp)
        GhostButton("Activar PRO") { vm.togglePro(true) }
    }
    LimeButton("Probar alerta de regalos") {
        val custom = s.giftSound == "custom" && s.customGiftSoundUrl.isNotBlank()
        vm.playSound(if (custom) "custom" else s.giftSound.takeUnless { it == "custom" } ?: "coin", s.customGiftSoundUrl.takeIf { custom })
    }
}

@Composable
private fun GiftRulesSection(state: UiState, vm: AppViewModel, onAssignTarget: (String) -> Unit) {
    val s = state.sounds
    var giftMenuOpen by remember { mutableStateOf(false) }
    var customGiftOpen by remember { mutableStateOf(false) }
    var customGiftName by remember { mutableStateOf("") }

    Text("Sonido para un regalo específico", color = BrandLight, fontWeight = FontWeight.Bold)
    Text("Igual que en la web: elige el regalo y después su sonido.", color = BrandMuted, fontSize = 11.sp)
    Box {
        LimeButton("Selecciona un regalo...") { giftMenuOpen = true }
        DropdownMenu(expanded = giftMenuOpen, onDismissRequest = { giftMenuOpen = false }) {
            Catalog.popularGifts.forEach { gift ->
                val added = s.customGiftRules.any { rule ->
                    rule.giftName.equals(gift.spanish, ignoreCase = true) ||
                        rule.giftName.equals(gift.name, ignoreCase = true)
                }
                DropdownMenuItem(
                    text = { Text("${gift.emoji} ${gift.spanish}${if (added) "  ✓" else ""}") },
                    enabled = !added,
                    onClick = {
                        vm.addGiftByName(gift.spanish, gift.name)
                        giftMenuOpen = false
                    },
                )
            }
            DropdownMenuItem(
                text = { Text("✍️ Escribir otro regalo...") },
                onClick = {
                    customGiftOpen = true
                    giftMenuOpen = false
                },
            )
        }
    }
    if (customGiftOpen) {
        ReadField(customGiftName, { customGiftName = it }, Modifier.fillMaxWidth(), "Nombre del regalo (ej. Rosa)")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            LimeButton("Agregar") {
                val name = customGiftName.trim()
                if (name.isNotEmpty()) {
                    vm.addGiftByName(name)
                    customGiftName = ""
                    customGiftOpen = false
                }
            }
            GhostButton("Cancelar") {
                customGiftOpen = false
                customGiftName = ""
            }
        }
    }
    s.customGiftRules.forEach { rule ->
        val preset = Catalog.popularGifts.find {
            it.spanish.equals(rule.giftName, ignoreCase = true) || it.name.equals(rule.giftName, ignoreCase = true)
        }
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Text(
                "${preset?.emoji ?: "🎁"} Sonido para ${preset?.spanish ?: rule.giftName}",
                color = BrandLight,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                modifier = Modifier.weight(1f),
            )
            IconButton(onClick = { vm.removeGiftRule(rule.id) }) {
                Icon(Icons.Default.Close, null, tint = BrandRose)
            }
        }
        SoundPicker(rule.soundKey) { key ->
            if (key == "custom") onAssignTarget("rule:${rule.id}")
            vm.updateGiftRuleSound(rule.id, key)
        }
        AssignedCustomHint(rule.soundKey, rule.soundUrl, state.userSounds)
    }
}

private fun assignTargetLabel(state: UiState, assignTarget: String): String {
    if (assignTarget.startsWith("rule:")) {
        val id = assignTarget.removePrefix("rule:")
        val name = state.sounds.customGiftRules.find { it.id == id }?.giftName
        return "Regalo: ${name ?: "específico"}"
    }
    return when (assignTarget) {
        "follow" -> "Follows"
        "share" -> "Shares"
        "like" -> "Likes"
        else -> "Regalos (general)"
    }
}

private fun isSoundAssigned(state: UiState, assignTarget: String, audioUrl: String): Boolean {
    if (assignTarget.startsWith("rule:")) {
        val rule = state.sounds.customGiftRules.find { it.id == assignTarget.removePrefix("rule:") }
        return rule?.soundKey == "custom" && rule.soundUrl == audioUrl
    }
    val usedUrl = when (assignTarget) {
        "follow" -> state.sounds.customFollowSoundUrl
        "share" -> state.sounds.customShareSoundUrl
        "like" -> state.sounds.customLikeSoundUrl
        else -> state.sounds.customGiftSoundUrl
    }
    val usedKey = when (assignTarget) {
        "follow" -> state.sounds.followSound
        "share" -> state.sounds.shareSound
        "like" -> state.sounds.likeMilestoneSound
        else -> state.sounds.giftSound
    }
    return usedKey == "custom" && usedUrl == audioUrl
}

@Composable
private fun AssignedCustomHint(key: String, url: String, library: List<StoredSound>) {
    if (key != "custom") return
    val name = library.find { it.audio_url == url }?.nombre
    Text(
        if (url.isNotBlank()) "Audio activo: ${name ?: "archivo subido"}"
        else "Aún no hay un archivo. Sube un MP3 abajo y pulsa Usar.",
        color = if (url.isNotBlank()) BrandLime else BrandRose,
        fontSize = 11.sp,
    )
}

@Composable
private fun SoundLibraryPane(
    state: UiState,
    vm: AppViewModel,
    assignTarget: String,
) {
    val context = LocalContext.current
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { vm.uploadSound(it) }
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(Icons.Default.CloudUpload, contentDescription = null, tint = BrandLime, modifier = Modifier.size(18.dp))
        Text("Tus audios", color = BrandLight, fontWeight = FontWeight.Bold)
    }
    Text("Puedes subir varios MP3 o WAV. Cada uno máx. 1 MB. Luego pulsa Usar para asignarlo.", color = BrandMuted, fontSize = 11.sp)
    Text(
        "Se asignará a: ${assignTargetLabel(state, assignTarget)}",
        color = BrandLime,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        LimeButton("Subir audio", enabled = !state.soundsBusy) {
            picker.launch(arrayOf("audio/*", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/ogg"))
        }
        if (state.soundsBusy) {
            CircularProgressIndicator(Modifier.size(18.dp), color = BrandLime, strokeWidth = 2.dp)
        }
    }
    if (state.soundsStatus.isNotBlank()) {
        Text(state.soundsStatus, color = BrandLime, fontSize = 12.sp)
    }
    if (state.userSounds.isEmpty() && !state.soundsBusy) {
        Text("Aún no hay audios en tu biblioteca.", color = BrandMuted, fontSize = 12.sp)
    }
    state.userSounds.forEach { sound ->
        val used = isSoundAssigned(state, assignTarget, sound.audio_url)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .border(1.dp, if (used) BrandLime else BrandBorder, RoundedCornerShape(12.dp))
                .background(BrandSurface)
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Column(Modifier.weight(1f)) {
                Text(sound.nombre, color = BrandLight, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text(
                    if (used) "Activo" else (sound.file_size?.let { "${"%.1f".format(it / (1024f * 1024f))} MB" } ?: "Audio"),
                    color = if (used) BrandLime else BrandMuted,
                    fontSize = 11.sp,
                )
            }
            IconButton(onClick = { vm.playSound("custom", sound.audio_url) }) {
                Icon(Icons.Default.PlayArrow, contentDescription = "Probar", tint = BrandLime)
            }
            if (used) {
                Icon(Icons.Default.Check, contentDescription = null, tint = BrandLime, modifier = Modifier.padding(end = 4.dp))
            } else {
                GhostButton("Usar") { vm.useSoundFor(sound, assignTarget) }
            }
            IconButton(onClick = {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("audio", sound.audio_url))
            }) {
                Icon(Icons.Default.ContentCopy, contentDescription = "Copiar URL", tint = BrandMuted)
            }
            IconButton(onClick = { vm.deleteSound(sound) }, enabled = !state.soundsBusy) {
                Icon(Icons.Default.Delete, contentDescription = "Eliminar", tint = BrandRose)
            }
        }
    }
}

@Composable
fun ProSheet(state: UiState, vm: AppViewModel) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var reference by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var imageUri by remember { mutableStateOf<Uri?>(null) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { imageUri = it }

    SheetScaffold("Activar ReadTik PRO  $9.00 USD", onClose = { vm.togglePro(false) }) {
        Text("Paga vía Pago Móvil y reporta tu transferencia.", color = BrandMuted, fontSize = 12.sp)
        BankRow(context, "Banco", "0102 - Banco de Venezuela")
        BankRow(context, "Teléfono", "04162731818")
        BankRow(context, "Cédula", "V27920342")
        BankRow(context, "Nombre", "ReadTik Pro Venezuela")
        Spacer(Modifier.height(8.dp))
        ReadField(state.userEmail.orEmpty(), {}, Modifier.fillMaxWidth(), "Correo", enabled = false)
        ReadField(reference, { reference = it }, Modifier.fillMaxWidth(), "Número de referencia")
        GhostButton(if (imageUri == null) "Adjuntar captura" else "Captura lista") { picker.launch("image/*") }
        if (message.isNotBlank()) Text(message, color = BrandLime, fontSize = 12.sp)
        LimeButton("Enviar reporte", Modifier.fillMaxWidth()) {
            scope.launch {
                runCatching {
                    val bytes = imageUri?.let { context.contentResolver.openInputStream(it)?.use { s -> s.readBytes() } }
                    val mime = imageUri?.let { context.contentResolver.getType(it) }
                    vm.submitPayment(reference, bytes, mime)
                    message = "Reporte enviado. Lo activamos al confirmar el pago."
                    reference = ""
                }.onFailure { message = it.message ?: "No se pudo enviar el reporte." }
            }
        }
    }
}

@Composable
private fun BankRow(context: Context, label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(label, color = BrandMuted, fontSize = 11.sp)
            Text(value, color = BrandLight, fontWeight = FontWeight.Bold, fontSize = 13.sp)
        }
        GhostButton("Copiar") {
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText(label, value))
        }
    }
}

@Composable
private fun SheetScaffold(
    title: String,
    onClose: () -> Unit,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(
            Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.92f)
                .padding(12.dp)
                .clip(RoundedCornerShape(20.dp))
                .border(1.dp, BrandBorder, RoundedCornerShape(20.dp))
                .background(BrandDark),
        ) {
            Row(
                Modifier.fillMaxWidth().background(BrandSurface).padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(title, color = BrandLight, fontWeight = FontWeight.Black, modifier = Modifier.weight(1f))
                IconButton(onClick = onClose) { Icon(Icons.Default.Close, null, tint = BrandMuted) }
            }
            Column(
                Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                content()
            }
            if (footer != null) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .background(BrandSurface)
                        .padding(12.dp),
                ) {
                    footer()
                }
            }
        }
    }
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(label, color = BrandLight, modifier = Modifier.weight(1f), fontSize = 14.sp)
        Switch(checked, { onChange() }, colors = SwitchDefaults.colors(checkedThumbColor = BrandDark, checkedTrackColor = BrandLime))
    }
}

@Composable
private fun LabeledSlider(label: String, value: Float, from: Float, to: Float, onChange: (Float) -> Unit) {
    Text("$label: ${"%.2f".format(value)}", color = BrandMuted, fontSize = 12.sp)
    Slider(value, onChange, valueRange = from..to, colors = SliderDefaults.colors(thumbColor = BrandLime, activeTrackColor = BrandLime))
}

@Composable
private fun SoundPicker(selected: String, onSelect: (String) -> Unit) {
    ChipWrap {
        Catalog.sounds.forEach { opt ->
            FilterChip(
                selected = selected == opt.id,
                onClick = { onSelect(opt.id) },
                label = { Text(opt.name) },
                colors = chipColors(),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ChipWrap(content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = { content() },
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FlowButtons(content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = { content() },
    )
}

@Composable
private fun chipColors() = FilterChipDefaults.filterChipColors(
    selectedContainerColor = BrandLime,
    selectedLabelColor = BrandDark,
    containerColor = BrandSurface,
    labelColor = BrandMuted,
)
