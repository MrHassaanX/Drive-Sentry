# DriveSentry Android Beta 0.2.0

Beta 0.2.0 uses package `com.drivesentry.beta`, Android version `0.2.0`, and version code `3`. It is signed with the same protected beta identity as Beta 0.1 so Android can update the existing installation without removing its data.

## What changed

- Document Wallet uses the native on-device OCR module to scan image attachments and PDFs for labelled issue and expiry dates. PDFs are limited to 12 pages. Android uses bundled ML Kit; iOS uses PDFKit and Vision, but iOS build and runtime are not verified. Suggestions need review before saving, and ambiguous dates remain manual.
- The beta checks the attributed ForceGT India Fuel Pumps catalogue when opened or resumed, and at most once per 24 hours. A refresh while the app is closed is not guaranteed. Outlet data can be stale or wrong; the catalogue's observation dates and source links remain visible, and prices must be confirmed at the pump.
- The app icon and in-app home brand mark use the user-provided cropped DriveSentry artwork.

The beta still has no production road-routing provider. Notifications, tap navigation, physical GPS, physical Android performance, and iOS runtime need further verification. See [Phase 8B review](PHASE_8B_ANDROID_BETA_REVIEW.md).

## Build checkpoint

The release APK was built from source commit `e2d552f7bd1b552027ec06e1d664399a44a3daf7` and signed with the existing Beta certificate (SHA-256 certificate fingerprint `aab462286723bad54aae773b882525bbb4a34e83231b071cab75c97cb68942c0`). Android `apksigner` verified it. The APK is 104,157,299 bytes with SHA-256 `3544e62b0b375d309d5c47d340b28ae5edc23fb27f72e1858120943f18f5f833`. Package `com.drivesentry.beta`, version `0.2.0` / code `3`, and ARM64/x86_64 ABIs were confirmed with Android build tools. TypeScript, ESLint, 143 tests, Expo compatibility, Android export, and the native APK build passed. Emulator installation and native PDF runtime verification, and iOS build/runtime remain outstanding.

## Install and verify

Download the signed APK from the [Beta 0.2.0 release](https://github.com/MrHassaanX/Drive-Sentry/releases/tag/v0.2.0-beta) and verify its SHA-256 using the attached `SHA256SUMS.txt`. Install over Beta 0.1 to retain its app-local records and documents. The release is a prerelease and remains subject to the limitations above.

For a local Windows build, retain the protected signing identity under the ignored `.local/signing` directory and run `pwsh -File scripts/Build-CollegeDemo.ps1 -Beta` from the repository root.
