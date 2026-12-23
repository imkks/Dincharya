package com.imkks.dincharya.feature.settings

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings as AndroidSettings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.imkks.dincharya.core.data.*
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import com.imkks.dincharya.core.model.SkyMode
import com.imkks.dincharya.core.model.ThemeMode
import com.imkks.dincharya.core.model.UserSettings
import com.imkks.dincharya.core.notifications.NotificationPermission
import com.imkks.dincharya.core.notifications.ReminderScheduler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun SettingsScreen(
    settings: UserSettings,
    settingsRepository: SettingsRepository,
    seedManager: SeedManager,
    database: DincharyaDatabase,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var confirmReset by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var name by remember(settings.userName) { mutableStateOf(settings.userName) }
    var permissionGranted by remember { mutableStateOf(NotificationPermission.granted(context)) }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        permissionGranted = granted
        if (granted) {
            scope.launch {
                settingsRepository.setNotifications(true, settings.waterReminders, settings.plantReminders, settings.billReminders)
            }
            ReminderScheduler.scheduleAll(context)
            message = "Reminders on"
        } else {
            message = "Notifications off. You can enable them in system settings."
        }
    }
    val exportLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/json"),
    ) { uri: Uri? ->
        if (uri != null) scope.launch {
            val json = ExportImport.exportJson(database)
            withContext(Dispatchers.IO) {
                context.contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray()) }
            }
            message = "Exported. Your data is yours."
        }
    }
    val importLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument(),
    ) { uri: Uri? ->
        if (uri != null) scope.launch {
            try {
                val json = withContext(Dispatchers.IO) {
                    context.contentResolver.openInputStream(uri)?.bufferedReader()?.readText()
                        ?: throw IllegalArgumentException("Could not read file")
                }
                val count = ExportImport.importJson(database, json)
                message = "Imported $count records"
            } catch (e: Exception) {
                message = e.message ?: "Import failed"
            }
        }
    }

    Column(modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Column {
            EyebrowLabel("Settings")
            Text("Settings", style = MaterialTheme.typography.displaySmall)
        }
        if (message != null) Pill(message!!, selected = true)
        SectionCard("Profile", "How Dincharya greets you", PaletteKey.ROSE, Icons.Filled.Person) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(name, { name = it }, label = { Text("Your name") }, modifier = Modifier.weight(1f))
                Button(onClick = { scope.launch { settingsRepository.setUserName(name.trim()) } }) { Text("Save") }
            }
        }
        SectionCard("Theme", "Cream by day, deep navy by night", PaletteKey.INDIGO, Icons.Filled.DarkMode) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ThemeMode.entries.forEach { mode ->
                    Pill(mode.name.lowercase().replaceFirstChar { it.uppercase() },
                        selected = settings.themeMode == mode,
                        onClick = { scope.launch { settingsRepository.setThemeMode(mode) } })
                }
            }
            Spacer(Modifier.height(10.dp))
            Text("Sky follows", fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                SkyMode.entries.forEach { mode ->
                    Pill(mode.name.lowercase(), selected = settings.skyMode == mode,
                        onClick = { scope.launch { settingsRepository.setSkyMode(mode) } })
                }
            }
        }
        SectionCard("Goals", "Daily targets", PaletteKey.GREEN, Icons.Filled.Flag) {
            Stepper("Water (glasses)", "${settings.waterGoalMl / 250}",
                { scope.launch { settingsRepository.setGoals(maxOf(250, settings.waterGoalMl - 250), settings.stepsGoal, settings.sleepGoalMinutes, settings.dailyBudgetPaise) } },
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl + 250, settings.stepsGoal, settings.sleepGoalMinutes, settings.dailyBudgetPaise) } })
            Stepper("Steps", "${settings.stepsGoal}",
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, maxOf(1000, settings.stepsGoal - 1000), settings.sleepGoalMinutes, settings.dailyBudgetPaise) } },
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, settings.stepsGoal + 1000, settings.sleepGoalMinutes, settings.dailyBudgetPaise) } })
            Stepper("Sleep", "${settings.sleepGoalMinutes / 60}h ${settings.sleepGoalMinutes % 60}m",
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, settings.stepsGoal, maxOf(240, settings.sleepGoalMinutes - 30), settings.dailyBudgetPaise) } },
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, settings.stepsGoal, settings.sleepGoalMinutes + 30, settings.dailyBudgetPaise) } })
            Stepper("Daily budget", formatRupees(settings.dailyBudgetPaise),
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, settings.stepsGoal, settings.sleepGoalMinutes, maxOf(10_000, settings.dailyBudgetPaise - 10_000)) } },
                { scope.launch { settingsRepository.setGoals(settings.waterGoalMl, settings.stepsGoal, settings.sleepGoalMinutes, settings.dailyBudgetPaise + 10_000) } })
        }
        SectionCard("Reminders", "Max a couple a day, only when useful", PaletteKey.AMBER, Icons.Filled.Notifications) {
            if (!permissionGranted) {
                Text("Notifications are off. Dincharya can nudge you for water, thirsty plants and bills.")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = {
                        if (Build.VERSION.SDK_INT >= 33) {
                            permissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            permissionGranted = true
                            ReminderScheduler.scheduleAll(context)
                        }
                    }) { Text("Enable reminders") }
                    OutlinedButton(onClick = {
                        val intent = Intent(AndroidSettings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                            putExtra(AndroidSettings.EXTRA_APP_PACKAGE, context.packageName)
                        }
                        context.startActivity(intent)
                    }) { Text("System settings") }
                }
            } else {
                ToggleRow("Water reminders", settings.waterReminders) { value ->
                    scope.launch {
                        settingsRepository.setNotifications(true, value, settings.plantReminders, settings.billReminders)
                    }
                }
                ToggleRow("Plant reminders", settings.plantReminders) { value ->
                    scope.launch {
                        settingsRepository.setNotifications(true, settings.waterReminders, value, settings.billReminders)
                    }
                }
                ToggleRow("Bill & birthday reminders", settings.billReminders) { value ->
                    scope.launch {
                        settingsRepository.setNotifications(true, settings.waterReminders, settings.plantReminders, value)
                    }
                }
                TextButton(onClick = {
                    ReminderScheduler.cancelAll(context)
                    scope.launch {
                        settingsRepository.setNotifications(false, settings.waterReminders, settings.plantReminders, settings.billReminders)
                    }
                    message = "Reminders paused"
                }) { Text("Pause all reminders") }
            }
        }
        SectionCard("Your data", "Local-first. Export anytime, never gated.", PaletteKey.TEAL, Icons.Filled.Lock) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { exportLauncher.launch("dincharya-export.json") }) {
                    Icon(Icons.Filled.Download, null); Text(" Export JSON")
                }
                OutlinedButton(onClick = { importLauncher.launch(arrayOf("application/json")) }) {
                    Icon(Icons.Filled.Upload, null); Text(" Import")
                }
            }
            Text("Import replaces local data after validating the file.",
                style = MaterialTheme.typography.bodyMedium)
        }
        SectionCard("Demo data", "Seed version ${settings.seedVersion}", PaletteKey.SLATE, Icons.Filled.Refresh) {
            Button(onClick = { confirmReset = true }) { Text("Reset demo data") }
        }
        Text("Dincharya · your day, in rhythm · data stays on this device",
            style = MaterialTheme.typography.labelSmall)
    }
    if (confirmReset) {
        AlertDialog(onDismissRequest = { confirmReset = false },
            title = { Text("Reset demo data?") },
            text = { Text("This wipes local data and reseeds the Maya demo dataset.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmReset = false
                    scope.launch { seedManager.resetDemo() }
                    message = "Demo data reset"
                }) { Text("Reset") }
            },
            dismissButton = { TextButton(onClick = { confirmReset = false }) { Text("Cancel") } })
    }
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label)
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
