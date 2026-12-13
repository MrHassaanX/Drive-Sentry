<p align="center"><img src="assets/images/icon.png" width="112" alt="DriveSentry app icon"></p>

# DriveSentry

**A garage in your pocket.** DriveSentry brings fuel logs, service history, insurance documents, and trip estimates into one Android app built for vehicle owners in India. Your garage records and attachments stay on the device.

[![Android release](https://img.shields.io/badge/Android-stable-15803d)](https://github.com/MrHassaanX/Drive-Sentry/releases/latest)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-111827)](package.json)
[![MIT license](https://img.shields.io/badge/License-MIT-475569)](LICENSE)

## 📲 Get the app

**[Download DriveSentry 1.0.1 APK](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v1.0.1/DriveSentry-1.0.1.apk)** · [SHA-256 checksum](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v1.0.1/SHA256SUMS.txt) · [Release notes](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v1.0.1)

Verify the APK with the SHA-256 file. **Install the update over your existing DriveSentry app without uninstalling it.** The signed update uses the same Android package and certificate as 1.0.0 and the beta. The standalone APK supports ARM64 and x86_64 and needs no development server.

> [!NOTE]
> Android 1.0.1 restores the nationwide ForceGT catalogue and improves start and expiry date detection on insurance PDFs. The in-place Android emulator upgrade preserved the existing vehicle and Wallet records. See the [release record](docs/PHASE_8C_STABLE_RELEASE.md) for verification details.

## 🚗 What you can do

| Feature | What it does |
| --- | --- |
| **Garage and fuel log** | Track vehicles, record petrol, diesel, or CNG refills, and estimate economy from complete full-tank intervals. |
| **Service and warranties** | Log repairs, schedule service by date or odometer, and track warranty expiry and repeated repairs. |
| **Document Wallet** | Keep insurance, registration, and other records. Scan supported images or PDFs of up to 12 pages. Review suggested dates before saving. |
| **Fuel Map and prices** | Search Indian cities, villages, and PIN codes, or browse near your location. Review dated outlet observations and separate city reference prices. |
| **E0 Finder** | Browse stations with evidence for ethanol-free fuel. Call the outlet to confirm availability before travelling. |
| **Trip Planner and reports** | Estimate trip fuel costs, reopen saved itineraries offline, and export ownership records as CSV or PDF. |

## ⛽ Fuel data and routing

DriveSentry 1.0.1 checks the published ForceGT catalogue when the app opens or resumes, at most once every 24 hours automatically while active. The catalogue covers all available ForceGT geographic shards across India. Prices appear for outlets where the source reports them. Previously downloaded results can be read offline. Outlet cards keep the source and observation date so you can tell when each price was captured. Confirm current prices at the pump. [ForceGT data and provenance](https://github.com/ForceGT/india-fuel-pumps#provenance--license)

In-app road routing is disabled in stable builds. External directions and saved trips are available.

## 🛡️ Privacy and platform status

Document and receipt OCR runs on the device. Online searches may send a place name or coordinates to the selected provider. Sharing an export or opening external directions hands the selected information to the app you choose.

Android emulator verification is recorded for each tested release. Physical Android hardware and iOS remain unverified. [Verification and known limits](docs/PHASE_8C_STABLE_RELEASE.md)

## 🛠️ Develop locally

DriveSentry uses React Native, Expo SDK 58, Expo Router, TypeScript, Expo SQLite, and Leaflet. Android OCR uses ML Kit. The iOS implementation uses Apple Vision.

```sh
pnpm install --frozen-lockfile
pnpm start
```

Press **a** to launch Android. Use a development build for native OCR. Run `pnpm typecheck`, `pnpm lint`, and `pnpm test` before submitting changes.

## 🤝 Contributors and documentation

| Contributor | Work |
| --- | --- |
| [Legend-Codes](https://github.com/legend-codes) | Phases 1–2 · Garage and fuel tracking |
| [MdUmairZ](https://github.com/MdUmairZ) | Phase 3 · Maintenance |
| [MrHassaanX](https://github.com/MrHassaanX) | Planning, Phase 4 Fuel Assistant, and Phases 5–8 ownership, OCR, trip planning, redesign, and releases |

[Roadmap](docs/CURRENT_ROADMAP.md) · [Architecture](docs/02_SYSTEM_ARCHITECTURE.md) · [Contributor guide](AGENTS.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [MIT license](LICENSE)
