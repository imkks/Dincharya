package com.imkks.dincharya.core.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context

/**
 * Batch 0 stub: channel definitions only. Scheduling (WorkManager water/
 * plants/bills, windowed block alarms, focus completion) lands in Batch 5.
 * No permission is requested here; POST_NOTIFICATIONS is asked contextually
 * with a rationale + revoked-permission recovery path (Focus pattern).
 */
object NotificationChannels {
    const val REMINDERS = "reminders"
    const val SCHEDULE = "schedule"
    const val FOCUS = "focus"

    fun ensureChannels(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannels(
            listOf(
                NotificationChannel(REMINDERS, "Reminders", NotificationManager.IMPORTANCE_DEFAULT)
                    .apply { description = "Water, plants, bills and birthdays" },
                NotificationChannel(SCHEDULE, "Schedule", NotificationManager.IMPORTANCE_DEFAULT)
                    .apply { description = "Day blocks starting soon" },
                NotificationChannel(FOCUS, "Focus timer", NotificationManager.IMPORTANCE_HIGH)
                    .apply { description = "Focus session complete" },
            ),
        )
    }
}
