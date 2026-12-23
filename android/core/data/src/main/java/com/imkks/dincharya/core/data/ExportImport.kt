package com.imkks.dincharya.core.data

import androidx.room.withTransaction
import org.json.JSONArray
import org.json.JSONObject

/**
 * JSON export/import, schema v1. Mirrors the web app's entity naming
 * (blocks/tasks/goals/...) so files move between web and Android.
 * Import replaces local data after validating the envelope.
 */
object ExportImport {
    const val SCHEMA_VERSION = 1

    suspend fun exportJson(db: DincharyaDatabase): String {
        val root = JSONObject()
        root.put("app", "dincharya")
        root.put("schemaVersion", SCHEMA_VERSION)
        root.put("exportedAtMillis", System.currentTimeMillis())
        root.put("blocks", JSONArray(db.blockDao().getAllBlocks().map {
            JSONObject().put("id", it.id).put("dateEpochDay", it.dateEpochDay).put("title", it.title)
                .put("startMinute", it.startMinute).put("endMinute", it.endMinute)
                .put("colorKey", it.colorKey).put("mode", it.mode)
        }))
        root.put("tasks", JSONArray(db.taskDao().getAll().map {
            JSONObject().put("id", it.id).put("dateEpochDay", it.dateEpochDay)
                .put("text", it.text).put("done", it.done)
        }))
        root.put("goals", JSONArray(db.goalDao().getAllGoals().map {
            JSONObject().put("id", it.id).put("title", it.title).put("category", it.category)
                .put("colorKey", it.colorKey)
        }))
        root.put("milestones", JSONArray(db.goalDao().getAllMilestones().map {
            JSONObject().put("id", it.id).put("goalId", it.goalId).put("title", it.title).put("done", it.done)
        }))
        root.put("trips", JSONArray(db.tripDao().getAllTrips().map {
            JSONObject().put("id", it.id).put("destination", it.destination)
                .put("startEpochDay", it.startEpochDay).put("who", it.who)
        }))
        root.put("healthDays", JSONArray(db.healthDao().getAllDays().map {
            JSONObject().put("dateEpochDay", it.dateEpochDay).put("waterMl", it.waterMl).put("steps", it.steps)
        }))
        root.put("sleepNights", JSONArray(db.healthDao().getAllSleep().map {
            JSONObject().put("dateEpochDay", it.dateEpochDay).put("bedMinute", it.bedMinute)
                .put("wakeMinute", it.wakeMinute).put("durationMinutes", it.durationMinutes)
        }))
        root.put("jars", JSONArray(db.moneyDao().getAllJars().map {
            JSONObject().put("id", it.id).put("name", it.name).put("targetPaise", it.targetPaise)
        }))
        root.put("jarContributions", JSONArray(db.moneyDao().getAllContributions().map {
            JSONObject().put("id", it.id).put("jarId", it.jarId).put("amountPaise", it.amountPaise)
        }))
        root.put("expenses", JSONArray(db.moneyDao().getAllExpenses().map {
            JSONObject().put("id", it.id).put("dateEpochDay", it.dateEpochDay)
                .put("amountPaise", it.amountPaise).put("category", it.category)
        }))
        root.put("books", JSONArray(db.libraryDao().getAllBooks().map {
            JSONObject().put("id", it.id).put("title", it.title).put("author", it.author)
                .put("pages", it.pages).put("pagesRead", it.pagesRead).put("status", it.status)
        }))
        root.put("journalEntries", JSONArray(db.journalDao().getAllEntries().map {
            JSONObject().put("dateEpochDay", it.dateEpochDay).put("mood", it.mood)
                .put("gratitude", it.gratitude).put("text", it.text)
        }))
        root.put("focusSessions", JSONArray(db.journalDao().getAllFocus().map {
            JSONObject().put("id", it.id).put("dateEpochDay", it.dateEpochDay).put("minutes", it.minutes)
        }))
        return root.toString(2)
    }

    /** Returns number of records imported. Throws IllegalArgumentException on bad files. */
    suspend fun importJson(db: DincharyaDatabase, json: String): Int {
        val root = try {
            JSONObject(json)
        } catch (e: Exception) {
            throw IllegalArgumentException("Not a Dincharya export file")
        }
        require(root.optString("app") == "dincharya") { "Not a Dincharya export file" }
        require(root.optInt("schemaVersion", -1) == SCHEMA_VERSION) { "Unsupported export version" }
        val now = System.currentTimeMillis()
        var count = 0
        fun arr(name: String): JSONArray = root.optJSONArray(name) ?: JSONArray()
        db.withTransaction {
            SeedData.clearAll(db)
            val blocks = arr("blocks")
            db.blockDao().insertAll((0 until blocks.length()).map { i ->
                val o = blocks.getJSONObject(i); count++
                BlockEntity(
                    o.optString("id", newId()), o.optLong("dateEpochDay"), o.optString("title"),
                    o.optInt("startMinute"), o.optInt("endMinute"),
                    o.optString("colorKey", "INDIGO"), o.optString("mode", "NORMAL"), i, now,
                )
            })
            val tasks = arr("tasks")
            db.taskDao().insertAll((0 until tasks.length()).map { i ->
                val o = tasks.getJSONObject(i); count++
                TaskEntity(o.optString("id", newId()), o.optLong("dateEpochDay"), o.optString("text"), o.optBoolean("done"), i, now)
            })
            val goals = arr("goals")
            db.goalDao().insertGoals((0 until goals.length()).map { i ->
                val o = goals.getJSONObject(i); count++
                GoalEntity(o.optString("id", newId()), o.optString("title"), o.optString("category"), null, o.optString("colorKey", "GREEN"), i, now)
            })
            val milestones = arr("milestones")
            db.goalDao().insertMilestones((0 until milestones.length()).map { i ->
                val o = milestones.getJSONObject(i); count++
                MilestoneEntity(o.optString("id", newId()), o.optString("goalId"), o.optString("title"), o.optBoolean("done"), i, now)
            })
            val trips = arr("trips")
            db.tripDao().insertTrips((0 until trips.length()).map { i ->
                val o = trips.getJSONObject(i); count++
                TripEntity(o.optString("id", newId()), o.optString("destination"), o.optLong("startEpochDay"), null, o.optString("who"), 0, "beach", now)
            })
            val health = arr("healthDays")
            db.healthDao().insertDays((0 until health.length()).map { i ->
                val o = health.getJSONObject(i); count++
                HealthDayEntity(o.optLong("dateEpochDay"), o.optInt("waterMl"), 2000, o.optInt("steps"), 8000, now)
            })
            val sleep = arr("sleepNights")
            db.healthDao().insertSleep((0 until sleep.length()).map { i ->
                val o = sleep.getJSONObject(i); count++
                SleepNightEntity(o.optLong("dateEpochDay"), o.optInt("bedMinute"), o.optInt("wakeMinute"), o.optInt("durationMinutes"), "MANUAL", now)
            })
            val jars = arr("jars")
            db.moneyDao().insertJars((0 until jars.length()).map { i ->
                val o = jars.getJSONObject(i); count++
                JarEntity(o.optString("id", newId()), o.optString("name"), o.optLong("targetPaise"), 0, null, "GREEN", now)
            })
            val contributions = arr("jarContributions")
            db.moneyDao().insertContributions((0 until contributions.length()).map { i ->
                val o = contributions.getJSONObject(i); count++
                JarContributionEntity(o.optString("id", newId()), o.optString("jarId"), o.optLong("amountPaise"), now, now)
            })
            val expenses = arr("expenses")
            db.moneyDao().insertExpenses((0 until expenses.length()).map { i ->
                val o = expenses.getJSONObject(i); count++
                ExpenseEntity(o.optString("id", newId()), o.optLong("dateEpochDay"), o.optLong("amountPaise"), o.optString("category"), "", now)
            })
            val books = arr("books")
            db.libraryDao().insertBooks((0 until books.length()).map { i ->
                val o = books.getJSONObject(i); count++
                BookEntity(
                    o.optString("id", newId()), o.optString("title"), o.optString("author"),
                    o.optInt("pages"), o.optInt("pagesRead"), o.optString("status", "TO_READ"),
                    "PURPLE", null, null, now,
                )
            })
            val journal = arr("journalEntries")
            db.journalDao().insertEntries((0 until journal.length()).map { i ->
                val o = journal.getJSONObject(i); count++
                JournalEntryEntity(o.optLong("dateEpochDay"), o.optInt("mood", 3), o.optString("gratitude"), o.optString("text"), now)
            })
            val focus = arr("focusSessions")
            db.journalDao().insertFocusSessions((0 until focus.length()).map { i ->
                val o = focus.getJSONObject(i); count++
                FocusSessionEntity(o.optString("id", newId()), o.optLong("dateEpochDay"), o.optInt("minutes"), "", now, now)
            })
        }
        return count
    }
}
