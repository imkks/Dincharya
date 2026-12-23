package com.imkks.dincharya.core.data

import kotlinx.coroutines.flow.Flow

// Additional operations used by feature batches. Kept separate so Batch 0
// repository skeletons stay readable; these call the same DAOs via db access
// in feature ViewModels is avoided by exposing db-backed ops object below.

class DataOps(private val db: DincharyaDatabase) {
    // Day
    suspend fun addTask(day: Long, text: String) =
        db.taskDao().upsert(TaskEntity(newId(), day, text, false, 99, nowMillis()))
    suspend fun deleteTask(id: String) = db.taskDao().softDelete(id, nowMillis())
    suspend fun deleteBlock(id: String) = db.blockDao().softDelete(id, nowMillis())
    suspend fun addNote(day: Long, text: String) =
        db.dayNoteDao().upsert(DayNoteEntity(newId(), day, text, false, nowMillis(), nowMillis()))
    fun blocksRange(from: Long, to: Long): Flow<List<BlockEntity>> = db.blockDao().observeRange(from, to)
    fun subtasks(blockId: String): Flow<List<BlockSubtaskEntity>> = db.blockDao().observeSubtasks(blockId)
    suspend fun toggleSubtask(s: BlockSubtaskEntity) =
        db.blockDao().upsertSubtask(s.copy(done = !s.done, updatedAtMillis = nowMillis()))

    // Plans
    suspend fun addGoal(title: String, category: String, colorKey: String, milestones: List<String>) {
        val goalId = newId()
        db.goalDao().upsertGoal(GoalEntity(goalId, title, category, null, colorKey, 99, nowMillis()))
        milestones.forEachIndexed { i, m ->
            db.goalDao().upsertMilestone(MilestoneEntity(newId(), goalId, m, false, i, nowMillis()))
        }
    }
    suspend fun addTrip(destination: String, startDay: Long, who: String) {
        val tripId = newId()
        db.tripDao().upsertTrip(TripEntity(tripId, destination, startDay, startDay + 3, who, 0, "beach", nowMillis()))
        listOf("Clothes", "Charger", "Documents").forEachIndexed { i, item ->
            db.tripDao().upsertPacking(PackingItemEntity(newId(), tripId, item, false, i, nowMillis()))
        }
    }
    fun packing(tripId: String): Flow<List<PackingItemEntity>> = db.tripDao().observePacking(tripId)
    suspend fun togglePacking(item: PackingItemEntity) =
        db.tripDao().upsertPacking(item.copy(packed = !item.packed, updatedAtMillis = nowMillis()))

    // Health
    suspend fun setSteps(day: Long, steps: Int, current: HealthDayEntity?, waterGoal: Int, stepsGoal: Int) {
        val base = current ?: HealthDayEntity(day, waterGoalMl = waterGoal, stepsGoal = stepsGoal)
        db.healthDao().upsertDay(base.copy(steps = steps.coerceAtLeast(0), updatedAtMillis = nowMillis()))
    }
    suspend fun saveSleep(night: SleepNightEntity) = db.healthDao().upsertSleep(night)
    fun habitLogs(from: Long, to: Long): Flow<List<HabitLogEntity>> = db.healthDao().observeHabitLogs(from, to)
    suspend fun setHabitDone(habitId: String, day: Long, done: Boolean) =
        db.healthDao().upsertHabitLog(HabitLogEntity(habitId, day, done, nowMillis(), deleted = !done))
    suspend fun addHabit(name: String) =
        db.healthDao().upsertHabit(HabitEntity(newId(), name, "check", 99, false, nowMillis()))

    // Money
    suspend fun addExpense(day: Long, amountPaise: Long, category: String, note: String = "") =
        db.moneyDao().upsertExpense(ExpenseEntity(newId(), day, amountPaise, category, note, nowMillis()))
    suspend fun deleteExpense(e: ExpenseEntity) =
        db.moneyDao().upsertExpense(e.copy(deleted = true, updatedAtMillis = nowMillis()))
    fun expensesRange(from: Long, to: Long): Flow<List<ExpenseEntity>> = db.moneyDao().observeExpensesRange(from, to)
    suspend fun addJar(name: String, targetPaise: Long, colorKey: String) =
        db.moneyDao().upsertJar(JarEntity(newId(), name, targetPaise, 0, null, colorKey, nowMillis()))
    suspend fun markBillPaid(bill: BillEntity, yearMonth: String) =
        db.moneyDao().upsertBill(bill.copy(lastPaidYearMonth = yearMonth, updatedAtMillis = nowMillis()))

    // Family
    fun assignments(): Flow<List<ChoreAssignmentEntity>> = db.familyDao().observeAssignments()
    suspend fun assignChore(choreId: String, memberId: String, day: Long) =
        db.familyDao().insertAssignment(ChoreAssignmentEntity(newId(), choreId, memberId, day, false, nowMillis()))
    suspend fun addPlant(name: String, species: String, intervalDays: Int, today: Long) =
        db.familyDao().upsertPlant(PlantEntity(newId(), name, species, intervalDays, today, "GREEN", nowMillis()))
    suspend fun addMember(name: String) =
        db.familyDao().insertMembers(listOf(MemberEntity(newId(), name, "TEAL", nowMillis())))
    suspend fun addBirthday(name: String, month: Int, day: Int) =
        db.familyDao().insertBirthdays(listOf(BirthdayEntity(newId(), name, month, day, null, nowMillis())))

    // Library
    suspend fun addBook(title: String, author: String, pages: Int) =
        db.libraryDao().upsertBook(BookEntity(newId(), title, author, pages, 0, "TO_READ", "BLUE", null, null, nowMillis()))
    suspend fun finishBook(book: BookEntity, today: Long) =
        db.libraryDao().upsertBook(
            book.copy(status = "FINISHED", pagesRead = book.pages, finishedEpochDay = today, updatedAtMillis = nowMillis()),
        )

    // Journal
    fun entry(day: Long): Flow<JournalEntryEntity?> = db.journalDao().observeDay(day)
}
