package com.imkks.dincharya.core.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        BlockEntity::class, BlockSubtaskEntity::class, TaskEntity::class, DayNoteEntity::class,
        GoalEntity::class, MilestoneEntity::class, TripEntity::class, PackingItemEntity::class,
        HealthDayEntity::class, HabitEntity::class, HabitLogEntity::class, SleepNightEntity::class,
        JarEntity::class, JarContributionEntity::class, ExpenseEntity::class, BillEntity::class,
        MemberEntity::class, ChoreEntity::class, ChoreAssignmentEntity::class, PlantEntity::class,
        BirthdayEntity::class, BookEntity::class, ReadingLogEntity::class,
        JournalEntryEntity::class, FocusSessionEntity::class,
    ],
    version = 1,
    exportSchema = true,
)
abstract class DincharyaDatabase : RoomDatabase() {
    abstract fun blockDao(): BlockDao
    abstract fun taskDao(): TaskDao
    abstract fun dayNoteDao(): DayNoteDao
    abstract fun goalDao(): GoalDao
    abstract fun tripDao(): TripDao
    abstract fun healthDao(): HealthDao
    abstract fun moneyDao(): MoneyDao
    abstract fun familyDao(): FamilyDao
    abstract fun libraryDao(): LibraryDao
    abstract fun journalDao(): JournalDao

    companion object {
        fun create(context: Context): DincharyaDatabase =
            Room.databaseBuilder(context.applicationContext, DincharyaDatabase::class.java, "dincharya.db")
                .build()
    }
}
