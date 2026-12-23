package com.imkks.dincharya.feature.family

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import kotlinx.coroutines.launch
import java.time.LocalDate
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

private val WheelColors = listOf(
    Color(0xFF38BDF8), Color(0xFF4ADE80), Color(0xFFC084FC), Color(0xFFFBBF24),
    Color(0xFFFB7185), Color(0xFF818CF8), Color(0xFF2DD4BF), Color(0xFF94A3B8),
)

@Composable
fun FamilyScreen(familyRepository: FamilyRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    val members by familyRepository.members().collectAsState(initial = emptyList())
    val chores by familyRepository.chores().collectAsState(initial = emptyList())
    val plants by familyRepository.plants().collectAsState(initial = emptyList())
    val birthdays by familyRepository.birthdays().collectAsState(initial = emptyList())
    val assignments by ops.assignments().collectAsState(initial = emptyList())
    val thirsty = plants.filter { day - it.lastWateredEpochDay >= it.intervalDays }
    var result by remember { mutableStateOf<String?>(null) }
    var spinning by remember { mutableStateOf(false) }
    val rotation = remember { Animatable(0f) }
    val reducedMotion = rememberReducedMotion()

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Family")
            Text("Spin for chores", style = MaterialTheme.typography.displaySmall)
        }
        SectionCard("Chore wheel", "Nobody wants the bathroom. Let the wheel decide.",
            PaletteKey.TEAL, Icons.Filled.DonutLarge) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(280.dp)
                    .semantics {
                        contentDescription = "Chore wheel with ${chores.size} chores. " +
                            (result ?: "Tap spin to assign a chore.")
                    }) {
                    Canvas(Modifier.size(280.dp)) {
                        val r = size.minDimension / 2f
                        val center = Offset(size.width / 2, size.height / 2)
                        val segment = 360f / chores.size.coerceAtLeast(1)
                        chores.forEachIndexed { i, _ ->
                            drawArc(
                                WheelColors[i % WheelColors.size],
                                startAngle = -90f + rotation.value + i * segment,
                                sweepAngle = segment - 2f,
                                useCenter = true,
                                topLeft = Offset(center.x - r, center.y - r),
                                size = androidx.compose.ui.geometry.Size(r * 2, r * 2),
                            )
                        }
                        drawCircle(Color.White, 44f, center)
                        // pointer at top
                        val pointer = Path().apply {
                            moveTo(center.x - 16f, 0f); lineTo(center.x + 16f, 0f)
                            lineTo(center.x, 34f); close()
                        }
                        drawPath(pointer, Color(0xFF1E2430))
                    }
                    Text(if (spinning) "..." else "SPIN",
                        Modifier.align(Alignment.Center), fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF1E2430))
                }
                // legend (labels also serve screen readers / small screens)
                chores.forEachIndexed { i, chore ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(12.dp).clip(RoundedCornerShape(3.dp))
                            .background(WheelColors[i % WheelColors.size]))
                        Spacer(Modifier.width(8.dp))
                        Text(chore.name, modifier = Modifier.weight(1f))
                        Text("${assignments.count { it.choreId == chore.id }}x",
                            style = MaterialTheme.typography.labelSmall)
                    }
                }
                if (spinning) Text("Round and round it goes...")
                if (result != null) Pill(result!!, selected = true)
                Button(
                    enabled = !spinning && chores.isNotEmpty() && members.isNotEmpty(),
                    onClick = {
                        scope.launch {
                            spinning = true
                            result = null
                            val targetIndex = Random.nextInt(chores.size)
                            val segment = 360f / chores.size
                            // Land target segment centre under the top pointer.
                            val current = rotation.value % 360f
                            val desired = (360f - (targetIndex * segment + segment / 2)) % 360f
                            var delta = desired - current
                            if (delta < 0) delta += 360f
                            val spins = if (reducedMotion) 0f else 360f * 5
                            rotation.animateTo(
                                rotation.value + spins + delta,
                                tween(if (reducedMotion) 100 else 3600,
                                    easing = androidx.compose.animation.core.FastOutSlowInEasing),
                            )
                            // Fairness: member with fewest assignments.
                            val member = members.minByOrNull { m ->
                                assignments.count { it.memberId == m.id }
                            } ?: members.first()
                            val chore = chores[targetIndex]
                            ops.assignChore(chore.id, member.id, day)
                            result = "${member.name} gets: ${chore.name}"
                            spinning = false
                        }
                    },
                ) { Text("Spin the wheel") }
            }
        }
        SectionCard(
            "Water the plants",
            if (thirsty.isEmpty()) "All plants are happy." else "${thirsty.size} thirsty. Tap a pot to water it.",
            PaletteKey.GREEN, Icons.Filled.LocalFlorist,
        ) {
            var toast by remember { mutableStateOf<String?>(null) }
            if (toast != null) Pill(toast!!, selected = true)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                plants.forEach { plant ->
                    val daysLeft = plant.intervalDays - (day - plant.lastWateredEpochDay).toInt()
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(20.dp))
                            .background(MaterialTheme.colorScheme.surfaceVariant)
                            .clickable {
                                scope.launch { familyRepository.waterPlant(plant, day) }
                                toast = "${plant.name} says thanks"
                            }
                            .padding(14.dp)
                            .semantics {
                                contentDescription = "${plant.name}, ${plant.species}. " +
                                    if (daysLeft <= 0) "Thirsty now. Tap to water."
                                    else "Water in $daysLeft days. Tap to water."
                            },
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        PlantView(wilted = daysLeft <= 0, cactus = plant.species.contains("Cactus", true))
                        Text(plant.name, fontWeight = FontWeight.Bold)
                        Text(plant.species, style = MaterialTheme.typography.labelSmall)
                        Text(
                            if (daysLeft <= 0) "Thirsty!" else "Water in $daysLeft days",
                            color = if (daysLeft <= 0) MaterialTheme.colorScheme.error
                            else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        LinearProgressIndicator(
                            progress = {
                                (1f - daysLeft.toFloat() / plant.intervalDays).coerceIn(0f, 1f)
                            },
                            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)),
                        )
                        Text("every ${plant.intervalDays} days", style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            var plantName by remember { mutableStateOf("") }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(plantName, { plantName = it }, label = { Text("Add plant") },
                    modifier = Modifier.weight(1f))
                IconButton(onClick = {
                    if (plantName.isNotBlank()) {
                        scope.launch { ops.addPlant(plantName.trim(), "Houseplant", 5, day) }
                        plantName = ""
                    }
                }) { Icon(Icons.Filled.Add, contentDescription = "Add plant") }
            }
        }
        SectionCard("Birthdays", "Cakes light up as the day nears", PaletteKey.ROSE, Icons.Filled.Cake) {
            var tapped by remember { mutableStateOf<String?>(null) }
            birthdays.sortedBy { TimeMath.daysUntilAnnual(it.month, it.day, today) }.forEach { b ->
                val days = TimeMath.daysUntilAnnual(b.month, b.day, today)
                Row(Modifier.fillMaxWidth().clickable { tapped = "${b.name}: $days sleeps to go" }
                    .padding(vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    CakeView(lit = days <= 14)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(b.name, fontWeight = FontWeight.Bold)
                        Text("${b.day}/${b.month}", style = MaterialTheme.typography.labelSmall)
                    }
                    Pill(if (days == 0L) "Today!" else "$days days", selected = days <= 14)
                }
            }
            if (tapped != null) Pill(tapped!!, selected = true)
            var memberName by remember { mutableStateOf("") }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(memberName, { memberName = it }, label = { Text("Add family member") },
                    modifier = Modifier.weight(1f))
                IconButton(onClick = {
                    if (memberName.isNotBlank()) {
                        scope.launch { ops.addMember(memberName.trim()) }
                        memberName = ""
                    }
                }) { Icon(Icons.Filled.Add, contentDescription = "Add member") }
            }
            Text("Members: ${members.joinToString { it.name }}",
                style = MaterialTheme.typography.bodyMedium)
            if (assignments.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Text("Recent spins", fontWeight = FontWeight.Bold)
                assignments.take(5).forEach { a ->
                    val chore = chores.firstOrNull { it.id == a.choreId }?.name ?: "Chore"
                    val member = members.firstOrNull { it.id == a.memberId }?.name ?: "Someone"
                    Text("• $member — $chore")
                }
            }
        }
    }
}

@Composable
private fun PlantView(wilted: Boolean, cactus: Boolean) {
    Canvas(Modifier.size(90.dp)) {
        val w = size.width; val h = size.height
        // pot
        val pot = Path().apply {
            moveTo(w * 0.25f, h * 0.62f); lineTo(w * 0.75f, h * 0.62f)
            lineTo(w * 0.68f, h * 0.95f); lineTo(w * 0.32f, h * 0.95f); close()
        }
        drawPath(pot, Color(0xFFC2410C))
        if (cactus) {
            drawRoundRect(Color(0xFF16A34A), Offset(w * 0.42f, h * 0.12f),
                androidx.compose.ui.geometry.Size(w * 0.16f, h * 0.52f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(20f))
            drawRoundRect(Color(0xFF16A34A), Offset(w * 0.24f, h * 0.3f),
                androidx.compose.ui.geometry.Size(w * 0.12f, h * 0.3f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(16f))
        } else {
            val droop = if (wilted) 18f else 0f
            for (i in -2..2) {
                val angle = -Math.PI / 2 + i * 0.45
                val end = Offset(
                    w / 2 + cos(angle).toFloat() * w * 0.34f,
                    h * 0.62f + sin(angle).toFloat() * h * 0.42f + droop,
                )
                drawLine(Color(0xFF16A34A), Offset(w / 2, h * 0.62f), end, strokeWidth = 6f)
                drawCircle(if (wilted) Color(0xFF84CC16) else Color(0xFF22C55E), 15f, end)
            }
        }
    }
}

@Composable
private fun CakeView(lit: Boolean) {
    Canvas(Modifier.size(54.dp)) {
        val w = size.width; val h = size.height
        drawRoundRect(Color(0xFFF9A8D4), Offset(w * 0.08f, h * 0.5f),
            androidx.compose.ui.geometry.Size(w * 0.84f, h * 0.42f),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(8f))
        drawRoundRect(Color(0xFFF472B6), Offset(w * 0.2f, h * 0.32f),
            androidx.compose.ui.geometry.Size(w * 0.6f, h * 0.22f),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(8f))
        for (i in 0..2) {
            val x = w * (0.35f + i * 0.15f)
            drawLine(Color.White, Offset(x, h * 0.32f), Offset(x, h * 0.16f), strokeWidth = 4f)
            if (lit) drawCircle(Color(0xFFFBBF24), 6f, Offset(x, h * 0.11f))
        }
    }
}
