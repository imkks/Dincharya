package com.imkks.dincharya.core.model

/** Pure domain types shared by every module. No Android dependencies. */

enum class ThemeMode { SYSTEM, LIGHT, DARK }
enum class SkyMode { AUTO, SUNRISE, DAY, SUNSET, NIGHT }
enum class BlockMode { NORMAL, FOCUS }
enum class BookStatus { TO_READ, READING, FINISHED }
enum class SleepSource { MANUAL, HEALTH_CONNECT }

/** Palette keys stored in DB instead of raw colors so dark mode can remap. */
enum class PaletteKey { BLUE, GREEN, PURPLE, AMBER, ROSE, INDIGO, TEAL, SLATE }

data class UserSettings(
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val skyMode: SkyMode = SkyMode.AUTO,
    val userName: String = "Maya",
    val waterGoalMl: Int = 2000,
    val stepsGoal: Int = 8000,
    val sleepGoalMinutes: Int = 480,
    val dailyBudgetPaise: Long = 600_000L, // Rs 6,000/day placeholder scale mirrors web $60
    val onboardingDone: Boolean = false,
    val seedVersion: Int = 0,
    val focusEndMillis: Long = 0L,
    val focusPlannedMinutes: Int = 25,
    val notificationsEnabled: Boolean = false,
    val waterReminders: Boolean = true,
    val plantReminders: Boolean = true,
    val billReminders: Boolean = true,
)

object Dincharya {
    const val APP_NAME = "Dincharya"
    const val SEED_VERSION = 1
    const val GLASS_ML = 250
}
