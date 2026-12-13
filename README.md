<p align="center"><img src="assets/images/icon.png" width="96" alt="DriveSentry app icon"></p>

# DriveSentry

**Keep your vehicle records, documents, and running costs in one place.** DriveSentry is a local-first academic project for car and motorcycle owners in India. Log a refill, see when your next service is due, or find a fuel stop before a trip.

[![Android 1.0.0](https://img.shields.io/badge/Android-1.0.0-15803d)](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.0)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-111827)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.json)
[![MIT License](https://img.shields.io/badge/License-MIT-475569)](LICENSE)

## 📲 Install DriveSentry for Android

**[Download DriveSentry 1.0.0](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v1.0.0/DriveSentry-1.0.0.apk)** · [SHA256SUMS.txt](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v1.0.0/SHA256SUMS.txt) · [Release notes](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.0)

Install the APK over your existing DriveSentry Beta app to keep its records. Version 1.0.0 uses the same Android package and signing certificate. The APK supports ARM64 and x86_64 and runs without Expo Go.

## 🚗 What you can do

| Area | Features |
| --- | --- |
| **Garage & fuel log** | Manage multiple vehicles, record petrol, diesel, or CNG refills, and track spending and fuel economy across complete full-tank intervals. |
| **Service** | Track maintenance and warranties, see what is due by date or odometer, and review possible repeat repairs. |
| **Document Wallet** | Keep insurance, registration, and other documents with expiry dates. Review suggested issue and expiry dates from images or PDFs of up to 12 pages before saving. |
| **Receipt OCR & analytics** | Extract fields from receipt photos, review them before saving, and export vehicle expenses as PDF or CSV. |
| **Fuel Map & E0 Finder** | Find mapped stations by GPS, city, village, or PIN code. Compare dated fuel observations and city reference prices where available, find evidence-backed E0 listings, and open directions in an external maps app. |
| **Trip Planner** | Organize multi-stop trips, estimate fuel use and cost, and reopen saved trips offline. Road routing and route-based fuel stops depend on the build's routing provider. |

## 🧪 Release status

| Check | Result |
| --- | --- |
| Build | Signed Android APK, package and certificate verified. TypeScript, ESLint, Expo compatibility, and all 143 automated tests passed. |
| Android upgrade | The signed 1.0.0 APK updated Beta 0.2.0 in place on the Android Studio emulator. Vehicle, refill, service, warranty, and Wallet records survived. |
| Offline | Cold launch, Wallet PDF opening, and fresh PDF date scanning passed on the emulator with networking disabled. |
| Device workflows | The virtual camera returned a photo to receipt review. Both expiry notifications arrived in a clock-controlled emulator test, and tapping the document alert opened the matching record. |
| Fuel data | Mapped stations and regional fuel references depend on provider coverage. Stable Android excludes ForceGT outlet observations. Confirm availability and prices at the outlet. |
| Routing | In-app road routing stays disabled. External directions and saved-trip access remain available. |

Physical-device performance, GPS accuracy, camera quality, and iOS remain unverified. The [Phase 8C release record](docs/PHASE_8C_STABLE_RELEASE.md) lists the checks and limits. [Previous Android beta](docs/ANDROID_BETA_0_2_0.md) · [Project roadmap](docs/CURRENT_ROADMAP.md)

## 🛠️ Develop locally

DriveSentry uses **React Native, Expo SDK 58, Expo Router, TypeScript, Reanimated, and Expo SQLite**. Leaflet renders fuel maps in a WebView. The native OCR module uses ML Kit on Android and Apple Vision on iOS. iOS build and runtime verification are pending.

Garage records, documents, and saved trips live on the device. OCR runs locally. Online station, address, and routing requests can send relevant coordinates or search terms to configured providers.

With Node.js and pnpm installed:

```sh
pnpm install --frozen-lockfile
pnpm start
```

Press **a** in Expo to open Android. Use a development build for native OCR. Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before submitting changes.

## 🤝 Credits & documentation

| Contributor | Phases |
| --- | --- |
| [legend-codes](https://github.com/legend-codes) | 1–2 · Garage and fuel tracking |
| [MdUmairZ](https://github.com/MdUmairZ) | 3 · Maintenance |
| [MrHassaanX](https://github.com/MrHassaanX) | 0 · Planning, 4A–4C · Fuel Assistant, 5–8 · Ownership, OCR, trip planning, redesign, and beta work |

[Contributor guide](AGENTS.md) · [Architecture](docs/02_SYSTEM_ARCHITECTURE.md) · [Academic demo](docs/07_ACADEMIC_DEMO.md) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
