package com.imkks.dincharya.core.notifications

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.data.DincharyaDatabase
import kotlinx.coroutines.flow.first
import java.time.LocalDate
import java.util.concurrent.TimeUnit

object NotificationPermission {
    fun granted(context: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(
                context, android.Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
}

fun Context.notify(channel: String, id: Int, title: String, body: String, deepLink: String) {
    if (!NotificationPermission.granted(this)) return
    val intent = Intent(Intent.ACTION_VIEW, android.net.Uri.parse(deepLink)).apply {
        setPackage(packageName)
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pending = PendingIntent.getActivity(
        this, id, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val notification = NotificationCompat.Builder(this, channel)
        .setSmallIcon(android.R.drawable.ic_dialog_info)
        .setContentTitle(title)
        .setContentText(body)
        .setContentIntent(pending)
        .setAutoCancel(true)
        .build()
    getSystemService(NotificationManager::class.java)?.notify(id, notification)
}

/** Periodic checks; each worker only notifies when actually behind/thirsty/due. */
class WaterWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val db = DincharyaDatabase.create(applicationContext)
        val today = LocalDate.now().toEpochDay()
        val day = db.healthDao().observeDay(today).first()
        val hour = java.time.LocalTime.now().hour
        if (hour in 9..20 && (day?.waterMl ?: 0) < (day?.waterGoalMl ?: 2000) / 2) {
            applicationContext.notify(
                NotificationChannels.REMINDERS, 1001,
                "Drink up", "You're behind on water today. Tap the bottle.",
                "dincharya://health/water",
            )
        }
        return Result.success()
    }
}

class DailyCheckWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val db = DincharyaDatabase.create(applicationContext)
        val today = LocalDate.now()
        val day = today.toEpochDay()
        val thirsty = db.familyDao().observePlants().first()
            .filter { day - it.lastWateredEpochDay >= it.intervalDays }
        if (thirsty.isNotEmpty()) {
            applicationContext.notify(
                NotificationChannels.REMINDERS, 1002,
                "Plants are thirsty", "${thirsty.joinToString { it.name }} need water.",
                "dincharya://family",
            )
        }
        val bills = db.moneyDao().observeBills().first()
            .filter { it.dueDayOfMonth - today.dayOfMonth in 0..it.remindDaysBefore }
        bills.forEachIndexed { i, bill ->
            applicationContext.notify(
                NotificationChannels.REMINDERS, 1010 + i,
                "Bill due soon", "${bill.name} is due on day ${bill.dueDayOfMonth}.",
                "dincharya://money",
            )
        }
        val birthdays = db.familyDao().observeBirthdays().first()
            .filter { TimeMath.daysUntilAnnual(it.month, it.day, today) in listOf(7L, 1L, 0L) }
        birthdays.forEachIndexed { i, b ->
            val days = TimeMath.daysUntilAnnual(b.month, b.day, today)
            applicationContext.notify(
                NotificationChannels.REMINDERS, 1020 + i,
                "Birthday coming up",
                if (days == 0L) "${b.name}'s birthday is today." else "${b.name}'s birthday in $days days.",
                "dincharya://family",
            )
        }
        return Result.success()
    }
}

object ReminderScheduler {
    fun scheduleAll(context: Context) {
        val wm = WorkManager.getInstance(context)
        wm.enqueueUniquePeriodicWork(
            "water-reminders", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<WaterWorker>(2, TimeUnit.HOURS).build(),
        )
        wm.enqueueUniquePeriodicWork(
            "daily-checks", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<DailyCheckWorker>(1, TimeUnit.DAYS).build(),
        )
    }

    fun cancelAll(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork("water-reminders")
        WorkManager.getInstance(context).cancelUniqueWork("daily-checks")
    }

    /** Windowed alarm (no exact-alarm permission needed) for a day block. */
    fun scheduleBlockAlarm(context: Context, blockId: String, title: String, triggerAtMillis: Long) {
        if (triggerAtMillis <= System.currentTimeMillis()) return
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("title", title)
            putExtra("body", "Starting soon")
            putExtra("channel", NotificationChannels.SCHEDULE)
            putExtra("deepLink", "dincharya://today")
            putExtra("id", blockId.hashCode())
        }
        val pending = PendingIntent.getBroadcast(
            context, blockId.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pending)
    }

    fun scheduleFocusAlarm(context: Context, endMillis: Long) {
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            putExtra("title", "Focus complete")
            putExtra("body", "A new flower grew in your garden.")
            putExtra("channel", NotificationChannels.FOCUS)
            putExtra("deepLink", "dincharya://journal")
            putExtra("id", 2001)
        }
        val pending = PendingIntent.getBroadcast(
            context, 2001, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endMillis, pending)
    }

    fun cancelFocusAlarm(context: Context) {
        val intent = Intent(context, AlarmReceiver::class.java)
        val pending = PendingIntent.getBroadcast(
            context, 2001, intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
        )
        if (pending != null) {
            context.getSystemService(AlarmManager::class.java)?.cancel(pending)
        }
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        context.notify(
            intent.getStringExtra("channel") ?: NotificationChannels.REMINDERS,
            intent.getIntExtra("id", 1),
            intent.getStringExtra("title") ?: "Dincharya",
            intent.getStringExtra("body") ?: "",
            intent.getStringExtra("deepLink") ?: "dincharya://today",
        )
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_TIMEZONE_CHANGED
        ) {
            NotificationChannels.ensureChannels(context)
            ReminderScheduler.scheduleAll(context)
        }
    }
}
