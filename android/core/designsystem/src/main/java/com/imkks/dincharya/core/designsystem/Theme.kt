package com.imkks.dincharya.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.imkks.dincharya.core.model.PaletteKey
import com.imkks.dincharya.core.model.ThemeMode

/** Spec tokens: warm cream light, deep navy dark, pastel tints, 20-28dp radii. */
object DincharyaTokens {
    val Cream = Color(0xFFFFF8E1)
    val CreamSurface = Color(0xFFFFFFFF)
    val Ink = Color(0xFF1E2430)
    val MutedInk = Color(0xFF6B7280)
    val Navy = Color(0xFF0E1526)
    val NavySurface = Color(0xFF1A2340)
    val NavyInk = Color(0xFFF2F0E6)
    val NavyMuted = Color(0xFF9AA3B8)
    val PrimaryGreen = Color(0xFF2E9E5B)
    val PrimaryIndigo = Color(0xFF4F46E5)
    val CardRadius = 24.dp
    val SmallRadius = 16.dp
}

data class PaletteColors(val tint: Color, val chip: Color)

fun paletteColors(key: PaletteKey, dark: Boolean): PaletteColors = when (key) {
    PaletteKey.BLUE -> if (dark) PaletteColors(Color(0xFF16324F), Color(0xFF38BDF8)) else PaletteColors(Color(0xFFDBEAFE), Color(0xFF2563EB))
    PaletteKey.GREEN -> if (dark) PaletteColors(Color(0xFF14351F), Color(0xFF4ADE80)) else PaletteColors(Color(0xFFDCFCE7), Color(0xFF16A34A))
    PaletteKey.PURPLE -> if (dark) PaletteColors(Color(0xFF2E1A4D), Color(0xFFC084FC)) else PaletteColors(Color(0xFFF3E8FF), Color(0xFF9333EA))
    PaletteKey.AMBER -> if (dark) PaletteColors(Color(0xFF3D2C0A), Color(0xFFFBBF24)) else PaletteColors(Color(0xFFFEF3C7), Color(0xFFD97706))
    PaletteKey.ROSE -> if (dark) PaletteColors(Color(0xFF3D1622), Color(0xFFFB7185)) else PaletteColors(Color(0xFFFFE4E6), Color(0xFFE11D48))
    PaletteKey.INDIGO -> if (dark) PaletteColors(Color(0xFF1E1B4B), Color(0xFF818CF8)) else PaletteColors(Color(0xFFE0E7FF), Color(0xFF4F46E5))
    PaletteKey.TEAL -> if (dark) PaletteColors(Color(0xFF0B2E2E), Color(0xFF2DD4BF)) else PaletteColors(Color(0xFFCCFBF1), Color(0xFF0D9488))
    PaletteKey.SLATE -> if (dark) PaletteColors(Color(0xFF232B3D), Color(0xFF94A3B8)) else PaletteColors(Color(0xFFE2E8F0), Color(0xFF475569))
}

val LocalDarkTheme = staticCompositionLocalOf { false }

private val LightScheme = lightColorScheme(
    primary = DincharyaTokens.PrimaryGreen,
    secondary = DincharyaTokens.PrimaryIndigo,
    background = DincharyaTokens.Cream,
    surface = DincharyaTokens.CreamSurface,
    onBackground = DincharyaTokens.Ink,
    onSurface = DincharyaTokens.Ink,
    onSurfaceVariant = DincharyaTokens.MutedInk,
)
private val DarkScheme = darkColorScheme(
    primary = Color(0xFF4ADE80),
    secondary = Color(0xFF818CF8),
    background = DincharyaTokens.Navy,
    surface = DincharyaTokens.NavySurface,
    onBackground = DincharyaTokens.NavyInk,
    onSurface = DincharyaTokens.NavyInk,
    onSurfaceVariant = DincharyaTokens.NavyMuted,
)

private val DincharyaShapes = Shapes(
    small = RoundedCornerShape(DincharyaTokens.SmallRadius),
    medium = RoundedCornerShape(DincharyaTokens.CardRadius),
    large = RoundedCornerShape(28.dp),
)

private val DincharyaTypography = Typography(
    displaySmall = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.ExtraBold, fontSize = 32.sp),
    headlineMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.Bold, fontSize = 24.sp),
    titleMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontWeight = FontWeight.SemiBold, fontSize = 17.sp),
    bodyMedium = TextStyle(fontFamily = FontFamily.SansSerif, fontSize = 15.sp),
    labelSmall = TextStyle(fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Medium, fontSize = 11.sp, letterSpacing = 1.2.sp),
)

/** Serif-italic accent for greetings ("Good morning, Maya."). */
val SerifItalicAccent = TextStyle(fontFamily = FontFamily.Serif, fontStyle = FontStyle.Italic, fontWeight = FontWeight.Medium)

@Composable
fun DincharyaTheme(themeMode: ThemeMode = ThemeMode.SYSTEM, content: @Composable () -> Unit) {
    val dark = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }
    CompositionLocalProvider(LocalDarkTheme provides dark) {
        MaterialTheme(
            colorScheme = if (dark) DarkScheme else LightScheme,
            shapes = DincharyaShapes,
            typography = DincharyaTypography,
            content = content,
        )
    }
}
