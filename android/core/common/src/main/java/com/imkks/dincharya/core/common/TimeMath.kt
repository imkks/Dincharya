package com.imkks.dincharya.core.common

import java.time.LocalDate
import kotlin.math.max
import kotlin.math.min

/** Pure time/date math. All times are minuteOfDay (0..1439), dates epochDay. */
object TimeMath {
    const val MINUTES_PER_DAY = 1440

    /** Snap to the nearest [step]-minute boundary (timeline drag: 15). */
    fun snap(minuteOfDay: Int, step: Int = 15): Int {
        require(step > 0)
        val snapped = ((minuteOfDay + step / 2) / step) * step
        return snapped.coerceIn(0, MINUTES_PER_DAY - step)
    }

    fun overlaps(aStart: Int, aEnd: Int, bStart: Int, bEnd: Int): Boolean =
        aStart < bEnd && bStart < aEnd

    /**
     * Move a block of [duration] to [desiredStart], resolving overlap by
     * pushing past colliding blocks. Returns the resolved start, or null if
     * it cannot fit before [dayEnd]. [others] are (start,end) pairs.
     */
    fun resolveOverlap(desiredStart: Int, duration: Int, others: List<Pair<Int, Int>>, dayEnd: Int = MINUTES_PER_DAY): Int? {
        var start = desiredStart.coerceAtLeast(0)
        val sorted = others.sortedBy { it.first }
        var moved = true
        while (moved) {
            moved = false
            for ((s, e) in sorted) {
                if (overlaps(start, start + duration, s, e)) {
                    start = e
                    moved = true
                }
            }
            if (start + duration > dayEnd) return null
        }
        return if (start + duration <= dayEnd) start else null
    }

    /** Sleep length in minutes; wake <= bed means wake is next morning. */
    fun sleepDurationMinutes(bedMinute: Int, wakeMinute: Int): Int {
        val diff = wakeMinute - bedMinute
        return if (diff > 0) diff else diff + MINUTES_PER_DAY
    }

    fun formatMinute(minuteOfDay: Int): String {
        val m = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
        return "%02d:%02d".format(m / 60, m % 60)
    }

    fun formatDuration(minutes: Int): String {
        val h = minutes / 60; val m = minutes % 60
        return when {
            h == 0 -> "${m}m"
            m == 0 -> "${h}h"
            else -> "${h}h ${m}m"
        }
    }

    /**
     * Current streak from dated logs: consecutive days ending today, or
     * ending yesterday (today not logged yet does not break the streak).
     */
    fun streak(loggedEpochDays: Collection<Long>, todayEpochDay: Long): Int {
        val days = loggedEpochDays.toSet()
        var cursor = when {
            todayEpochDay in days -> todayEpochDay
            todayEpochDay - 1 in days -> todayEpochDay - 1
            else -> return 0
        }
        var count = 0
        while (cursor in days) { count++; cursor-- }
        return count
    }

    /** Days until the next annual occurrence of month/day (0 = today). */
    fun daysUntilAnnual(month: Int, day: Int, today: LocalDate): Long {
        var next = LocalDate.of(today.year, month, min(day, LocalDate.of(today.year, month, 1).lengthOfMonth()))
        if (next.isBefore(today)) {
            next = LocalDate.of(today.year + 1, month, min(day, LocalDate.of(today.year + 1, month, 1).lengthOfMonth()))
        }
        return next.toEpochDay() - today.toEpochDay()
    }

    fun percent(part: Long, whole: Long): Int =
        if (whole <= 0) 0 else ((part * 100) / whole).toInt().coerceIn(0, 100)

    fun clampMinute(minute: Int): Int = max(0, min(MINUTES_PER_DAY - 1, minute))
}
