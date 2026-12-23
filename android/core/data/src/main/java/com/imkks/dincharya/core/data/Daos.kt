package com.imkks.dincharya.core.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

@Dao
interface BlockDao {
    @Query("SELECT * FROM blocks WHERE dateEpochDay = :day AND deleted = 0 ORDER BY startMinute")
    fun observeDay(day: Long): Flow<List<BlockEntity>>
    @Query("SELECT * FROM blocks WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY dateEpochDay, startMinute")
    fun observeRange(from: Long, to: Long): Flow<List<BlockEntity>>
    @Query("SELECT * FROM block_subtasks WHERE blockId = :blockId AND deleted = 0 ORDER BY sortOrder")
    fun observeSubtasks(blockId: String): Flow<List<BlockSubtaskEntity>>
    @Upsert suspend fun upsert(block: BlockEntity)
    @Upsert suspend fun upsertSubtask(subtask: BlockSubtaskEntity)
    @Query("UPDATE blocks SET deleted = 1, updatedAtMillis = :now WHERE id = :id")
    suspend fun softDelete(id: String, now: Long)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertAll(blocks: List<BlockEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertSubtasks(items: List<BlockSubtaskEntity>)
    @Query("SELECT * FROM blocks WHERE deleted = 0") suspend fun getAllBlocks(): List<BlockEntity>
    @Query("SELECT * FROM block_subtasks WHERE deleted = 0") suspend fun getAllSubtasks(): List<BlockSubtaskEntity>
    @Query("DELETE FROM blocks") suspend fun clear()
    @Query("DELETE FROM block_subtasks") suspend fun clearSubtasks()
}

@Dao
interface TaskDao {
    @Query("SELECT * FROM tasks WHERE dateEpochDay = :day AND deleted = 0 ORDER BY sortOrder")
    fun observeDay(day: Long): Flow<List<TaskEntity>>
    @Upsert suspend fun upsert(task: TaskEntity)
    @Query("UPDATE tasks SET done = :done, updatedAtMillis = :now WHERE id = :id")
    suspend fun setDone(id: String, done: Boolean, now: Long)
    @Query("UPDATE tasks SET deleted = 1, updatedAtMillis = :now WHERE id = :id")
    suspend fun softDelete(id: String, now: Long)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertAll(tasks: List<TaskEntity>)
    @Query("SELECT * FROM tasks WHERE deleted = 0") suspend fun getAll(): List<TaskEntity>
    @Query("DELETE FROM tasks") suspend fun clear()
}

@Dao
interface DayNoteDao {
    @Query("SELECT * FROM day_notes WHERE dateEpochDay = :day AND deleted = 0 ORDER BY pinned DESC, createdAtMillis")
    fun observeDay(day: Long): Flow<List<DayNoteEntity>>
    @Upsert suspend fun upsert(note: DayNoteEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertAll(notes: List<DayNoteEntity>)
    @Query("SELECT * FROM day_notes WHERE deleted = 0") suspend fun getAll(): List<DayNoteEntity>
    @Query("DELETE FROM day_notes") suspend fun clear()
}

@Dao
interface GoalDao {
    @Query("SELECT * FROM goals WHERE deleted = 0 ORDER BY sortOrder")
    fun observeGoals(): Flow<List<GoalEntity>>
    @Query("SELECT * FROM milestones WHERE deleted = 0 ORDER BY goalId, sortOrder")
    fun observeMilestones(): Flow<List<MilestoneEntity>>
    @Upsert suspend fun upsertGoal(goal: GoalEntity)
    @Upsert suspend fun upsertMilestone(milestone: MilestoneEntity)
    @Query("UPDATE milestones SET done = :done, updatedAtMillis = :now WHERE id = :id")
    suspend fun setMilestoneDone(id: String, done: Boolean, now: Long)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertGoals(goals: List<GoalEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertMilestones(items: List<MilestoneEntity>)
    @Query("SELECT * FROM goals WHERE deleted = 0") suspend fun getAllGoals(): List<GoalEntity>
    @Query("SELECT * FROM milestones WHERE deleted = 0") suspend fun getAllMilestones(): List<MilestoneEntity>
    @Query("DELETE FROM goals") suspend fun clearGoals()
    @Query("DELETE FROM milestones") suspend fun clearMilestones()
}

@Dao
interface TripDao {
    @Query("SELECT * FROM trips WHERE deleted = 0 ORDER BY startEpochDay")
    fun observeTrips(): Flow<List<TripEntity>>
    @Query("SELECT * FROM packing_items WHERE tripId = :tripId AND deleted = 0 ORDER BY sortOrder")
    fun observePacking(tripId: String): Flow<List<PackingItemEntity>>
    @Upsert suspend fun upsertTrip(trip: TripEntity)
    @Upsert suspend fun upsertPacking(item: PackingItemEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertTrips(trips: List<TripEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertPacking(items: List<PackingItemEntity>)
    @Query("SELECT * FROM trips WHERE deleted = 0") suspend fun getAllTrips(): List<TripEntity>
    @Query("SELECT * FROM packing_items WHERE deleted = 0") suspend fun getAllPacking(): List<PackingItemEntity>
    @Query("DELETE FROM trips") suspend fun clearTrips()
    @Query("DELETE FROM packing_items") suspend fun clearPacking()
}

@Dao
interface HealthDao {
    @Query("SELECT * FROM health_days WHERE dateEpochDay = :day AND deleted = 0")
    fun observeDay(day: Long): Flow<HealthDayEntity?>
    @Query("SELECT * FROM health_days WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY dateEpochDay")
    fun observeRange(from: Long, to: Long): Flow<List<HealthDayEntity>>
    @Upsert suspend fun upsertDay(day: HealthDayEntity)
    @Query("SELECT * FROM sleep_nights WHERE deleted = 0 ORDER BY dateEpochDay DESC LIMIT :limit")
    fun observeRecentSleep(limit: Int = 7): Flow<List<SleepNightEntity>>
    @Upsert suspend fun upsertSleep(night: SleepNightEntity)
    @Query("SELECT * FROM habits WHERE deleted = 0 AND archived = 0 ORDER BY sortOrder")
    fun observeHabits(): Flow<List<HabitEntity>>
    @Query("SELECT * FROM habit_logs WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0")
    fun observeHabitLogs(from: Long, to: Long): Flow<List<HabitLogEntity>>
    @Upsert suspend fun upsertHabit(habit: HabitEntity)
    @Upsert suspend fun upsertHabitLog(log: HabitLogEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertDays(days: List<HealthDayEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertSleep(nights: List<SleepNightEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertHabits(habits: List<HabitEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertHabitLogs(logs: List<HabitLogEntity>)
    @Query("SELECT * FROM health_days WHERE deleted = 0") suspend fun getAllDays(): List<HealthDayEntity>
    @Query("SELECT * FROM sleep_nights WHERE deleted = 0") suspend fun getAllSleep(): List<SleepNightEntity>
    @Query("SELECT * FROM habits WHERE deleted = 0") suspend fun getAllHabits(): List<HabitEntity>
    @Query("SELECT * FROM habit_logs WHERE deleted = 0") suspend fun getAllHabitLogs(): List<HabitLogEntity>
    @Query("DELETE FROM health_days") suspend fun clearDays()
    @Query("DELETE FROM sleep_nights") suspend fun clearSleep()
    @Query("DELETE FROM habits") suspend fun clearHabits()
    @Query("DELETE FROM habit_logs") suspend fun clearHabitLogs()
}

@Dao
interface MoneyDao {
    @Query("SELECT * FROM jars WHERE deleted = 0 ORDER BY name")
    fun observeJars(): Flow<List<JarEntity>>
    @Query("SELECT COALESCE(SUM(amountPaise), 0) FROM jar_contributions WHERE jarId = :jarId AND deleted = 0")
    fun observeJarSaved(jarId: String): Flow<Long>
    @Upsert suspend fun upsertJar(jar: JarEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertContribution(c: JarContributionEntity)
    @Query("SELECT * FROM expenses WHERE dateEpochDay = :day AND deleted = 0 ORDER BY amountPaise DESC")
    fun observeExpensesDay(day: Long): Flow<List<ExpenseEntity>>
    @Query("SELECT * FROM expenses WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY dateEpochDay")
    fun observeExpensesRange(from: Long, to: Long): Flow<List<ExpenseEntity>>
    @Upsert suspend fun upsertExpense(expense: ExpenseEntity)
    @Query("SELECT * FROM bills WHERE deleted = 0 ORDER BY dueDayOfMonth")
    fun observeBills(): Flow<List<BillEntity>>
    @Upsert suspend fun upsertBill(bill: BillEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertJars(jars: List<JarEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertContributions(items: List<JarContributionEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertExpenses(items: List<ExpenseEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertBills(items: List<BillEntity>)
    @Query("SELECT * FROM jars WHERE deleted = 0") suspend fun getAllJars(): List<JarEntity>
    @Query("SELECT * FROM jar_contributions WHERE deleted = 0") suspend fun getAllContributions(): List<JarContributionEntity>
    @Query("SELECT * FROM expenses WHERE deleted = 0") suspend fun getAllExpenses(): List<ExpenseEntity>
    @Query("SELECT * FROM bills WHERE deleted = 0") suspend fun getAllBills(): List<BillEntity>
    @Query("DELETE FROM jars") suspend fun clearJars()
    @Query("DELETE FROM jar_contributions") suspend fun clearContributions()
    @Query("DELETE FROM expenses") suspend fun clearExpenses()
    @Query("DELETE FROM bills") suspend fun clearBills()
}

@Dao
interface FamilyDao {
    @Query("SELECT * FROM members WHERE deleted = 0 ORDER BY name")
    fun observeMembers(): Flow<List<MemberEntity>>
    @Query("SELECT * FROM chores WHERE deleted = 0 ORDER BY sortOrder")
    fun observeChores(): Flow<List<ChoreEntity>>
    @Query("SELECT * FROM chore_assignments WHERE deleted = 0 ORDER BY dateEpochDay DESC LIMIT :limit")
    fun observeAssignments(limit: Int = 50): Flow<List<ChoreAssignmentEntity>>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertAssignment(a: ChoreAssignmentEntity)
    @Query("SELECT * FROM plants WHERE deleted = 0 ORDER BY name")
    fun observePlants(): Flow<List<PlantEntity>>
    @Upsert suspend fun upsertPlant(plant: PlantEntity)
    @Query("SELECT * FROM birthdays WHERE deleted = 0 ORDER BY month, day")
    fun observeBirthdays(): Flow<List<BirthdayEntity>>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertMembers(items: List<MemberEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertChores(items: List<ChoreEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertPlants(items: List<PlantEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertBirthdays(items: List<BirthdayEntity>)
    @Query("SELECT * FROM members WHERE deleted = 0") suspend fun getAllMembers(): List<MemberEntity>
    @Query("SELECT * FROM chores WHERE deleted = 0") suspend fun getAllChores(): List<ChoreEntity>
    @Query("SELECT * FROM chore_assignments WHERE deleted = 0") suspend fun getAllAssignments(): List<ChoreAssignmentEntity>
    @Query("SELECT * FROM plants WHERE deleted = 0") suspend fun getAllPlants(): List<PlantEntity>
    @Query("SELECT * FROM birthdays WHERE deleted = 0") suspend fun getAllBirthdays(): List<BirthdayEntity>
    @Query("DELETE FROM members") suspend fun clearMembers()
    @Query("DELETE FROM chores") suspend fun clearChores()
    @Query("DELETE FROM chore_assignments") suspend fun clearAssignments()
    @Query("DELETE FROM plants") suspend fun clearPlants()
    @Query("DELETE FROM birthdays") suspend fun clearBirthdays()
}

@Dao
interface LibraryDao {
    @Query("SELECT * FROM books WHERE deleted = 0 ORDER BY status, title")
    fun observeBooks(): Flow<List<BookEntity>>
    @Query("SELECT * FROM reading_logs WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY dateEpochDay")
    fun observeReadingRange(from: Long, to: Long): Flow<List<ReadingLogEntity>>
    @Upsert suspend fun upsertBook(book: BookEntity)
    @Upsert suspend fun upsertReadingLog(log: ReadingLogEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertBooks(items: List<BookEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertReadingLogs(items: List<ReadingLogEntity>)
    @Query("SELECT * FROM books WHERE deleted = 0") suspend fun getAllBooks(): List<BookEntity>
    @Query("SELECT * FROM reading_logs WHERE deleted = 0") suspend fun getAllReadingLogs(): List<ReadingLogEntity>
    @Query("DELETE FROM books") suspend fun clearBooks()
    @Query("DELETE FROM reading_logs") suspend fun clearReadingLogs()
}

@Dao
interface JournalDao {
    @Query("SELECT * FROM journal_entries WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY dateEpochDay")
    fun observeRange(from: Long, to: Long): Flow<List<JournalEntryEntity>>
    @Query("SELECT * FROM journal_entries WHERE dateEpochDay = :day AND deleted = 0")
    fun observeDay(day: Long): Flow<JournalEntryEntity?>
    @Upsert suspend fun upsert(entry: JournalEntryEntity)
    @Query("SELECT * FROM focus_sessions WHERE dateEpochDay BETWEEN :from AND :to AND deleted = 0 ORDER BY completedAtMillis")
    fun observeFocusRange(from: Long, to: Long): Flow<List<FocusSessionEntity>>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertFocus(session: FocusSessionEntity)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertEntries(items: List<JournalEntryEntity>)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertFocusSessions(items: List<FocusSessionEntity>)
    @Query("SELECT * FROM journal_entries WHERE deleted = 0") suspend fun getAllEntries(): List<JournalEntryEntity>
    @Query("SELECT * FROM focus_sessions WHERE deleted = 0") suspend fun getAllFocus(): List<FocusSessionEntity>
    @Query("DELETE FROM journal_entries") suspend fun clearEntries()
    @Query("DELETE FROM focus_sessions") suspend fun clearFocus()
}
