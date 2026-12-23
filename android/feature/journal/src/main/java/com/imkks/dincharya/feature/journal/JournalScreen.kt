package com.imkks.dincharya.feature.journal

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import kotlinx.coroutines.launch
import java.time.LocalDate

private val MoodColors = listOf(
    Color(0xFF64748B), Color(0xFF38BDF8), Color(0xFFA3E635), Color(0xFFFBBF24), Color(0xFFF472B6),
)

@Composable
fun JournalScreen(journalRepository: JournalRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    val yearStart = LocalDate.of(today.year, 1, 1).toEpochDay()
    val entries by journalRepository.entries(yearStart, day).collectAsState(initial = emptyList())
    val entryByDay = entries.associateBy { it.dateEpochDay }
    val weekStart = day - (today.dayOfWeek.value - 1)
    val focusWeek by journalRepository.focusSessions(weekStart, weekStart + 6).collectAsState(initial = emptyList())
    var selectedDay by remember { mutableStateOf<Long?>(null) }
    var search by remember { mutableStateOf("") }
    var toast by remember { mutableStateOf<String?>(null) }

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Journal")
            Text("Close the day", style = MaterialTheme.typography.displaySmall)
        }
        if (toast != null) Pill(toast!!, selected = true)
        SectionCard("Year in pixels", "${today.year} · tap a day to write", PaletteKey.PURPLE, Icons.Filled.GridView) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MoodColors.forEachIndexed { i, color ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(12.dp).clip(RoundedCornerShape(3.dp)).background(color))
                        Spacer(Modifier.width(4.dp))
                        Text("${entries.count { it.mood == i + 1 }}", style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Column(Modifier.horizontalScroll(rememberScrollState())
                .semantics { contentDescription = "Year in pixels mood grid, ${entries.size} days logged" }) {
                for (row in 0..6) {
                    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        for (col in 0..52) {
                            val cellDay = yearStart + col * 7 + row
                            val entry = entryByDay[cellDay]
                            val isToday = cellDay == day
                            val future = cellDay > day
                            Box(
                                Modifier.size(13.dp).clip(RoundedCornerShape(3.dp))
                                    .background(
                                        when {
                                            future -> Color.Transparent
                                            entry != null -> MoodColors[(entry.mood - 1).coerceIn(0, 4)]
                                            else -> Color.Gray.copy(alpha = 0.18f)
                                        },
                                    )
                                    .then(if (isToday) Modifier.border(2.dp, MaterialTheme.colorScheme.onBackground, RoundedCornerShape(3.dp)) else Modifier)
                                    .clickable(enabled = !future) { selectedDay = cellDay }
                                    .semantics {
                                        contentDescription = "${LocalDate.ofEpochDay(cellDay)}" +
                                            (entry?.let { ", mood ${it.mood}" } ?: ", no entry")
                                    },
                            )
                        }
                    }
                    Spacer(Modifier.height(3.dp))
                }
            }
        }
        SectionCard("Focus garden", "Every focus session grows a flower", PaletteKey.GREEN, Icons.Filled.LocalFlorist) {
            FocusGarden(focusWeek.groupBy { (it.dateEpochDay - weekStart).toInt() })
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Button(onClick = {
                    scope.launch { journalRepository.recordFocus(day, 1, "seed") }
                    toast = "A new flower!"
                }) { Text("Plant a seed") }
                Text("${focusWeek.size} flowers this week")
            }
        }
        SectionCard("Today's entry", "Mood, gratitude, reflection", PaletteKey.ROSE, Icons.Filled.EditNote) {
            EntryEditor(
                initial = entryByDay[day],
                onSave = { mood, gratitude, text ->
                    scope.launch {
                        journalRepository.upsertEntry(JournalEntryEntity(day, mood, gratitude, text, nowMillis()))
                    }
                    toast = "Saved"
                },
            )
        }
        SectionCard("Past entries", "Search your reflections", PaletteKey.SLATE, Icons.Filled.Search) {
            OutlinedTextField(search, { search = it }, label = { Text("Search") }, modifier = Modifier.fillMaxWidth())
            val filtered = entries.filter {
                search.isBlank() || it.text.contains(search, true) || it.gratitude.contains(search, true)
            }.sortedByDescending { it.dateEpochDay }.take(10)
            if (filtered.isEmpty()) EmptyState("Nothing found", "Entries you write will appear here.")
            filtered.forEach { entry ->
                Row(Modifier.fillMaxWidth().clickable { selectedDay = entry.dateEpochDay }.padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(14.dp).clip(RoundedCornerShape(4.dp))
                        .background(MoodColors[(entry.mood - 1).coerceIn(0, 4)]))
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text("${LocalDate.ofEpochDay(entry.dateEpochDay)}", fontWeight = FontWeight.Bold)
                        Text(entry.gratitude.ifBlank { entry.text }.ifBlank { "Mood ${entry.mood}" },
                            style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
    selectedDay?.let { selDay ->
        AlertDialog(
            onDismissRequest = { selectedDay = null },
            title = { Text("${LocalDate.ofEpochDay(selDay)}") },
            text = {
                EntryEditor(
                    initial = entryByDay[selDay],
                    onSave = { mood, gratitude, text ->
                        scope.launch {
                            journalRepository.upsertEntry(JournalEntryEntity(selDay, mood, gratitude, text, nowMillis()))
                        }
                        selectedDay = null
                    },
                )
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { selectedDay = null }) { Text("Close") } },
        )
    }
}

@Composable
private fun EntryEditor(
    initial: JournalEntryEntity?,
    onSave: (Int, String, String) -> Unit,
) {
    var mood by remember(initial?.dateEpochDay) { mutableIntStateOf(initial?.mood ?: 4) }
    var gratitude by remember(initial?.dateEpochDay) { mutableStateOf(initial?.gratitude ?: "") }
    var text by remember(initial?.dateEpochDay) { mutableStateOf(initial?.text ?: "") }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            MoodColors.forEachIndexed { i, color ->
                Box(
                    Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(color)
                        .then(if (mood == i + 1) Modifier.border(3.dp, MaterialTheme.colorScheme.onBackground, RoundedCornerShape(12.dp)) else Modifier)
                        .clickable { mood = i + 1 }
                        .semantics { contentDescription = "Mood ${i + 1} of 5" },
                    contentAlignment = Alignment.Center,
                ) { Text("${i + 1}", fontWeight = FontWeight.Bold, color = Color.White) }
            }
        }
        OutlinedTextField(gratitude, { gratitude = it }, label = { Text("Grateful for") }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(text, { text = it }, label = { Text("Reflection") },
            modifier = Modifier.fillMaxWidth(), minLines = 3)
        Button(onClick = { onSave(mood, gratitude, text) }) { Text("Save entry") }
    }
}

@Composable
private fun FocusGarden(byWeekday: Map<Int, List<FocusSessionEntity>>) {
    val flowerColors = listOf(Color(0xFFF472B6), Color(0xFFFBBF24), Color(0xFFA78BFA), Color(0xFFFB7185), Color(0xFF38BDF8))
    Box(Modifier.fillMaxWidth().height(190.dp).clip(RoundedCornerShape(20.dp))
        .background(Color(0xFFBAE6FD))
        .semantics { contentDescription = "Focus garden with ${byWeekday.values.sumOf { it.size }} flowers this week" }) {
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width; val h = size.height
            drawRect(Color(0xFF4ADE80), Offset(0f, h * 0.72f), androidx.compose.ui.geometry.Size(w, h * 0.28f))
            drawCircle(Color(0xFFFBBF24), 26f, Offset(w * 0.9f, h * 0.18f))
            for (col in 0..6) {
                val sessions = byWeekday[col].orEmpty()
                val baseX = w * (col + 0.5f) / 7f
                sessions.take(6).forEachIndexed { i, session ->
                    val x = baseX + (i % 3 - 1) * 22f
                    val groundY = h * 0.96f - (i / 3) * 26f
                    val stemH = 34f + session.minutes.coerceAtMost(50) * 1.2f
                    drawLine(Color(0xFF16A34A), Offset(x, groundY), Offset(x, groundY - stemH), strokeWidth = 5f)
                    val color = flowerColors[(col + i) % flowerColors.size]
                    for (p in 0..4) {
                        val a = p * 1.256
                        drawCircle(color, 11f,
                            Offset(x + kotlin.math.cos(a).toFloat() * 13f, groundY - stemH + kotlin.math.sin(a).toFloat() * 13f))
                    }
                    drawCircle(Color(0xFFFDE68A), 8f, Offset(x, groundY - stemH))
                }
            }
        }
        Row(Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceAround) {
            listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun").forEach {
                Text(it, style = MaterialTheme.typography.labelSmall, color = Color(0xFF14532D))
            }
        }
    }
}
