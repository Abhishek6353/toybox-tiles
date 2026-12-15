# Browser demo analytics

The landing page sends cookie-free event counts to the Toybox Tiles Firebase project's Cloud Function. Firestore holds one aggregate document per UTC date in `toybox_web_daily`. Client access to Firestore is denied; the function uses its server identity. The landing page keeps existing local progress and sound settings separate from analytics. The event endpoint accepts only allowed names and bounded numeric counts, no identifiers, full URLs, or free text. GPC and Do Not Track skip recording. The iOS app's Firebase Analytics consent and event stream are separate.

## Event names

- Visits: `page_view` counts page loads, not unique people. `play_cta`, `nav_demo`, `how_it_works`, `support`, `privacy`, `brand_home`, `faq_open` count site controls.
- Demo funnel: `demo_start` is the first played arrow (including a blocked attempt) per page load; `demo_complete` is the Level 5 clear. `next_level` and `replay_demo` are control taps. `sound_on` and `sound_off` track the sound control.
- For levels 1 through 5, append `_l1` to `_l5` to `level_start` (first played arrow per attempt), `level_clear`, `hint` (explicit successful Hint button), `restart`, `arrow_clear`, `arrow_blocked`. Restoring an already-cleared board doesn't count as clearing it again. `app_store` and `play_store` are reserved for future live badges; the current non-clickable Coming soon badges send nothing.

## Operations

Run tests from `_firebase/functions` with `npm test`. To update the collector, use `firebase deploy --project toybox-tiles --only functions:toybox-web-counts` from the `_firebase` directory using an authorized account. Never put credentials in the repo or edit unrelated Firestore rules. Keep the current bounded batch size, daily batch ceiling, and scaling limits unless specifically revisiting abuse protection. The ceiling is not a billing cap. The database and collector are in asia-south1. The analytics test near launch contributes a small number of test events on December 15, 2026.
