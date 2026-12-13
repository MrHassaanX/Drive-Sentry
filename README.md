<p align="center"><img src="assets/images/icon.png" width="96" alt="DriveSentry app icon"></p>

# DriveSentry

**Keep your vehicle records, documents, and running costs in one place.** DriveSentry is a local-first academic project for car and motorcycle owners in India. Log a refill, see when your next service is due, or find a fuel stop before a trip.

[![Android Beta 0.2.0](https://img.shields.io/badge/Android-Beta%200.2.0-15803d)](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-111827)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.json)
[![MIT License](https://img.shields.io/badge/License-MIT-475569)](LICENSE)

## 📲 Try the Android beta

**[Download the signed APK](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.2.0-beta/DriveSentry-Beta-0.2.0.apk)** · [SHA256SUMS.txt](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.2.0-beta/SHA256SUMS.txt) · [Release notes](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta)

Install the APK on Android and open **DriveSentry Beta** from the launcher. The app runs standalone. Beta 0.2.0 uses the same signing identity and package as Beta 0.1, so you can install it over the previous beta to keep your records. See the [installation and verification guide](docs/ANDROID_BETA_0_2_0.md).

> [!NOTE]
> Beta 0.2.0 adds on-device date suggestions for document images and PDFs, a daily foreground check for ForceGT fuel catalogue updates, and the new DriveSentry icon.

## 🚗 What you can do

| Area | Features |
| --- | --- |
| **Garage & fuel log** | Manage multiple vehicles, record petrol, diesel, or CNG refills, and track spending and fuel economy across complete full-tank intervals. |
| **Service** | Track maintenance and warranties, see what is due by date or odometer, and review possible repeat repairs. |
| **Document Wallet** | Keep insurance, registration, and other documents with expiry dates. Review suggested issue and expiry dates from images or PDFs of up to 12 pages before saving. |
| **Receipt OCR & analytics** | Extract fields from receipt photos, review them before saving, and export vehicle expenses as PDF or CSV. |
| **Fuel Map & E0 Finder** | Find mapped stations by GPS, city, village, or PIN code. Compare dated fuel observations and city reference prices where available, find evidence-backed E0 listings, and open directions in an external maps app. |
| **Trip Planner** | Organize multi-stop trips, estimate fuel use and cost, and reopen saved trips offline. Road routing and route-based fuel stops depend on the build's routing provider. |

## 🧪 Beta status

| Check | Status |
| --- | --- |
| Build and automated checks | The signed 0.2.0 release passed its 143-test checkpoint, TypeScript, ESLint, Expo compatibility, and Android export. |
| Android emulator | Beta 0.2.0 installed over Beta 0.1, kept existing records, opened all five tabs, read both dates from a test insurance PDF, and delivered document and warranty reminders that opened the matching records. |
| Fuel data | The beta checks ForceGT on launch or resume, at most once per 24 hours automatically while active. Coverage and observation freshness vary. City prices are regional references. Confirm outlet prices and fuel availability with the retailer. |
| Routing | The public beta keeps new road routing disabled pending an authorized provider. External station directions and access to saved trips remain available. |

**Phase 8B is complete for the Android emulator beta.** Document and warranty reminders passed end to end. The Beta 0.1 freeze did not recur in Beta 0.2.0 emulator runs. Physical-device profiling and follow-up on the earlier freeze are part of the stable release checklist. See the [verification evidence and remaining checks](docs/PHASE_8B_ANDROID_BETA_REVIEW.md) and [full roadmap](docs/CURRENT_ROADMAP.md).

**Phase 8C is in progress.** The [stable release checklist](docs/PHASE_8C_STABLE_RELEASE.md) tracks device verification, accessibility, signing and upgrades, privacy, and production routing. The Android 1.0.0 candidate uses the existing beta package and signing identity for an in-place upgrade. In-app routing stays disabled. Beta 0.2.0 is the current download until candidate verification and publication.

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
