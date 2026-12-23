package com.imkks.dincharya.feature.plans

import androidx.compose.animation.core.animateFloatAsState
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
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.YearMonth

@Composable
fun PlansScreen(plansRepository: PlansRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    val goals by plansRepository.goals().collectAsState(initial = emptyList())
    val milestones by plansRepository.milestones().collectAsState(initial = emptyList())
    val trips by plansRepository.trips().collectAsState(initial = emptyList())
    var showAddGoal by remember { mutableStateOf(false) }
    var showAddTrip by remember { mutableStateOf(false) }
    val totalMs = milestones.size
    val doneMs = milestones.count { it.done }
    val overall = if (totalMs == 0) 0f else doneMs.toFloat() / totalMs

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Plans")
            Text("Climb your goals", style = MaterialTheme.typography.displaySmall)
        }
        SectionCard("The mountain", "${(overall * 100).toInt()}% of the way up · $doneMs/$totalMs milestones",
            PaletteKey.GREEN, Icons.Filled.Terrain) {
            MountainView(overall, goals.map { goal ->
                val ms = milestones.filter { it.goalId == goal.id }
                goal.title to if (ms.isEmpty()) 0f else ms.count { it.done }.toFloat() / ms.size
            })
        }
        SectionCard("Goals ${today.year}", "Tick a milestone to move your hiker", PaletteKey.INDIGO) {
            if (goals.isEmpty()) EmptyState("Basecamp", "No goals yet. Add your first summit.")
            goals.forEach { goal ->
                val ms = milestones.filter { it.goalId == goal.id }
                val pct = if (ms.isEmpty()) 0 else ms.count { it.done } * 100 / ms.size
                Text("${goal.title} · $pct%", fontWeight = FontWeight.Bold)
                ms.forEach { m ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(m.done, onCheckedChange = {
                            scope.launch { plansRepository.setMilestoneDone(m.id, it) }
                        })
                        Text(m.title)
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
            Button(onClick = { showAddGoal = true }) {
                Icon(Icons.Filled.Add, null); Text(" Add goal")
            }
        }
        SectionCard("Trips & events", "Tap a postcard to flip it", PaletteKey.ROSE, Icons.Filled.Flight) {
            if (trips.isEmpty()) EmptyState("No trips yet", "Add a trip and start packing.")
            trips.forEach { trip -> TripCard(trip, day, ops) }
            Button(onClick = { showAddTrip = true }) {
                Icon(Icons.Filled.Add, null); Text(" Add trip")
            }
        }
        WeekMonthSection(ops, today)
    }
    if (showAddGoal) {
        var title by remember { mutableStateOf("") }
        var steps by remember { mutableStateOf("") }
        AlertDialog(onDismissRequest = { showAddGoal = false }, title = { Text("New goal") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(title, { title = it }, label = { Text("Goal") })
                    OutlinedTextField(steps, { steps = it }, label = { Text("Milestones, comma separated") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (title.isNotBlank()) scope.launch {
                        ops.addGoal(title.trim(), "Personal", "GREEN",
                            steps.split(",").map { it.trim() }.filter { it.isNotEmpty() })
                    }
                    showAddGoal = false
                }) { Text("Add") }
            },
            dismissButton = { TextButton(onClick = { showAddGoal = false }) { Text("Cancel") } })
    }
    if (showAddTrip) {
        var dest by remember { mutableStateOf("") }
        var inDays by remember { mutableStateOf("30") }
        AlertDialog(onDismissRequest = { showAddTrip = false }, title = { Text("New trip") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(dest, { dest = it }, label = { Text("Destination") })
                    OutlinedTextField(inDays, { inDays = it.filter { c -> c.isDigit() } }, label = { Text("In how many days") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (dest.isNotBlank()) scope.launch {
                        ops.addTrip(dest.trim(), day + (inDays.toLongOrNull() ?: 30), "")
                    }
                    showAddTrip = false
                }) { Text("Add") }
            },
            dismissButton = { TextButton(onClick = { showAddTrip = false }) { Text("Cancel") } })
    }
}

@Composable
private fun MountainView(overall: Float, goalProgress: List<Pair<String, Float>>) {
    val animated by animateFloatAsState(overall, tween(800), label = "climb")
    Box(Modifier.fillMaxWidth().height(260.dp).clip(RoundedCornerShape(20.dp))
        .background(Color(0xFFBAE6FD))
        .semantics { contentDescription = "Mountain with goal flags. ${(overall * 100).toInt()} percent of the way up." }) {
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width; val h = size.height
            drawCircle(Color(0xFFFBBF24), 30f, Offset(w * 0.86f, h * 0.16f))
            val mountain = Path().apply {
                moveTo(w * 0.05f, h); lineTo(w * 0.5f, h * 0.08f); lineTo(w * 0.95f, h); close()
            }
            drawPath(mountain, Color(0xFF64748B))
            val snow = Path().apply {
                moveTo(w * 0.42f, h * 0.24f); lineTo(w * 0.5f, h * 0.08f); lineTo(w * 0.58f, h * 0.24f)
                lineTo(w * 0.53f, h * 0.2f); lineTo(w * 0.5f, h * 0.26f); lineTo(w * 0.47f, h * 0.2f); close()
            }
            drawPath(snow, Color.White)
            // winding trail
            val trail = Path().apply {
                moveTo(w * 0.16f, h * 0.96f)
                cubicTo(w * 0.42f, h * 0.82f, w * 0.3f, h * 0.68f, w * 0.44f, h * 0.56f)
                cubicTo(w * 0.58f, h * 0.44f, w * 0.42f, h * 0.34f, w * 0.5f, h * 0.12f)
            }
            drawPath(trail, Color.White, style = Stroke(width = 6f))
            val measure = PathMeasure()
            measure.setPath(trail, false)
            // goal flags
            goalProgress.forEachIndexed { i, (_, progress) ->
                val t = (0.15f + 0.8f * progress).coerceIn(0f, 1f)
                val pos = measure.getPosition(measure.length * t)
                drawLine(Color(0xFF1E2430), pos, Offset(pos.x, pos.y - 34f), strokeWidth = 4f)
                val flag = Path().apply {
                    moveTo(pos.x, pos.y - 34f); lineTo(pos.x + 26f, pos.y - 26f)
                    lineTo(pos.x, pos.y - 18f); close()
                }
                drawPath(flag, listOf(Color(0xFF16A34A), Color(0xFF9333EA), Color(0xFFD97706))[i % 3])
            }
            // hiker at overall progress
            val hiker = measure.getPosition(measure.length * animated.coerceIn(0.02f, 0.98f))
            drawCircle(Color(0xFFE11D48), 13f, Offset(hiker.x, hiker.y - 14f))
            drawCircle(Color.White, 13f, Offset(hiker.x, hiker.y - 14f), style = Stroke(width = 3f))
        }
        Text("${(overall * 100).toInt()}% of the way up",
            Modifier.align(Alignment.BottomStart).padding(12.dp),
            fontWeight = FontWeight.Bold, color = Color(0xFF1E2430))
    }
}

@Composable
private fun TripCard(trip: TripEntity, day: Long, ops: DataOps) {
    val scope = rememberCoroutineScope()
    var flipped by remember(trip.id) { mutableStateOf(false) }
    val rotation by animateFloatAsState(if (flipped) 180f else 0f, tween(500), label = "flip")
    val packing by ops.packing(trip.id).collectAsState(initial = emptyList())
    val packedCount = packing.count { it.packed }
    Box(Modifier.fillMaxWidth().height(190.dp).padding(vertical = 6.dp)
        .graphicsLayer { rotationY = rotation; cameraDistance = 12 * density }
        .clip(RoundedCornerShape(20.dp))
        .clickable { flipped = !flipped }
        .semantics { contentDescription = "Trip to ${trip.destination}, ${trip.startEpochDay - day} days away. Tap to flip for packing list." }) {
        if (rotation <= 90f) {
            Box(Modifier.fillMaxSize().background(
                if (trip.sceneKey == "lake") Color(0xFF7DD3FC) else Color(0xFFFDE68A))) {
                Canvas(Modifier.fillMaxSize()) {
                    val w = size.width; val h = size.height
                    drawCircle(Color(0xFFF59E0B), 28f, Offset(w * 0.85f, h * 0.25f))
                    if (trip.sceneKey == "lake") {
                        val m = Path().apply {
                            moveTo(0f, h * 0.75f); lineTo(w * 0.35f, h * 0.3f)
                            lineTo(w * 0.6f, h * 0.75f); close()
                        }
                        drawPath(m, Color(0xFF475569))
                        drawRect(Color(0xFF38BDF8), Offset(0f, h * 0.75f), androidx.compose.ui.geometry.Size(w, h * 0.25f))
                    } else {
                        drawRect(Color(0xFF38BDF8), Offset(0f, h * 0.62f), androidx.compose.ui.geometry.Size(w, h * 0.38f))
                        // palm
                        drawLine(Color(0xFF92400E), Offset(w * 0.18f, h * 0.95f), Offset(w * 0.24f, h * 0.4f), strokeWidth = 10f)
                        for (i in 0..4) {
                            val a = Math.PI * (0.15 + i * 0.18)
                            drawLine(Color(0xFF16A34A), Offset(w * 0.24f, h * 0.4f),
                                Offset(w * 0.24f + kotlin.math.cos(a).toFloat() * 70f,
                                    h * 0.4f - kotlin.math.sin(a).toFloat() * 40f), strokeWidth = 7f)
                        }
                    }
                }
                Column(Modifier.align(Alignment.BottomStart).padding(16.dp)) {
                    Text(trip.destination, fontWeight = FontWeight.ExtraBold,
                        style = MaterialTheme.typography.titleMedium, color = Color(0xFF1E2430))
                    Text("${trip.startEpochDay - day} days · ${LocalDate.ofEpochDay(trip.startEpochDay)}",
                        color = Color(0xFF1E2430))
                }
                Pill("POST", selected = true, modifier = Modifier.align(Alignment.TopEnd).padding(12.dp))
            }
        } else {
            Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surface).padding(16.dp)
                .graphicsLayer { rotationY = 180f }) {
                Text("Packing · $packedCount/${packing.size} ready", fontWeight = FontWeight.Bold)
                packing.forEach { item ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(item.packed, onCheckedChange = { scope.launch { ops.togglePacking(item) } })
                        Text(item.item)
                    }
                }
                if (packing.isEmpty()) Text("Nothing on the list yet.")
            }
        }
    }
}

@Composable
private fun WeekMonthSection(ops: DataOps, today: LocalDate) {
    val day = today.toEpochDay()
    val weekBlocks by ops.blocksRange(day, day + 6).collectAsState(initial = emptyList())
    val month = YearMonth.from(today)
    val monthBlocks by ops.blocksRange(month.atDay(1).toEpochDay(), month.atEndOfMonth().toEpochDay())
        .collectAsState(initial = emptyList())
    SectionCard("This week", "Next 7 days at a glance", PaletteKey.SLATE, Icons.Filled.CalendarMonth) {
        for (offset in 0..6) {
            val date = today.plusDays(offset.toLong())
            val count = weekBlocks.count { it.dateEpochDay == date.toEpochDay() }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(date.format(java.time.format.DateTimeFormatter.ofPattern("EEE d MMM")))
                Pill("$count blocks", selected = offset == 0)
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("${month.month.name.lowercase().replaceFirstChar { it.uppercase() }} ${month.year}",
            fontWeight = FontWeight.Bold)
        val firstDow = month.atDay(1).dayOfWeek.value % 7
        val cells = firstDow + month.lengthOfMonth()
        Column {
            for (rowStart in 0 until cells step 7) {
                Row(Modifier.fillMaxWidth()) {
                    for (col in 0..6) {
                        val cell = rowStart + col
                        val dateNum = cell - firstDow + 1
                        Box(Modifier.weight(1f).height(38.dp), contentAlignment = Alignment.Center) {
                            if (dateNum in 1..month.lengthOfMonth()) {
                                val hasBlocks = monthBlocks.any {
                                    it.dateEpochDay == month.atDay(dateNum).toEpochDay()
                                }
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("$dateNum",
                                        fontWeight = if (dateNum == today.dayOfMonth) FontWeight.ExtraBold else FontWeight.Normal,
                                        style = MaterialTheme.typography.labelSmall)
                                    if (hasBlocks) Box(Modifier.size(6.dp).clip(RoundedCornerShape(3.dp))
                                        .background(MaterialTheme.colorScheme.primary))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
