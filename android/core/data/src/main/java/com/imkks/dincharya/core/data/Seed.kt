package com.imkks.dincharya.core.data

import androidx.room.withTransaction
import com.imkks.dincharya.core.common.TimeMath
import com.imkks.dincharya.core.model.Dincharya
import kotlinx.coroutines.flow.first
import java.time.LocalDate
import java.util.UUID

/** Deterministic seed ids so export/import round-trips and tests are stable. */
fun seedId(key: String): String = UUID.nameUUIDFromBytes("dincharya-seed-$key".toByteArray()).toString()

/**
 * Maya demo dataset, generated relative to install date (Goa always +23d,
 * water 3/8 glasses, steps 4,280, Lantern Keeper p.142/320) mirroring web.
 * Money values mirror web numbers in paise (Rs 5,690 of Rs 6,000 jar).
 */
object SeedData {
    suspend fun insertAll(db: DincharyaDatabase, today: LocalDate = LocalDate.now()) {
        val day = today.toEpochDay()
        val now = System.currentTimeMillis()
        fun block(i: Int, title: String, start: Int, end: Int, color: String, mode: String = "NORMAL") =
            BlockEntity(seedId("block-$i"), day, title, start, end, color, mode, i, now)
        db.blockDao().insertAll(
            listOf(
                block(0, "Morning walk", 7 * 60, 7 * 60 + 45, "GREEN"),
                block(1, "Deep work: pitch deck", 9 * 60, 11 * 60, "INDIGO", "FOCUS"),
                block(2, "Design review", 11 * 60 + 30, 12 * 60 + 30, "PURPLE"),
                block(3, "Lunch with Ana", 13 * 60, 14 * 60, "AMBER"),
                block(4, "Gym: upper body", 17 * 60 + 30, 18 * 60 + 30, "ROSE"),
                block(5, "Reading", 21 * 60, 21 * 60 + 45, "BLUE"),
                block(6, "Close the day", 22 * 60, 22 * 60 + 30, "TEAL"),
            ),
        )
        db.blockDao().insertSubtasks(
            listOf(
                BlockSubtaskEntity(seedId("sub-0"), seedId("block-1"), "Outline story", true, 0, now),
                BlockSubtaskEntity(seedId("sub-1"), seedId("block-1"), "Charts", false, 1, now),
                BlockSubtaskEntity(seedId("sub-2"), seedId("block-1"), "Ask slide", false, 2, now),
            ),
        )
        db.taskDao().insertAll(
            listOf(
                TaskEntity(seedId("task-0"), day, "Book Goa flights", true, 0, now),
                TaskEntity(seedId("task-1"), day, "Water Monty", false, 1, now),
                TaskEntity(seedId("task-2"), day, "Reply to Ana", false, 2, now),
                TaskEntity(seedId("task-3"), day, "Pack gym bag", false, 3, now),
            ),
        )
        db.dayNoteDao().insertAll(
            listOf(DayNoteEntity(seedId("note-0"), day, "Pitch first, everything else after.", true, now, now)),
        )
        val goals = listOf(
            GoalEntity(seedId("goal-0"), "Run a half marathon", "Health", day + 120, "GREEN", 0, now),
            GoalEntity(seedId("goal-1"), "First draft of novel", "Creative", day + 200, "PURPLE", 1, now),
            GoalEntity(seedId("goal-2"), "Goa trip fund", "Money", day + 23, "AMBER", 2, now),
        )
        db.goalDao().insertGoals(goals)
        db.goalDao().insertMilestones(
            listOf(
                MilestoneEntity(seedId("ms-0"), seedId("goal-0"), "Sign up", true, 0, now),
                MilestoneEntity(seedId("ms-1"), seedId("goal-0"), "Run 10k", true, 1, now),
                MilestoneEntity(seedId("ms-2"), seedId("goal-0"), "Long run 18k", false, 2, now),
                MilestoneEntity(seedId("ms-3"), seedId("goal-0"), "Race day", false, 3, now),
                MilestoneEntity(seedId("ms-4"), seedId("goal-1"), "Outline", true, 0, now),
                MilestoneEntity(seedId("ms-5"), seedId("goal-1"), "Chapters 1-5", false, 1, now),
            ),
        )
        db.tripDao().insertTrips(
            listOf(
                TripEntity(seedId("trip-0"), "Goa, Palolem", day + 23, day + 27, "Ana, Kiki", 4_500_000, "beach", now),
                TripEntity(seedId("trip-1"), "Udaipur, Ana's wedding", day + 50, day + 53, "Family", 6_000_000, "lake", now),
            ),
        )
        db.tripDao().insertPacking(
            listOf("Swimsuit", "Sunscreen", "Book", "Charger").mapIndexed { i, item ->
                PackingItemEntity(seedId("pack-$i"), seedId("trip-0"), item, i < 2, i, now)
            },
        )
        db.healthDao().insertDays(
            (0..6).map { back ->
                HealthDayEntity(
                    dateEpochDay = day - back,
                    waterMl = if (back == 0) 750 else 1500,
                    steps = if (back == 0) 4280 else 6000 + back * 300,
                    updatedAtMillis = now,
                )
            },
        )
        db.healthDao().insertSleep(
            (1..7).map { back ->
                val bed = 22 * 60 + 15
                val wake = 6 * 60 + 45 - back * 5
                SleepNightEntity(day - back + 1, bed, wake, TimeMath.sleepDurationMinutes(bed, wake), "MANUAL", now)
            },
        )
        val habits = listOf("Medication", "Stretch", "Meditate", "Vitamins").mapIndexed { i, name ->
            HabitEntity(seedId("habit-$i"), name, "check", i, false, now)
        }
        db.healthDao().insertHabits(habits)
        db.healthDao().insertHabitLogs(
            habits.flatMap { h -> (1..5).map { back -> HabitLogEntity(h.id, day - back, true, now) } },
        )
        db.moneyDao().insertJars(
            listOf(
                JarEntity(seedId("jar-0"), "Rainy-day fund", 600_000, 40_000, day + 30, "GREEN", now),
                JarEntity(seedId("jar-1"), "Goa trip", 4_500_000, 500_000, day + 23, "AMBER", now),
            ),
        )
        db.moneyDao().insertContributions(
            listOf(
                JarContributionEntity(seedId("jc-0"), seedId("jar-0"), 569_000, now, now),
                JarContributionEntity(seedId("jc-1"), seedId("jar-1"), 2_800_000, now, now),
            ),
        )
        db.moneyDao().insertExpenses(
            listOf(
                ExpenseEntity(seedId("exp-0"), day, 18_000, "Food", "Lunch", now),
                ExpenseEntity(seedId("exp-1"), day - 1, 64_000, "Home", "", now),
                ExpenseEntity(seedId("exp-2"), day - 2, 42_500, "Food", "", now),
            ),
        )
        db.moneyDao().insertBills(
            listOf(
                BillEntity(seedId("bill-0"), "Rent", 2_500_000, 1, "Home", 3, "", now),
                BillEntity(seedId("bill-1"), "Music", 11_900, 12, "Fun", 2, "", now),
            ),
        )
        db.familyDao().insertMembers(
            listOf(
                MemberEntity(seedId("member-0"), "Maya", "ROSE", now),
                MemberEntity(seedId("member-1"), "Ana", "TEAL", now),
                MemberEntity(seedId("member-2"), "Kiki", "AMBER", now),
            ),
        )
        db.familyDao().insertChores(
            listOf("Windows", "Fridge clear", "Sheets", "Dusting", "Car wash", "Vacuum", "Laundry", "Bathroom")
                .mapIndexed { i, name ->
                    ChoreEntity(seedId("chore-$i"), name, listOf("BLUE", "GREEN", "PURPLE", "AMBER", "ROSE", "INDIGO", "TEAL", "SLATE")[i], i, now)
                },
        )
        db.familyDao().insertPlants(
            listOf(
                PlantEntity(seedId("plant-0"), "Monty", "Monstera", 4, day - 1, "GREEN", now),
                PlantEntity(seedId("plant-1"), "Spike", "Cactus", 14, day - 6, "TEAL", now),
            ),
        )
        fun birthday(i: Int, name: String, inDays: Long): BirthdayEntity {
            val date = today.plusDays(inDays)
            return BirthdayEntity(seedId("bday-$i"), name, date.monthValue, date.dayOfMonth, null, now)
        }
        db.familyDao().insertBirthdays(listOf(birthday(0, "Ana", 11), birthday(1, "Kiki", 27), birthday(2, "Rosa", 74)))
        db.libraryDao().insertBooks(
            listOf(
                BookEntity(seedId("book-0"), "The Lantern Keeper", "Iris Vale", 320, 142, "READING", "PURPLE", null, null, now),
                BookEntity(seedId("book-1"), "The Making of Prince of Persia", "Jordan Mechner", 320, 320, "FINISHED", "BLUE", 5, day - 20, now),
                BookEntity(seedId("book-2"), "Piranesi", "Susanna Clarke", 272, 0, "TO_READ", "TEAL", null, null, now),
            ),
        )
        db.libraryDao().insertReadingLogs(
            (0..83).filter { it % 3 != 0 }.map { back ->
                ReadingLogEntity(day - back, seedId("book-0"), 10 + (back * 7) % 35, now)
            },
        )
        db.journalDao().insertEntries(
            (1..30).map { back ->
                JournalEntryEntity(day - back, 1 + (back * 3) % 5, "", "", now)
            },
        )
        db.journalDao().insertFocusSessions(
            (0..4).map { back ->
                FocusSessionEntity(seedId("focus-$back"), day - back, 25, "deep work", now - back * 86_400_000L, now)
            },
        )
    }

    suspend fun clearAll(db: DincharyaDatabase) {
        db.blockDao().clear(); db.blockDao().clearSubtasks()
        db.taskDao().clear(); db.dayNoteDao().clear()
        db.goalDao().clearGoals(); db.goalDao().clearMilestones()
        db.tripDao().clearTrips(); db.tripDao().clearPacking()
        db.healthDao().clearDays(); db.healthDao().clearSleep()
        db.healthDao().clearHabits(); db.healthDao().clearHabitLogs()
        db.moneyDao().clearJars(); db.moneyDao().clearContributions()
        db.moneyDao().clearExpenses(); db.moneyDao().clearBills()
        db.familyDao().clearMembers(); db.familyDao().clearChores()
        db.familyDao().clearAssignments(); db.familyDao().clearPlants(); db.familyDao().clearBirthdays()
        db.libraryDao().clearBooks(); db.libraryDao().clearReadingLogs()
        db.journalDao().clearEntries(); db.journalDao().clearFocus()
    }
}

class SeedManager(
    private val db: DincharyaDatabase,
    private val settings: SettingsRepository,
) {
    suspend fun ensureSeeded(today: LocalDate = LocalDate.now()) {
        if (settings.settings.first().seedVersion >= Dincharya.SEED_VERSION) return
        db.withTransaction { SeedData.insertAll(db, today) }
        settings.setSeedVersion(Dincharya.SEED_VERSION)
    }

    /** Settings "Reset demo": wipe everything and reseed relative to today. */
    suspend fun resetDemo(today: LocalDate = LocalDate.now()) {
        db.withTransaction {
            SeedData.clearAll(db)
            SeedData.insertAll(db, today)
        }
        settings.setSeedVersion(Dincharya.SEED_VERSION)
    }
}
