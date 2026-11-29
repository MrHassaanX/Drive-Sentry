# DriveSentry Beta 0.1

Android package `com.drivesentry.beta` uses version 0.1.0 and version code 1. Download the signed APK from the GitHub release and check its SHA-256 against the accompanying checksum. Android may ask for permission to install from the app used to open the file. Future updates use the same application ID and signing certificate.

The beta includes the Phase 8A V2 interface, Garage, refill history and mileage, Service, the Document Wallet, warranties and repair history, ownership analytics and exports, on-device receipt OCR, Fuel Map, fuel prices, E0 Finder and Trip Planner.

The build uses the release data-source policy. The academic outlet catalogue and demonstration routing are disabled. Map coverage depends on available OpenStreetMap sources. City reference prices use the PPAC-backed feed. E0 requires qualifying outlet and composition evidence and may be empty. New road routes require an authorized routing provider.

Vehicle records and attachments remain in the beta's local Android storage. This package has its own data directory. Online searches and routing send relevant search inputs to configured providers. OCR runs on the device. Uninstalling the beta can remove its records.

Build on Windows from the committed source with `pwsh -File scripts/Build-CollegeDemo.ps1 -Beta`. Retain the protected signing identity under the ignored `.local/signing` directory for updates. The Android emulator verified standalone launch and offline ML Kit OCR. The V2 checkpoint passed 137 automated tests. Physical Android and iOS remain unverified.

[GitHub release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.1.0-beta) · [Signed APK](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.1.0-beta/DriveSentry-Beta-0.1.apk) · [SHA-256 checksums](https://github.com/MrHassaanX/Drive-Sentry/releases/download/v0.1.0-beta/SHA256SUMS.txt) · [Phase 8B verification and known issues](PHASE_8B_ANDROID_BETA_REVIEW.md)
