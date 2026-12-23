package com.imkks.dincharya

import android.app.Application
import com.imkks.dincharya.core.data.DataOps
import com.imkks.dincharya.core.data.DayRepository
import com.imkks.dincharya.core.data.DincharyaDatabase
import com.imkks.dincharya.core.data.FamilyRepository
import com.imkks.dincharya.core.data.HealthRepository
import com.imkks.dincharya.core.data.JournalRepository
import com.imkks.dincharya.core.data.LibraryRepository
import com.imkks.dincharya.core.data.MoneyRepository
import com.imkks.dincharya.core.data.PlansRepository
import com.imkks.dincharya.core.data.SeedManager
import com.imkks.dincharya.core.data.SettingsRepository
import com.imkks.dincharya.core.notifications.NotificationChannels
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/** Manual DI container (Batch 0 decision: no Hilt until wiring hurts). */
class AppContainer(app: Application) {
    val database: DincharyaDatabase = DincharyaDatabase.create(app)
    val settingsRepository = SettingsRepository(app)
    val seedManager = SeedManager(database, settingsRepository)
    val dayRepository = DayRepository(database.blockDao(), database.taskDao(), database.dayNoteDao())
    val plansRepository = PlansRepository(database.goalDao(), database.tripDao())
    val healthRepository = HealthRepository(database.healthDao())
    val moneyRepository = MoneyRepository(database.moneyDao())
    val familyRepository = FamilyRepository(database.familyDao())
    val libraryRepository = LibraryRepository(database.libraryDao())
    val journalRepository = JournalRepository(database.journalDao())
    val dataOps = DataOps(database)
}

class DincharyaApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        NotificationChannels.ensureChannels(this)
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            container.seedManager.ensureSeeded()
        }
    }
}
