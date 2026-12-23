package com.imkks.dincharya.feature.library

import androidx.compose.foundation.background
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
import androidx.compose.ui.graphics.Color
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

private val SpineColors = listOf(
    Color(0xFF2563EB), Color(0xFF16A34A), Color(0xFF9333EA), Color(0xFFD97706),
    Color(0xFFE11D48), Color(0xFF0D9488), Color(0xFF4F46E5), Color(0xFF475569),
)

@Composable
fun LibraryScreen(libraryRepository: LibraryRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    val books by libraryRepository.books().collectAsState(initial = emptyList())
    val logs by libraryRepository.readingRange(day - 83, day).collectAsState(initial = emptyList())
    val current = books.firstOrNull { it.status == "READING" }
    val finishedThisYear = books.count { book ->
        val finished = book.finishedEpochDay
        book.status == "FINISHED" && finished != null &&
            LocalDate.ofEpochDay(finished).year == today.year
    }
    var selected by remember { mutableStateOf<BookEntity?>(null) }
    var showAdd by remember { mutableStateOf(false) }
    val pagesByDay = logs.groupBy { it.dateEpochDay }.mapValues { (_, v) -> v.sumOf { it.pages } }
    val bestDay = pagesByDay.values.maxOrNull() ?: 0
    val daysRead = pagesByDay.count { it.value > 0 }
    val average = if (pagesByDay.isEmpty()) 0 else pagesByDay.values.sum() / 84
    var streak = 0
    var cursor = day
    while ((pagesByDay[cursor] ?: 0) > 0) { streak++; cursor-- }

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Library")
            Text("Keep reading", style = MaterialTheme.typography.displaySmall)
        }
        if (current != null) {
            SectionCard("Now reading", current.author, PaletteKey.PURPLE, Icons.Filled.MenuBook) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(width = 84.dp, height = 124.dp).clip(RoundedCornerShape(10.dp))
                        .background(SpineColors[2]).padding(10.dp)) {
                        Column {
                            Text(current.title, color = Color.White, fontWeight = FontWeight.ExtraBold)
                            Text(current.author, color = Color.White.copy(alpha = 0.85f),
                                style = MaterialTheme.typography.labelSmall)
                        }
                    }
                    Spacer(Modifier.width(16.dp))
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(current.title, fontWeight = FontWeight.ExtraBold,
                            style = MaterialTheme.typography.titleMedium)
                        Text("p.${current.pagesRead}/${current.pages} · ${TimeMath.percent(current.pagesRead.toLong(), current.pages.toLong())}%")
                        LinearProgressIndicator(
                            progress = { current.pagesRead.toFloat() / current.pages.coerceAtLeast(1) },
                            modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { scope.launch { libraryRepository.logPages(current, day, 10) } }) {
                                Text("+10 pages")
                            }
                            OutlinedButton(onClick = { scope.launch { ops.finishBook(current, day) } }) {
                                Text("I finished it")
                            }
                        }
                    }
                }
            }
        }
        SectionCard("Reading goal ${today.year}", "$finishedThisYear of 24 books", PaletteKey.GREEN, Icons.Filled.Flag) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                ProgressRing(finishedThisYear / 24f, "$finishedThisYear/24", PaletteKey.GREEN)
                Spacer(Modifier.width(16.dp))
                Text("Every +10 pages updates Today, Library and the heatmap together.")
            }
        }
        SectionCard("Bookshelf", "Tap a spine to open the book", PaletteKey.AMBER, Icons.Filled.LibraryBooks) {
            if (books.isEmpty()) EmptyState("Empty shelf", "Add your first book below.")
            Row(
                Modifier.fillMaxWidth().horizontalScroll(rememberScrollState())
                    .semantics { contentDescription = "Bookshelf with ${books.size} books" },
                verticalAlignment = Alignment.Bottom,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                books.forEachIndexed { i, book ->
                    val height = 120 + (book.pages % 5) * 14
                    Box(
                        Modifier.width(44.dp).height(height.dp).clip(RoundedCornerShape(6.dp))
                            .background(SpineColors[i % SpineColors.size])
                            .clickable { selected = book }
                            .padding(6.dp)
                            .semantics { contentDescription = "${book.title} by ${book.author}, ${book.status.lowercase()}" },
                    ) {
                        Text(book.title.take(18), color = Color.White,
                            style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    }
                }
                // plant decoration
                Icon(Icons.Filled.LocalFlorist, contentDescription = null,
                    tint = Color(0xFF16A34A), modifier = Modifier.size(40.dp))
            }
            Spacer(Modifier.height(8.dp))
            Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp))
                .background(Color(0xFF92400E)))
            Spacer(Modifier.height(12.dp))
            Button(onClick = { showAdd = true }) {
                Icon(Icons.Filled.Add, null); Text(" Add book")
            }
        }
        SectionCard("Last 12 weeks", "$streak-day run", PaletteKey.BLUE, Icons.Filled.GridView) {
            Column(Modifier.horizontalScroll(rememberScrollState())
                .semantics { contentDescription = "Reading heatmap, $daysRead of 84 days read, best day $bestDay pages" }) {
                for (row in 0..6) {
                    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                        for (col in 0..11) {
                            val cellDay = day - 83 + col * 7 + row
                            val pages = pagesByDay[cellDay] ?: 0
                            val alpha = when {
                                pages == 0 -> 0.12f
                                pages < 15 -> 0.35f
                                pages < 30 -> 0.6f
                                else -> 1f
                            }
                            Box(Modifier.size(18.dp).clip(RoundedCornerShape(4.dp))
                                .background(Color(0xFF2563EB).copy(alpha = alpha))
                                .semantics {
                                    contentDescription = "${LocalDate.ofEpochDay(cellDay)}: $pages pages"
                                })
                        }
                    }
                    Spacer(Modifier.height(3.dp))
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Pill("Best day $bestDay pages", selected = false)
                Pill("Days read $daysRead/84", selected = false)
                Pill("Avg $average/day", selected = false)
            }
        }
    }
    selected?.let { book ->
        AlertDialog(onDismissRequest = { selected = null },
            title = { Text(book.title) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("by ${book.author}")
                    Text("Status: ${book.status.lowercase()} · p.${book.pagesRead}/${book.pages}")
                    book.rating?.let { Text("Rating: ${"★".repeat(it)}") }
                }
            },
            confirmButton = {
                if (book.status == "READING") {
                    TextButton(onClick = {
                        scope.launch { libraryRepository.logPages(book, day, 10) }
                        selected = null
                    }) { Text("+10 pages") }
                }
            },
            dismissButton = { TextButton(onClick = { selected = null }) { Text("Close") } })
    }
    if (showAdd) {
        var title by remember { mutableStateOf("") }
        var author by remember { mutableStateOf("") }
        var pages by remember { mutableStateOf("300") }
        AlertDialog(onDismissRequest = { showAdd = false }, title = { Text("Add book") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(title, { title = it }, label = { Text("Title") })
                    OutlinedTextField(author, { author = it }, label = { Text("Author") })
                    OutlinedTextField(pages, { pages = it.filter { c -> c.isDigit() } }, label = { Text("Pages") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (title.isNotBlank()) scope.launch {
                        ops.addBook(title.trim(), author.trim(), pages.toIntOrNull() ?: 300)
                    }
                    showAdd = false
                }) { Text("Add") }
            },
            dismissButton = { TextButton(onClick = { showAdd = false }) { Text("Cancel") } })
    }
}
