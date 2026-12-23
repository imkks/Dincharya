package com.imkks.dincharya

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navDeepLink
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.designsystem.*
import com.imkks.dincharya.core.model.PaletteKey
import com.imkks.dincharya.core.model.UserSettings
import com.imkks.dincharya.feature.family.FamilyScreen
import com.imkks.dincharya.feature.health.HealthScreen
import com.imkks.dincharya.feature.journal.JournalScreen
import com.imkks.dincharya.feature.library.LibraryScreen
import com.imkks.dincharya.feature.money.MoneyScreen
import com.imkks.dincharya.feature.plans.PlansScreen
import com.imkks.dincharya.feature.settings.SettingsScreen
import com.imkks.dincharya.feature.today.TodayScreen
import kotlinx.coroutines.launch

enum class Tab(val route: String, val label: String, val icon: ImageVector) {
    TODAY("today", "Today", Icons.Filled.WbSunny),
    PLANS("plans", "Plans", Icons.Filled.Terrain),
    HEALTH("health", "Health", Icons.Filled.Favorite),
    MONEY("money", "Money", Icons.Filled.AccountBalanceWallet),
    FAMILY("family", "Family", Icons.Filled.People),
    LIBRARY("library", "Library", Icons.AutoMirrored.Filled.MenuBook),
    JOURNAL("journal", "Journal", Icons.Filled.EditNote),
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as DincharyaApplication).container
        setContent {
            val settings by container.settingsRepository.settings
                .collectAsState(initial = UserSettings(onboardingDone = true))
            DincharyaTheme(themeMode = settings.themeMode) {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    if (!settings.onboardingDone) {
                        OnboardingScreen(container, settings)
                    } else {
                        DincharyaApp(container, settings)
                    }
                }
            }
        }
    }
}

@Composable
private fun OnboardingScreen(container: AppContainer, settings: UserSettings) {
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var wake by remember { mutableIntStateOf(6 * 60 + 45) }
    var bed by remember { mutableIntStateOf(22 * 60 + 15) }
    var template by remember { mutableStateOf("Work day") }
    val modules = remember { mutableStateMapOf("Water" to true, "Steps" to true, "Reading" to true, "Focus" to true) }
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        EyebrowLabel("Dincharya · din-CHAR-ya")
        Text("Your day, in rhythm.", style = MaterialTheme.typography.displaySmall)
        Text("Plan it in the morning, tap to log as you live it, close it at night. " +
            "No account, no ads, your data stays on your phone.")
        OutlinedTextField(name, { name = it }, label = { Text("Your name") },
            modifier = Modifier.fillMaxWidth())
        SectionCard("Your rhythm", "Drag the moon later; steppers for now", PaletteKey.INDIGO, Icons.Filled.Nightlight) {
            Stepper("Wake", TimeMath.formatMinute(wake),
                { wake = (wake - 15 + 1440) % 1440 }, { wake = (wake + 15) % 1440 })
            Stepper("Bed", TimeMath.formatMinute(bed),
                { bed = (bed - 15 + 1440) % 1440 }, { bed = (bed + 15) % 1440 })
            Text("Sleep ${TimeMath.formatDuration(TimeMath.sleepDurationMinutes(bed, wake))}")
        }
        SectionCard("Pick your modules", "Only what you will actually tap", PaletteKey.TEAL) {
            modules.keys.forEach { module ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(module)
                    Switch(checked = modules[module] == true, onCheckedChange = { modules[module] = it })
                }
            }
        }
        SectionCard("Today's shape", "A starting template, fully editable", PaletteKey.AMBER) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Work day", "Study day", "Slow day", "Blank").forEach { t ->
                    Pill(t, selected = template == t, onClick = { template = t })
                }
            }
        }
        Button(
            onClick = {
                scope.launch {
                    if (name.isNotBlank()) container.settingsRepository.setUserName(name.trim())
                    container.settingsRepository.setGoals(
                        settings.waterGoalMl, settings.stepsGoal,
                        TimeMath.sleepDurationMinutes(bed, wake), settings.dailyBudgetPaise,
                    )
                    container.settingsRepository.setOnboardingDone(true)
                }
            },
            modifier = Modifier.fillMaxWidth().height(56.dp),
        ) { Text("Start my day") }
        TextButton(onClick = {
            scope.launch { container.settingsRepository.setOnboardingDone(true) }
        }) { Text("Explore with demo data") }
    }
}

@Composable
private fun DincharyaApp(container: AppContainer, settings: UserSettings) {
    val navController = rememberNavController()
    val scope = rememberCoroutineScope()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route
    fun navigate(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth >= 720.dp
        Row(Modifier.fillMaxSize()) {
            if (wide) {
                NavigationRail(
                    modifier = Modifier.fillMaxHeight().statusBarsPadding(),
                    containerColor = MaterialTheme.colorScheme.background,
                ) {
                    Spacer(Modifier.height(16.dp))
                    Tab.entries.forEach { tab ->
                        NavigationRailItem(
                            selected = currentRoute == tab.route,
                            onClick = { navigate(tab.route) },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) },
                        )
                    }
                }
            }
            Column(Modifier.weight(1f).fillMaxHeight()) {
                Row(
                    Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 20.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("Dincharya", style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.ExtraBold)
                    Row {
                        ThemeToggleButton(settings.themeMode,
                            onChange = { mode -> scope.launch { container.settingsRepository.setThemeMode(mode) } })
                        IconButton(onClick = { navigate("settings") }) {
                            Icon(Icons.Filled.Settings, contentDescription = "Settings")
                        }
                    }
                }
                Box(Modifier.weight(1f)) {
                    DincharyaNavHost(navController, container, settings, ::navigate)
                }
                if (!wide) SevenTabBar(currentRoute) { navigate(it.route) }
            }
        }
    }
}

@Composable
private fun SevenTabBar(currentRoute: String?, onSelect: (Tab) -> Unit) {
    Surface(color = MaterialTheme.colorScheme.surface, shadowElevation = 8.dp) {
        Row(
            Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 8.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Tab.entries.forEach { tab ->
                val selected = currentRoute == tab.route
                val bg = if (selected) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.surface
                val fg = if (selected) MaterialTheme.colorScheme.background else MaterialTheme.colorScheme.onSurfaceVariant
                Row(
                    Modifier.height(48.dp).clip(RoundedCornerShape(50)).background(bg)
                        .clickable { onSelect(tab) }
                        .padding(horizontal = if (selected) 14.dp else 10.dp)
                        .semantics { contentDescription = tab.label; this.selected = selected },
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                ) {
                    Icon(tab.icon, contentDescription = null, tint = fg, modifier = Modifier.size(22.dp))
                    if (selected) {
                        Spacer(Modifier.size(6.dp))
                        Text(tab.label, color = fg, style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun DincharyaNavHost(
    navController: NavHostController,
    container: AppContainer,
    settings: UserSettings,
    navigate: (String) -> Unit,
) {
    NavHost(navController = navController, startDestination = Tab.TODAY.route) {
        composable(Tab.TODAY.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://today" })) {
            Scrollable {
                TodayScreen(
                    settings = settings,
                    dayRepository = container.dayRepository,
                    healthRepository = container.healthRepository,
                    libraryRepository = container.libraryRepository,
                    moneyRepository = container.moneyRepository,
                    plansRepository = container.plansRepository,
                    journalRepository = container.journalRepository,
                    settingsRepository = container.settingsRepository,
                    ops = container.dataOps,
                    onNavigate = navigate,
                )
            }
        }
        composable(Tab.PLANS.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://plans" })) {
            Scrollable { PlansScreen(container.plansRepository, container.dataOps) }
        }
        composable(
            Tab.HEALTH.route,
            deepLinks = listOf(
                navDeepLink { uriPattern = "dincharya://health" },
                navDeepLink { uriPattern = "dincharya://health/water" },
            ),
        ) { Scrollable { HealthScreen(settings, container.healthRepository, container.dataOps) } }
        composable(Tab.MONEY.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://money" })) {
            Scrollable { MoneyScreen(settings, container.moneyRepository, container.dataOps) }
        }
        composable(Tab.FAMILY.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://family" })) {
            Scrollable { FamilyScreen(container.familyRepository, container.dataOps) }
        }
        composable(Tab.LIBRARY.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://library" })) {
            Scrollable { LibraryScreen(container.libraryRepository, container.dataOps) }
        }
        composable(Tab.JOURNAL.route, deepLinks = listOf(navDeepLink { uriPattern = "dincharya://journal" })) {
            Scrollable { JournalScreen(container.journalRepository, container.dataOps) }
        }
        composable("settings", deepLinks = listOf(navDeepLink { uriPattern = "dincharya://settings" })) {
            Scrollable {
                SettingsScreen(
                    settings = settings,
                    settingsRepository = container.settingsRepository,
                    seedManager = container.seedManager,
                    database = container.database,
                )
            }
        }
    }
}

@Composable
private fun Scrollable(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) { content() }
}
