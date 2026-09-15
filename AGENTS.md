# NEXA project guidance

## Platform and validation

- NEXA is an existing Expo SDK 57, React Native, TypeScript, Expo Router app; preserve its working behavior and uncommitted work.
- Read the exact Expo SDK 57 documentation at https://docs.expo.dev/versions/v57.0.0/ before writing app code. Use the package versions already declared in `package.json`; do not add dependencies without checking them first.
- Read complete relevant files and search all usages of affected types, helpers, storage keys, native modules, and routes before editing.
- Make the smallest safe change. Never reset, clean, delete user data, overwrite local content, or commit unless explicitly asked.
- After meaningful changes, run relevant type/lint/build checks and inspect the diff. For Android native changes, validate with Gradle/build tooling when practical. Device-only visual behavior must be confirmed by the user.

## Product and data model

- NEXA is a personal-growth operating system: consistency, scheduled habits, streaks, goals, mood, journal, growth areas, reflection, and long-term progress are primary. Do not make time tracking, focus timers, or Pomodoro central metrics.
- Habits and Goals are separate systems. Habits are user-created and support categories, emoji, date ranges, frequencies, weekday schedules, every-N-day recurrence, and completion history.
- Use one compatible scheduling model across Home, Today, Planner, and Analytics. Every-N-day recurrence must be anchored to the habit's permanent `startDate`, not to today or a planner window. Unscheduled, pre-start, and post-end dates are neutral and excluded from denominators and streak failures.
- Keep the Habit Planner's fixed selected date range and fixed habit column with horizontally scrolling dates. Do not reintroduce nested horizontal-scroll behavior or rolling date ranges.
- Preserve AsyncStorage/SecureStore keys and stored shapes. Add backward-compatible migration if a schema change is necessary. Vision images must remain app-private persistent files, never transient picker URIs.
- Mood analytics use daily averages, not timestamp-heavy charts. Preserve the existing affirmation collection unless explicitly asked to change it.

## Visual and feature boundaries

- Maintain a clean, warm, modern, data-focused UI with proper light and dark themes. Prefer line charts for primary consistency/momentum trends.
- The Vision Reel supports arbitrary image aspect ratios without distortion. Keep delete controls in Manage, not the primary reel.
- Preserve working notifications, app-lock/PIN/biometric support, data export, growth-area management, and Android shortcut/icon personalization.
- Cloud sync, account authentication, real-time updates, and AI coaching are future work unless the repository proves an implementation.

## Android native integrations and widgets

- Android is the current priority. Retain the existing `NexaShortcut` and `NexaWidgetData` bridges and their registration in `MainApplication`.
- Before widget work, inspect `NexaWidgetProvider.kt`, `NexaWidgetDataModule.kt`, `nexa_widget.xml`, `nexa_widget_info.xml`, and `src/app/index.tsx` for `NexaWidgetData`, `updateWidgetData`, `updateWidgetPhoto`, `photo_uri`, `visionImages`, and `VISION_STORAGE_KEY`.
- Reuse NEXA's existing stored data. Do not rebuild widget infrastructure or add a duplicate photo-sync connection. The widget photo is distinct from the in-app Vision Reel UI, though it may reuse a saved Vision image.
- Do not run a native rebuild for JavaScript-only changes. Native Android/Kotlin/XML/configuration changes require an appropriate build and user device verification.

## Working protocol

- Classify status honestly: verified, implemented but needing device verification, partial, placeholder, planned, or unknown.
- Work in one small, testable step. After UI/device changes, say what to reload and what should appear, then wait for the user's confirmation before proceeding.
