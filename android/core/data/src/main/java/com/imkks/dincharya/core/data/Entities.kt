package com.imkks.dincharya.core.data

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * Room schema v1. Sync-ready from day one (plan SS3/SS5):
 * client-generated UUID [id], [updatedAtMillis], [deleted] tombstone on
 * every table. Dates are epochDay, times minuteOfDay, money paise (Long),
 * colors palette-key strings. No FK constraints: tombstoned parents must not
 * cascade-delete children before sync exists; repositories enforce links.
 */
interface SyncFields {
    val id: String
    val updatedAtMillis: Long
    val deleted: Boolean
}

@Entity(tableName = "blocks", indices = [Index("dateEpochDay")])
data class BlockEntity(
    @PrimaryKey override val id: String,
    val dateEpochDay: Long,
    val title: String,
    val startMinute: Int,
    val endMinute: Int,
    val colorKey: String,
    val mode: String, // BlockMode name
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "block_subtasks", indices = [Index("blockId")])
data class BlockSubtaskEntity(
    @PrimaryKey override val id: String,
    val blockId: String,
    val text: String,
    val done: Boolean = false,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "tasks", indices = [Index("dateEpochDay")])
data class TaskEntity(
    @PrimaryKey override val id: String,
    val dateEpochDay: Long,
    val text: String,
    val done: Boolean = false,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "day_notes", indices = [Index("dateEpochDay")])
data class DayNoteEntity(
    @PrimaryKey override val id: String,
    val dateEpochDay: Long,
    val text: String,
    val pinned: Boolean = false,
    val createdAtMillis: Long = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "goals")
data class GoalEntity(
    @PrimaryKey override val id: String,
    val title: String,
    val category: String,
    val deadlineEpochDay: Long? = null,
    val colorKey: String,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "milestones", indices = [Index("goalId")])
data class MilestoneEntity(
    @PrimaryKey override val id: String,
    val goalId: String,
    val title: String,
    val done: Boolean = false,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "trips")
data class TripEntity(
    @PrimaryKey override val id: String,
    val destination: String,
    val startEpochDay: Long,
    val endEpochDay: Long? = null,
    val who: String = "",
    val budgetPaise: Long = 0,
    val sceneKey: String = "beach",
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "packing_items", indices = [Index("tripId")])
data class PackingItemEntity(
    @PrimaryKey override val id: String,
    val tripId: String,
    val item: String,
    val packed: Boolean = false,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "health_days")
data class HealthDayEntity(
    @PrimaryKey val dateEpochDay: Long,
    val waterMl: Int = 0,
    val waterGoalMl: Int = 2000,
    val steps: Int = 0,
    val stepsGoal: Int = 8000,
    val updatedAtMillis: Long = 0,
    val deleted: Boolean = false,
)

@Entity(tableName = "habits")
data class HabitEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val iconKey: String = "check",
    val sortOrder: Int = 0,
    val archived: Boolean = false,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "habit_logs", primaryKeys = ["habitId", "dateEpochDay"], indices = [Index("dateEpochDay")])
data class HabitLogEntity(
    val habitId: String,
    val dateEpochDay: Long,
    val done: Boolean = true,
    val updatedAtMillis: Long = 0,
    val deleted: Boolean = false,
)

@Entity(tableName = "sleep_nights")
data class SleepNightEntity(
    @PrimaryKey val dateEpochDay: Long, // morning wake date
    val bedMinute: Int,
    val wakeMinute: Int,
    val durationMinutes: Int,
    val source: String = "MANUAL", // SleepSource name
    val updatedAtMillis: Long = 0,
    val deleted: Boolean = false,
)

@Entity(tableName = "jars")
data class JarEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val targetPaise: Long,
    val monthlyPaise: Long = 0,
    val dueEpochDay: Long? = null,
    val colorKey: String,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields
// Saved total is derived from jar_contributions (ledger), never stored.

@Entity(tableName = "jar_contributions", indices = [Index("jarId")])
data class JarContributionEntity(
    @PrimaryKey override val id: String,
    val jarId: String,
    val amountPaise: Long,
    val atMillis: Long,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "expenses", indices = [Index("dateEpochDay"), Index(value = ["dateEpochDay", "category"])])
data class ExpenseEntity(
    @PrimaryKey override val id: String,
    val dateEpochDay: Long,
    val amountPaise: Long,
    val category: String,
    val note: String = "",
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "bills")
data class BillEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val amountPaise: Long,
    val dueDayOfMonth: Int,
    val category: String,
    val remindDaysBefore: Int = 2,
    val lastPaidYearMonth: String = "", // "2026-12"
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "members")
data class MemberEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val colorKey: String,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "chores")
data class ChoreEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val colorKey: String,
    val sortOrder: Int = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "chore_assignments", indices = [Index("dateEpochDay"), Index("memberId")])
data class ChoreAssignmentEntity(
    @PrimaryKey override val id: String,
    val choreId: String,
    val memberId: String,
    val dateEpochDay: Long,
    val done: Boolean = false,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "plants")
data class PlantEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val species: String,
    val intervalDays: Int,
    val lastWateredEpochDay: Long,
    val potColorKey: String,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "birthdays")
data class BirthdayEntity(
    @PrimaryKey override val id: String,
    val name: String,
    val month: Int,
    val day: Int,
    val birthYear: Int? = null,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "books")
data class BookEntity(
    @PrimaryKey override val id: String,
    val title: String,
    val author: String,
    val pages: Int,
    val pagesRead: Int = 0,
    val status: String, // BookStatus name
    val coverColorKey: String,
    val rating: Int? = null,
    val finishedEpochDay: Long? = null,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields

@Entity(tableName = "reading_logs", primaryKeys = ["dateEpochDay", "bookId"], indices = [Index("bookId")])
data class ReadingLogEntity(
    val dateEpochDay: Long,
    val bookId: String,
    val pages: Int,
    val updatedAtMillis: Long = 0,
    val deleted: Boolean = false,
)

@Entity(tableName = "journal_entries")
data class JournalEntryEntity(
    @PrimaryKey val dateEpochDay: Long,
    val mood: Int, // 1..5
    val gratitude: String = "",
    val text: String = "",
    val updatedAtMillis: Long = 0,
    val deleted: Boolean = false,
)

@Entity(tableName = "focus_sessions", indices = [Index("dateEpochDay")])
data class FocusSessionEntity(
    @PrimaryKey override val id: String,
    val dateEpochDay: Long,
    val minutes: Int,
    val tag: String = "",
    val completedAtMillis: Long = 0,
    override val updatedAtMillis: Long = 0,
    override val deleted: Boolean = false,
) : SyncFields
