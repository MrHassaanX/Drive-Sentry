<p align="center"><img src="assets/images/icon.png" width="88" alt="DriveSentry app icon"></p>

# DriveSentry

**A local-first vehicle companion for car and motorcycle owners in India.** DriveSentry is an academic project that brings refill history, running costs, maintenance, documents, and fuel-stop planning into one garage.

[![Android prerelease](https://img.shields.io/badge/Android-Beta%200.2.0-15803d)](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-111827)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.json)
[![MIT License](https://img.shields.io/badge/License-MIT-475569)](LICENSE)

## 📲 Android Beta 0.2.0

> [!IMPORTANT]
> **Beta 0.2.0 is published as the prerelease `v0.2.0-beta`.** It adds on-device PDF date scanning, a foreground daily ForceGT catalogue check, and the updated DriveSentry icon. Phase 8B optimization remains underway.

| Release detail | Value |
| --- | --- |
| Tag and version | `v0.2.0-beta` · Android version `0.2.0` · version code `3` |
| Package | `com.drivesentry.beta` |
| Artifact | Signed standalone APK · ARM64 and x86_64 · 104,157,299 bytes · SHA-256 `3544e62b0b375d309d5c47d340b28ae5edc23fb27f72e1858120943f18f5f833` |
| Verification | APK signature, package `com.drivesentry.beta`, version `0.2.0` / code `3`, and ARM64/x86_64 metadata verified. 143 automated tests, TypeScript, ESLint, Expo compatibility, and Android export passed. Emulator installation and native PDF runtime remain unverified. |

1. Download the APK and its checksum. Compare the APK's SHA-256 with the value in `SHA256SUMS.txt`. On Windows, use `Get-FileHash .\DriveSentry-Beta-0.2.0.apk -Algorithm SHA256`.
2. Open the APK on Android. If prompted, allow installation from the app that opened it, then install DriveSentry Beta.
3. Open the beta from the launcher. It runs without Metro or Expo Go. Updating Beta 0.1 keeps its package identity and app storage; the academic and OCR development installations remain separate.

[Download APK](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.2.0-beta/DriveSentry-Beta-0.2.0.apk) · [SHA256SUMS.txt](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.2.0-beta/SHA256SUMS.txt) · [GitHub release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta) · [Installation and privacy guide](docs/ANDROID_BETA_0_2_0.md)

## 🧰 Features

| Area | What you can do |
| --- | --- |
| **Garage** | Manage multiple vehicles and review vehicle-specific records, odometers, and running costs. |
| **Fuel log** | Record petrol, diesel, and CNG refills. Calculate economy from complete full-tank intervals and track spending. |
| **Service** | Log maintenance, plan services, and review date- or odometer-based due states. |
| **Fuel Map** | Find mapped stations near a location or search Indian cities, villages, and PIN codes. Use map and list views and open external directions. Coverage varies by data source. |
| **Indian Fuel Prices** | Review dated PPAC-backed city references and outlet observations where supported by the build and available data. |
| **E0 Finder** | Explore outlets with separately sourced grade-composition and outlet evidence. Confirm current grade availability at the pump. |
| **Document Wallet** | Save image or PDF documents, view expiry warnings, and configure local reminders. On-device OCR scans supported image and PDF pages, suggesting clearly labelled issue and expiry dates for review. |
| **Ownership Analytics** | Review fuel, service, and other expenses in charts and export vehicle-specific PDF or CSV reports. |
| **Receipt and service intelligence** | Import receipt images, review OCR fields before saving, reopen linked originals, track warranties, and flag possible repeat repairs. |
| **Smart Trip Planner** | Plan multi-stop trips, estimate fuel use and cost, discover corridor stations where routing is enabled, and reopen saved trips offline. |
| **V2 interface** | Use light and dark themes, service timelines, charts, and contextual sheets across Home, Fuel, Service, Garage, and More. |

## ⚠️ Public beta limits

- **Coverage.** This beta checks the ForceGT outlet catalogue on app startup/resume, at most once per day while the app is active, and retains source-reported capture dates. A check is not guaranteed while the app is closed. Data can be stale or incorrect. City reference prices remain regional references, and evidence-backed E0 results may be sparse or empty. Confirm availability and prices with the outlet.
- **Routing.** Demonstration routing is disabled in the public build. Creating new road routes requires an authorized provider. Saved-trip access and external station directions are separate workflows.
- **Responsiveness.** Android recorded an app-not-responding event during emulator verification. Root cause, physical-device performance, and animation smoothness remain open.
- **Reminders and platforms.** Notification delivery and tap navigation remain unverified in the standalone beta. Physical GPS, physical Android devices, and iOS build and runtime still need verification.
- **Document date scanning.** This beta scans image attachments and PDFs of up to 12 pages for labelled issue and expiry dates. Android native runtime remains unverified for this exact build; iOS build/runtime is unverified. Suggestions can be incomplete or wrong. Check them against the source before saving.

## 🏗️ Architecture and privacy

| Layer | Implementation |
| --- | --- |
| Interface | React Native, Expo SDK 58, Expo Router, TypeScript, and Reanimated. Routes are in [src/app](src/app), with shared UI in [src/components](src/components). |
| Domain and storage | Feature logic and repositories in [src/features](src/features), with versioned Expo SQLite migrations in [src/db](src/db). React Context and hooks connect app state to screens. |
| Maps and providers | Leaflet in React Native WebView, with source-specific adapters, attribution, observation dates, and local caches. |
| OCR | [Local Expo module](modules/drivesentry-ocr) using bundled ML Kit on Android and an Apple Vision implementation pending iOS runtime verification. |

Garage records, attachments, and saved trips stay in app-local storage. OCR runs on the device. Online lookups send relevant search or route coordinates to configured providers. Cached results may reopen offline while fresh maps and searches can require a connection. Export records you want to retain before uninstalling.

## 🛣️ Roadmap and credits

✅ marks implementation of the phase scope. Release restrictions and device verification still apply. ❌ marks open work.

| Phase | Implementation | Status | Contributor |
| --- | --- | --- | --- |
| [0 · Planning](docs/PHASE0_RECONCILIATION.md) | Requirements, architecture, data design, and reconciliation with delivered code. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [1 · Garage](docs/PHASE_1_3_AUDIT.md) | Vehicle profiles, selection, and SQLite storage. | ✅ | [legend-codes](https://github.com/legend-codes) |
| [2 · Fuel tracking](docs/PHASE_1_3_AUDIT.md) | Refill history, spending, and full-tank economy. | ✅ | [legend-codes](https://github.com/legend-codes) |
| [3 · Maintenance](docs/PHASE_1_3_AUDIT.md) | Service records, schedules, and due states. | ✅ | [MdUmairZ](https://github.com/MdUmairZ) |
| [4A · Fuel Map](docs/PHASE_4A_FUEL_STATION_DISCOVERY.md) | Nationwide exploration, nearby discovery, maps, and directions. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [4B · Indian Fuel Prices](docs/PHASE_4B_INDIAN_FUEL_PRICES.md) | Source-attributed price observations, city references, and offline cache. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [4C · E0 Finder](docs/PHASE_4C_PREMIUM_E0_FUEL_DISCOVERY.md) | Evidence-based fuel discovery with grade and outlet checks. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [5 · Ownership](docs/PHASE_5_OWNERSHIP.md) | Document Wallet, expiry settings, expenses, and PDF/CSV exports. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [6 · OCR and Service Intelligence](docs/PHASE_6_OCR_SERVICE_INTELLIGENCE.md) | Native OCR, editable receipt review, warranties, and repeat-repair rules. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [7 · Smart Trip Planner](docs/PHASE_7_SMART_TRIP_PLANNER.md) | Multi-stop routes, fuel estimates, corridor search, and offline saved trips. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [8A · V2 redesign](docs/PHASE_8A_V2.md) | Redesigned navigation, themes, charts, timelines, and forms. | ✅ | [MrHassaanX](https://github.com/MrHassaanX) |
| [8B · Testing and optimization](docs/PHASE_8B_ANDROID_BETA_REVIEW.md) | Diagnose Android ANRs, verify reminders and device behavior, and evaluate public providers. | ❌ In progress | [MrHassaanX](https://github.com/MrHassaanX) |
| [8C · Stable release](docs/CURRENT_ROADMAP.md#stable-release-gate) | Resolve release blockers and complete device, accessibility, privacy, and upgrade validation. | ❌ Pending | — |

## 🧪 Verification

| Status | Scope |
| --- | --- |
| ✅ Android standalone and signing | Signed APK installed and launched on the emulator with Metro stopped. |
| ✅ Image workflows | Offline native ML Kit recognition, gallery scanning, and virtual camera capture into receipt review. |
| ✅ Storage | Vehicle, fuel, and service records persisted. Wallet record and attachment preview reopened after a cold app restart. |
| ✅ Analytics and UI | Ownership Analytics, PDF and CSV export in development verification, and V2 light and dark theme checks. |
| ✅ Beta 0.1 emulator checkpoint | Signed standalone app launch, image workflows, persistence, and UI checks were verified as recorded above. |
| ✅ Beta 0.2 release checks | 143 automated tests, TypeScript, ESLint, Expo compatibility, Android JavaScript export, APK signature, package/version metadata, and ARM64/x86_64 metadata passed. This exact APK has not been installed; native PDF runtime remains unverified. |
| ❌ Device and UX | Android ANR diagnosis, responsiveness and animation optimization, notification delivery and tap navigation, physical Android and GPS, iOS build and runtime, and full accessibility testing. |
| ❌ Distribution readiness | Privacy and security audit, authorized nationwide outlet-price and E0 coverage, production routing, and stable release. |

[Beta 0.2.0 notes](docs/ANDROID_BETA_0_2_0.md) · [Previous Beta 0.1 notes](docs/ANDROID_BETA_0_1.md) · [V2 design verification](docs/PHASE_8A_V2.md) · [Phase 8B investigation](docs/PHASE_8B_ANDROID_BETA_REVIEW.md)

## ▶️ Local development

With Node.js, pnpm, and an Android emulator or physical device available:

```powershell
pnpm install --frozen-lockfile
pnpm start
```

Press **a** in the Expo terminal to open Android. Native OCR requires an installed development build or the standalone beta. Expo Go supports manual receipt review. Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before submitting code changes.

On Windows, `pwsh -File scripts/College-Demo.ps1 -UseWindowsLocation` uses the Windows location estimate for the academic demo. The app identifies the synced location as simulated. [Demo launcher guide](docs/FUEL_ASSISTANT_V3.md#build-and-launch)

## 📚 Documentation and license

- [Current execution roadmap](docs/CURRENT_ROADMAP.md) · [Original Phase 0 roadmap](docs/06_DEVELOPMENT_ROADMAP.md) · [Contributor rules](AGENTS.md)
- [System design](docs/02_SYSTEM_ARCHITECTURE.md) · [SQLite design](docs/04_DATABASE_DESIGN.md) · [Security and permissions](docs/05_API_AND_SECURITY.md)
- [Fuel Assistant and build profiles](docs/FUEL_ASSISTANT_V3.md) · [E0 evidence rules](docs/E0_FINDER.md) · [Academic demo](docs/07_ACADEMIC_DEMO.md)
- [MIT license](LICENSE) · [Third-party licenses and data attribution](THIRD_PARTY_NOTICES.md)
