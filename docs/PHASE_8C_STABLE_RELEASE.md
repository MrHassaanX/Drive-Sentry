# Phase 8C stable release readiness

## Android 1.0.3 outlet accuracy patch

The [signed Android 1.0.3 release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.3) adds the [nationwide outlet location checks](FUEL_ASSISTANT_V3.md#fuel-outlet-location-checks). Its build source is `6fb7d3cfef1af4622333a03830d2f02ea30c2b39`. The 104,239,219-byte APK supports arm64-v8a and x86_64. It uses version code 7 and package `com.drivesentry.beta`. SHA-256 is `5c513dae2881f636c0c19d123268cffe3f5916c9d0e7f36cdcc244594c15901b`.

The Android API 37 emulator accepted the same-certificate upgrade over 1.0.2. The original install timestamp, active vehicle, saved odometer, visible refill records, and Document Wallet entries matched the baseline.

The signed build loaded the ForceGT catalogue generated on 14 December 2026 at 11:08 PM IST. Manual refresh advanced the on-device sync timestamp to 15 December at 2:35 PM IST. Mysuru displayed 33 outlets with reported petrol prices and 33 with reported diesel prices during the run. The supplemental OpenStreetMap lookup used saved results. Trip Planner confirmed that new in-app road routing had no configured provider.

TypeScript, ESLint, all 157 automated tests, and Android release assembly passed. The catalogue tests cover the daily manifest interval, changed shards, and revalidation of saved results. Physical hardware and iOS were outside this verification.

## Android 1.0.2 update flow

The signed APK and checksum are available from the [Android 1.0.2 stable release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.2). GitHub reported matching SHA-256 digests for both uploaded assets.

Stable Android builds starting with 1.0.2 check the project's latest public stable GitHub release. They require a newer semantic version and its uploaded, correctly named official APK before displaying the update screen. Drafts, prereleases and releases without the APK cannot block use. A confirmed newer version is cached locally. A first launch without a verified newer release can continue offline. GitHub only receives the release lookup. Android presents the installation confirmation.

Publish subsequent stable releases with a `vMAJOR.MINOR.PATCH` tag and an uploaded `DriveSentry-MAJOR.MINOR.PATCH.apk` signed by the existing public release certificate. Reuse package `com.drivesentry.beta` and increment the Android version code. Verify the APK before setting the release to Latest. Versions older than 1.0.2 need a one-time manual install of an update-enabled APK. In-app routing stays disabled.

- Build source commit `8c0999a1f5d50fd8b75f863a250583ccf99abc5f`. Android version code 6, package `com.drivesentry.beta`, arm64-v8a and x86_64. The APK is 104,231,027 bytes, with SHA-256 `968c3c7aeed10cb30793ecd36a1e7e667cf2dfbaea7714567bdedd705323d9c6`.
- Android accepted the standalone APK over 1.0.1 with the same signing certificate, preserved the original install timestamp, and displayed the existing active vehicle and saved odometer. The check used the Android API 37 phone emulator.
- TypeScript, ESLint, all 154 automated tests and Android release assembly passed. The update rules were checked against the live GitHub release payload and simulated newer versions. A mandatory prompt triggered by an actual future release remains unverified.

The signed [Android 1.0.0 stable release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.0) was published after emulator verification. The release tag points to build commit `e452c7f01a75a0fa3616a0264034904bd56515fe`. The APK is 104,206,451 bytes. Its SHA-256 is `5becf1eb5c444f871d13b9901f956450d1b6311037ec84e5962a9f8f68880a0b`.

## Android 1.0.1 stable patch

- Android 1.0.0 excluded the ForceGT catalogue because the stable profile used the generic station search. Android 1.0.1 uses the same attributed outlet catalogue and daily foreground refresh as the beta. Previously downloaded results can be read offline, and each price keeps its source observation date. Stable in-app routing stays disabled, including when an OSRM URL is present in the build environment.
- Document Wallet recognizes labelled coverage periods with ordinal dates, short years, printed times, and wrapped lines. The parser can recognize explicitly labelled expired policies. Conflicting ranges require review. A saved attachment can be rescanned from **Edit or renew** without replacing the file or overwriting existing date fields.
- The updated parser matched both printed policy dates in the supplied document using locally extracted text. Regression tests use fictional values only. The original document and its contents are outside tracked files.

- A missing catalogue shard now triggers one unconditional manifest check and a retry only when the shard set changed. The emulator went from an HTTP 404 and zero priced outlets to 58 of 119 nearby outlets with reported petrol prices for a simulated Mysuru location. The live cards showed ForceGT attribution and source observation dates. With Wi-Fi and mobile data disabled, a cold launch reopened all 58 priced outlets from saved results. Emulator networking was restored.
- The signed Android 1.0.1 APK (package com.drivesentry.beta, version code 5, ARM64 and x86_64) installed over 1.0.0 and preserved the install timestamp, existing vehicle, and Wallet record. Native OCR filled both fictional dates from a nine-page policy whose insurance schedule wrapped across lines. TypeScript, ESLint, Expo compatibility, and 148 automated tests passed. New verification is Android emulator only.
- Local APK: .expo/releases/v1.0.1/DriveSentry-1.0.1.apk. SHA-256: 332e7425cf91eb5d32c3b2811e9bb1f33806f3980bf2159d7caa9df0d136be4c. See the [Android 1.0.1 GitHub release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.1). The APK was assembled from a local snapshot. The modified runtime files were checked against the release source before tagging.

- Nationwide verification used a single live manifest with 104,886 outlet entries across 197 shards. Eight additional 5 km samples returned outlets with at least one reported price: Delhi 56, Mumbai 56, Bengaluru 63, Kolkata 112, Chennai 83, Pune 51, Guwahati 36, and Srinagar 27. These adapter checks complement the emulator run in Mysuru. The publisher catalogue and available pricing vary by place and date.

## Android 1.0.0 source checkpoint · 13 December 2026

Expo SDK 58 dependencies were aligned with the versions reported by Expo. TypeScript, ESLint, all 143 tests, and the Expo compatibility check passed after the update. The Android production JavaScript bundle exported with dotenv loading disabled and the local Geoapify key and OSRM endpoint excluded. Expo manifest introspection confirmed android:allowBackup=false. The final native build passed release lint. The verified React Native AAR came from the Maven Central mirror and matched the published SHA-512 before it was used for the build.

## Release checks

| Area | Evidence and next check |
| --- | --- |
| Android accessibility | On the signed Beta 0.2.0 emulator build, opened Home, Fuel, Service, Garage, and More at 150% font scale with the Android animator scale set to zero. The tab labels remained visible in the captures. Original emulator settings were restored. Screen-reader focus, forms, and device coverage still need validation. |
| Android device and performance | Android installed the signed 1.0.0 APK over Beta 0.2.0 while preserving its original installation timestamp. All five tabs opened. The existing vehicle, refill, completed service, warranty, and Wallet records survived. The app cold-launched offline, opened the saved PDF offline, and recognized both labelled dates from a fresh import offline. The virtual camera captured a frame and returned it to receipt review. Both document and warranty reminders delivered on the stable APK during a clock-controlled emulator test. Tapping the document notification opened the original insurance editor. The emulator clock and automatic-time setting were restored. Warranty notification tapping was verified on Beta 0.2.0 in Phase 8B. The emulator labelled the injected Mysuru GPS fix as simulated and showed 54 stations within 5 km in that run. Physical Android hardware remains untested. The Beta 0.1 freeze did not recur during the Beta 0.2.0 emulator runs. |
| iOS | The Apple Vision implementation is present. A signed build, camera/GPS, privacy behavior, and runtime verification require a macOS build environment and iOS test hardware. |
| Package and signing | The stable build uses the beta package com.drivesentry.beta, preserves the deep-link scheme, requires the existing beta signing identity, and increases the Android version code to 4. It reports version 1.0.0. APK Signature Scheme v2 and v3 verification passed. The signer SHA-256 matched Beta 0.2.0. Android ABI metadata lists arm64-v8a and x86_64. |
| Production routing and fuel data | Android 1.0.0 excluded ForceGT outlet observations. Android 1.0.1 restores the attributed catalogue nationwide. In-app road routing stays disabled for this release. Enabling it later requires an authorized HTTPS OSRM-compatible endpoint. Verify India coverage, quotas, use of route geometry with Leaflet, offline storage rights, data retention, and acceptable tile hosting before distribution. Confirm provider and source terms before changing coverage. |
| Stable APK | Published as the latest stable GitHub release after the emulator checks. Both the APK and checksum asset digests match the local files. |

Local emulator evidence is under the ignored .expo/android-verification directory under `phase8c-large-text-*.png`, `phase8c-before-upgrade.png`, and `phase8c-stable-*.png`. See the [Phase 8B test evidence](PHASE_8B_ANDROID_BETA_REVIEW.md) for the beta upgrade, reminders, and earlier performance findings.

## Privacy and local storage

- Vehicle records, fuel and maintenance history, saved trips, and Wallet attachments are stored in app-local SQLite or files. Receipt and document OCR runs on the device. Sharing a PDF or CSV sends the chosen export to the destination selected in the OS share sheet.
- Location permission is requested for foreground location use. A network lookup can send the selected coordinates or place query to the active provider. Tile servers receive requests for the area shown, and opening directions hands the selected destination or stops to the external app or website.
- The next Android build explicitly disables Android Auto Backup for app data. Device-to-device transfer behavior can still vary across manufacturers. Keep original attachments and export records before uninstall or migration. Expo manifest introspection confirmed the setting in the native configuration used for this build. [Android Auto Backup](https://developer.android.com/identity/data/autobackup)
- Provider endpoints and any client API keys in Expo public variables can be extracted from an APK. Exclude development credentials from public builds. Compare the final build configuration against [third-party notices](../THIRD_PARTY_NOTICES.md) and the [provider review](PHASE_8B_ANDROID_BETA_REVIEW.md).
