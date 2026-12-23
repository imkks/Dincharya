package com.imkks.dincharya.feature.money

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
import androidx.compose.ui.graphics.drawscope.Stroke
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
import java.time.YearMonth

@Composable
fun MoneyScreen(settings: UserSettings, moneyRepository: MoneyRepository, ops: DataOps, modifier: Modifier = Modifier) {
    val scope = rememberCoroutineScope()
    val today = remember { LocalDate.now() }
    val day = today.toEpochDay()
    val jars by moneyRepository.jars().collectAsState(initial = emptyList())
    val expensesToday by moneyRepository.expensesForDay(day).collectAsState(initial = emptyList())
    val month = YearMonth.from(today)
    val monthExpenses by ops.expensesRange(month.atDay(1).toEpochDay(), month.atEndOfMonth().toEpochDay())
        .collectAsState(initial = emptyList())
    val bills by moneyRepository.bills().collectAsState(initial = emptyList())
    var showAddJar by remember { mutableStateOf(false) }
    val spentToday = expensesToday.sumOf { it.amountPaise }

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Money")
            Text("Fill the jar", style = MaterialTheme.typography.displaySmall)
        }
        if (jars.isEmpty()) {
            SectionCard("Savings jars", "Start your first jar", PaletteKey.GREEN) {
                EmptyState("No jars yet", "A jar turns saving into dropping coins in.")
            }
        }
        jars.forEach { jar -> JarCard(jar, moneyRepository) }
        Button(onClick = { showAddJar = true }) {
            Icon(Icons.Filled.Add, null); Text(" New jar")
        }
        SectionCard(
            "Daily budget",
            "${formatRupees(settings.dailyBudgetPaise - spentToday)} left of ${formatRupees(settings.dailyBudgetPaise)} today",
            PaletteKey.AMBER, Icons.Filled.AccountBalanceWallet,
        ) {
            LinearProgressIndicator(
                progress = {
                    if (settings.dailyBudgetPaise == 0L) 0f
                    else (spentToday.toFloat() / settings.dailyBudgetPaise).coerceIn(0f, 1f)
                },
                modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
            )
            Spacer(Modifier.height(12.dp))
            var amount by remember { mutableStateOf("") }
            var category by remember { mutableStateOf("Food") }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Food", "Home", "Fun", "Transport", "Health").forEach { c ->
                    Pill(c, selected = category == c, onClick = { category = c })
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(amount, { amount = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Amount (Rs)") }, modifier = Modifier.weight(1f))
                Button(onClick = {
                    amount.toLongOrNull()?.let { rupees ->
                        scope.launch { ops.addExpense(day, rupees * 100, category) }
                        amount = ""
                    }
                }) { Text("Add expense") }
            }
            expensesToday.forEach { expense ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically) {
                    Text("${expense.category} ${expense.note}")
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(formatRupees(expense.amountPaise), fontWeight = FontWeight.Bold)
                        IconButton(onClick = { scope.launch { ops.deleteExpense(expense) } }) {
                            Icon(Icons.Filled.Delete, contentDescription = "Delete expense")
                        }
                    }
                }
            }
        }
        SectionCard("This month", "Spend by category", PaletteKey.PURPLE, Icons.Filled.PieChart) {
            val byCategory = monthExpenses.groupBy { it.category }
                .mapValues { (_, v) -> v.sumOf { it.amountPaise } }
                .entries.sortedByDescending { it.value }
            if (byCategory.isEmpty()) {
                EmptyState("No spending yet", "Expenses you add will chart here.")
            } else {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Donut(byCategory.map { it.value })
                    Spacer(Modifier.width(16.dp))
                    Column {
                        byCategory.forEachIndexed { i, (cat, total) ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(Modifier.size(12.dp).clip(RoundedCornerShape(3.dp))
                                    .background(DonutColors[i % DonutColors.size]))
                                Spacer(Modifier.width(8.dp))
                                Text("$cat · ${formatRupees(total)}")
                            }
                        }
                    }
                }
            }
        }
        SectionCard("Bills & subscriptions", "Due dates, no surprises", PaletteKey.SLATE, Icons.Filled.ReceiptLong) {
            if (bills.isEmpty()) EmptyState("No bills", "Bills you add will remind you here.")
            bills.forEach { bill ->
                val paid = bill.lastPaidYearMonth == month.toString()
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text(bill.name, fontWeight = FontWeight.Bold)
                        Text("Day ${bill.dueDayOfMonth} · ${formatRupees(bill.amountPaise)}")
                    }
                    if (paid) Pill("Paid", selected = true)
                    else Button(onClick = { scope.launch { ops.markBillPaid(bill, month.toString()) } }) {
                        Text("Mark paid")
                    }
                }
            }
        }
    }
    if (showAddJar) {
        var name by remember { mutableStateOf("") }
        var target by remember { mutableStateOf("") }
        AlertDialog(onDismissRequest = { showAddJar = false }, title = { Text("New jar") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(name, { name = it }, label = { Text("Name") })
                    OutlinedTextField(target, { target = it.filter { c -> c.isDigit() } },
                        label = { Text("Target (Rs)") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (name.isNotBlank()) scope.launch {
                        ops.addJar(name.trim(), (target.toLongOrNull() ?: 0) * 100, "GREEN")
                    }
                    showAddJar = false
                }) { Text("Add") }
            },
            dismissButton = { TextButton(onClick = { showAddJar = false }) { Text("Cancel") } })
    }
}

private val DonutColors = listOf(
    Color(0xFF2563EB), Color(0xFF16A34A), Color(0xFFF59E0B),
    Color(0xFFE11D48), Color(0xFF9333EA), Color(0xFF0D9488),
)

@Composable
private fun Donut(values: List<Long>) {
    val total = values.sum().coerceAtLeast(1)
    Box(Modifier.size(140.dp).semantics { contentDescription = "Category donut, total ${formatRupees(total)}" }) {
        Canvas(Modifier.size(140.dp)) {
            var start = -90f
            values.forEachIndexed { i, value ->
                val sweep = value.toFloat() / total * 360f
                drawArc(DonutColors[i % DonutColors.size], start, sweep, useCenter = false,
                    style = Stroke(width = 34f))
                start += sweep
            }
        }
    }
}

@Composable
private fun JarCard(jar: JarEntity, moneyRepository: MoneyRepository) {
    val scope = rememberCoroutineScope()
    val saved by moneyRepository.jarSaved(jar.id).collectAsState(initial = 0L)
    val pct = TimeMath.percent(saved, jar.targetPaise)
    var coinDrop by remember { mutableIntStateOf(0) }
    SectionCard(
        jar.name,
        "${formatRupees(saved)} of ${formatRupees(jar.targetPaise)} · $pct%",
        PaletteKey.GREEN, Icons.Filled.Savings,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            JarView(fraction = if (jar.targetPaise == 0L) 0f else saved.toFloat() / jar.targetPaise,
                coinDrop = coinDrop)
            Spacer(Modifier.width(16.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (pct >= 100) Text("${jar.name} funded!", fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.primary)
                LinearProgressIndicator(
                    progress = { pct / 100f },
                    modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
                )
                Text("${formatRupees(jar.monthlyPaise)} / month target")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(25L, 100L, 400L).forEach { rupees ->
                        Button(onClick = {
                            coinDrop++
                            scope.launch { moneyRepository.addToJar(jar.id, rupees * 100) }
                        }) { Text("+Rs $rupees") }
                    }
                }
            }
        }
    }
}

@Composable
private fun JarView(fraction: Float, coinDrop: Int) {
    val animated by animateFloatAsState(fraction.coerceIn(0f, 1f), tween(700), label = "jar")
    val coinAnim by animateFloatAsState(if (coinDrop == 0) 0f else 1f, tween(500), label = "coin")
    Box(Modifier.size(width = 110.dp, height = 160.dp)
        .semantics { contentDescription = "Savings jar ${(fraction * 100).toInt()} percent full" }) {
        Canvas(Modifier.size(width = 110.dp, height = 160.dp)) {
            val w = size.width; val h = size.height
            // lid
            drawRoundRect(Color(0xFF92400E), Offset(w * 0.22f, 0f), Size(w * 0.56f, h * 0.07f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(8f))
            // glass
            drawRoundRect(Color(0xFF38BDF8).copy(alpha = 0.18f),
                Offset(w * 0.12f, h * 0.1f), Size(w * 0.76f, h * 0.86f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(24f))
            // coins fill
            val coinTop = h * 0.96f - animated * h * 0.78f
            var row = 0
            var y = h * 0.92f
            while (y > coinTop) {
                for (col in 0..3) {
                    val x = w * (0.24f + col * 0.17f) + if (row % 2 == 0) 0f else 8f
                    drawCircle(Color(0xFFFBBF24), 13f, Offset(x, y))
                    drawCircle(Color(0xFFD97706), 13f, Offset(x, y), style = Stroke(width = 2f))
                }
                y -= 24f; row++
            }
            // falling coin
            if (coinDrop > 0 && coinAnim < 1f) {
                drawCircle(Color(0xFFFBBF24), 14f,
                    Offset(w / 2, h * 0.08f + coinAnim * h * 0.5f))
            }
            drawRoundRect(Color(0xFF38BDF8), Offset(w * 0.12f, h * 0.1f), Size(w * 0.76f, h * 0.86f),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(24f), style = Stroke(width = 4f))
        }
    }
}
