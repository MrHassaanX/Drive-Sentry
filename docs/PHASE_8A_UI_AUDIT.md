
# Phase 8A design checkpoint

This checkpoint covers the Android visual audit and the functional Home and Trip Planner pilots. The design references are the locally supplied DriveSentry UI pack. The audit used the existing OCR development APK on `Medium_Phone_API_37.0` and the existing emulator launcher.

## What the baseline showed

| Area | Observed issue | Direction |
| --- | --- | --- |
| Home | A large garage heading duplicated the vehicle card’s context. The card and Fuel Assistant pushed ownership, service and fuel insights below the first viewport. Logging and scanning a refill required changing tabs. | Put the identity and vehicle selector first. Put the four daily actions together and use compact destination rows for vehicle information. |
| Garage and vehicle details | The garage, active vehicle controls and vehicle detail actions use different layouts. Management actions compete with contextual routes. | Use the same vehicle presentation across both surfaces. Keep editing and deletion in vehicle management. |
| Fuel and receipt forms | Map and price shortcuts lead the Fuel tab. Recording a refill sits below them. The keyboard reduces the portion of the form visible at once. The capture screen gives three import actions similar prominence. | Put recording and scanning first. Separate capture from review and keep optional details out of the first stage. |
| Service and warranties | The service page mixes the invoice entry point, repeated repairs, schedules, and history. Schedule editing exposes the interval and baseline together. | Lead with due work. Separate service history, schedules, warranties and repair observations. |
| Fuel Map, prices and E0 | Map controls, location selection and filter controls use different patterns. The price screen asks for source coverage and filters before showing a price. | Keep the map in view and put optional filters in a consistent sheet. Keep price provenance close to the quote. |
| Documents | The wallet has a full-width add action above a separate search and filter card. The no-records state uses the same general message as a filtered empty result. | Use search and status filters alongside the document list. Distinguish an empty wallet from no search results. |
| Ownership Analytics | The date form precedes recorded totals. Empty spending still renders category rows, and exports require scrolling. | Lead with recorded spending and period shortcuts. Show readable trends when there are records and make export a separate action. |
| Trip Planner | A full-width Back row and the vehicle, saved trips, endpoint, and waypoint controls precede the map. Fuel assumptions, station filters and saving appear on the same long page. | Separate the itinerary, map-first route result, fuel-stop list, and trip details. Keep route source and offline state visible. |
| Shared interaction | Headers and back actions vary across screens. Many actions have the same large treatment, while small text-only actions are easier to miss. | Use a compact header, 48 dp targets, an identifiable primary action, and predictable back behavior. |

The Android walkthrough included empty fuel, service, spending and wallet states, a schedule editor, vehicle validation, document and service forms, map filters, and the refill keyboard. Full TalkBack navigation, populated edit flows for every feature, and iOS require separate coverage.

## Proposed navigation

| Tab | Primary tasks | Existing route strategy |
| --- | --- | --- |
| Home | Active vehicle, attention items and everyday actions | Keep `/` and the Home tab entry. |
| Fuel | Record or scan a refill, check history, mileage, stations and prices | Keep the Fuel tab and its existing routes. |
| Service | Due and upcoming care, history, invoices, warranties and repair observations | Keep the maintenance routes. The pilot shortens the tab label to Service. |
| Garage | Choose, add and manage vehicles | Keep vehicle routes. The pilot shortens the tab label to Garage. |
| More | Documents, ownership costs, saved trips, reminders and settings | Place grouped links here after approval and preserve the existing destination URLs. The pilot still exposes Settings as the fifth tab. |

Home and relevant feature screens retain contextual shortcuts. Future rollout should keep notification deep links pointing to their existing destinations.

The pilot uses the supplied evergreen and ivory palettes, bundled Inter headings, 20 dp screen gutters, reusable compact rows, and large hit areas. The Home vehicle graphic is a generic system symbol. Itinerary and expense values come from existing records and services. The pilot keeps the existing Leaflet renderer and uses native, dismissible sheets for optional controls. Reduced-motion mode removes pilot modal transitions.

The interaction choices draw on selected-vehicle context in the [Ford app](https://www.ford.com/technology/ford-app/), the route-first flow in [Google Maps](https://support.google.com/maps/answer/144339), spending summaries in [Monarch](https://www.monarchmoney.com/features/budgeting), and [Material bottom sheets](https://github.com/material-components/material-components-android/blob/master/docs/components/BottomSheet.md) and [Android touch-target guidance](https://support.google.com/accessibility/android/answer/7101858).

## Checkpoint scope

### Verified on Android

- Home rendered in both themes. The vehicle chooser, reminder sheet, vehicle details, fuel form and receipt capture opened from the new dashboard.
- The trip entry screen kept price assumptions, station filters and save fields out of the first step. A live Mysuru to Bengaluru route returned 144.3 km in an estimated 1 h 59 min. Entering 15 km/L and ₹105/L showed 9.62 L and an estimated ₹1,010.28.
- The route worked in map and list views. Fuel-stop search returned 400 candidates, the existing display limit. Choosing the BPCL marker and adding it to the itinerary produced a 2.7 km driving detour. The Google Maps handoff opened with the selected waypoint.
- A new QA trip saved and reopened after restarting the development app. Its map, estimate and itinerary displayed with Wi-Fi and mobile data disabled. Device network and appearance settings were restored.
- TypeScript, ESLint, all 128 automated tests and Git whitespace checks passed. The signed app still showed Snapshot Persistence Test at 24,680 km.

Screenshots are stored locally in `.expo/android-verification` with `phase8-before-` and `phase8-after-` prefixes. The signed app and both APK files were kept separate from development verification. The other screen redesigns and repository cleanup are queued after design approval.
