# fndom — Project Mindmap
> Brand: the product is **Awense** (awense.com). The repo, package name, analytics `system='fndom'` and all localStorage keys keep the `fndom` name on purpose (renaming keys would wipe saved data). Only user-facing text says Awense.
> **Look (2026-11-02, v2): warm "super-app" style replaced Blueprint/CAD** — cream/vermilion/gold palette, 16px radius, soft shadows, pill buttons, Nunito + Noto Sans SC, SVG line icons via `components/common/AppIcon.vue` (name -> path map; no emoji anywhere in UI), lantern-glow body background. Token and class names (`--color-*`, `--font-mono`, `.bp-*`) are unchanged but now mean the soft versions; `--font-mono` is a rounded sans. Phones get `BottomTabBar.vue` (fixed, 4 tabs; `--tabbar-h` var offsets main + /house height). Workbench has hero banner (daily tip), quick-entry tiles + Surprise-me. Older notes below that say "blueprint/drafting grid/mono" are historical.
> Redesign (House + Budget, blueprint style): `/` is now a workbench home (transactions, flat plan). Nav = Workbench, House, Apple Pay, Admin. Budget tables and the Log Searcher were removed 2026-12-19 (restore from git history if needed). Flat/Bus/ss-key remain routable but are out of the nav. Kingshot/Douyin do not exist in this codebase.


```
fndom (Vue 3 + TypeScript + Vite + Pinia + Element Plus)
│
├── INFRASTRUCTURE
│   ├── Framework: Vue 3 (Composition API + <script setup>)
│   ├── Build: Vite 6.1.0
│   ├── Language: TypeScript ~5.7.3 (strict)
│   ├── State: Pinia
│   ├── UI Kit: Element Plus v2.9.4
│   ├── Maps: Leaflet
│   ├── Charts: Chart.js
│   ├── Video: HLS.js
│   ├── 3D: Three.js 0.187 (house planner only; separate vendor-three chunk)
│   ├── HTTP: Axios (auto-attaches JWT from localStorage)
│   ├── Deploy: Vercel (vercel.json)
│   ├── Tests: Vitest (`npm test`, src/**/__tests__) · Playwright (`npm run test:e2e`, e2e/, own dev server on :4174;
│   │     import `test` from e2e/fixtures.ts, which blocks all non-local requests)
│   └── Path alias: @/ → src/
│
├── BOOT SEQUENCE (src/main.ts → App.vue → AppInitializer.vue)
│   ├── createApp → Pinia → Router → ElementPlus → mount
│   └── AppInitializer: verify JWT + fetch feature flags → render app
│
├── STYLING — Blueprint / CAD (redesign)
│   ├── base.css: palette (--vt-c-* → semantic --color-*, plus --color-primary/accent/danger/success,
│   │     --color-on-primary = text on primary fills (white light, dark brown dark; main.css applies it to
│   │     .bp-btn and Element Plus, never hardcode #fff on a primary background),
│   │     --font-sans IBM Plex Sans, --font-mono JetBrains Mono, --radius 2px, --grid-minor/major);
│   │     body paints an 8px/64px drafting grid. Light = drafting paper + blue ink, Dark = navy + cyan.
│   ├── main.css: .bp-label / .bp-panel (corner ticks) / .bp-dim / .bp-btn utilities; global
│   │     .room-marker + .measure-label (Three.js CSS2D elements); Element Plus overrides under
│   │     `:root, html.dark` (2px radius, no shadows, --el-bg/fill/border/text mapped to --color-*)
│   ├── typography.css: headings in mono (no longer re-imports base/main)
│   ├── Fonts: self-hosted via @fontsource (Nunito, Noto Sans SC imported in main.ts).
│   │     NO Google Fonts — privacy page promises no third-party font calls.
│   ├── Dark mode: .dark on <html>, toggled by theme store
│   ├── Breakpoints: S=425px, M=800px, L=801px+, CALENDAR=1200px+
│   └── Z-order: page content < Leaflet (≤1000) < BottomTabBar 1490 < TopNavigation 1500 <
│         FurnitureBuilder 1600 < Element Plus overlays (2000+) < ToastHost / HouseContextMenu 3000.
│         Keep app chrome below 2000; don't raise Element Plus.
│
├── TWO SITES, ONE BUILD (one repo, one Vercel project)
│   ├── constants/Site.ts: IS_WEDDING = hostname starts with `wedding.` (or `VITE_SITE=wedding` in local dev:
│   │     `VITE_SITE=wedding npx vite`; http://wedding.localhost:<port> works too). Everything else is the main site.
│   ├── wedding.awense.com ("Awense Wedding"): guestbook only. Routes `/` (GuestbookListView), the guestbook
│   │     pages (/g/:token, /guestbook/wall, /guestbook/:id, /guestbook/privacy), /profile, /privacy, /404;
│   │     /guestbook and every other path redirect to `/`. `/` MUST stay unguarded (the guards send signed-out
│   │     visitors to /?showLogin=true). Header/menu/footer: brand, language, theme, login/profile, privacy.
│   │     No tab bar (`html.site-wedding` → --tabbar-h 0), tab title set in main.ts (index.html is shared).
│   ├── awense.com: no guestbook in menus or home. Its guestbook routes remain for localhost/previews;
│   │     vercel.json `redirects` (host-matched: awense.com, www, fndom-fe.vercel.app) send /g/:token,
│   │     /guestbook and /guestbook/* to the same path on wedding.awense.com (no fragment in the
│   │     destination, so the wall's #key survives). Host match is exact: never add one that matches wedding.*.
│   └── Sign-in cookie is on .awense.com (both sites); localStorage is per address. Backend allow-lists
│         (CORS, analytics system origins) need both addresses.
│
├── ROUTER (src/router/index.ts)  — routesFor(wedding): main table or wedding table + shared routes
│   │
│   ├── PUBLIC (no auth)
│   │   ├── /                      home → dashboard/DashboardView — the Awense workbench. PUBLIC, no
│   │   │     guard: signed-out visitors see the same grid and each card shows a SignInPrompt.
│   │   │     (LandingHomeView.vue is kept on disk but no longer routed; landingGuard in
│   │   │     useRouteGuards is now unused.) /dashboard is a redirect to '/'. useNav
│   │   │     redirectToDashboard + PageBackButton default now go to '/'.
│   │   ├── /house                 house → house/HousePlannerView — 3D HDB floor plan +
│   │   │     furniture planner. PUBLIC (no guard; layout is localStorage-only).
│   │   │     meta: { fullbleed: true, hideFooter: true } — App.vue reads route.meta.fullbleed
│   │   │     (edge-to-edge, overflow hidden) and route.meta.hideFooter. Lazy chunk; three.js
│   │   │     is its own manualChunk (vendor-three).
│   │   ├── /camera                camera → camera/CameraDashboardView — live previews + remote start/stop for
│   │     phones running the fndom-react-native recorder app. AUTH REQUIRED (authGuard). "Add phone" claims the
│   │     6-digit code shown on the phone (ApiRoute.CAMERA.CLAIM, rate-limited server-side), grid of
│   │     CameraDeviceTile (2 per row, 1 on phones): canvas preview (createImageBitmap, newest-frame-wins),
│   │     online/REC/elapsed/battery/free space/heat/preview fps/dropped frames, quality select, start/stop,
│   │     remove (el-popconfirm); Start all / Stop all + start offset from phone acks; stale overlay after 3 s
│   │     without a frame. Nav: TopNavigation + MobileNavigation (signed in only). Protocol:
│   │     qindom/docs/camera-protocol.md (master copy).
│   ├── /g/:token              guestbook-guest → guestbook/GuestView — PUBLIC, meta.bare. Wedding guest's phone,
│   │     made for children and grandparents: one question a screen, large type (guest.css), and every step fits
│   │     common phones without scrolling. The step is in the hash, so the phone's Back button goes back one:
│   │     '' CharacterPicker (six ready-made people) → #name NameForm → joined → #wish WishForm (a ready-made wish is
│   │     already chosen; own words 100 / secret note 500, 3 sends) → '' PhoneController (hold-to-walk, say hi,
│   │     "Show my wish" with the wall's cooldown mirrored in the store). #look LookEditor (parts, colours, on-device
│   │     selfie colours) before or after joining. GuestScene, on every step, is the garden with the guest's own
│   │     character, who asks the questions and says what went wrong. One QR per guestbook; no table seats.
│   │     Taps are ignored for 400ms after a step changes (double taps). With no saved language the page follows
│   │     a Chinese phone (src/i18n.ts). While a moment plays on the wall, a line over the title says so
│   │     (store.moment, from the socket's `cue`, which arrives only if a wall got it), so the controls never move.
│   ├── /guestbook/wall#<key>  guestbook-wall → guestbook/WallView — PUBLIC, meta.bare. LED screen canvas
│   │     world; `?demo[&tables=n&guests=n]` rehearses with fake guests (`&show` plays the whole day, `&show=cake`
│   │     one moment). Toolbar + keys 1–9 (moments), 0/L evening, P all, S/Esc stop: local to that screen.
│   │     Contract: qindom/docs/guestbook-protocol.md.
│   ├── /guestbook             guestbook-list → guestbook/GuestbookListView — own guestbooks + create (cap 5).
│   │     Main table: authGuard, no nav entry. Wedding table: it is the public `/`; signed out it shows the intro
│   │     + SignInPrompt (no popup), loads once signed in and clears on sign-out; no back button there.
│   ├── /guestbook/:id         guestbook-manage → guestbook/GuestbookManageView — owner only (others get
│   │     "not found"): SessionControls (open/pause), MomentsPanel (send a wedding moment to every open wall,
│   │     POST /guestbook/admin/events/:id/cue), ModerationList (incl. secret notes, CSV;
│   │     re-reads every 10s unless the tab is hidden or a confirm is open; a 401 clears the page), SessionSettings (title, tables),
│   │     SessionLinks (guest QR + link and wall link, each in a Collapsible; Print of the one QR stays
│   │     outside, `qrcode`), delete.
│   │     meta.bare: App.vue renders only the page + ToastHost, AppInitializer skips the session check
│   │     (composables/useBareRoute). Join token is redacted from analytics (utilities/guestbook/redact).
│     Bare pages send no analytics (the venue shares one IP limit). /guestbook/privacy is the
│     policy without chrome, for guests.
│   ├── /privacy               privacy → PrivacyPolicyView — PUBLIC static privacy policy (IP/analytics,
│   │     email verification, cookies, third parties). Copy in `privacy.*` locale keys; section list
│   │     (numbered keys per section) is the SECTIONS const in the view. Linked from FooterNavigation.
│   │     The Contact section renders components/privacy/ContactForm.vue: email (reply address) +
│   │     message + hidden `website` honeypot → POST ApiRoute.CONTACT.MESSAGE (qindom /contact/message,
│   │     relayed to the owner's Telegram, nothing stored). Caps in constants/ContactLimits.ts.
│   │     Deliberately high-friction: collapsed behind a small text link, then an "I've read the
│   │     policy" checkbox gate before fields show; 30-char message minimum (frontend only); no
│   │     "send another" after success.
│   ├── /404                   404 → UnauthorizedView
│   │   ├── /bus                   bus → bus/HomeView — geolocation-based nearest busstop + live LTA arrivals
│   │
│   │
│   ├── FEATURE-GATED (featureGuard)
│   │   └── /flat                  flat → flat/HomeView
│   │
│   ├── AUTH REQUIRED (authGuard)
│   │   ├── /profile               profile → ProfileView
│   │   ├── /dashboard             → redirect '/'. (History of the widget grid, now at '/'): no
│   │   │     header/eyebrow text (the "Welcome back" placeholder block was
│   │   │     removed 2026-09-22, dashboard.eyebrow/title/subtitle locale
│   │   │     keys removed with it). Instead a draggable/resizable widget
│   │   │     grid (2026-09-22): `.dash-widgets` is a 4-col CSS grid (2 cols
│   │   │     ≤900px, 1 col ≤500px, plain media queries — no JS breakpoint
│   │   │     logic needed), each `.dash-widget-slot` sets `grid-column: span
│   │   │     var(--col-span)`. A `WIDGETS` registry (component + optional
│   │   │     `requiresRole`) drives both the render list and a persisted
│   │   │     `order: WidgetId[]` (localStorage `fndom-dashboard-widget-order`)
│   │   │     and `spans: Record<WidgetId, number>` (localStorage
│   │   │     `fndom-dashboard-widget-sizes`) — stored order/spans are merged
│   │   │     against `DEFAULT_ORDER`/per-widget `span` on load so a widget added
│   │   │     later still shows up for existing users. Two small per-slot
│   │   │     handles, both Pointer Events (mouse + touch, no dnd library):
│   │   │     top-right grip (Rank icon) drags to reorder — live-swaps
│   │   │     `order` via `document.elementFromPoint` under the pointer as
│   │   │     you drag, `TransitionGroup` (name disabled mid-drag to avoid
│   │   │     fighting the dragged item's own inline transform) animates the
│   │   │     rest sliding into place, release does a rAF-delayed settle
│   │   │     animation back to (0,0); bottom-right corner (small SVG
│   │   │     diagonal-lines grip) drags to resize — column width is measured
│   │   │     once at drag start (`grid.getBoundingClientRect().width /
│   │   │     currentColumnCount`), live span = startSpan + round(dx /
│   │   │     columnWidth), clamped to [1, currentColumnCount] so it snaps in
│   │   │     whole-column steps and auto-caps to however many columns the
│   │   │     current breakpoint has. Both handles are siblings of the actual
│   │   │     card component (not descendants), so a card's own click-to-
│   │   │     navigate keeps working untouched under the handles. Widget card
│   │   │     components (RecentTransactionsCard/
│   │   │     AdminPanelCard) all had their old
│   │   │     `max-width: 300-340px` cap removed (`width/height: 100%;
│   │   │     box-sizing: border-box` instead) so they actually grow to fill
│   │   │     a wider `--col-span` grid cell.
│   │   │       • RecentTransactionsCard.vue — top 3 Apple Pay transactions
│   │   │         via the existing applepay store/GET /api/applepay (already
│   │   │         sorted occurred_dt desc server-side, just .slice(0,3)),
│   │   │         reusing ApplePayDashboardView's exact formatAmount/formatDate
│   │   │         helpers (duplicated, not extracted — only 2 call sites).
│   │   │         Works because Siri Shortcuts' ss_ key and the JWT session
│   │   │         already resolve to the same backend user_id (ss-key
│   │   │         generation, Apple Pay ingestion, and this GET route all key
│   │   │         off getUser(req).id or the api-key-resolved equivalent) —
│   │   │         see the qindom MINDMAP's SS API KEY MGMT / APPLE PAY
│   │   │         DASHBOARD sections.
│   │   │       • AdminPanelCard.vue (`hasRole('SYSTEM_R5')` only) — a simple
│   │   │         card linking to /admin.
│   │   │     useNav().redirectToDashboard() now goes here (used to just
│   │   │     redirectTo('/') — changed since '/' is now the art hero, not a
│   │   │     real landing page — also affects LoginView's post-login
│   │   │     redirect and SideNavigation's dashboard menu item, both already
│   │   │     called this same helper)
│   │   ├── /iot-key               iot-key → iot/IotDeviceKeyView
│   │   ├── /ss-key                ss-key → ss-key/SsApiKeyView — generic
│   │   │     "ss_" API key management (generate/regenerate/revoke), used by
│   │   │     whichever Siri Shortcuts integration needs it — currently Apple
│   │   │     Pay only. Split out of the removed Baby Tracker feature (was
│   │   │     BabyTrackerView's "API Key" tab, backed by src/stores/babyTracking.ts
│   │   │     — the key itself was never baby-specific, just misnamed by
│   │   │     association); backend moved qindom's src/baby/BabyApiKey.* to
│   │   │     src/ss-api-key/SsApiKey.*, mounted at /api/ss-key (was /api/baby)
│   │   ├── /health                health → health/GarminHealthView — personal
│   │   │     Garmin sleep/stress dashboard, not linked in public footer
│   │   └── /apple-pay             apple-pay → applepay/ApplePayDashboardView
│   │         — table of transactions logged by the bank-SMS Shortcut
│   │         (ingested via qindom's api-key-gated /v2/ss/ap/sms, see
│   │         siri-shortcut/ApplePay.v2.controller.ts; the V1 "When Apple Pay
│   │         is used" route was removed Nov 2026, old v1 rows still list),
│   │         plus manual entries, with a per-row
│   │         category el-select (filterable + allow-create, same pattern) and a category filter above the table
│   │
│   ├── ADMIN ONLY (systemR5Guard — SYSTEM_R5 role)
│   │   ├── /admin                 admin → AdminView
│   │   ├── /admin/users           admin-users → UserManagementView
│   │   └── /admin/features        admin-features → FeatureFlagView
│   │
│   └── COMMENTED OUT
│       └── /habit                 HabitHomeView
│
├── ROUTE GUARDS (src/hooks/useRouteGuards.ts)
│   ├── featureGuard         — check feature flag enabled
│   ├── authGuard            — check JWT token present
│   └── systemR5Guard        — SYSTEM_R5 role required
│
├── GUESTBOOK LOGIC (src/utilities/guestbook/) — pure, unit-tested: wallModel (server messages → actors,
│     movement, bubbles, moments, who the arch welcomes by name, who the gold arrow points at), moments (Director:
│     which of MOMENTS plays and for how long, play-all, evening, bouquet catcher; where it puts the couple), bubbles
│     (max 3, queue, idle rotation, placement clear of tables/guests, countdown ring), world (scenery tables either
│     side of the carpet, entrance, pond walls, standing places on the lawns, walking), sprite (original code-drawn
│     avatar in letter grids, outlined; each look painted once and cached), cast (the ready-made characters),
│     render (canvas: backdrop, then each frame), postcard (the same garden on the phone), icons (small pictures for
│     the phone's buttons, and the arrow), selfie (region average → palette), socket (reconnect; no retry on
│     4000/4401), sessions, demo, text, links. Constants: constants/Guestbook.ts
│   THE COUPLE ARE NEVER PARTED, in any moment (inauspicious): at most moments.APART from the middle each, side by
│     side. So nothing solid may stand on the carpet (world.CARPET), and what they need comes to them (the cake is
│     wheeled up beside the groom). While they walk in the carpet is closed (wallModel.makeWay, world.aisle):
│     whoever is on it goes to the nearest free place, and newcomers appear in theirs. All unit-tested.
│   Wall art (all original, code-drawn): painted in ART PIXELS (garden.pixel screen px each) and blown up
│     unsmoothed, so keep to whole squares via paint.brush — no canvas arcs/ellipses in scenery.
│     palette (colour ramps), flora (foliage, roses, cypresses, hedges), stonework (balustrades, urns, steps,
│     paving, carpet), garden (sky, woodland, terraces, lawns, walk), pavilion (rotunda), pond (lotus ponds either
│     side of the way in, + koi and a pair of ducks), entrance (flower arch, foreground) → the backdrop, painted once per size; tables (+ vase: dressed
│     table with chairs, one cached image each), ambient (petals, butterflies/fireflies, lights; off for reduced motion).
│   The couple and the day: couple (bride/groom sprites by pose), banquet (cake, champagne tower, lanterns),
│     festivities (what each moment draws: props, effects, guests' cheers, headlines, photo print), night (the
│     evening overlay with lamp pools), lettering (ribbon and signs). A new moment = MOMENTS/MOMENT_MS, a case
│     in moments.coupleAt + festivities, a locale name/phone line, and the same id in qindom's GUESTBOOK_CUES.
│     Notes are put away for the march-in, first dance and photo (director.holdsNotes); in other moments they keep
│     off one fixed area (moments.coupleArea, a `firm` obstacle: it also moves notes already up).
│     Screens under ~430px high (~570px past 24 tables) paint at 1x.
│
├── STORES (src/stores/)  — 11 Pinia stores
│   ├── guestbookGuest.ts   — guest phone: phases (join/live/closed/invalid), one stored session
│   │         per guestbook (utilities/guestbook/sessions, StorageKey.GUESTBOOK_SESSIONS), REST + /guestbook/ws/phone. Also
│   │         what they have begun to write (drafts) and how the last message is doing (sending, outcome).
│   ├── guestbookAdmin.ts   — owner: own guestbook list, create/delete, the one on screen (guests, messages,
│   │         rotate links, CSV export built by the server).
│   ├── authentication.ts   — login, register, OTP verify, logout, JWT; exposes rules + registerRules (computed, locale-reactive)
│   ├── layoutState.ts      — 10 dialog/nav toggles (loginDialog, loadingDialog, etc.)
│   ├── theme.ts            — dark/light mode (persisted to localStorage)
│   ├── featureFlags.ts     — fetch + cache feature flags
│   ├── applepay.ts         — fetch/list Apple Pay transactions + updateCategory
│   │         (splices the updated row back in by its uuid-based `id`);
│   │         deleteTransaction returns the removed row snapshot (or null);
│   │         restoreTransaction(snapshot) hits APPLEPAY.RESTORE and re-inserts
│   │         it by occurredDt. Dashboard deletes have NO confirm (row button,
│   │         sheet button, long swipe) — a 6 s ring toast with Undo instead.
│   ├── camera.ts           — camera relay dashboard: devices (GET /camera/device), claim/remove, one WebSocket to
│   │         `${VITE_SERVER_BASE_URL}/camera/ws/dashboard` (cookie auth; reconnect 1→30 s backoff with jitter),
│   │         live[deviceId] {online,status,statusAt}; binary frames ([1B len][deviceId][JPEG]) go to per-tile
│   │         onFrame listeners (outside reactivity) + frameAge(); sendCommand(start|stop|set_quality, id|'all');
│   │         lastStart acks → startOffsetMs. Types in interfaces/Camera.model.ts.
│   ├── housePlan.ts        — house planner: items, selection, mode (arrange|3d), camera preset,
│   │         measure state, undo/redo (100), localStorage `fndom-house-layout-v1`, import/export JSON,
│   │         custom catalogue items, conflicts (wall/item overlap via utilities/houseGeometry.ts);
│   │         toasts via useToast + i18n.global.t; displayName() localises catalogue names
│   ├── ssApiKey.ts         — generic ss_ key: fetchApiKeyStatus, generateApiKey,
│   │         revokeApiKey (stores the raw key in localStorage StorageKey.SS_API_KEY
│   │         on generate — not that the frontend actually sends it anywhere itself,
│   │         Shortcuts calls the API directly; this is just for the reveal-once UI)
│   ├── event.ts            — FND events (commented out)
│   ├── notice.ts           — FND notices (commented out)
│   ├── iotDevice.ts        — IoT device API key: fetchApiKeyStatus, generateApiKey(deviceName), revokeApiKey
│   └── garminHealth.ts     — fetchToday(), fetchSummary(days) against qindom's /api/garmin/*
│
├── MODULES (pages / views)
│   │
│   ├── WORKBENCH  /  (home)
│   │   (route /workbench, SYSTEM_R5 only; NOT the home page. No featureFlags store/feature guards exist — gating = authGuard / systemR5Guard / landingGuard)
│   │   └── WorkbenchView.vue — dashboard landing
│   │
│   ├── AUTH
│   │   ├── LoginView.vue
│   │   └── ProfileView.vue  (/profile, auth required)
│   │
│   ├── HOUSE PLANNER  /house  — public, localStorage
│   │   ├── views/house/HousePlannerView.vue — layout (toolbar / canvas+legend / info bar) + keyboard
│   │   │     shortcuts (arrows nudge 5cm, Shift 1cm, R, Del, Ctrl+Z / Shift+Z / Y, Esc) + PNG download
│   │   ├── components/house/{PlannerCanvas,Toolbar,FurniturePicker,RoomLegend,InfoBar}.vue
│   │   │     Toolbar layout: one primary row (Arrange hammer / View eye mode toggle, picker, Rotate/Duplicate/Delete only while a piece is selected, undo/redo, save chip, Layouts, More); "More" is a popover (outside-click / Esc closes) grouped Tools / Plan / File + Shortcuts; view controls (mode-dependent: Arrange shows Fit/Zoom/Labels/Clearance/Measure, View shows 3D/Top/Eye presets + Fit/Zoom/Labels; Fit, Zoom, Labels, Clearance, Measure) live in components/house/ViewPanel.vue, an always-visible top-left stage overlay (no toggle; wraps into a strip on phones); wall-tool row appears below when active. Touch: one finger = drag/orbit, two fingers = pan OR pinch-zoom (scene.ts twoFingerLock locks to whichever the fingers do more of). Phones (<760px): ViewPanel collapses behind a "View" toggle (top-left, matchMedia), RoomLegend top-right, FurnitureMenu bottom-right (36vh max); all start collapsed.
│   │   ├── SHARE LINKS + FURNITURE MENU (2026-11-09): public route `/house/view/:token` (name `house-view`, no guard) -> views/house/HouseSharedView.vue: fetches ApiRoute.HOUSE_SHARE.VIEW (qindom /house/view/:token, public), `store.viewShared(data)` shows it read-only in View (3D) mode (housePlan.readOnly: save() skipped, user's draft held in memory and restored by `leaveShared()` on unmount; houseLayouts autosave/updateCurrent are blocked while readOnly). "Share" toolbar button -> stores/houseShares.ts + components/house/ShareDialog.vue (login required; snapshot of layoutData() -> link; copy / list / revoke; ApiRoute.HOUSE_SHARE.*). components/house/FurnitureMenu.vue = bottom-right collapsible list of pieces grouped by room with W × D × H cm (same figures as the print sheet; click = select + zoom), mounted in BOTH HousePlannerView and HouseSharedView.
│   │   ├── SAVED LAYOUTS (2026-11-04): stores/houseLayouts.ts + components/house/LayoutsDialog.vue ("Layouts" toolbar button)
│   │   │     against ApiRoute.HOUSE_LAYOUT.* (qindom /house-layout, JWT). Save as new / update current / load (one undo step via
│   │   │     housePlan.applyLayout) / delete (inline confirm). Payload = housePlan.layoutData() (same as Export JSON). Logged out:
│   │   │     dialog shows sign-in prompt; planner still uses localStorage. Cleared on sign-out.
│   │   ├── QoL (2026-11-09): double-click / double-tap a piece (interaction.ts `registerTap`, 350 ms / 24 px, works for mouse + touch + after
│   │   │     a no-move press that began a drag) -> hooks.onEdit -> select + openBuilder(true). Keys: Enter = edit shape (ignored on a focused
│   │   │     button), Ctrl/Cmd+D = duplicate.
│   │   ├── WALL SNAP + LABELS (2026-11-09): dragging a piece within 15 cm of a wall face (and running alongside it) snaps it flush —
│   │   │     houseGeometry.snapFlush (flush to walls AND other pieces' footprints, plus edge-alignment with touching neighbours; 15 cm) -> housePlan.snapDrag -> interaction onMove (Alt held = off); uses the edited walls
│   │   │     (wallBoxes). Labels (quiet style, 2026-11-10): the selected piece always shows a chip with name + "W × D × H cm" (W/D swapped when turned 90/270); the toolbar "Labels" toggle (store.showLabels, localStorage `fndom-house-labels`, default on) adds faint name-only text on pieces >= 0.9 m long. furnitureMesh adds a CSS2DObject per labelled piece (PieceLabel); `.item-label` / `.is-selected` in main.css; PlannerCanvas.labelOf builds it, re-syncs on locale change.
│   │   ├── CORNER RESIZE (2026-11-10): the selected piece (arrange mode, no measure/wall tool) shows 4 corner handles — CSS2D `.resize-handle`
│   │   │     elements in overlayGroup (constant screen size, own pointer events, 20 px touch hit area). interaction.ts: pointerdown on a
│   │   │     handle starts a `resize` (opposite corner = anchor, 5 cm grid), hooks resizable/onResizeStart/onResize ->
│   │   │     housePlan.beginResize (one undo step on first movement) / resizeTo (anchor fixed, W/D swapped when turned 90/270, moving
│   │   │     edges snap to wall + other-piece faces via houseGeometry.snapEdge, Alt = off, min 10 cm). Built-in models rebuild from w/d; pieces
│   │   │     with own `parts` are stretched from their starting shape (px/sx by w ratio, pz/sz by d ratio). Height stays in the shape editor.
│   │   ├── COPY/PASTE (2026-11-10): Ctrl/Cmd+C / X / V (HousePlannerView.onKey; only intercepted when a piece is selected / clipboard
│   │   │     has one). housePlan.clipboard (in-memory deep clone, survives layout loads) + copySelected/cutSelected/paste(at). Paste centres
│   │   │     on the mouse (interaction.cursor(), last floor point, cleared on pointerleave; 5 cm grid) else steps 30 cm down-right per paste.
│   │   ├── CONTEXT MENU + LOCK + CLEARANCE (2026-11-10): right-click (a press that doesn't move; right-drag still pans) or touch long-press ->
│   │   │     interaction hooks.onContext -> components/house/HouseContextMenu.vue (Teleport to body; edit shape / rotate / duplicate / copy /
│   │   │     cut / lock / delete on a piece, "Paste here" on empty floor; closes on outside press, Esc, wheel, resize; i18n `house.menu.*`).
│   │   │     Lock = optional `PlacedItem.locked` (persisted/exported; cleanItem keeps it; copies start unlocked): blocks drag (interaction
│   │   │     isLocked -> select only), corner handles, nudge, rotate. Clearance: houseGeometry.clearanceIssues(items, walls, thickness)
│   │   │     -> store.clearance (Map uid -> 'tight' | 'door'; toolbar "Clearance" toggle, localStorage `fndom-house-clearance`, default on).
│   │   │     'tight' = obstacle (wall/other piece) inside the 60 cm strip in front (frontZone; back-to-north at rot 0) of wardrobe /
│   │   │     fitted_wardrobe / shoe / fridge / washer; 'door' = any piece within 45 cm either side of a door opening (doorZones).
│   │   │     Shown as an amber model tint (ModelState 'warning', below conflict/selected), info-bar messages + count.
│   │   ├── DOOR CUT (2026-11-10): drawing a door opening along the inside of an existing wall segment cuts that wall around it
│   │   │     (housePlan.addWall splits the host into remainders >= 10 cm) - no erase first. (Windows were tried and removed.)
│   │   ├── QoL BATCH (2026-11-11):
│   │   │     • Size fields: InfoBar W/D/H number inputs (cm, plan orientation) -> housePlan.setSelectedSize (stretches own `parts`, keeps the piece in the plan, disabled when locked).
│   │   │     • Autosave + status: houseLayouts store tracks `savedSnapshot` (= house.exportJson() at last save/load) -> `dirty`/`status` (local|saved|unsaved|saving|error),
│   │   │       toolbar chip (click = save now) + "Autosave" toggle (localStorage `fndom-house-autosave`, default on; 2 s debounce, silent updateCurrent(true), never saves an empty plan).
│   │   │       `detach()` after sample/import/delete so those become new drafts instead of overwriting the open saved layout. beforeunload prompt in HousePlannerView while unsaved.
│   │   │     • Shortcuts sheet: ShortcutsDialog.vue (`?` / toolbar "?"), store.helpOpen; `F` = zoom to selection / fit plan (scene.zoomToRect / fitPlan, PlannerCanvas.zoomToSelection).
│   │   │     • PlannerHints.vue: empty-plan card (Sample home) + one-time tips card (store.tipsSeen, localStorage `fndom-house-tips-seen`; hidden < 760 px).
│   │   │     • Distance guides: houseGeometry.nearestGaps -> store.guidesFor -> interaction.showGuides (blue line + cm label to the nearest wall/piece on each side) while dragging/resizing.
│   │   │     • Room totals: floorplan.hdb5RoomAreas + roomIdAt (approximate rects per numbered room) -> store.roomContents; RoomLegend shows a count badge (title = contents) + "Outside rooms".
│   │   │     • Rotate handle: `.rotate-handle` CSS2D circle above the selected piece; click = +90 (rotateSelected), drag = free angle (store.beginRotate/rotateTo, one undo step): whole degrees, clicks onto 0/90/180/270 within 4°, Shift = 15° steps, Alt = no snapping. Rotation is any angle (cleanItem keeps 0.1°): InfoBar Rot field (setSelectedRotation), `[` / `]` = ±15° (rotateBy). houseGeometry: isQuarterTurn/planSize (w/d swap only at quarter turns), footprint = bounding box at free angles, itemPolygon + SAT in findConflicts (itemsOverlap/itemHitsRect); frontZone null for free angles (no 'tight' check); corner resize handles hidden for free angles (resizable().quarter); dashboard HousePlanCard draws rotated rects.
│   │   │     • Print / PDF: utilities/housePrint.ts (hidden iframe + window.print): current view image (WebGL canvas only, so no CSS2D labels/room numbers) + furniture list grouped by room.
│   │   │     • Undo toasts: store.toastUndo on delete / cut / clear all (Undo only acts if that delete is still the latest history entry).
│   │   ├── SAMPLE HOME (2026-11-07): constants/houseplan/presets.ts `couplesHome` (21 catalogue pieces for two: main bedroom,
│   │   │     gaming room = Bedroom 2, closet room = Bedroom 3, study nook, living/dining, kitchen). Toolbar "Sample home" (More row)
│   │   │     -> housePlan.applyLayout (one undo step; inline confirm when items exist). Conflict- and clearance-warning-free.
│   │   ├── WALL EDITOR (2026-11-04): store.walls = editable copy of floorplan.walls (axis-aligned only); wallTool
│   │   │     'draw'|'erase'|null + wallKind (wall|door|parapet), toolbar "Edit walls" + sub-row. interaction.ts: taps
│   │   │     place start/end (5 cm grid, snaps to wall ends, end aligns to nearby wall coords, chain until the last point
│   │   │     is tapped again); erase highlights + removes on tap. buildPlan.setWalls() rebuilds wall meshes
│   │   │     (PlannerScene.planObjs). Undo history snapshots {items, walls}; walls persist/export as optional `walls`
│   │   │     (only when edited); overlap checks + snap points read the edited walls. Esc leaves the tool.
│   │   ├── FURNITURE MODELS (2026-11-04): every piece is a list of FurniturePart (box w/ corner rounding,
│   │   │     cylinder/cone via taper, sphere/oval, roll = lying cylinder, half-round; size, position, rotation,
│   │   │     colour). Built-ins: constants/houseplan/furnitureModels.ts (generators keyed by catalogue id, sized from
│   │   │     w/d/h so the bounding box == footprint; resolveParts() = own parts -> built-in -> plain box). User pieces
│   │   │     store `parts` on the CatalogItem and on each PlacedItem (old saves without parts still load).
│   │   │     utilities/furniturePartsGeometry.ts = pure helpers (partsBounds/partsSize/normalizeParts/cleanParts) —
│   │   │     w/d/h and overlap checks always come from the parts' bounding box, so houseGeometry.ts is unchanged.
│   │   │     three/house/furnitureParts.ts builds a lit mesh per part (RoundedBoxGeometry etc.) shared by the planner
│   │   │     (furnitureMesh.ts, adds ambient+sun lights; rebuilds an entry if item.parts/dims change) and the builder.
│   │   │     components/house/FurnitureBuilder.vue = Teleport modal opened from Toolbar ("Build furniture…" /
│   │   │     "Edit shape…"), store.builder holds the draft: own small three scene (orbit, click a part to select),
│   │   │     parts list, numeric/slider editor, "Start from" any catalogue piece, mirror/duplicate, save / save+place /
│   │   │     update (editing a custom piece updates its placed copies as one undo step). Scratch check for built-in
│   │   │     footprints: see git history of this note — run partsBounds() over catalogue vs builtinParts().
│   │   ├── three/house/{scene,buildPlan,furnitureMesh,interaction}.ts — Three objects kept outside Vue
│   │   │     reactivity; ortho top-down "arrange" camera (pan/zoom) + perspective OrbitControls "3d"
│   │   │     (presets 3d/top/eye); drag via capture-phase pointerdown + stopPropagation; measure tool
│   │   │     snaps to corners within 14px; theme follows theme store (PlannerCanvas watches isDark)
│   │   ├── constants/houseplan/{floorplan,furniture}.ts — typed data (add a plan = new FloorPlan,
│   │   │     point activePlan at it); room/furniture names are i18n keys (house.rooms.rN /
│   │   │     house.furniture.<id>); utilities/houseGeometry.ts; interfaces/House.model.ts
│   │   └── dashboard/HousePlanCard.vue — item/overlap summary from the housePlan store
│
│   ├── BUS TIMINGS  /bus  — public, no guard
│   │   └── HomeView.vue           — browser geolocation → nearest busstop(s) via LTA.GET_NEARBY_BUS_STOPS
│   │                                (radius auto-expands 300/500/1000/2000m); stops rendered as an
│   │                                el-collapse accordion (single-open) — arrivals fetched lazily per
│   │                                stop on expand via LTA.GET_BUS_ARRIVAL_TIMING, cached in
│   │                                arrivalsByStop keyed by busstop_code; load status (SEA/SDA/LSD)
│   │                                shown as a colored dot + legend instead of full-text tags; DD/BD
│   │                                deck-type badge from NextBus.Type; manual refresh (current
│   │                                accordion stop only) via a floating action button (Teleport to
│   │                                body) for one-thumb mobile use
│   │
│   ├── FLAT ANALYSIS  /flat
│   │   ├── HomeView.vue           — HDB resale price lookup
│   │   ├── FlatAnalysisCard.vue     — nearby bus stops (LTA.GET_NEARBY_BUS_STOPS) + nearest MRT (LTA.GET_NEAREST_MRT_STATIONS)
│   │   ├── BusstopInformationComponent.vue
│   │   └── ResalePriceSection.vue
│   │
│   ├── TRAVEL — removed 2026-12-19 (trip planner, /travel/*); restore from git history if needed
│   ├── APPLE PAY  /apple-pay  — auth required
│   │   └── ApplePayDashboardView.vue — flat el-table of transactions ingested
│   │         from the Shortcut, newest first; a category filter (el-select)
│   │         above narrows the table + the total-spent summary block; each
│   │         row's Category cell is its own el-select (filterable +
│   │         allow-create, categoryOptions merges ApplePayCategories.ts'
│   │         starter list with whatever's already been used), calling
│   │         applepay store's updateCategory on change — v-model binds
│   │         straight to the row object from the store's array, mutate-in-place
│   │
│   ├── MEAL  /meal  — auth + feature
│   │   └── HomeView.vue
│   │
│   ├── SLEEP  /sleep  — auth + feature
│   │   └── HomeView.vue           — sleep log + AI screenshot parsing
│   │
│   │
   ├── ADMIN  /admin  — SYSTEM_R5 only
│   │   ├── AdminView.vue           — card launchpad; "Marketplace Pricing"
│   │   │     (/admin/llm-pricing → MarketplacePricingView.vue) and "Trip
│   │   │     Recommendations" (/admin/suggestions → SuggestionAdminView.vue)
│   │   │     cards were removed (2026-09-22) — Marketplace Pricing's backend
│   │   │     (/api/llm/admin/*) was never actually implemented; Trip
│   │   │     Recommendations' activity/place admin CRUD + the Travel
│   │   │     Planner's "explore the map" suggestion pins were removed
│   │   │     together (see TRAVEL section above and qindom MINDMAP's
│   │   │     SUGGESTION section) — Packing/Note suggestions (a separate,
│   │   │     non-admin sub-feature) are untouched.
│   │   ├── UserManagementView.vue
│   │   ├── TgImageAdminView.vue    (/admin/tg-image)
│   │   ├── AnalyticsAccessView.vue  (/admin/analytics-access) — per analytics system: edit allowed origins (ApiRoute.ANALYTICS.ADMIN_*).
│   │   └── TelegramLogSubscriptionView.vue  (/admin/telegram-log-subscriptions) —
│   │         real matrix: one row per backend module (imghost/analytics/applepay/
│   │         etc, ~20+ from qindom's TelegramLogModules.ts registry — row label
│   │         shows the short key, full label on hover), one column per subscribed
│   │         Telegram chat (every whitelisted admin who's DM'd the CDN bot /start
│   │         — qindom's tb_tg_stats_whitelist, usually just 1-3). Modules as rows
│   │         (not columns) deliberately — with 20+ modules but few chats, a wide
│   │         table with one column per module didn't fit/scroll well; rows scroll
│   │         vertically instead, which is normal. <table> still wrapped in
│   │         overflow-x:auto with the module-label column `position:sticky` (in
│   │         case chat count ever grows past what fits). Each cell is an
│   │         el-switch, toggled immediately on @change (optimistic, revert + toast
│   │         on failure, no Save button), keyed by `${chatId}:${moduleKey}` for
│   │         per-cell loading state. GET ApiRoute.TELEGRAM_LOG_SUBSCRIPTION.ADMIN_LIST
│   │         returns the full { modules, chats } payload (unchanged shape — only
│   │         the frontend's row/column orientation changed); POST
│   │         ADMIN_TOGGLE(chatId, moduleKey) flips one cell and returns the
│   │         refreshed data. Errors always still alert every chat regardless of
│   │         that chat's per-module toggle.
│   │
│   ├── IOT DEVICE KEY  /iot-key  — auth required
│   │   └── IotDeviceKeyView.vue   — generate/regenerate/revoke API key for /iot device auth
│   │         (mints keys via qindom's /api/iot-key/api-key; shown once on generation)
│   │
│   └── GARMIN HEALTH  /health  — auth required, personal (not in public footer)
│       └── GarminHealthView.vue   — stat cards (sleep score, resting HR, body
│             battery, current stress; latter two taken from the most recent
│             *non-null* intraday poll, not just the last row — polls fetch
│             stress/bodyBattery/HR independently and any one can be null)
│             + today's intraday chart with a metric filter (stress/body
│             battery/heart rate/all — stress & body battery share a 0-100
│             left axis, heart rate gets its own right axis; high-stress
│             windows highlighted on the stress line) + sleep/stress trend
│             chart (7/14/30-day toggle); pull-based only, no push notifications
│
├── COMPONENTS (src/components/)
│   ├── illustrations/
│   │   └── HeroIllustration.vue   — hand-drawn ink-wash SVG (mountains, a
│   │         wind-blown-robe traveler, birds, seal mark) — UNUSED, no
│   │         importers anywhere in src/ (this description previously said
│   │         "globe wireframe + flight arcs + city pins", which doesn't match
│   │         the file's actual contents — already stale before the home page
│   │         became the PNG-based art hero above; ask before deleting)
│   ├── common/
│   │   ├── AppBreadcrumb.vue
│   │   ├── EmptyState.vue
│   │   ├── OtpInput.vue
│   │   ├── StatPill.vue
│   │   ├── Toast.vue             — one toast card: type icon (success/error/
│   │   │     info/warning — useToast is the ONLY toast system: no ElMessage anywhere; ElMessageBox stays for confirm dialogs) or, when `ring: true`, a circular SVG countdown (drains
│   │   │     full→empty over `duration` via a CSS stroke-dashoffset
│   │   │     transition, restarted per-instance on mount since each toast is
│   │   │     a fresh component instance) in its place; optional action button
│   │   │     (calls the action then emits dismiss)
│   │   └── ToastHost.vue         — mount once (App.vue, above LoginView) —
│   │         Teleport-to-body list of Toast.vue driven by useToast()'s shared
│   │         `toasts` ref, fixed top-center at the same 96px offset as the
│   │         .el-message override in assets/main.css (so anything still using
│   │         raw ElMessage lines up with this). This is the app's single
│   │         standardised toast surface — call useToast() from anywhere
│   │         instead of ElMessage or a bespoke per-feature toast component
│   ├── navigations/
│   │   ├── TopNavigation.vue      — 64px sticky header: SVG mark + mono AWENSE wordmark, primary
│   │   │     links (none on the wedding site; Workbench, House, Apple Pay when authed, Admin when SYSTEM_R5), EN/中 toggle,
│   │   │     SVG theme toggle, login/profile, hamburger (≤960px; tab bar stays ≤800px) → MobileNavigation. Sticky now
│   │   │     works: main.css uses overflow-x:clip (was hidden, which made #app a scroll container).
│   │   │     The home-route fixed-overlay / hide-on-scroll hack was removed (App.vue no longer
│   │   │     listens to scroll).
│   │   ├── FooterNavigation.vue   — modules (House/Apple Pay/Admin) + general links (wedding site: Profile + Privacy only); hidden on meta.hideFooter routes
│   │   ├── MobileNavigation.vue   — numbered drawing-index menu (dialog): RouterLinks for the header's pages +
│   │   │     Profile, buttons for Login/Logout (login dialog opens on the menu's @closed, so focus returns to
│   │   │     the menu button). At ≤359px the header hides the language toggle + theme button and this menu
│   │   │     shows them instead (CSS media query only).
│   │   └── SideNavigation.vue     — (commented out)
│   ├── dialogs/
│   │   ├── LoadingDialog.vue
│   │   ├── LoginAdvisoryDialog.vue
│   ├── cards/
│   │   ├── flat/FlatAnalysisCard.vue
│   │   ├── flat/BusstopInformationComponent.vue
│   │   └── flat/ResalePriceSection.vue
│   ├── map/
│   │   └── FlatMapComponent.vue   — Leaflet map
│   ├── clocks/UtcClock.vue
│   ├── icons/IconWithText.vue
│   └── wrappers/RoleGuard.vue
│
├── ANALYTICS (src/analytics/)
│   ├── index.ts               — track() core; fetch POST to VITE_SERVER_BASE_URL/analytics/collect (contract v1: v, screen.{width,height,breakpoint S|M|CALENDAR|L, size small|medium|large}); system='fndom'
│   ├── DASHBOARDS: /analytics (AnalyticsHomeView, authGuard) lists systems from stores/analytics.ts
│   │     (GET ApiRoute.ANALYTICS.SYSTEMS — server returns all for SYSTEM_R5, none otherwise);
│   │     /analytics/:systemKey (AnalyticsDashboardView) — KPI tiles, chart.js hourly line (24h/7d),
│   │     horizontal bars + tables for sessions by breakpoint and by size, top pages. "Analytics" nav
│   │     link (Top/MobileNavigation) shows when the list is non-empty; loaded in AppInitializer on login.
│   └── events.ts              — Analytics.{pageView, authLogin, authRegister, authVerified, authLogout, featureAccess, buttonClick}
│
├── COMPOSABLES (src/composables/)
│   ├── usePermission.ts       — role-based access (module + system level)
│   ├── useCityLabel.ts        — city label management
│   ├── usePageTracking.ts     — router.afterEach → Analytics.pageView; called in App.vue
│   ├── useKeyboardViewport.ts — called once in App.vue. Mirrors window.visualViewport into
│   │         <html> CSS vars --vv-height / --kb-inset (+ `kb-open` class) so `.el-drawer.btt`
│   │         sheets (main.css) sit ON the iOS keyboard and cap to the visible height; focusin
│   │         inside a drawer body scrolls the field to centre after the keyboard animates.
│   │         Pairs with: viewport meta `interactive-widget=resizes-content` (Android) and the
│   │         main.css touch rule forcing 16px text fields (stops iOS focus-zoom). New bottom
│   │         sheets get this for free; don't set vh-based max-heights on them (use --vv-height).
│   └── useToast.ts            — module-level (not Pinia) reactive `toasts`
│         list + push/dismiss; `success/error/info(message)` for simple
│         one-off feedback, `action(message, {label, onClick}, opts)` for a
│         toast with a button (optional `ring: true` + `duration` to also draw
│         a countdown ring around the icon — see common/Toast.vue). Rendered
│         by the single <ToastHost /> mounted in App.vue — this replaced a
│         mix of raw ElMessage() calls and a one-off UndoToast
│         component; new code should call this instead of ElMessage directly
│
├── HOOKS (src/hooks/)
│   ├── useRouteGuards.ts      — featureGuard, authGuard, systemR5Guard
│   ├── useNav.ts              — redirectTo*, navigation helpers
│   ├── useTokenVerification.ts — JWT validation on app init
│   ├── useBreakpointManager.ts — responsive breakpoint detection
│   └── useProfileManager.ts   — user profile management
│
├── HTTP / API (src/interceptors/ + src/constants/ApiRoute.ts)
│   ├── HttpClient.ts          — Axios + auto JWT Bearer header injection
│   └── ApiRoute.ts            — all endpoint constants
│       ├── /api/auth/*        — preflight, login, register, verify, password
│       ├── /api/pfp/*         — profile photo, country
│       ├── /api/lta/*         — bus services, live bus arrival timing (/timing), nearby bus stops, nearest MRT
│       ├── /api/applepay/*    — GET list + POST :id/category (mw.auth, the
│       │         web dashboard), backed by the same ApplePayService as
│       │         qindom's api-key-gated /v2/ss/ap/sms (the Shortcuts
│       │         ingestion endpoint) — same uuid-as-public-id pattern as
│       │         the other public ids; occurred_dt is stamped server-side (Date.now())
│       │         rather than trusted from the Shortcut's own date format
│       ├── /api/feature/*     — flags, toggle, admin
│       ├── /api/auth/admin/*  — user list, role update
│       ├── /api/meal/*        — log, range, photo
│       ├── /api/sleep/*       — log, bulk, parse-screenshot
│       ├── /api/iot-key/*     — IoT device API key generate/status/revoke
│       ├── /api/garmin/*      — today (intraday), summary?days=N (history)
│       └── /v1/llm/models    — the only surviving MARKETPLACE route; the
│                 rest (wallet/chat/api-key/admin pricing) were never backed
│                 by a real qindom endpoint — admin pricing UI removed
│                 2026-09-22, consumer chat/wallet UI left as-is (out of scope).
│                 2026-09-26: qindom moved this router from a bare /api/llm
│                 mount to /v1/llm (matching /v1/ss versioning) — ApiRoute.ts
│                 and HttpClient.ts's CHAT_ENDPOINTS matcher updated to match.
│                 Telegram Storage (/telegram) and Scenic Spots (/scenic)
│                 modules removed from fndom entirely the same day — their
│                 qindom backends (src/telegram, src/scenic) no longer exist
│                 (not moved, deleted), so the frontend routes/views/store/
│                 workbench tiles/locale strings were dead code hitting 404s.
│
├── UTILITIES (src/utilities/)
│   ├── RouteUtils.ts          — isActivePath(), shared by Top/Mobile/BottomTab navigation
│   ├── StorageUtils.ts        — localStorage wrapper; getVisitorSessionId() used by analytics
│   ├── DateUtils.ts           — formatting, duration
│   ├── FileUtils.ts           — file ops
│   ├── GeneratorUtils.ts      — UUID generation
│   ├── ListUtils.ts           — array helpers
│   └── lunarCalendar.ts       — Chinese lunar calendar conversion
│
├── INTERFACES (src/interfaces/)  — 16 TypeScript interface files
│   ├── ResaleTransaction.model.ts
│   ├── BusstopInformation.model.ts / BusRouteInformation.model.ts / MrtStationInformation.model.ts / BusArrivalTiming.model.ts
│   ├── OneMapResult.model.ts
│   ├── LoginForm.model.tsx / RegisterForm.model.ts
│   ├── FndManageEvent.model.tsx / FndManageNotice.model.tsx
│   └── Garmin.model.ts — GarminToday, GarminDailySummary, GarminSleep, GarminIntradayPoint, GarminHighStressWindow
│
├── CONSTANTS (src/constants/)
│   ├── ApiRoute.ts            — all API endpoints
│   ├── Country.ts             — 197 countries
│   ├── Roles.ts               — role definitions + GRANTABLE_ROLES
│   └── Breakpoint.ts          — S/M/L/CALENDAR breakpoints
│
├── VALIDATIONS (src/validations/)
│   ├── LoginFormRules.ts          — getLoginFormRules(t) — accepts t() for i18n messages
│   └── RegisterFormRules.ts       — getRegisterFormRules({ password }, t) — accepts t() for i18n messages
│
├── ROLES & PERMISSIONS
│   ├── Format: {MODULE}_{LEVEL}
│   ├── Modules: TRAVEL, SLP, SYSTEM (PPHS removed Nov 2026; stored PPHS_R* roles are inert)
│   ├── Levels: R3 (officer), R4 (admin), R5 (super admin)
│   ├── SYSTEM_R5 = full platform access
│   └── Checked via usePermission composable + RoleGuard.vue wrapper
│
└── ENVIRONMENTS
    ├── Dev: npm run dev (Vite HMR)
    ├── Build: npm run build (vite build + vue-tsc)
    └── Deploy: Vercel (vercel.json)
```

## Workbench (2026-11-02, route '/')
DashboardView widgets: `transactions` (RecentTransactionsCard, span 2), `housePlan` (HousePlanCard: SVG thumbnail of the saved layout from the housePlan
store),
`adminPanel` (SYSTEM_R5). Quick-entry tiles (`TILES`): House, Payments, plus Surprise me (spans the row at <=560px). Shared `SignInPrompt.vue` is the signed-out state. Header strip uses
`dashboard.workbench.*` keys. At <=500px every slot is forced to span 1 (a span-2 in a 1-col grid would add a column).
