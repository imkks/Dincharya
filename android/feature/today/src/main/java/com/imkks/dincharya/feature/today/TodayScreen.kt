package com.imkks.dincharya.feature.today

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import com.imkks.dincharya.core.model.SkyMode
import com.imkks.dincharya.core.model.UserSettings
import com.imkks.dincharya.core.notifications.ReminderScheduler
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

private fun paletteOf(key: String): PaletteKey =
    runCatching { PaletteKey.valueOf(key) }.getOrDefault(PaletteKey.INDIGO)

@Composable
fun TodayScreen(
    settings: UserSettings,
    dayRepository: DayRepository,
    healthRepository: HealthRepository,
    libraryRepository: LibraryRepository,
    moneyRepository: MoneyRepository,
    plansRepository: PlansRepository,
    journalRepository: JournalRepository,
    settingsRepository: SettingsRepository,
    ops: DataOps,
    onNavigate: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    var nowMinute by remember { mutableIntStateOf(LocalTime.now().hour * 60 + LocalTime.now().minute) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(30_000)
            nowMinute = LocalTime.now().hour * 60 + LocalTime.now().minute
        }
    }
    val blocks by dayRepository.blocksForDay(day).collectAsState(initial = emptyList())
    val tasks by dayRepository.tasksForDay(day).collectAsState(initial = emptyList())
    val notes by dayRepository.notesForDay(day).collectAsState(initial = emptyList())
    val health by healthRepository.day(day).collectAsState(initial = null)
    val books by libraryRepository.books().collectAsState(initial = emptyList())
    val expenses by moneyRepository.expensesForDay(day).collectAsState(initial = emptyList())
    val trips by plansRepository.trips().collectAsState(initial = emptyList())
    val reading = books.firstOrNull { it.status == "READING" }
    val spent = expenses.sumOf { it.amountPaise }
    val budgetLeft = settings.dailyBudgetPaise - spent
    val nextTrip = trips.firstOrNull { it.startEpochDay >= day }
    val currentBlock = blocks.firstOrNull { nowMinute in it.startMinute until it.endMinute }
    val remainingBlocks = blocks.count { it.endMinute > nowMinute }
    var showCloseDay by remember { mutableStateOf(false) }

    LaunchedEffect(blocks) {
        val zone = java.time.ZoneId.systemDefault()
        blocks.filter { it.startMinute > nowMinute }.forEach { block ->
            val trigger = today.atTime(block.startMinute / 60, block.startMinute % 60)
                .atZone(zone).toInstant().toEpochMilli() - 5 * 60_000
            ReminderScheduler.scheduleBlockAlarm(context, block.id, block.title, trigger)
        }
    }

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        HeroSky(settings, today, nowMinute, remainingBlocks, tasks.count { it.done }, tasks.size,
            blocks, currentBlock,
            onSkyMode = { mode -> scope.launch { settingsRepository.setSkyMode(mode) } },
            onCloseDay = { showCloseDay = true })
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            StatCard("Water", "${(health?.waterMl ?: 0) / 250} / ${settings.waterGoalMl / 250}",
                "glasses · tap +1", PaletteKey.BLUE, Icons.Filled.WaterDrop,
                progress = (health?.waterMl ?: 0).toFloat() / settings.waterGoalMl,
                modifier = Modifier.weight(1f),
                onClick = { scope.launch { healthRepository.addWater(day, 250, settings.waterGoalMl, settings.stepsGoal, health) } })
            StatCard("Steps", "${health?.steps ?: 0}", "of ${settings.stepsGoal} goal",
                PaletteKey.GREEN, Icons.Filled.DirectionsWalk,
                progress = (health?.steps ?: 0).toFloat() / settings.stepsGoal,
                modifier = Modifier.weight(1f), onClick = { onNavigate("health") })
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            StatCard("Reading",
                reading?.let { "${TimeMath.percent(it.pagesRead.toLong(), it.pages.toLong())}%" } ?: "—",
                reading?.let { "p.${it.pagesRead}/${it.pages} ${it.title} · +10" } ?: "No book in progress",
                PaletteKey.PURPLE, Icons.Filled.MenuBook,
                progress = reading?.let { it.pagesRead.toFloat() / it.pages },
                modifier = Modifier.weight(1f),
                onClick = {
                    if (reading != null) scope.launch { libraryRepository.logPages(reading, day, 10) }
                    else onNavigate("library")
                })
            StatCard("Budget", formatRupees(budgetLeft),
                "left of ${formatRupees(settings.dailyBudgetPaise)} today",
                PaletteKey.AMBER, Icons.Filled.AccountBalanceWallet,
                progress = if (settings.dailyBudgetPaise > 0) budgetLeft.toFloat() / settings.dailyBudgetPaise else null,
                modifier = Modifier.weight(1f), onClick = { onNavigate("money") })
        }
        if (nextTrip != null) {
            StatCard("Coming up", "${nextTrip.startEpochDay - day}d", "to ${nextTrip.destination}",
                PaletteKey.ROSE, Icons.Filled.Flight, modifier = Modifier.fillMaxWidth(),
                onClick = { onNavigate("plans") })
        }
        TimelineSection(blocks, nowMinute, day, dayRepository, ops)
        ChecklistSection(tasks, day, dayRepository, ops)
        FocusTimerSection(settings, settingsRepository, journalRepository, day)
        SectionCard("Day notes", "Quick notes for today", PaletteKey.TEAL) {
            var noteText by remember { mutableStateOf("") }
            if (notes.isEmpty()) Text("No notes yet.")
            notes.forEach { Text("• ${it.text}") }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(noteText, { noteText = it }, label = { Text("Add a note") },
                    modifier = Modifier.weight(1f))
                IconButton(onClick = {
                    if (noteText.isNotBlank()) { scope.launch { ops.addNote(day, noteText.trim()) }; noteText = "" }
                }) { Icon(Icons.Filled.Add, contentDescription = "Add note") }
            }
        }
        val tomorrowBlocks by ops.blocksRange(day + 1, day + 1).collectAsState(initial = emptyList())
        if (tomorrowBlocks.isNotEmpty()) {
            SectionCard("Tomorrow", "${tomorrowBlocks.size} blocks planned", PaletteKey.SLATE) {
                tomorrowBlocks.take(3).forEach {
                    Text("${TimeMath.formatMinute(it.startMinute)}  ${it.title}")
                }
            }
        }
    }
    if (showCloseDay) {
        var mood by remember { mutableIntStateOf(4) }
        var gratitude by remember { mutableStateOf("") }
        AlertDialog(onDismissRequest = { showCloseDay = false },
            title = { Text("Close the day") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Blocks done ${blocks.count { it.endMinute <= nowMinute }}/${blocks.size} · " +
                        "Water ${(health?.waterMl ?: 0) / 250} glasses · ${health?.steps ?: 0} steps · " +
                        "Spent ${formatRupees(spent)}")
                    Text("How was today?", fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        (1..5).forEach { m -> Pill("$m", selected = mood == m, onClick = { mood = m }) }
                    }
                    OutlinedTextField(gratitude, { gratitude = it }, label = { Text("One grateful line") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    scope.launch {
                        journalRepository.upsertEntry(JournalEntryEntity(day, mood, gratitude, "", nowMillis()))
                    }
                    showCloseDay = false
                }) { Text("Close day") }
            },
            dismissButton = { TextButton(onClick = { showCloseDay = false }) { Text("Not yet") } })
    }
}

@Composable
private fun HeroSky(
    settings: UserSettings, today: LocalDate, nowMinute: Int,
    remainingBlocks: Int, habitsDone: Int, habitsTotal: Int,
    blocks: List<BlockEntity>, currentBlock: BlockEntity?,
    onSkyMode: (SkyMode) -> Unit, onCloseDay: () -> Unit,
) {
    val reducedMotion = rememberReducedMotion()
    val effectiveMode = when (settings.skyMode) {
        SkyMode.AUTO -> when (nowMinute) {
            in 300..479 -> SkyMode.SUNRISE
            in 480..1020 -> SkyMode.DAY
            in 1021..1200 -> SkyMode.SUNSET
            else -> SkyMode.NIGHT
        }
        else -> settings.skyMode
    }
    val (top, bottom) = when (effectiveMode) {
        SkyMode.SUNRISE -> Color(0xFFF59E0B) to Color(0xFFFDE68A)
        SkyMode.DAY -> Color(0xFF38BDF8) to Color(0xFFBAE6FD)
        SkyMode.SUNSET -> Color(0xFF7C3AED) to Color(0xFFF59E0B)
        else -> Color(0xFF0E1526) to Color(0xFF1E3A5F)
    }
    val greeting = when (nowMinute) {
        in 300..719 -> "Good morning"
        in 720..1019 -> "Good afternoon"
        in 1020..1319 -> "Good evening"
        else -> "Good night"
    }
    val transition = rememberInfiniteTransition(label = "sky")
    val drift by transition.animateFloat(0f, 1f,
        infiniteRepeatable(tween(20000, easing = LinearEasing), RepeatMode.Reverse), label = "balloon")
    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp))
        .semantics { contentDescription = "Sky scene, ${effectiveMode.name.lowercase()}. $remainingBlocks blocks still ahead." }) {
        Canvas(Modifier.fillMaxWidth().height(320.dp)) {
            drawRect(Brush.verticalGradient(listOf(top, bottom)))
            if (effectiveMode == SkyMode.NIGHT) {
                for (i in 0..40) drawCircle(Color.White.copy(alpha = 0.8f), 2f,
                    Offset((i * 97 % 100) / 100f * size.width, (i * 53 % 45) / 100f * size.height))
            }
            val fraction = nowMinute / 1440f
            val sunX = size.width * (0.12f + 0.76f * fraction)
            val sunY = size.height * (0.55f - 0.38f * sin(fraction * Math.PI).toFloat())
            drawCircle(if (effectiveMode == SkyMode.NIGHT) Color(0xFFFDE68A) else Color(0xFFFBBF24),
                34f, Offset(sunX, sunY))
            if (effectiveMode == SkyMode.NIGHT)
                drawCircle(top, 28f, Offset(sunX + 16f, sunY - 8f))
            listOf(0.2f to 0.22f, 0.65f to 0.16f).forEach { (fx, fy) ->
                val cx = size.width * fx + if (reducedMotion) 0f else drift * 30f
                val cy = size.height * fy
                drawCircle(Color.White.copy(alpha = 0.85f), 26f, Offset(cx, cy))
                drawCircle(Color.White.copy(alpha = 0.85f), 34f, Offset(cx + 34f, cy + 6f))
                drawCircle(Color.White.copy(alpha = 0.85f), 24f, Offset(cx + 66f, cy))
            }
            val bx = size.width * 0.78f
            val by = size.height * 0.34f + if (reducedMotion) 0f else sin(drift * 6.28f) * 10f
            drawCircle(Color(0xFFE11D48), 26f, Offset(bx, by))
            drawRect(Color(0xFF92400E), Offset(bx - 9f, by + 34f), Size(18f, 14f))
            val hill1 = Path().apply {
                moveTo(0f, size.height * 0.78f)
                quadraticBezierTo(size.width * 0.3f, size.height * 0.58f, size.width * 0.6f, size.height * 0.76f)
                quadraticBezierTo(size.width * 0.85f, size.height * 0.9f, size.width, size.height * 0.8f)
                lineTo(size.width, size.height); lineTo(0f, size.height); close()
            }
            drawPath(hill1, Color(0xFF4ADE80).copy(alpha = 0.9f))
            val hill2 = Path().apply {
                moveTo(0f, size.height * 0.9f)
                quadraticBezierTo(size.width * 0.4f, size.height * 0.74f, size.width, size.height * 0.92f)
                lineTo(size.width, size.height); lineTo(0f, size.height); close()
            }
            drawPath(hill2, Color(0xFF16A34A))
            listOf(0.12f, 0.3f, 0.55f, 0.88f).forEach { fx ->
                val tx = size.width * fx; val ty = size.height * 0.84f
                drawRect(Color(0xFF92400E), Offset(tx - 3f, ty), Size(6f, 22f))
                drawCircle(Color(0xFF14532D), 18f, Offset(tx, ty - 12f))
            }
            val wx = size.width * 0.45f; val wy = size.height * 0.72f
            drawRect(Color.White.copy(alpha = 0.9f), Offset(wx - 5f, wy), Size(10f, 44f))
            for (i in 0..3) {
                val angle = i * Math.PI / 2 + if (reducedMotion) 0.4 else drift * 6.28
                drawLine(Color.White, Offset(wx, wy),
                    Offset(wx + cos(angle).toFloat() * 30f, wy + sin(angle).toFloat() * 30f), strokeWidth = 5f)
            }
        }
        Column(Modifier.padding(20.dp)) {
            EyebrowLabel("LIVE · ${today.format(DateTimeFormatter.ofPattern("EEE d MMM"))} · ${TimeMath.formatMinute(nowMinute)}")
            Row(verticalAlignment = Alignment.Bottom) {
                Text("$greeting, ", style = MaterialTheme.typography.displaySmall, color = Color.White)
                Text("${settings.userName}.",
                    style = SerifItalicAccent.copy(fontSize = MaterialTheme.typography.displaySmall.fontSize),
                    color = Color.White)
            }
            Text("$remainingBlocks blocks still ahead. The dial shows where each one sits.",
                color = Color.White.copy(alpha = 0.9f))
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Pill("Left $remainingBlocks", selected = true)
                Pill("Tasks $habitsDone/$habitsTotal", selected = false)
            }
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                SkyMode.entries.forEach { mode ->
                    Pill(mode.name.lowercase(), selected = settings.skyMode == mode, onClick = { onSkyMode(mode) })
                }
            }
            Spacer(Modifier.height(12.dp))
            Button(onClick = onCloseDay) { Text("Close the day") }
        }
        Box(Modifier.align(Alignment.TopEnd).padding(16.dp)) {
            DayDial(blocks, nowMinute, currentBlock)
        }
    }
}

@Composable
private fun DayDial(blocks: List<BlockEntity>, nowMinute: Int, current: BlockEntity?) {
    Column(horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.semantics {
            contentDescription = current?.let { "Now: ${it.title}, ${it.endMinute - nowMinute} minutes left" }
                ?: "No block right now"
        }) {
        Box(contentAlignment = Alignment.Center) {
            Canvas(Modifier.size(112.dp)) {
                drawCircle(Color.White.copy(alpha = 0.25f), style = Stroke(width = 14f))
                blocks.forEach { block ->
                    drawArc(paletteColors(paletteOf(block.colorKey), false).chip,
                        block.startMinute / 1440f * 360f - 90f,
                        (block.endMinute - block.startMinute) / 1440f * 360f,
                        useCenter = false, style = Stroke(width = 14f))
                }
                val nowAngle = Math.toRadians((nowMinute / 1440f * 360f - 90f).toDouble())
                val r = size.minDimension / 2f
                drawCircle(Color.Red, 7f, Offset(
                    size.width / 2 + cos(nowAngle).toFloat() * r,
                    size.height / 2 + sin(nowAngle).toFloat() * r))
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("NOW", style = MaterialTheme.typography.labelSmall, color = Color.White)
                Text(current?.let { "${it.endMinute - nowMinute}m" } ?: "free",
                    color = Color.White, fontWeight = FontWeight.ExtraBold)
            }
        }
        if (current != null) Text(current.title, color = Color.White,
            style = MaterialTheme.typography.labelSmall, modifier = Modifier.width(120.dp))
    }
}

@Composable
private fun TimelineSection(blocks: List<BlockEntity>, nowMinute: Int, day: Long,
                            dayRepository: DayRepository, ops: DataOps) {
    val scope = rememberCoroutineScope()
    var editing by remember { mutableStateOf<BlockEntity?>(null) }
    var adding by remember { mutableStateOf(false) }
    val dayStart = 6 * 60; val dayEnd = 22 * 60; val pxPerMinute = 1.6f
    val density = LocalDensity.current
    SectionCard("Your day", "${blocks.size} blocks · drag to move · tap to open", PaletteKey.INDIGO) {
        if (blocks.isEmpty()) Text("Your day is a blank sky — add your first block.")
        Box(Modifier.fillMaxWidth().height(120.dp).horizontalScroll(rememberScrollState())
            .semantics { contentDescription = "Timeline with ${blocks.size} blocks. Drag a block to reschedule." }) {
            val widthDp = ((dayEnd - dayStart) * pxPerMinute).dp
            Box(Modifier.width(widthDp).height(120.dp)) {
                Canvas(Modifier.width(widthDp).height(120.dp)) {
                    for (hour in 6..22 step 2) {
                        val x = (hour * 60 - dayStart) * pxPerMinute * density.density
                        drawLine(Color.Gray.copy(alpha = 0.3f), Offset(x, 18f), Offset(x, size.height))
                    }
                    if (nowMinute in dayStart..dayEnd) {
                        val x = (nowMinute - dayStart) * pxPerMinute * density.density
                        drawLine(Color.Red, Offset(x, 0f), Offset(x, size.height), strokeWidth = 3f)
                    }
                }
                for (hour in 6..22 step 2) {
                    Text("%02d:00".format(hour), style = MaterialTheme.typography.labelSmall,
                        modifier = Modifier.offset(x = ((hour * 60 - dayStart) * pxPerMinute).dp, y = 0.dp))
                }
                blocks.forEach { block ->
                    var dragX by remember(block.id) { mutableFloatStateOf(0f) }
                    val colors = paletteColors(paletteOf(block.colorKey), false)
                    val left = ((block.startMinute - dayStart) * pxPerMinute).dp
                    val width = maxOf(56f, (block.endMinute - block.startMinute) * pxPerMinute).dp
                    Box(Modifier
                        .offset { IntOffset((left.value * density.density + dragX).roundToInt(),
                            (28.dp.value * density.density).roundToInt()) }
                        .width(width).height(64.dp).clip(RoundedCornerShape(14.dp))
                        .background(colors.tint)
                        .clickable { editing = block }
                        .pointerInput(block.id, blocks) {
                            detectDragGestures(
                                onDragEnd = {
                                    val delta = (dragX / density.density / pxPerMinute).roundToInt()
                                    val desired = TimeMath.snap(block.startMinute + delta)
                                    val duration = block.endMinute - block.startMinute
                                    val others = blocks.filter { it.id != block.id }
                                        .map { it.startMinute to it.endMinute }
                                    val resolved = TimeMath.resolveOverlap(desired, duration, others)
                                    if (resolved != null && resolved != block.startMinute) {
                                        scope.launch {
                                            dayRepository.upsertBlock(block.copy(
                                                startMinute = resolved, endMinute = resolved + duration))
                                        }
                                    }
                                    dragX = 0f
                                },
                                onDragCancel = { dragX = 0f },
                            ) { change, dragAmount -> change.consume(); dragX += dragAmount.x }
                        }
                        .padding(8.dp)
                        .semantics {
                            contentDescription = "${block.title}, ${TimeMath.formatMinute(block.startMinute)} " +
                                "to ${TimeMath.formatMinute(block.endMinute)}. Drag to move, tap to edit."
                        }) {
                        Column {
                            Text(block.title, fontWeight = FontWeight.Bold,
                                style = MaterialTheme.typography.labelSmall, color = colors.chip, maxLines = 2)
                            Text(TimeMath.formatMinute(block.startMinute) +
                                if (nowMinute in block.startMinute until block.endMinute) " · NOW" else "",
                                style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().height(36.dp), horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalAlignment = Alignment.Bottom) {
            for (hour in 0..23) {
                val load = blocks.sumOf { b ->
                    maxOf(0, minOf(b.endMinute, hour * 60 + 60) - maxOf(b.startMinute, hour * 60))
                }
                Box(Modifier.weight(1f).height((4 + load / 60f * 30).dp).clip(RoundedCornerShape(3.dp))
                    .background(if (hour == nowMinute / 60) Color.Red
                    else MaterialTheme.colorScheme.primary.copy(alpha = 0.55f))
                    .semantics { contentDescription = "Hour $hour load $load minutes" })
            }
        }
        val planned = blocks.sumOf { it.endMinute - it.startMinute }
        val done = blocks.filter { it.endMinute <= nowMinute }.sumOf { it.endMinute - it.startMinute }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Pill("Planned ${TimeMath.formatDuration(planned)}", selected = false)
            Pill("Done ${TimeMath.formatDuration(done)}", selected = false)
            Pill("Free ${TimeMath.formatDuration(maxOf(0, (dayEnd - dayStart) - planned))}", selected = false)
        }
        Button(onClick = { adding = true }) {
            Icon(Icons.Filled.Add, null); Text(" Add block")
        }
    }
    editing?.let { block ->
        BlockEditorDialog(block, ops, onDismiss = { editing = null },
            onSave = { scope.launch { dayRepository.upsertBlock(it) }; editing = null },
            onDelete = { scope.launch { ops.deleteBlock(block.id) }; editing = null })
    }
    if (adding) {
        BlockEditorDialog(BlockEntity(newId(), day, "New block", 720, 780, "INDIGO", "NORMAL"), ops,
            onDismiss = { adding = false },
            onSave = { scope.launch { dayRepository.upsertBlock(it) }; adding = false },
            onDelete = { adding = false })
    }
}

@Composable
private fun BlockEditorDialog(block: BlockEntity, ops: DataOps, onDismiss: () -> Unit,
                              onSave: (BlockEntity) -> Unit, onDelete: () -> Unit) {
    var title by remember { mutableStateOf(block.title) }
    var start by remember { mutableIntStateOf(block.startMinute) }
    var end by remember { mutableIntStateOf(block.endMinute) }
    var color by remember { mutableStateOf(block.colorKey) }
    val subtasks by ops.subtasks(block.id).collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    AlertDialog(onDismissRequest = onDismiss, title = { Text("Edit block") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(title, { title = it }, label = { Text("Title") })
                Stepper("Start", TimeMath.formatMinute(start),
                    { start = TimeMath.snap(start - 15) }, { start = TimeMath.snap(start + 15) })
                Stepper("End", TimeMath.formatMinute(end),
                    { end = maxOf(start + 15, TimeMath.snap(end - 15)) }, { end = TimeMath.snap(end + 15) })
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    PaletteKey.entries.take(4).forEach { key ->
                        Pill(key.name.lowercase(), selected = color == key.name, onClick = { color = key.name })
                    }
                }
                subtasks.forEach { sub ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(sub.done, onCheckedChange = { scope.launch { ops.toggleSubtask(sub) } })
                        Text(sub.text)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                onSave(block.copy(title = title, startMinute = start,
                    endMinute = maxOf(end, start + 15), colorKey = color))
            }) { Text("Save") }
        },
        dismissButton = {
            Row {
                TextButton(onClick = onDelete) { Text("Delete") }
                TextButton(onClick = onDismiss) { Text("Cancel") }
            }
        })
}

@Composable
private fun ChecklistSection(tasks: List<TaskEntity>, day: Long,
                             dayRepository: DayRepository, ops: DataOps) {
    val scope = rememberCoroutineScope()
    var newTask by remember { mutableStateOf("") }
    val doneCount = tasks.count { it.done }
    SectionCard("Today's list", "$doneCount of ${tasks.size} done", PaletteKey.GREEN) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            ProgressRing(if (tasks.isEmpty()) 0f else doneCount.toFloat() / tasks.size,
                if (tasks.isEmpty()) "0%" else "${doneCount * 100 / tasks.size}%", PaletteKey.GREEN)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                if (tasks.isEmpty()) Text("Nothing here yet. Add one small thing.")
                tasks.forEach { task ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(task.done, onCheckedChange = {
                            scope.launch { dayRepository.setTaskDone(task.id, it) }
                        })
                        Text(task.text, modifier = Modifier.weight(1f),
                            style = MaterialTheme.typography.bodyMedium.copy(
                                textDecoration = if (task.done) TextDecoration.LineThrough else null))
                        IconButton(onClick = { scope.launch { ops.deleteTask(task.id) } }) {
                            Icon(Icons.Filled.Delete, contentDescription = "Delete ${task.text}")
                        }
                    }
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(newTask, { newTask = it }, label = { Text("Add task") },
                modifier = Modifier.weight(1f))
            IconButton(onClick = {
                if (newTask.isNotBlank()) { scope.launch { ops.addTask(day, newTask.trim()) }; newTask = "" }
            }) { Icon(Icons.Filled.Add, contentDescription = "Add task") }
        }
    }
}

@Composable
private fun FocusTimerSection(settings: UserSettings, settingsRepository: SettingsRepository,
                              journalRepository: JournalRepository, day: Long) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var plannedMinutes by remember { mutableIntStateOf(settings.focusPlannedMinutes) }
    var remainingSeconds by remember { mutableLongStateOf(plannedMinutes * 60L) }
    var running by remember { mutableStateOf(false) }
    val sessions by journalRepository.focusSessions(day, day).collectAsState(initial = emptyList())
    LaunchedEffect(settings.focusEndMillis) {
        if (settings.focusEndMillis > System.currentTimeMillis()) {
            running = true
            plannedMinutes = settings.focusPlannedMinutes
        }
    }
    LaunchedEffect(running, settings.focusEndMillis) {
        while (running) {
            val left = (settings.focusEndMillis - System.currentTimeMillis()) / 1000
            if (left <= 0) {
                running = false
                remainingSeconds = 0
                journalRepository.recordFocus(day, plannedMinutes)
                settingsRepository.setFocusEndMillis(0L, plannedMinutes)
                break
            }
            remainingSeconds = left
            delay(500)
        }
    }
    SectionCard("Focus timer",
        "Sessions today: ${sessions.size} · finishing grows a garden flower", PaletteKey.INDIGO) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            ProgressRing(
                if (plannedMinutes == 0) 0f else 1f - remainingSeconds.toFloat() / (plannedMinutes * 60f),
                "%02d:%02d".format(remainingSeconds / 60, remainingSeconds % 60),
                PaletteKey.INDIGO, size = 104.dp)
            Spacer(Modifier.width(16.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Stepper("Minutes", "$plannedMinutes",
                    { plannedMinutes = maxOf(5, plannedMinutes - 5); if (!running) remainingSeconds = plannedMinutes * 60L },
                    { plannedMinutes = minOf(90, plannedMinutes + 5); if (!running) remainingSeconds = plannedMinutes * 60L })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = {
                        if (running) {
                            running = false
                            scope.launch { settingsRepository.setFocusEndMillis(0L, plannedMinutes) }
                            ReminderScheduler.cancelFocusAlarm(context)
                        } else {
                            val end = System.currentTimeMillis() + remainingSeconds * 1000
                            running = true
                            scope.launch { settingsRepository.setFocusEndMillis(end, plannedMinutes) }
                            ReminderScheduler.scheduleFocusAlarm(context, end)
                        }
                    }) {
                        Icon(if (running) Icons.Filled.Pause else Icons.Filled.PlayArrow, null)
                        Text(if (running) " Pause" else " Start")
                    }
                    IconButton(onClick = {
                        running = false
                        remainingSeconds = plannedMinutes * 60L
                        scope.launch { settingsRepository.setFocusEndMillis(0L, plannedMinutes) }
                        ReminderScheduler.cancelFocusAlarm(context)
                    }) { Icon(Icons.Filled.Refresh, contentDescription = "Reset timer") }
                }
            }
        }
    }
}
