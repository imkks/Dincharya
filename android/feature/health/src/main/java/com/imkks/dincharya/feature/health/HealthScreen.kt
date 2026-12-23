package com.imkks.dincharya.feature.health

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import com.imkks.dincharya.core.model.UserSettings
import kotlinx.coroutines.launch
import java.time.LocalDate
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun HealthScreen(settings: UserSettings, healthRepository: HealthRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val day = remember { LocalDate.now().toEpochDay() }
    val health by healthRepository.day(day).collectAsState(initial = null)
    val sleep by healthRepository.recentSleep().collectAsState(initial = emptyList())
    val habits by healthRepository.habits().collectAsState(initial = emptyList())
    val habitLogs by ops.habitLogs(day - 60, day).collectAsState(initial = emptyList())
    var ticked by remember { mutableStateOf(false) }
    val waterMl = health?.waterMl ?: 0
    val glasses = waterMl / 250
    val goalGlasses = settings.waterGoalMl / 250
    fun addWater(delta: Int) = scope.launch {
        healthRepository.addWater(day, delta, settings.waterGoalMl, settings.stepsGoal, health)
    }
    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Health")
            Text("Drink up, sleep well", style = MaterialTheme.typography.displaySmall)
        }
        SectionCard("Drink up", "$glasses of $goalGlasses glasses · tap the bottle", PaletteKey.BLUE, Icons.Filled.WaterDrop) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                WaterBottle(waterMl.toFloat() / settings.waterGoalMl) { ticked = true; addWater(250) }
                Spacer(Modifier.size(16.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (ticked) Pill("Ticked!", selected = true)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        repeat(goalGlasses) { i ->
                            Icon(Icons.Filled.WaterDrop, null,
                                tint = if (i < glasses) Color(0xFF2563EB) else Color.Gray.copy(alpha = 0.35f),
                                modifier = Modifier.size(20.dp))
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { addWater(250) }) { Text("+250 ml") }
                        Button(onClick = { addWater(500) }) { Text("+500") }
                        IconButton(onClick = { addWater(-250) }) {
                            Icon(Icons.Filled.Undo, contentDescription = "Undo a glass")
                        }
                    }
                }
            }
        }
        SleepSection(settings, sleep.map { it.durationMinutes }, ops, day)
        SectionCard("Steps", "${health?.steps ?: 0} of ${settings.stepsGoal}", PaletteKey.GREEN, Icons.Filled.DirectionsWalk) {
            var manual by remember { mutableStateOf("") }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Button(onClick = {
                    scope.launch { ops.setSteps(day, (health?.steps ?: 0) + 1000, health, settings.waterGoalMl, settings.stepsGoal) }
                }) { Text("Log a walk +1,000") }
                OutlinedTextField(manual, { manual = it.filter { c -> c.isDigit() } },
                    label = { Text("Set steps") }, modifier = Modifier.weight(1f))
                IconButton(onClick = {
                    manual.toIntOrNull()?.let { v ->
                        scope.launch { ops.setSteps(day, v, health, settings.waterGoalMl, settings.stepsGoal) }
                    }
                }) { Icon(Icons.Filled.CheckCircle, contentDescription = "Save steps") }
            }
        }
        SectionCard("Habits", "Small things, daily", PaletteKey.TEAL) {
            var newHabit by remember { mutableStateOf("") }
            habits.forEachIndexed { index, habit ->
                val doneToday = habitLogs.any { it.habitId == habit.id && it.dateEpochDay == day && it.done }
                val streak = TimeMath.streak(habitLogs.filter { it.habitId == habit.id && it.done }.map { it.dateEpochDay }, day)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("${index + 1}.", fontWeight = FontWeight.Bold)
                    Checkbox(doneToday, onCheckedChange = { scope.launch { ops.setHabitDone(habit.id, day, it) } })
                    Text(habit.name, modifier = Modifier.weight(1f))
                    Pill("${streak}d streak", selected = streak > 0)
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(newHabit, { newHabit = it }, label = { Text("Add habit") }, modifier = Modifier.weight(1f))
                IconButton(onClick = {
                    if (newHabit.isNotBlank()) { scope.launch { ops.addHabit(newHabit.trim()) }; newHabit = "" }
                }) { Icon(Icons.Filled.Add, contentDescription = "Add habit") }
            }
        }
    }
}

@Composable
private fun WaterBottle(fraction: Float, onTap: () -> Unit) {
    val reducedMotion = rememberReducedMotion()
    val animated by animateFloatAsState(fraction.coerceIn(0f, 1f), tween(600), label = "water")
    val transition = rememberInfiniteTransition(label = "wave")
    val phase by transition.animateFloat(0f, 6.28f,
        infiniteRepeatable(tween(2400, easing = LinearEasing), RepeatMode.Restart), label = "phase")
    Box(Modifier.size(width = 110.dp, height = 220.dp).clip(RoundedCornerShape(28.dp))
        .clickable(onClick = onTap)
        .semantics { contentDescription = "Water bottle, ${(fraction * 100).toInt()} percent full. Tap to add a glass." }) {
        Canvas(Modifier.size(width = 110.dp, height = 220.dp)) {
            val w = size.width; val h = size.height
            drawRoundRect(Color(0xFF2563EB), Offset(w * 0.38f, 0f), Size(w * 0.24f, h * 0.06f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(6f))
            val body = Path().apply {
                moveTo(w * 0.38f, h * 0.06f); lineTo(w * 0.38f, h * 0.16f)
                quadraticBezierTo(w * 0.08f, h * 0.24f, w * 0.08f, h * 0.4f)
                lineTo(w * 0.08f, h * 0.94f); quadraticBezierTo(w * 0.08f, h, w * 0.2f, h)
                lineTo(w * 0.8f, h); quadraticBezierTo(w * 0.92f, h, w * 0.92f, h * 0.94f)
                lineTo(w * 0.92f, h * 0.4f); quadraticBezierTo(w * 0.92f, h * 0.24f, w * 0.62f, h * 0.16f)
                lineTo(w * 0.62f, h * 0.06f); close()
            }
            clipRect(0f, 0f, w, h) {
                val level = h * (1f - animated * 0.78f) - h * 0.08f
                val wave = Path().apply {
                    moveTo(0f, level)
                    for (x in 0..w.toInt() step 8) {
                        lineTo(x.toFloat(), level + if (reducedMotion) 0f else sin(x / 22f + phase) * 7f)
                    }
                    lineTo(w, h); lineTo(0f, h); close()
                }
                drawPath(wave, Color(0xFF38BDF8).copy(alpha = 0.85f))
            }
            drawPath(body, Color(0xFF2563EB), style = Stroke(width = 5f))
        }
    }
}

@Composable
private fun SleepSection(settings: UserSettings, recentDurations: List<Int>, ops: DataOps, day: Long) {
    val scope = rememberCoroutineScope()
    var bed by remember { mutableIntStateOf(22 * 60 + 15) }
    var wake by remember { mutableIntStateOf(6 * 60 + 45) }
    val duration = TimeMath.sleepDurationMinutes(bed, wake)
    val onTarget = duration >= settings.sleepGoalMinutes - 30
    fun save() = scope.launch { ops.saveSleep(SleepNightEntity(day + 1, bed, wake, duration, "MANUAL", nowMillis())) }
    SectionCard("Set your sleep",
        "${TimeMath.formatDuration(duration)} · ${if (onTarget) "On target" else "Below goal"}",
        PaletteKey.INDIGO, Icons.Filled.Nightlight) {
        SleepArc(bed, wake, { bed = it }, { wake = it }, { save() })
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Pill("Bed ${TimeMath.formatMinute(bed)}", selected = true)
            Pill("Wake ${TimeMath.formatMinute(wake)}", selected = false)
            Pill(if (duration >= 480) "Well rested" else "Short night", selected = onTarget)
        }
        Stepper("Bedtime", TimeMath.formatMinute(bed),
            { bed = (bed - 15 + 1440) % 1440; save() }, { bed = (bed + 15) % 1440; save() })
        Stepper("Wake time", TimeMath.formatMinute(wake),
            { wake = (wake - 15 + 1440) % 1440; save() }, { wake = (wake + 15) % 1440; save() })
        Spacer(Modifier.height(8.dp))
        Text("Last 7 nights" + if (recentDurations.isNotEmpty())
            " · avg ${TimeMath.formatDuration(recentDurations.average().toInt())}" else "",
            fontWeight = FontWeight.Bold)
        Box(Modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(18.dp))
            .background(Color(0xFF0E1526))
            .semantics { contentDescription = "Sleep chart, last ${recentDurations.size} nights" }) {
            Canvas(Modifier.fillMaxWidth().height(120.dp).padding(12.dp)) {
                for (i in 0..24) drawCircle(Color.White.copy(alpha = 0.7f), 2f,
                    Offset((i * 83 % 100) / 100f * size.width, (i * 37 % 60) / 100f * size.height))
                if (recentDurations.size > 1) {
                    val points = recentDurations.reversed().mapIndexed { i, d ->
                        Offset(size.width * i / (recentDurations.size - 1).coerceAtLeast(1),
                            size.height - (d - 300).coerceIn(0, 300) / 300f * size.height)
                    }
                    for (i in 0 until points.size - 1)
                        drawLine(Color(0xFFFBBF24), points[i], points[i + 1], strokeWidth = 4f)
                    points.forEach { drawCircle(Color.White, 6f, it) }
                }
            }
        }
    }
}

@Composable
private fun SleepArc(bed: Int, wake: Int, onBedChange: (Int) -> Unit, onWakeChange: (Int) -> Unit, onDragEnd: () -> Unit) {
    var draggingBed by remember { mutableStateOf<Boolean?>(null) }
    fun minuteToAngle(minute: Int): Double {
        val shifted = ((minute - 18 * 60 + 1440) % 1440).coerceIn(0, 18 * 60)
        return Math.PI * (1 - shifted / (18.0 * 60))
    }
    fun angleToMinute(angle: Double): Int {
        val fraction = (1 - angle / Math.PI).coerceIn(0.0, 1.0)
        return TimeMath.snap((18 * 60 + (fraction * 18 * 60).toInt()) % 1440)
    }
    Box(Modifier.fillMaxWidth().height(190.dp)
        .semantics { contentDescription = "Sleep arc. Bed ${TimeMath.formatMinute(bed)}, wake ${TimeMath.formatMinute(wake)}. Drag moon or sun, or use steppers below." }
        .pointerInput(bed, wake) {
            detectDragGestures(
                onDragStart = { offset ->
                    val cx = size.width / 2f; val cy = size.height * 0.92f; val r = size.width * 0.42f
                    fun pos(minute: Int): Offset {
                        val a = minuteToAngle(minute)
                        return Offset(cx + cos(a).toFloat() * r, cy - sin(a).toFloat() * r)
                    }
                    draggingBed = (offset - pos(bed)).getDistance() <= (offset - pos(wake)).getDistance()
                },
                onDragEnd = { draggingBed = null; onDragEnd() },
                onDragCancel = { draggingBed = null },
            ) { change, _ ->
                change.consume()
                val cx = size.width / 2f; val cy = size.height * 0.92f
                val angle = atan2((cy - change.position.y).toDouble(), (change.position.x - cx).toDouble())
                val minute = angleToMinute(angle)
                if (draggingBed == true) onBedChange(minute) else onWakeChange(minute)
            }
        }) {
        Canvas(Modifier.fillMaxWidth().height(190.dp)) {
            val cx = size.width / 2f; val cy = size.height * 0.92f; val r = size.width * 0.42f
            drawArc(Color.Gray.copy(alpha = 0.35f), 180f, 180f, useCenter = false,
                topLeft = Offset(cx - r, cy - r), size = Size(r * 2, r * 2), style = Stroke(width = 22f))
            fun handle(minute: Int, color: Color) {
                val a = minuteToAngle(minute)
                val pos = Offset(cx + cos(a).toFloat() * r, cy - sin(a).toFloat() * r)
                drawCircle(color, 26f, pos)
                drawCircle(Color.White, 26f, pos, style = Stroke(width = 4f))
            }
            handle(bed, Color(0xFF4F46E5))
            handle(wake, Color(0xFFF59E0B))
        }
        Text("moon", Modifier.align(Alignment.BottomStart), style = MaterialTheme.typography.labelSmall)
        Text("sun", Modifier.align(Alignment.BottomEnd), style = MaterialTheme.typography.labelSmall)
    }
}
