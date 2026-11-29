# DriveSentry V2 design and validation

Phase 8A uses the replacement V2 pack. The Phase 8A pilot remains part of the local history of the redesign and the screenshots from it are useful comparison material. The V2 reference archive and browser inspection renders are stored under `.local/design-references/v2`. Both overview boards, all 24 PNG and SVG screen pairs, both original vehicle illustrations, the tokens and motion notes were reviewed. The standalone browser motion study was opened and exercised.

## Design system

- Navy, graphite and frost surfaces share one semantic palette. Lime identifies primary actions in dark mode. Deep green serves that role in light mode. Teal denotes informational accents, amber draws attention to upcoming issues, and red is reserved for errors and destructive actions.
- Bundled Inter headings, compact data labels, shared safe-area gutters, and 48 dp controls establish a common visual scale. Editors use labelled inputs, native keyboards, calendars for date-only values, and a visible save action. Source-specific validation remains with existing features.
- Four primary tabs put everyday tasks first. The fifth, More, groups the existing Documents, Ownership, Warranty, Saved trips, Reports and Settings destinations. Settings keeps its original `/settings` URL and opens above the tab stack.
- Home and Garage share illustrations derived from the two original generic vehicle assets supplied in the V2 pack. Images depict vehicle types. Names, asset metadata, odometers and mileage come from SQLite and the existing calculations.
- Fuel presents its latest full-tank metric, recorded quantities, and recent refills before detailed analytics. Service puts the next schedule above a chronological timeline and uses focused sheets for records and schedules. Vehicles, documents and warranties use compact rows with a separate detail view.
- Ownership costs use a proportional category band, month-by-month columns, and a readable alternative with exact values. The selected period scopes spending totals, recent transactions and reports. The monthly chart shows recent recorded months with available data. A trend needs at least two recorded periods.
- The station and route screens retain Leaflet, provider geometry and source attribution. A station's proximity and a routed detour remain distinct. Receipt recognition shows progress only during a real native request and keeps the original image and editable review fields available.

## Motion

The native splash waits for the database-backed interface and fades into the route stack. Tab indicators, press feedback, vehicle presentation, numeric values, timelines, charts, and skeletons use Reanimated. Sheet headers support drag to dismiss, with explicit controls and hardware Back as alternatives. The map uses Leaflet's native pan and fit behavior. Reduced motion removes animated entrances, pulsing skeletons, and map movement where configured. Existing service, SQLite, and OCR operations run without artificial delays.

Design research informed the layout and hierarchy. It did not supply assets or software. [My Porsche](https://www.porsche.com/usa/my-porsche-app/) · [My BMW](https://www.bmwusa.com/my-bmw-app.html) · [Google Maps](https://support.google.com/maps/answer/144339) · [Material bottom sheets](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomSheet.md) · [Android touch targets](https://support.google.com/accessibility/android/answer/7101858)

## Preservation

SQLite stays at schema version 9. Saved-trip summaries read the existing waypoint labels and price assumptions to support the new itinerary cards. Phases 1–7 repositories, permissions, receipt recognition, notifications, attribution and release binaries continue to use the existing app infrastructure. The V2 redesign shipped in [Android Beta 0.1](ANDROID_BETA_0_1.md). The screenshots and tests below describe the development verification checkpoint.

## Fuel observations and refresh

Fuel Map, nearby Fuel Prices, E0 Finder and Trip Planner share the academic catalogue cache. Opening a screen, returning to it or resuming the app can check the upstream index. A focused screen also checks on a 15-minute interval. The manifest cache keeps HTTP validators, observes rate-limit backoff and reuses immutable shard files by their published content hash. An area or trip-corridor result is rebuilt when the list of relevant shard hashes changes. The previous complete result remains available if a refresh fails. Existing academic and release source policies continue to apply.

The catalogue generation date describes the published index. The last successful synchronization records a manifest response, including an HTTP 304 response. Each product price keeps the outlet observation date and a separate effective date when the source provides one. A listing can still provide useful location evidence after its price becomes stale. Older and stale quotes stay out of lowest-price comparisons.

The public index served 104,057 outlets and carried the timestamp 28 November 2026 at 15:46 IST. The direct check returned HTTP 200 and then HTTP 304 with the ETag. The Mysuru shard retained 24 November 2026 at 20:28 IST for IndianOil outlet 197317, Aditya Fuel Station. The observed figures were petrol ₹110.44/L, diesel ₹98.39/L and XP100 ₹167.35/L. [Published index](https://github.com/ForceGT/india-fuel-pumps/blob/main/dataset/index.json) · [Mysuru shard](https://github.com/ForceGT/india-fuel-pumps/blob/main/dataset/shards/tdn.b0e1e4bf3541d677.json) · [IndianOil outlet](https://locator.iocl.com/indianoil-aditya-fuel-station-petrol-pump-gokulam-mysore-197317/Home)

## E0 Finder

E0 Finder requires evidence for both the grade's composition and the product listing at the individual outlet. IndianOil XP100 and BPCL Speed 100 have composition support in the Ministry of Petroleum and Natural Gas's July 2026 parliamentary answer. The public E0 Finder methodology describes daily batch sourcing and acknowledges conflicting ethanol figures for HPCL Power 100. DriveSentry excludes that grade from confirmed E0 discovery while keeping ordinary stations' observed products and prices available. Neither an outlet listing nor a price observation establishes current stock. [Ministry statement](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU782_7EHBKr.pdf?source=lsapps) · [Published transcript](https://policyindex.ai/in/gazette/parliament-question-ethanol-blending-in-premium-petrol-x4k5bh) · [E0 Finder public methodology](https://e0fuel.in/about/)

## Review build

The existing Android OCR development client loads the V2 JavaScript from Metro. The signed academic app remains a separate installation. Use the Android verification images and recordings in the local `.expo/android-verification` folder to review the redesign. The `phase8-before-*` images show earlier designs and the `phase8v2-*` images show V2. Device data added for visual review is fictional and lives in the development installation.

The final regression run passed 137 automated tests. The suite covers unchanged and changed manifests, SQLite shard reuse, offline fallback, retained outlet observation dates, corridor invalidation, E0 evidence and route compatibility. It also verifies reopening a trip with its waypoint labels, mileage assumption and price after the version 9 migration. TypeScript, ESLint, Android JavaScript export and the Git diff check passed. iOS layout, full screen-reader coverage, physical GPS and notification delivery still need device verification.

### Android workflows observed

- The two synthetic development vehicles were renamed in place to Triumph Speed 400 and Hyundai Creta 1.5 Petrol. Their odometers remained at 12,000 km and 10,000 km. Two existing full-tank refills produced 15.0 km/L for the Triumph. Its saved battery service remained in the timeline at ₹1,850.
- Ownership showed ₹2,730 of recorded fuel and ₹1,850 of recorded service across two months. The total was ₹4,580 and the chart showed both recorded months.
- The Android gallery passed the fictional fuel-receipt image to the existing ML Kit module. The review UI displayed the original image and the genuinely recognized merchant, amount and quantity. The OCR test stopped at review to avoid adding a fourth expense to the chart fixture.
- The keyless academic search returned 108 stations within 5 km of Mysuru on 28 November 2026. The station map and list attributed the results to India Fuel Pumps by ForceGT and the OpenStreetMap Asia extract.
- The existing saved Mysuru–Bengaluru route showed 144.3 km, an estimated 1 h 59 min and an estimated fuel cost of ₹1,010.28 using the existing saved assumptions.
- Settings and its Appearance sheet opened from More in both themes. The document discard prompt's Keep editing action retained the exact typed draft. The signed application's Snapshot Persistence Test still showed 24,680 km after reopening the emulator.
- The Android E0 Finder displayed 1, 3 and 6 qualifying listings at 3, 5 and 10 km around Mysuru. The Aditya Fuel Station sheet showed XP100 at ₹167.35/L as a stale price from 24 November and linked separate retailer and composition evidence.
- An Android refresh with Wi‑Fi and mobile data disabled kept the 108 saved Mysuru stations. The UI showed Offline saved data and retained the earlier last successful synchronization date. Network settings were restored after the capture.
