package com.imkks.dincharya.core.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.imkks.dincharya.core.model.SkyMode
import com.imkks.dincharya.core.model.ThemeMode
import com.imkks.dincharya.core.model.UserSettings
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "dincharya-settings")

class SettingsRepository(private val context: Context) {
    private object Keys {
        val theme = stringPreferencesKey("theme_mode")
        val sky = stringPreferencesKey("sky_mode")
        val name = stringPreferencesKey("user_name")
        val waterGoal = intPreferencesKey("water_goal_ml")
        val stepsGoal = intPreferencesKey("steps_goal")
        val sleepGoal = intPreferencesKey("sleep_goal_minutes")
        val budget = longPreferencesKey("daily_budget_paise")
        val onboarding = booleanPreferencesKey("onboarding_done")
        val seedVersion = intPreferencesKey("seed_version")
        val focusEnd = longPreferencesKey("focus_end_millis")
        val focusMinutes = intPreferencesKey("focus_planned_minutes")
        val notif = booleanPreferencesKey("notifications_enabled")
        val waterRem = booleanPreferencesKey("water_reminders")
        val plantRem = booleanPreferencesKey("plant_reminders")
        val billRem = booleanPreferencesKey("bill_reminders")
    }

    val settings: Flow<UserSettings> = context.dataStore.data.map { p ->
        UserSettings(
            themeMode = p[Keys.theme]?.let { runCatching { ThemeMode.valueOf(it) }.getOrNull() } ?: ThemeMode.SYSTEM,
            skyMode = p[Keys.sky]?.let { runCatching { SkyMode.valueOf(it) }.getOrNull() } ?: SkyMode.AUTO,
            userName = p[Keys.name] ?: "Maya",
            waterGoalMl = p[Keys.waterGoal] ?: 2000,
            stepsGoal = p[Keys.stepsGoal] ?: 8000,
            sleepGoalMinutes = p[Keys.sleepGoal] ?: 480,
            dailyBudgetPaise = p[Keys.budget] ?: 600_000L,
            onboardingDone = p[Keys.onboarding] ?: false,
            seedVersion = p[Keys.seedVersion] ?: 0,
            focusEndMillis = p[Keys.focusEnd] ?: 0L,
            focusPlannedMinutes = p[Keys.focusMinutes] ?: 25,
            notificationsEnabled = p[Keys.notif] ?: false,
            waterReminders = p[Keys.waterRem] ?: true,
            plantReminders = p[Keys.plantRem] ?: true,
            billReminders = p[Keys.billRem] ?: true,
        )
    }

    suspend fun setThemeMode(mode: ThemeMode) = context.dataStore.edit { it[Keys.theme] = mode.name }
    suspend fun setSkyMode(mode: SkyMode) = context.dataStore.edit { it[Keys.sky] = mode.name }
    suspend fun setUserName(name: String) = context.dataStore.edit { it[Keys.name] = name }
    suspend fun setOnboardingDone(done: Boolean) = context.dataStore.edit { it[Keys.onboarding] = done }
    suspend fun setSeedVersion(version: Int) = context.dataStore.edit { it[Keys.seedVersion] = version }
    suspend fun setFocusEndMillis(end: Long, plannedMinutes: Int) = context.dataStore.edit {
        it[Keys.focusEnd] = end; it[Keys.focusMinutes] = plannedMinutes
    }
    suspend fun setGoals(waterMl: Int, steps: Int, sleepMinutes: Int, budgetPaise: Long) = context.dataStore.edit {
        it[Keys.waterGoal] = waterMl; it[Keys.stepsGoal] = steps
        it[Keys.sleepGoal] = sleepMinutes; it[Keys.budget] = budgetPaise
    }
    suspend fun setNotifications(enabled: Boolean, water: Boolean, plants: Boolean, bills: Boolean) =
        context.dataStore.edit {
            it[Keys.notif] = enabled; it[Keys.waterRem] = water
            it[Keys.plantRem] = plants; it[Keys.billRem] = bills
        }
}
