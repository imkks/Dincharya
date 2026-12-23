package com.imkks.dincharya.core.common

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class TimeMathTest {
    @Test fun snapRoundsToQuarterHour() {
        assertEquals(600, TimeMath.snap(607))
        assertEquals(615, TimeMath.snap(608))
        assertEquals(0, TimeMath.snap(0))
        assertEquals(1425, TimeMath.snap(1439))
    }

    @Test fun overlapDetection() {
        assertTrue(TimeMath.overlaps(540, 600, 570, 630))
        assertFalse(TimeMath.overlaps(540, 600, 600, 660)) // touching is fine
        assertFalse(TimeMath.overlaps(540, 600, 480, 540))
    }

    @Test fun resolveOverlapPushesPastNeighbours() {
        val others = listOf(540 to 600, 600 to 660)
        assertEquals(660, TimeMath.resolveOverlap(570, 30, others))
        assertEquals(480, TimeMath.resolveOverlap(480, 30, others))
        assertNull(TimeMath.resolveOverlap(1400, 60, emptyList()))
    }

    @Test fun sleepDurationAcrossMidnight() {
        assertEquals(510, TimeMath.sleepDurationMinutes(22 * 60 + 15, 6 * 60 + 45)) // 8h30
        assertEquals(480, TimeMath.sleepDurationMinutes(23 * 60, 7 * 60))
        assertEquals(60, TimeMath.sleepDurationMinutes(60, 120))
    }

    @Test fun streakCountsAndSurvivesUnloggedToday() {
        val today = 20_000L
        assertEquals(3, TimeMath.streak(listOf(today, today - 1, today - 2), today))
        assertEquals(2, TimeMath.streak(listOf(today - 1, today - 2), today))
        assertEquals(0, TimeMath.streak(listOf(today - 2), today))
        assertEquals(1, TimeMath.streak(listOf(today, today - 5), today))
    }

    @Test fun annualCountdownWrapsYear() {
        val today = LocalDate.of(2026, 12, 23)
        assertEquals(0L, TimeMath.daysUntilAnnual(12, 23, today))
        assertEquals(11L, TimeMath.daysUntilAnnual(1, 3, today))
        assertEquals(364L, TimeMath.daysUntilAnnual(12, 22, today))
    }

    @Test fun formattingAndPercent() {
        assertEquals("06:45", TimeMath.formatMinute(405))
        assertEquals("8h 30m", TimeMath.formatDuration(510))
        assertEquals(94, TimeMath.percent(5690, 6000))
        assertEquals(0, TimeMath.percent(5, 0))
    }
}
