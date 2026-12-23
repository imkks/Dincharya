package com.imkks.dincharya.core.data

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.UUID

fun newId(): String = UUID.randomUUID().toString()
fun nowMillis(): Long = System.currentTimeMillis()

/**
 * Repository skeletons with real DAO wiring (Batch 0). Read-modify-write
 * mutations are serialized with a Mutex (Focus repository lesson) so rapid
 * taps/drags cannot interleave. Feature batches add domain operations here;
 * features never touch DAOs directly.
 */
class DayRepository(private val blocks: BlockDao, private val tasks: TaskDao, private val notes: DayNoteDao) {
    private val mutex = Mutex()
    fun blocksForDay(day: Long): Flow<List<BlockEntity>> = blocks.observeDay(day)
    fun tasksForDay(day: Long): Flow<List<TaskEntity>> = tasks.observeDay(day)
    fun notesForDay(day: Long): Flow<List<DayNoteEntity>> = notes.observeDay(day)
    suspend fun upsertBlock(block: BlockEntity) = mutex.withLock {
        blocks.upsert(block.copy(updatedAtMillis = nowMillis()))
    }
    suspend fun setTaskDone(id: String, done: Boolean) = mutex.withLock {
        tasks.setDone(id, done, nowMillis())
    }
}

class PlansRepository(private val goals: GoalDao, private val trips: TripDao) {
    private val mutex = Mutex()
    fun goals(): Flow<List<GoalEntity>> = goals.observeGoals()
    fun milestones(): Flow<List<MilestoneEntity>> = goals.observeMilestones()
    fun trips(): Flow<List<TripEntity>> = trips.observeTrips()
    suspend fun setMilestoneDone(id: String, done: Boolean) = mutex.withLock {
        goals.setMilestoneDone(id, done, nowMillis())
    }
}

class HealthRepository(private val health: HealthDao) {
    private val mutex = Mutex()
    fun day(day: Long): Flow<HealthDayEntity?> = health.observeDay(day)
    fun recentSleep(): Flow<List<SleepNightEntity>> = health.observeRecentSleep()
    fun habits(): Flow<List<HabitEntity>> = health.observeHabits()

    /** Add water, creating today's row if needed. Over-goal is allowed. */
    suspend fun addWater(day: Long, deltaMl: Int, waterGoalMl: Int, stepsGoal: Int, current: HealthDayEntity?) =
        mutex.withLock {
            val base = current ?: HealthDayEntity(dateEpochDay = day, waterGoalMl = waterGoalMl, stepsGoal = stepsGoal)
            health.upsertDay(
                base.copy(
                    waterMl = (base.waterMl + deltaMl).coerceAtLeast(0),
                    updatedAtMillis = nowMillis(),
                ),
            )
        }
}

class MoneyRepository(private val money: MoneyDao) {
    private val mutex = Mutex()
    fun jars(): Flow<List<JarEntity>> = money.observeJars()
    fun jarSaved(jarId: String): Flow<Long> = money.observeJarSaved(jarId)
    fun expensesForDay(day: Long): Flow<List<ExpenseEntity>> = money.observeExpensesDay(day)
    fun bills(): Flow<List<BillEntity>> = money.observeBills()
    suspend fun addToJar(jarId: String, amountPaise: Long) = mutex.withLock {
        money.insertContribution(
            JarContributionEntity(
                id = newId(), jarId = jarId, amountPaise = amountPaise,
                atMillis = nowMillis(), updatedAtMillis = nowMillis(),
            ),
        )
    }
}

class FamilyRepository(private val family: FamilyDao) {
    private val mutex = Mutex()
    fun members(): Flow<List<MemberEntity>> = family.observeMembers()
    fun chores(): Flow<List<ChoreEntity>> = family.observeChores()
    fun plants(): Flow<List<PlantEntity>> = family.observePlants()
    fun birthdays(): Flow<List<BirthdayEntity>> = family.observeBirthdays()
    suspend fun waterPlant(plant: PlantEntity, todayEpochDay: Long) = mutex.withLock {
        family.upsertPlant(plant.copy(lastWateredEpochDay = todayEpochDay, updatedAtMillis = nowMillis()))
    }
}

class LibraryRepository(private val library: LibraryDao) {
    private val mutex = Mutex()
    fun books(): Flow<List<BookEntity>> = library.observeBooks()
    fun readingRange(from: Long, to: Long): Flow<List<ReadingLogEntity>> = library.observeReadingRange(from, to)
    suspend fun logPages(book: BookEntity, day: Long, pages: Int) = mutex.withLock {
        library.upsertBook(
            book.copy(
                pagesRead = (book.pagesRead + pages).coerceAtMost(book.pages),
                updatedAtMillis = nowMillis(),
            ),
        )
        library.upsertReadingLog(
            ReadingLogEntity(dateEpochDay = day, bookId = book.id, pages = pages, updatedAtMillis = nowMillis()),
        )
    }
}

class JournalRepository(private val journal: JournalDao) {
    private val mutex = Mutex()
    fun entries(from: Long, to: Long): Flow<List<JournalEntryEntity>> = journal.observeRange(from, to)
    fun focusSessions(from: Long, to: Long): Flow<List<FocusSessionEntity>> = journal.observeFocusRange(from, to)
    suspend fun upsertEntry(entry: JournalEntryEntity) = mutex.withLock {
        journal.upsert(entry.copy(updatedAtMillis = nowMillis()))
    }
    suspend fun recordFocus(day: Long, minutes: Int, tag: String = "") = mutex.withLock {
        journal.insertFocus(
            FocusSessionEntity(
                id = newId(), dateEpochDay = day, minutes = minutes, tag = tag,
                completedAtMillis = nowMillis(), updatedAtMillis = nowMillis(),
            ),
        )
    }
}
