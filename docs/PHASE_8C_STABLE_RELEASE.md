# Phase 8C stable release readiness

The latest public download is the signed [Android Beta 0.2.0 prerelease](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta). This checklist tracks the work required before promoting a stable build.

## Source checkpoint · 13 December 2026

Expo SDK 58 dependencies were aligned with the versions reported by Expo. TypeScript, ESLint, all 143 tests, and the Expo compatibility check passed after the update. The Android production JavaScript bundle exported with dotenv loading disabled and the local Geoapify key and OSRM endpoint excluded. Expo manifest introspection confirmed android:allowBackup=false. The native signing and install checks still apply to the eventual signed APK.

## Release checks

| Area | Evidence and next check |
| --- | --- |
| Android accessibility | On the signed Beta 0.2.0 emulator build, opened Home, Fuel, Service, Garage, and More at 150% font scale with the Android animator scale set to zero. The tab labels remained visible in the captures. Original emulator settings were restored. Screen-reader focus, forms, and device coverage still need validation. |
| Android device and performance | The beta upgrade preserved the emulator records. PDF OCR and document and warranty notification taps passed in Phase 8B. No physical phone was connected. Verify real GPS, physical camera, device performance, and upgrade persistence on the final signed candidate. The Beta 0.1 freeze did not recur during the Beta 0.2.0 emulator runs. |
| iOS | The Apple Vision implementation is present. A signed build, camera/GPS, privacy behavior, and runtime verification require a macOS build environment and iOS test hardware. |
| Package and signing | The stable build uses the beta package com.drivesentry.beta, preserves the deep-link scheme, requires the existing beta signing identity, and increases the Android version code to 4. It reports version 1.0.0. The in-place upgrade and certificate are verified against the signed candidate before publication. |
| Production routing and fuel data | The generic release profile keeps ForceGT outlet observations disabled. In-app road routing stays disabled for this release. Enabling it later requires an authorized HTTPS OSRM-compatible endpoint. Verify India coverage, quotas, use of route geometry with Leaflet, offline storage rights, data retention, and acceptable tile hosting before distribution. Keep existing restrictions until each source is approved. |
| Stable APK | Build and sign the approved configuration, verify its signature, version, ABIs and SHA-256, and document an upgrade and offline smoke test before publishing. |

Local emulator evidence is under the ignored .expo/android-verification directory under phase8c-large-text-*.png. See the [Phase 8B test evidence](PHASE_8B_ANDROID_BETA_REVIEW.md) for the beta upgrade, reminders, and earlier performance findings.

## Privacy and local storage

- Vehicle records, fuel and maintenance history, saved trips, and Wallet attachments are stored in app-local SQLite or files. Receipt and document OCR runs on the device. Sharing a PDF or CSV sends the chosen export to the destination selected in the OS share sheet.
- Location permission is requested for foreground location use. A network lookup can send the selected coordinates or place query to the active provider. Tile servers receive requests for the area shown, and opening directions hands the selected destination or stops to the external app or website.
- The next Android build explicitly disables Android Auto Backup for app data. Device-to-device transfer behavior can still vary across manufacturers. Keep original attachments and export records before uninstall or migration. This setting needs verification in the final signed manifest. [Android Auto Backup](https://developer.android.com/identity/data/autobackup)
- Provider endpoints and any client API keys in Expo public variables can be extracted from an APK. Exclude development credentials from public builds. Compare the final build configuration against [third-party notices](../THIRD_PARTY_NOTICES.md) and the [provider review](PHASE_8B_ANDROID_BETA_REVIEW.md).
