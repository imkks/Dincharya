package com.imkks.dincharya.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.glance.Button
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.material3.ColorProviders
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.imkks.dincharya.core.data.DincharyaDatabase
import com.imkks.dincharya.core.data.HealthRepository
import kotlinx.coroutines.flow.first
import java.time.LocalDate

private val Cream = ColorProvider(androidx.compose.ui.graphics.Color(0xFFFFF8E1))
private val Ink = ColorProvider(androidx.compose.ui.graphics.Color(0xFF1E2430))

class TodayWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val db = DincharyaDatabase.create(context)
        val today = LocalDate.now().toEpochDay()
        val health = db.healthDao().observeDay(today).first()
        val blocks = db.blockDao().observeDay(today).first()
        val nowMinute = java.time.LocalTime.now().hour * 60 + java.time.LocalTime.now().minute
        val next = blocks.firstOrNull { it.endMinute > nowMinute }
        provideContent {
            Column(
                GlanceModifier.fillMaxSize().background(Cream).padding(16.dp)
                    .clickable(actionStartActivity<android.app.Activity>()),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Dincharya", style = TextStyle(fontWeight = FontWeight.Bold, color = Ink))
                Spacer(GlanceModifier.height(6.dp))
                Text(
                    next?.let { "Next: ${it.title}" } ?: "Day complete. Close it gently.",
                    style = TextStyle(color = Ink),
                )
                Text(
                    "Water ${(health?.waterMl ?: 0) / 250} glasses · ${health?.steps ?: 0} steps",
                    style = TextStyle(color = Ink),
                )
            }
        }
    }
}

class TodayWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = TodayWidget()
}

class WaterWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val db = DincharyaDatabase.create(context)
        val today = LocalDate.now().toEpochDay()
        val health = db.healthDao().observeDay(today).first()
        provideContent {
            Column(
                GlanceModifier.fillMaxSize().background(Cream).padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    "${(health?.waterMl ?: 0) / 250} / 8 glasses",
                    style = TextStyle(fontWeight = FontWeight.Bold, color = Ink),
                )
                Spacer(GlanceModifier.height(8.dp))
                Button(text = "+ Water", onClick = actionRunCallback<AddWaterAction>())
            }
        }
    }
}

class WaterWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = WaterWidget()
}

class AddWaterAction : ActionCallback {
    override suspend fun onAction(
        context: Context,
        glanceId: GlanceId,
        parameters: ActionParameters,
    ) {
        val db = DincharyaDatabase.create(context)
        val today = LocalDate.now().toEpochDay()
        val current = db.healthDao().observeDay(today).first()
        HealthRepository(db.healthDao()).addWater(today, 250, 2000, 8000, current)
        WaterWidget().update(context, glanceId)
        val manager = androidx.glance.appwidget.GlanceAppWidgetManager(context)
        manager.getGlanceIds(TodayWidget::class.java).forEach { TodayWidget().update(context, it) }
    }
}
