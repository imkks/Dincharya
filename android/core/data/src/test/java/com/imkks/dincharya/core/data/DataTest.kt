package com.imkks.dincharya.core.data

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.time.LocalDate

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class DataTest {
    private lateinit var db: DincharyaDatabase
    private val today: LocalDate = LocalDate.of(2026, 12, 23)

    @Before fun setUp() {
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            DincharyaDatabase::class.java,
        ).allowMainThreadQueries().build()
    }

    @After fun tearDown() = db.close()

    @Test fun seedInsertsMayaDatasetRelativeToToday() = runBlocking {
        SeedData.insertAll(db, today)
        val day = today.toEpochDay()
        val blocks = db.blockDao().observeDay(day).first()
        assertEquals(7, blocks.size)
        assertTrue(blocks.any { it.title.startsWith("Deep work") && it.mode == "FOCUS" })

        val health = db.healthDao().observeDay(day).first()
        assertEquals(750, health?.waterMl) // 3 glasses
        assertEquals(4280, health?.steps)

        val trips = db.tripDao().observeTrips().first()
        assertEquals(day + 23, trips.first().startEpochDay) // Goa

        val saved = db.moneyDao().observeJarSaved(seedId("jar-0")).first()
        assertEquals(569_000L, saved)

        val books = db.libraryDao().observeBooks().first()
        val lantern = books.first { it.title == "The Lantern Keeper" }
        assertEquals(142, lantern.pagesRead)
        assertEquals(320, lantern.pages)

        assertEquals(8, db.familyDao().observeChores().first().size)
        assertEquals(7, db.healthDao().observeRecentSleep().first().size)
    }

    @Test fun softDeleteHidesBlockAndClearWipesSeed() = runBlocking {
        SeedData.insertAll(db, today)
        val day = today.toEpochDay()
        db.blockDao().softDelete(seedId("block-0"), System.currentTimeMillis())
        assertEquals(6, db.blockDao().observeDay(day).first().size)
        SeedData.clearAll(db)
        assertEquals(0, db.blockDao().observeDay(day).first().size)
        assertEquals(0, db.goalDao().observeGoals().first().size)
    }

    @Test fun exportImportRoundTrips() = runBlocking {
        SeedData.insertAll(db, today)
        val json = ExportImport.exportJson(db)
        SeedData.clearAll(db)
        assertEquals(0, db.blockDao().observeDay(today.toEpochDay()).first().size)
        val count = ExportImport.importJson(db, json)
        assertTrue(count > 20)
        assertEquals(7, db.blockDao().observeDay(today.toEpochDay()).first().size)
        val books = db.libraryDao().observeBooks().first()
        assertTrue(books.any { it.title == "The Lantern Keeper" && it.pagesRead == 142 })
    }

    @Test fun taskDoneTogglePersists() = runBlocking {
        SeedData.insertAll(db, today)
        val day = today.toEpochDay()
        db.taskDao().setDone(seedId("task-1"), true, System.currentTimeMillis())
        val tasks = db.taskDao().observeDay(day).first()
        assertTrue(tasks.first { it.id == seedId("task-1") }.done)
    }
}
