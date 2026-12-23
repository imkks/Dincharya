# Dincharya Android

Kotlin + Jetpack Compose app. Package `com.imkks.dincharya`, minSdk 26,
targetSdk 36, local-first (Room + DataStore, no backend), sync-ready
schema (UUID ids, `updatedAtMillis`, tombstones).

All seven tabs are implemented: Today (Canvas hero sky, day dial, drag
timeline, focus timer, close-the-day), Plans (mountain goals, flip trip
postcards), Health (water bottle, sleep arc), Money (coin jars, budget),
Family (chore wheel, plants, birthdays), Library (bookshelf, heatmap),
Journal (year-in-pixels, focus garden) — plus onboarding, settings,
JSON export/import, WorkManager reminders, Glance widgets (Today + Water),
deep links (`dincharya://…`), and a custom 7-icon pill bottom bar
(NavigationRail on wide screens).

## Modules
`app`, `core/{model,common,data,designsystem,notifications}`,
`feature/{today,plans,health,money,family,library,journal,settings}`,
`widget`.

## Build
Requires JDK 17 + Android SDK 36.

```bash
cd android
./gradlew testDebugUnitTest lintDebug assembleDebug
# debug APK: app/build/outputs/apk/debug/app-debug.apk
```

Or run the **Android Debug APK** GitHub Actions workflow
(`.github/workflows/android-debug.yml`, manual or on `android/**`
pushes/PRs) and download the `dincharya-debug-apk` artifact. CI uses a
pinned Gradle 8.11.1 via `gradle/actions/setup-gradle` and invokes
`gradle` directly, because the binary `gradle/wrapper/gradle-wrapper.jar`
is not carried by the connector snapshot push that publishes this repo —
CI must not depend on `./gradlew`.
