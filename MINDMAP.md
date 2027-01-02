# fndom — Project Mindmap
> Brand: the product is **Awense** (awense.com). The repo, package name, analytics `system='fndom'` and all localStorage keys keep the `fndom` name on purpose (renaming keys would wipe saved data). Only user-facing text says Awense.
> **Look (2026-11-02, v2): warm "super-app" style replaced Blueprint/CAD** — cream/vermilion/gold palette, 16px radius, soft shadows, pill buttons, Nunito + Noto Sans SC, SVG line icons via `packages/shared/src/components/common/AppIcon.vue` (name -> path map; no emoji anywhere in UI), lantern-glow body background. Token and class names (`--color-*`, `--font-mono`, `.bp-*`) are unchanged but now mean the soft versions; `--font-mono` is a rounded sans. Phones on awense.com get `BottomTabBar.vue` (fixed; `--tabbar-h` var offsets the page). Older notes below that say "blueprint/drafting grid/mono" are historical.
> Layout (2026-12-26): one npm-workspaces repo with five sites, `apps/main` (awense.com), `apps/house` (house.awense.com: the house planner and its shared 3D views), `apps/wedding` (wedding.awense.com), `apps/budget` (budget.awense.com: Apple Pay expense tracking and its API key) and `apps/admin` (admin.awense.com: the owner's request logs, users and analytics), plus `packages/shared`. `/` on awense.com is a front page: signed out it explains the three sites, signed in it is a greeting banner and one card per site (see LANDING PAGES). The old budget tables and the Log Searcher were removed 2026-12-19 (restore from git history if needed); log search came back on admin.awense.com (2026-12-26). Flat/Bus remain routable but are out of the nav. Kingshot/Douyin do not exist in this codebase.
```
fndom (Vue 3 + TypeScript + Vite + Pinia + Element Plus, npm workspaces)
│
├── INFRASTRUCTURE
│   ├── Framework: Vue 3 (Composition API + <script setup>)
│   ├── Build: Vite 6 (a vite.config.ts per app; the shared setup is packages/shared/vite.base.ts)
│   ├── Language: TypeScript ~5.7.3 (strict; tsconfig.base.json at the root)
│   ├── State: Pinia
│   ├── UI Kit: Element Plus v2.9.4
│   ├── Maps: Leaflet (main only)
│   ├── Charts: Chart.js (admin's analytics, budget's statistics)
│   ├── 3D: Three.js 0.187 (apps/house only; separate vendor-three chunk)
│   ├── HTTP: Axios (sends the httpOnly session cookie; adds the CSRF header on writes)
│   ├── Deploy: one Vercel project serves every site, by host name (see FIVE SITES)
│   ├── Tests: Vitest (`npm test`; root vitest.config.ts with projects main / house / wedding / budget / admin / shared
│   │     (<workspace>/src/**/__tests__) and repo (scripts/__tests__); never reads .env) · Playwright (`npm run test:e2e`; e2e/main,
│   │     e2e/house, e2e/wedding, e2e/budget and e2e/admin, own dev servers on :4174, :4177, :4175, :4176 and :4178; import `test` from e2e/fixtures.ts, which
│   │     blocks all non-local requests)
│   └── Path aliases: @/ → that app's src · @shared/ → packages/shared/src
│
├── REPO LAYOUT (npm workspaces; the root package.json holds only devDependencies and the scripts)
│   ├── apps/main        (@fndom/main)    awense.com: index.html, src/{main.ts, i18n.ts, site.ts,
│   │     router/, components/, stores/, constants/, interfaces/, locales/, assets/}
│   ├── apps/house       (@fndom/house)   house.awense.com: index.html, src/{main.ts, i18n.ts, site.ts, router/,
│   │     components/{views/house, house/}, stores/{housePlan,houseLayouts,houseShares}, three/house/,
│   │     utilities/{houseGeometry,furniturePartsGeometry,housePrint}, constants/houseplan/,
│   │     interfaces/House.model, locales/, assets/planner.css}
│   ├── apps/wedding     (@fndom/wedding) wedding.awense.com: index.html, src/{main.ts, i18n.ts,
│   │     site.ts, router/, components/views/guestbook/, stores/, constants/, interfaces/,
│   │     utilities/guestbook/, locales/}
│   ├── apps/budget      (@fndom/budget)  budget.awense.com: index.html, src/{main.ts, i18n.ts, site.ts, router/,
│   │     components/{views/{home,applepay,ss-key}, applepay/SetupGuide.vue}, stores/{applepay,ssApiKey},
│   │     constants/ApplePayCategories, interfaces/ApplePayTransaction, locales/, assets/applepay-setup/}
│   ├── apps/admin       (@fndom/admin)   admin.awense.com: index.html (noindex), src/{main.ts, i18n.ts, site.ts,
│   │     router/, components/views/{home,unlock,logs,users,domains,analytics,tools}/, composables/useOwner,
│   │     stores/{analytics,stepUp}, interceptors/stepUp, utilities/redirect, constants/Roles,
│   │     interfaces/{analytics,domain,requestLog,user}.model, locales/}
│   ├── packages/shared  (@fndom/shared)  vite.base.ts, public/ (favicon, brand icons, map marker), src/{App.vue,
│   │     AppInitializer.vue, i18n.ts, site.ts, router/sharedRoutes.ts, components/, composables/, hooks/,
│   │     interceptors/, analytics/, stores/, constants/, utilities/, validations/, interfaces/, assets/, locales/}
│   │     public/brand/<main|house|wedding|budget|admin>/: each site’s B6 rose icons: favicon.ico (tab),
│   │       apple-touch-icon.png, favicon.svg (header and login), icon-512.png (share image; main has og.png).
│   │       public/favicon.ico is a copy of main’s
│   ├── scripts/         assemble-dist.mjs (joins the apps' builds into dist/); tests for it and for vercel.json
│   ├── Rules: shared never imports @/; the apps never import each other; each package.json names what its own
│   │     code imports.
│   └── Env: the .env files stay at the repo root (vite.base.ts `envDir`); `vite build` stops if
│         VITE_SERVER_BASE_URL is empty.
│
├── BOOT SEQUENCE (apps/<site>/src/main.ts → shared App.vue → AppInitializer.vue)
│   ├── createApp → Pinia → Router → i18n → ElementPlus → provide(SITE, mainSite | houseSite | weddingSite | budgetSite | adminSite) → mount
│   └── AppInitializer: check the session cookie → render app; calls the site's onAuthChange when sign-in changes
│
├── STYLING (packages/shared/src/assets; styles.ts lists the CSS in load order) — Blueprint / CAD (redesign)
│   ├── base.css: palette (--vt-c-* → semantic --color-*, plus --color-primary/accent/danger/success,
│   │     --color-on-primary = text on primary fills (white light, dark brown dark; main.css applies it to
│   │     .bp-btn and Element Plus, never hardcode #fff on a primary background),
│   │     --font-sans IBM Plex Sans, --font-mono JetBrains Mono, --radius 2px, --grid-minor/major);
│   │     body paints an 8px/64px drafting grid. Light = drafting paper + blue ink, Dark = navy + cyan.
│   ├── main.css: .bp-label / .bp-panel (corner ticks) / .bp-dim / .bp-btn utilities (the planner's global
│   │     .room-marker / .measure-label etc. are in apps/house/src/assets/planner.css); Element Plus overrides under
│   │     `:root, html.dark` (2px radius, no shadows, --el-bg/fill/border/text mapped to --color-*)
│   ├── typography.css: headings in mono (no longer re-imports base/main)
│   ├── Fonts: self-hosted via @fontsource (Nunito, Noto Sans SC imported in assets/styles.ts).
│   │     NO Google Fonts — privacy page promises no third-party font calls.
│   ├── Dark mode: .dark on <html>, toggled by theme store
│   ├── Breakpoints: S=425px, M=800px, L=801px+, CALENDAR=1200px+
│   └── Z-order: page content < Leaflet (≤1000) < BottomTabBar 1490 < TopNavigation 1500 <
│         FurnitureBuilder 1600 < Element Plus overlays (2000+) < ToastHost / HouseContextMenu 3000.
│         Keep app chrome below 2000; don't raise Element Plus.
│
├── FIVE SITES, FIVE APPS, ONE DEPLOY
│   ├── What differs is each app's site.ts (`SiteConfig` from @shared/site: `brand` (the site’s /brand/ icon folder), name,
│   │     tagline, header and footer links, menu, phone tabs, onAuthChange). The shared header, menu, footer, tab bar and App.vue
│   │     read it with useSite(), so nothing checks the hostname. Each app has its own locales, routes, index.html.
│   ├── house.awense.com ("Awense House", apps/house): the house planner. Routes `/` (views/house/HouseHomeView:
│   │     the planner, or what it is on a first visit, public), /about (same view, always the explanation),
│   │     /house/view/:token (HouseSharedView, public; same path as before the move so old links work),
│   │     /rail-green (the Rail Green I & II page, public),
│   │     /profile (authGuard), /privacy, /404; every other path, /house included, redirects to `/`. `/` MUST stay
│   │     unguarded. New share links are on this address (houseShares.urlFor = the page's origin). Header/menu:
│   │     brand, language, theme, login/profile; the menu (about, privacy, awense.com) is on wide screens too
│   │     (SiteConfig.menuAlways, since the planner hides the footer). No tab bar (`html.site-house`). The same
│   │     localStorage keys as before (`fndom-house-*`), but per address: layouts saved only in the browser on
│   │     awense.com are not carried over (the user's decision); saved layouts on the account are.
│   ├── wedding.awense.com ("Awense Wedding", apps/wedding): guestbook only. Routes `/` (GuestbookListView; signed
│   │     out it is GuestbookLanding), the
│   │     guestbook pages (/g/:token, /guestbook/wall, /guestbook/:id, /guestbook/privacy), /profile, /privacy,
│   │     /404; /guestbook and every other path redirect to `/`. `/` MUST stay unguarded (the guards send
│   │     signed-out visitors to /?showLogin=true). Header/menu/footer: brand, language, theme, login/profile,
│   │     privacy. No tab bar (`html.site-wedding`, set in its index.html → --tabbar-h 0).
│   ├── budget.awense.com ("Awense Budget", apps/budget): expense tracking. Routes `/` (views/home/HomeView: signed
│   │     out BudgetLanding with the Siri Shortcut SetupGuide folded in it, no popup; signed in the dashboard), /ss-key and
│   │     /profile (authGuard), /privacy, /404; every other path redirects to `/`. `/` MUST stay unguarded. Header/menu:
│   │     brand, language, theme, login/profile, privacy; the footer links back to awense.com. No tab bar
│   │     (`html.site-budget`). Signing out empties the applepay store (site.ts onAuthChange).
│   ├── admin.awense.com ("Awense Admin", apps/admin): the owner's tools. `/` (views/home/HomeView, PUBLIC, no requests
│   │     of its own: signed out SignInPrompt, not SYSTEM_R5 "no access", owner a card per tool), and behind
│   │     systemR5Guard (meta.ownerOnly) /logs, /users, /domains, /analytics, /analytics/:systemKey, /analytics-access,
│   │     /tg-image; /profile, /privacy, /404; every other path redirects to `/`.
│   │     Sends no analytics (main.ts disableAnalytics()), noindex, no tab bar (`html.site-admin`). Signing in by
│   │     dialog brings no roles, so site.ts onAuthChange calls composables/useOwner.loadRoles(); signing out
│   │     empties the analytics store and leaves an owner page. The server checks the role on every request.
│   │     STEP-UP: owner pages also need an emailed 6-digit code. Their guard sends the owner to
│   │     `/unlock?redirect=` (views/unlock/UnlockView, same-app paths only) before any admin request. The token
│   │     (stores/stepUp) is in memory only, so a reload or new tab asks again; interceptors/stepUp.ts adds
│   │     `X-Admin-Step-Up` to API requests only and returns to /unlock on 403 `admin_step_up_required`.
│   │     Sign-out drops it. Code by button press only (POST /auth/admin/step-up/request, then /verify).
│   │     awense.com's old /admin and /analytics addresses redirect here (/admin and /admin/users → /users).
│   ├── awense.com (apps/main): no guestbook pages at all. vercel.json `redirects` (host-matched: awense.com,
│   │     www, fndom-fe.vercel.app) send /g/:token, /guestbook and /guestbook/* to the same path on
│   │     wedding.awense.com (no fragment in the destination, so the wall's #key survives), and /apple-pay and /ss-key
│   │     to budget.awense.com (/ and /ss-key), and /house and /house/view/:token to house.awense.com (/ and the
│   │     same path). Host match is exact: never add one that matches a subdomain. Its Wedding (footer only),
│   │     House and Budget links are the full address: a SiteLink path may be another site's
│   │     (RouteUtils.isExternalPath; the phone menu then renders a plain <a>, since RouterLink can't leave the app).
│   ├── DEPLOY: one Vercel project (fndom-fe) serves every host. `npm run build` builds each app (bundles in
│   │     assets/<app>/), then scripts/assemble-dist.mjs joins them into one dist/: assets/<app>/,
│   │     sites/<app>.html, the public files once, and NO dist/index.html (Vercel serves a file before a
│   │     rewrite, so it would win on every host). The root vercel.json picks the page by host name; every host
│   │     without a rule (awense.com, fndom-fe.vercel.app, previews) gets main.
│   │     A new app = apps/<name> with a vite.config.ts that calls appConfig, plus a rewrite for its host
│   │     (the test fails until every app has one). VITE_SERVER_BASE_URL is set once, on that project.
│   └── Sign-in cookie is on .awense.com (all sites); localStorage is per address. Backend allow-lists
│         (CORS, analytics system origins) need every address.
│
├── LANDING PAGES (2026-12-27: what a signed-out visitor sees first on main, wedding, house and budget; not admin)
│   ├── packages/shared/src/components/landing/LandingPage.vue — title / lead / note + `#actions` and `#art`,
│   │     `#cards`, "What you can do" features, "How to start" steps, "Good to know", one SignInPrompt block
│   │     (`.signin`), default slot last. Headings are `landing.heading.*`; each page passes its own words.
│   │     In light mode it darkens --color-primary so white button text reads, and sets the hyperlink colours
│   │     again from it (they are computed on :root). No words go on the gradient.
│   ├── main    views/home/MainLanding (from HomeView while signed out): a card per site (`a.tile`, sites.ts)
│   │     with what it is and what it needs. `landing.*` in apps/main locales.
│   ├── wedding views/guestbook/GuestbookLanding (from GuestbookListView while signed out): "Create your
│   │     guestbook" (sign-in), "Watch a demo" (/guestbook/wall?demo&show, new tab), art = GuestScene +
│   │     AvatarSprite. `guestbook.landing.*`.
│   │     Try it yourself (`#cards`, TryDemo): the big screen beside a guest's phone, all in the browser (no API or
│   │     socket, nothing stored). 1000px up it is in the page (screen and phone frame both 560px tall; any
│   │     narrower and the screen's drawing gets too thin), else a "Try it" button opens it full screen
│   │     under the hash `#try` (Close / Esc / Back; the page behind is locked by `html.try-open`). DemoBoard is
│   │     lazy, so a phone fetches it on the tap. DemoWall draws the wall's render at a fixed TRY_HEIGHT (430: the
│   │     ribbon clears the couple). Guests walk as far up as on the wall; no note rises above the couple's
│   │     feet (one with no room over its speaker goes under their name), notes are placed biggest first and never
│   │     on one another (bubbles.clearOfNotes), and none settles where the gold arrow will be (drawFrame's
│   │     `notesBelowCouple`, TRY_DRAW; the live wall leaves it off). DemoPhone is the REAL PhoneController / WishForm / CharacterPicker on a stand-in
│   │     (stores/guestControls + utilities/guestbook/tryParty), so it never touches a real guest's session. Secret
│   │     note and "Make my own" are hidden by CSS. `guestbook.landing.try.*`.
│   ├── budget  views/home/BudgetLanding (from HomeView while signed out): "How to set it up" opens and scrolls to
│   │     SetupGuide (with its consent line), which is folded away in a shared Collapsible. `budget.landing.*`.
│   ├── house   views/house/HouseHomeView at `/`: the planner, or HouseLanding on a first visit = signed out, no
│   │     ?showLogin=true and no `fndom-house-welcomed` / `-layout-v1` / `-tips-seen` (utilities/welcome.ts).
│   │     The planner chunk (and three.js) loads only when it is shown; an open planner is never swapped back.
│   │     `/about` (menu "About this planner") always shows HouseLanding. "Start planning" and the shared
│   │     view's "Open the planner" set the welcomed flag. Art: FloorPlanArt (SVG of the sample home, no
│   │     three.js). The route hides the footer, so HouseLanding links to /privacy. The document scrolls, not a
│   │     box inside it (the keys then work without a click).
│   │     `house.landing.*`.
│   ├── Scroll: LandingPage jumps to the top when you sign in on it, so the tool opens at its top.
│   └── Meta: each app's index.html has description, og:* and twitter:card (English; og:image is
│         https://<host>/brand/<app>/icon-512.png, main’s is /brand/main/og.png). No og:url or canonical. Each also
│         links its own /brand/<app>/favicon.ico and apple-touch-icon.png (scripts/__tests__/brand.test.ts; a
│         missing /brand file answers 200 with a page, so check the file, not the status).
│
├── ROUTER (apps/<site>/src/router/index.ts + packages/shared/src/router/sharedRoutes.ts: /profile, /privacy, /404)
│   │
│   ├── PUBLIC (no auth) — awense.com unless marked (house), (wedding) or (budget)
│   │   ├── /                      home → views/home/HomeView — signed out: MainLanding. Signed in: greeting banner
│   │   │     (daily tip) and one card per site: Wedding (https://wedding.awense.com), Budget
│   │   │     (https://budget.awense.com), House (https://house.awense.com). PUBLIC, no guard:
│   │   │     the guards send signed-out visitors to /?showLogin=true. /dashboard redirects here (useNav
│   │   │     redirectToDashboard and PageBackButton's default also go to '/').
│   │   ├── /                      (house) house → house/HouseHomeView → HousePlannerView (3D HDB floor plan +
│   │   │     furniture planner), or HouseLanding on a first visit. PUBLIC (no guard; the draft is in localStorage).
│   │   │     meta: { fullbleed: true, hideFooter: true } — App.vue reads route.meta.fullbleed
│   │   │     (edge-to-edge, overflow hidden) and route.meta.hideFooter. Lazy chunk; three.js
│   │   │     is its own manualChunk (vendor-three).
│   │   ├── /about                 (house) about → house/HouseHomeView → HouseLanding, always. PUBLIC.
│   │   ├── /house/view/:token     (house) house-view → house/HouseSharedView — PUBLIC, read-only shared house.
│   │   ├── /rail-green            (house) rail-green → railgreen/RailGreenView — PUBLIC, scrolling page with
│   │   │     footer: Rail Green I & II in 3D (components/house/railgreen/, three/railgreen/scene.ts, lazy
│   │   │     chunk); data in constants/railgreen/{data,facts}.ts, logic in utilities/{railGreen,siteModel}.ts,
│   │   │     strings in locales/railgreen.{en,zh}.ts. In the menu (site.ts) and a card on HouseLanding.
│   │   │     All blocks are treated alike: never preselect or highlight one.
│   │   ├── /camera                camera → camera/CameraDashboardView — live previews + remote start/stop for
│   │     phones running the fndom-react-native recorder app. AUTH REQUIRED (authGuard). "Add phone" claims the
│   │     6-digit code shown on the phone (ApiRoute.CAMERA.CLAIM, rate-limited server-side), grid of
│   │     CameraDeviceTile (2 per row, 1 on phones): canvas preview (createImageBitmap, newest-frame-wins),
│   │     online/REC/elapsed/battery/free space/heat/preview fps/dropped frames, quality select, start/stop,
│   │     remove (el-popconfirm); Start all / Stop all + start offset from phone acks; stale overlay after 3 s
│   │     without a frame. Nav: TopNavigation + MobileNavigation (signed in only). Protocol:
│   │     qindom/docs/camera-protocol.md (master copy).
│   ├── /                      (budget) budget → views/home/HomeView — PUBLIC, no guard. Signed out: BudgetLanding
│   │     (no popup), holding components/applepay/SetupGuide (the four steps, DBS/UOB/Citi guides, the SMS
│   │     endpoint; step 1's key controls are a `#key` slot). Signed in: applepay/ApplePayDashboardView.
│   ├── /g/:token              (wedding) guestbook-guest → guestbook/GuestView — PUBLIC, meta.bare. Wedding guest's phone,
│   │     made for children and grandparents: one question a screen, large type (guest.css), and every step fits
│   │     common phones without scrolling. The step is in the hash, so the phone's Back button goes back one:
│   │     '' CharacterPicker (six ready-made people) → #name NameForm → joined → #secret WishForm `note-only` (a
│   │     note to the couple, or Skip; the same, headed by why, once only secret notes are left) → #wish WishForm
│   │     (a message is already chosen: the owner's choices (`event.wishes`, utilities/guestbook/wishes) or the
│   │     standard six; own words 100 / secret note 500; 3 messages and 3 secret notes, counted apart) → ''
│   │     PhoneController (hold-to-walk, say hi,
│   │     jump: one HOP_MS hop on the wall and on the phone's GuestScene, no restart while airborne,
│   │     "Show my wish" with the wall's cooldown mirrored in the store). #look LookEditor (parts, colours, on-device
│   │     selfie colours) before or after joining. GuestScene, on every step, is the garden with the guest's own
│   │     character, who asks the questions and says what went wrong. One QR per guestbook; no table seats.
│   │     Taps are ignored for 400ms after a step changes (double taps). With no saved language the page follows
│   │     a Chinese phone (apps/wedding/src/i18n.ts). While a moment plays on the wall, a line over the title says so
│   │     (store.moment, from the socket's `cue`, which arrives only if a wall got it), so the controls never move.
│   │     While a farewell plays, PhoneController greys the arrows and Jump with a goodbye line, and Say hi too unless
│   │     the room view shows their character still in the room (it tells `farewell`: none / in / out); a wave then
│   │     is drawn on their way out. With the plain picture only a `cue` says one is on: the couple's, or the one
│   │     the server sends when the lead screen starts a march-in or farewell itself.
│   │     On PhoneController a real guest sees the big screen itself (RoomPicture → RoomView, a chunk of its own):
│   │     a close-up following their character, tap for the whole screen (held on it, with no tap offered, through a
│   │     farewell and while their guest is out of the room), the couple during a moment, what is said
│   │     in a strip below. It sends `watch` only while shown and visible; with no screen, its switch off, 12s of
│   │     silence, another scene version, a short or sideways window, no canvas, a missing chunk or a slow phone it
│   │     is GuestScene again, at the same height. The landing page's demo has no `room`, so keeps GuestScene.
│   ├── /guestbook/wall#<key>  (wedding) guestbook-wall → guestbook/WallView — PUBLIC, meta.bare. LED screen canvas
│   │     world; `?demo[&tables=n&guests=n]` rehearses with fake guests (`&show` plays the whole day, `&show=cake`
│   │     one moment). Toolbar + keys 1–9 (moments), G farewell (goodbye; not F), 0/L evening, P all, S/Esc stop: local to that
│   │     screen. The couple start away: what needs them is greyed until the grand march-in; "Reset the stage" (no
│   │     key, set apart) takes them off again (GUESTBOOK LOGIC → THE STAGE).
│   │     When the server asks (`report`), it sends where everyone is, 4× a second at most and only what changed;
│   │     the toolbar's "Show the room on phones" (remembered, StorageKey.GUESTBOOK_ROOM) turns that off and
│   │     gives the lead to another screen; one that phones are not following says so beside the switch.
│   │     H, or its button, keeps the toolbar off the screen until H again (StorageKey.GUESTBOOK_BAR_OFF).
│   │     It also tells the server what it plays (`played`: moments, lights, stop, reset; numbered and kept until
│   │     the server's `ack`, never from a demo), for the replay and for a screen opened or reconnected later (what
│   │     any open screen plays counts for the day), and where the couple are (`stage`), so that
│   │     the server turns down what must wait. A reset from the couple's phone it reports too: the server writes
│   │     one down as it is asked for, and moves it to when the screen did it. It says `hush` when something done
│   │     at the screen drops a moment still waiting, or cuts a farewell short; phones then leave that unsaid.
│   │     Contract: qindom/docs/guestbook-protocol.md.
│   ├── /                      (wedding) guestbook-list → guestbook/GuestbookListView — own guestbooks and
│   │     create (cap 5). Public: signed out it shows GuestbookLanding (no popup), loads once signed in
│   │     and clears on sign-out. /guestbook redirects here. Creating takes "I'm one of the couple" or the
│   │     couple's email, and a ConsentCheckbox; books with `isCreator: false` don't count towards the cap.
│   ├── /guestbook/:id         (wedding) guestbook-manage → guestbook/GuestbookManageView — creator or couple (others get
│   │     "not found"): SessionControls (open/pause), MomentsPanel (send a wedding moment to every open wall,
│   │     POST /guestbook/admin/events/:id/cue; `refused` while the couple are away, said in a toast; "Reset the
│   │     stage" set apart, kept by the server even with no screen open), ExtrasPanel (0–40 extra characters for atmosphere, set by number: POST
│   │     /guestbook/admin/events/:id/extras {avatars}; hidden when the server sends no `extraCount`), "Replay the day"
│   │     (→ /guestbook/:id/replay), ModerationList (CSV; only the couple's account (`event.isCouple`) is offered
│   │     secret notes: NotesUnlockDialog emails a code, the store keeps the 30-minute unlock in memory and sends
│   │     it as X-Guestbook-Unlock (also kept by the replay; "Lock now", expiry, sign-out and 401 take the notes
│   │     down); they stay covered until asked for, one by one, as the page may be projected; others read
│   │     "Only the couple can read it"; the CSV has notes only while unlocked; re-reads every 10s unless the tab is hidden or a confirm is open; a 401 clears
│   │     the page), CoupleAccess (whose email reads the notes, masked for others; change it:
│   │     POST …/couple-email, greyed once a note has arrived unless this is the couple), SessionSettings (title, tables), ChoicesPanel (up to 6 message choices for the phones: ready-made
│   │     ones or their own with an icon; POST event `wishes`, null = the standard six, confirmed first if it drops
│   │     their own words; it and the replay are hidden when the server sends no `wishes`),
│   │     SessionLinks (guest QR + link and wall link, each in a shared common/Collapsible; Print of the one QR stays
│   │     outside, `qrcode`), delete (`canDelete`: the creator, or the couple once the creator has no account;
│   │     else greyed).
│   │     meta.bare: App.vue renders only the page + ToastHost, AppInitializer skips the session check
│   │     (shared composables/useBareRoute). Join token is redacted from analytics (shared utilities/redact).
│     Bare pages send no analytics (the venue shares one IP limit). /guestbook/privacy is the
│     policy without chrome, for guests.
│   ├── /guestbook/:id/replay  (wedding) guestbook-replay → guestbook/ReplayView — creator or couple (authGuard),
│   │     meta.bare. One day played back on WallView itself (its `source` prop takes the place of the socket;
│   │     its `bar` slot holds one line with the "Secret notes" switch (couple only, behind the same
│   │     emailed code) and ReplayTimeline, and under it
│   │     play/pause, restart, 1/2/4×, day. The two share a line so that the bar, which lies over the couple's
│   │     way in, is no taller for them; it is on top so that their 44px to touch reach up past the bar, not
│   │     off the screen's foot.
│   │     ReplayTimeline: the day as a range input with a mark for each moment played (momentsOf: no lights, Stop
│   │     or Reset), and the clock, over which lies an unseen <select> of those moments ("time name"; a pick plays on
│   │     from its start, and one picked by pointer takes the bar down). The line follows the pointer itself. Only
│   │     the time moves while it is held (slot `hold` keeps the bar up); source.advance makes the jump once
│   │     150 ms pass with no other asked: onwards the player `seek`s the same model, back `renew` hands it a
│   │     new one, run from the day's start. Nothing is fetched again and WallView is not remounted. Paused
│   │     stays paused; a replay that ran out plays on when taken back.
│   │     Data: GET /guestbook/admin/events/:id/replay, timed by utilities/guestbook/replay (days run
│   │     4am–4am, the busiest first; quiet cut to 3 s, moments whole; 3.5 s between messages; of what was played
│   │     before the first arrival or message, only what a reset cleared is left out). Every start
│   │     fetches anew and only the newest answer is taken. Where the day cannot be had (no answer, 5xx, 429) the
│   │     copy fetched before plays, saying so; on any refusal it is dropped. It ends once no message or welcome is
│   │     waiting. WallModel is `lively` there: guests
│   │     stroll, wave and jump by themselves.
│   │     Secret notes (off each time it is opened; one confirm a visit): GET …/replay/notes, anew at every
│   │     start, shown by ReplayNotes in WallView's `side` slot, a column right of the picture, or below it when
│   │     upright or narrow (there a bar with no row of its own lies over the foot of the notes, never the picture;
│   │     a tap on the notes brings it up, scrolling them does not).
│   │     The canvas is only scaled down (CSS), never laid out again, so the couple stay
│   │     clear. A note comes out when the replay's clock reaches when it was written (notesOut), all once it is
│   │     over; the list drifts at a reading pace, held by Pause or a hand (steps with reduced motion). The
│   │     notes never reach the wall model, the canvas or a socket.
│   ├── /privacy               privacy → PrivacyPolicyView — PUBLIC static privacy policy (IP/analytics,
│   │     email verification, cookies, third parties). Copy in `privacy.*` locale keys; section list
│   │     (numbered keys per section) is the SECTIONS const in the view. Linked from FooterNavigation.
│   │     The Contact section renders components/privacy/ContactForm.vue: email (reply address) +
│   │     message + hidden `website` honeypot → POST ApiRoute.CONTACT.MESSAGE (qindom /contact/message,
│   │     relayed to the owner's Telegram, nothing stored). Caps in constants/ContactLimits.ts.
│   │     Deliberately high-friction: collapsed behind a small text link, then an "I've read the
│   │     policy" checkbox gate before fields show; 30-char message minimum (frontend only); no
│   │     "send another" after success.
│   ├── /404                   404 → UnauthorizedView (all sites)
│   │   ├── /bus                   bus → bus/HomeView — geolocation-based nearest busstop + live LTA arrivals
│   │
│   ├── AUTH REQUIRED (authGuard)
│   │   ├── /profile               profile → ProfileView (all sites)
│   │   └── /ss-key                (budget) ss-key → ss-key/SsApiKeyView — generic
│   │         "ss_" API key management (generate/regenerate/revoke), used by
│   │         whichever Siri Shortcuts integration needs it — currently Apple
│   │         Pay only. Split out of the removed Baby Tracker feature (was
│   │         BabyTrackerView's "API Key" tab, backed by src/stores/babyTracking.ts
│   │         — the key itself was never baby-specific, just misnamed by
│   │         association); backend moved qindom's src/baby/BabyApiKey.* to
│   │         src/ss-api-key/SsApiKey.*, mounted at /api/ss-key (was /api/baby)
│   │
│   └── ADMIN ONLY (systemR5Guard — SYSTEM_R5 role)
│       ├── /workbench             workbench → WorkbenchView
│       ├── /flat                  flat → flat/HomeView
│       └── (admin) /logs, /users, /domains, /analytics[/:systemKey], /analytics-access, /tg-image
│           (admin also needs the emailed-code unlock at /unlock, see BOOT SEQUENCE)
│
├── ROUTE GUARDS (packages/shared/src/hooks/useRouteGuards.ts)
│   ├── authGuard            — ask the server if the session cookie is valid
│   ├── systemR5Guard        — SYSTEM_R5 role required
│   └── landingGuard         — unused
│
├── GUESTBOOK LOGIC (apps/wedding/src/utilities/guestbook/) — pure, unit-tested: wallModel (server messages → actors,
│     movement, bubbles, moments, who the arch welcomes by name, who the gold arrow points at), moments (Director:
│     which of MOMENTS plays and for how long, play-all, evening, bouquet catcher, whether the couple are on stage;
│     where it puts them), farewell (where each guest is on the way out, from their number and the time), day (the
│     wedding day a time belongs to, 4am–4am), bubbles
│     (max 3, queue, idle rotation, placement clear of tables/guests, countdown ring), world (scenery tables either
│     side of the carpet, entrance, pond walls, standing places on the lawns, walking), sprite (original code-drawn
│     avatar in letter grids, outlined; each look painted once and cached), cast (the ready-made characters),
│     render (canvas: backdrop, then each frame), postcard (the same garden on the phone), icons (small pictures for
│     the phone's buttons, and the arrow), selfie (region average → palette), socket (reconnect; no retry on
│     4000/4401), sessions, demo, tryParty (the landing page's demo: pretend room + phone stand-in), text,
│     links, wishes (the message choices a phone shows), replay (a day → timeline → player that feeds the wall,
│     or seeks it onwards without drawing; its moments, and which secret notes are out by then).
│     Constants: constants/Guestbook.ts (WISH_TEMPLATES, MAX_WISHES and the lengths, as qindom has them)
│   The room on a phone: the wall alone decides, the phone only mirrors. scene (what the wall reports; positions
│     in ten-thousandths of the floor, and `stage`: where the couple are and who has walked back in), mirror
│     (MirrorModel: a WallModel fed by `room` frames, gliding), camera (follow, turn to the couple; NEVER cuts the
│     couple in half), phoneView (draws drawWorld zoomed, then names,
│     notes and the arrow in phone pixels, none over the couple). Both sides lay the room out from (tables, wall
│     size) alone: a change to that geometry must bump SCENE_VERSION (room.test.ts pins it). render.drawWorld is
│     shared by wall, demo and phone; drawCalls.test.ts pins what the wall draws, call by call.
│   EXTRAS: a guest with `nickname` '' is a character the owner added (wallModel.isExtra; a real name can't be
│   blank). It walks in unannounced (no arch welcome or arrow), has no name tab on wall or phone, never catches the
│   bouquet, and strolls by itself in WallModel.tick (rest 3–10 s, 2–6 steps of 250 ms; never into a pond or onto or
│   across the carpet; not while paused or marching; `random` through the constructor for tests). Phones only mirror.
│   The constructor's `lively` (replay only) gives every guest the same stroll, and a wave or a jump now and then.
│   THE STAGE (a real day): the couple are 'away' until the grand march-in, 'here' until a Farewell has run, then
│     'gone' (garden empty, thank-you ribbon). Reset → 'away', every guest back. What needs them
│     (constants.needsCouple: all but march, lights, stop, reset) waits: greyed on the screen, refused by the server
│     (200, `refused`) when every open screen says they are not here. One picked during the march-in waits for them
│     to arrive. Farewell (G): guests leave in parties by the arch (farewell.departure; ~21 s whatever the head
│     count), then the couple wave and walk down the carpet, last (22.5–32.5 s). Whoever presses or joins afterwards
│     walks back in (wallModel.back). A screen opened mid-day takes the stage from the snapshot's `recent`
│     (wallModel.restore), with the snapshot's `newcomers` (joined since the last farewell, counted only when it
│     takes that farewell from `recent`) in the room; one back from a lost line catches up, going no further back
│     than what was last done at it. Whoever wrote since a goodbye walks in to say it, on a screen back, opened or
│     refreshed (the snapshot's `now` gives each message's age); a note from before it, unhidden later, brings
│     nobody back. A new day starts 'away', also on a screen left out of sight through it. The phone's welcome card
│     and the landing page's "Try it" keep the couple.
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
│     evening overlay with lamp pools), lettering (ribbon and signs; one ribbon at the top of the screen says the
│     couple's names, or a moment's headline in their place). A new moment = MOMENTS/MOMENT_MS, a case
│     in moments.coupleAt + festivities, a locale name/phone line, and the same id in qindom's GUESTBOOK_CUES.
│     Notes are put away for the march-in, first dance and photo (director.holdsNotes); in other moments they keep
│     off one fixed area (moments.coupleArea, a `firm` obstacle: it also moves notes already up).
│     Screens under ~430px high (~570px past 24 tables) paint at 1x.
│
├── STORES (Pinia; apps/<site>/src/stores and packages/shared/src/stores)
│   ├── guestControls.ts    — (wedding) not a store: useGuestControls() = what PhoneController / WishForm read
│   │         (`me, connection, greetWait, outcome, drafts, sending, act, sendMessage`), injected, else the store
│   │         below. Only the landing page's demo provides it; keep those two screens going through it
│   ├── guestbookGuest.ts   — (wedding) guest phone: phases (join/live/closed/invalid), one stored session
│   │         per guestbook (utilities/guestbook/sessions, StorageKey.GUESTBOOK_SESSIONS), REST + /guestbook/ws/phone. Also
│   │         what they have begun to write (drafts) and how the last message is doing (sending, outcome).
│   ├── guestbookAdmin.ts   — (wedding) creator/couple: guestbook list, create/delete, the notes unlock, the one on screen (guests, messages,
│   │         extras, message choices, rotate links, CSV export built by the server), and the replay's data and
│   │         secret notes (a 401 clears what is on screen; site.ts `onAuthChange` locks on sign-out).
│   ├── authentication.ts   — (shared) login, register, OTP verify, logout (the session is a cookie); exposes rules + registerRules (computed, locale-reactive)
│   ├── layoutState.ts      — (shared) 10 dialog/nav toggles (loginDialog, loadingDialog, etc.)
│   ├── theme.ts            — (shared) dark/light mode (persisted to localStorage)
│   ├── applepay.ts         — (budget) fetch/list Apple Pay transactions + updateCategory; reset() on sign-out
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
│   ├── housePlan.ts        — (house) house planner: items, selection, mode (arrange|3d), camera preset,
│   │         measure state, undo/redo (100), localStorage `fndom-house-layout-v1`, import/export JSON,
│   │         custom catalogue items, conflicts (wall/item overlap via utilities/houseGeometry.ts);
│   │         toasts via useToast + i18n.global.t; displayName() localises catalogue names
│   ├── ssApiKey.ts         — (budget) generic ss_ key: fetchApiKeyStatus, generateApiKey,
│   │         revokeApiKey (stores the raw key in localStorage StorageKey.SS_API_KEY
│   │         on generate — not that the frontend actually sends it anywhere itself,
│   │         Shortcuts calls the API directly; this is just for the reveal-once UI)
│   ├── analytics.ts        — (admin) dashboards and their settings (see ANALYTICS)
│   ├── houseLayouts.ts     — (house) saved house layouts (see HOUSE PLANNER)
│   ├── houseShares.ts      — (house) share links for a layout (see HOUSE PLANNER)
│   ├── houseFacing.ts      — (house) which way the flat faces, whether it is mirrored and has the side window
│   │                        (see FENG SHUI & SUN)
│   └── houseInsights.ts    — (house) state of the feng shui & sun panel (see FENG SHUI & SUN)
│
├── MODULES (pages / views; awense.com, paths under apps/main/src unless said)
│   │
│   ├── WORKBENCH  /workbench
│   │   (route /workbench, SYSTEM_R5 only; NOT the home page. No featureFlags store/feature guards exist — gating = authGuard / systemR5Guard / landingGuard)
│   │   └── WorkbenchView.vue — dashboard landing
│   │
│   ├── AUTH
│   │   ├── LoginView.vue  (packages/shared/src/components/views, like ProfileView)
│   │   └── ProfileView.vue  (/profile, auth required)
│   │
│   ├── HOUSE PLANNER  (house.awense.com `/`; under apps/house/src) — public, localStorage
│   │   ├── views/house/HousePlannerView.vue — layout (toolbar / canvas+legend / info bar) + keyboard
│   │   │     shortcuts (arrows nudge 5cm, Shift 1cm, R, Del, Ctrl+Z / Shift+Z / Y, Esc) + PNG download
│   │   ├── components/house/{PlannerCanvas,Toolbar,FurniturePicker,RoomLegend,InfoBar}.vue
│   │   │     Toolbar layout: one primary row (Arrange hammer / View eye mode toggle, picker, Rotate/Duplicate/Delete only while a piece is selected, undo/redo, save chip, Layouts, More); "More" is a popover (outside-click / Esc closes) grouped Tools / Plan / File + Shortcuts; view controls (mode-dependent: Arrange shows Fit/Zoom/Labels/Clearance/Measure, View shows 3D/Top/Eye presets + Fit/Zoom/Labels; Fit, Zoom, Labels, Clearance, Measure) live in components/house/ViewPanel.vue, an always-visible top-left stage overlay (no toggle; wraps into a strip on phones); wall-tool row appears below when active. Touch: one finger = drag/orbit, two fingers = pan OR pinch-zoom (scene.ts twoFingerLock locks to whichever the fingers do more of). Phones (<760px): ViewPanel collapses behind a "View" toggle (top-left, matchMedia), RoomLegend top-right, FurnitureMenu bottom-right (36vh max); all start collapsed.
│   │   ├── SHARE LINKS + FURNITURE MENU (2026-11-09): public route `/house/view/:token` (name `house-view`, no guard) -> views/house/HouseSharedView.vue: fetches ApiRoute.HOUSE_SHARE.VIEW (qindom /house/view/:token, public), `store.viewShared(data)` shows it read-only in View (3D) mode (housePlan.readOnly: save() skipped, user's draft held in memory and restored by `leaveShared()` on unmount; houseLayouts autosave/updateCurrent are blocked while readOnly). "Share" toolbar button -> stores/houseShares.ts + components/house/ShareDialog.vue (login required; snapshot of layoutData() -> link; copy / list / revoke; ApiRoute.HOUSE_SHARE.*). components/house/FurnitureMenu.vue = bottom-right collapsible list of pieces grouped by room with W × D × H cm (same figures as the print sheet; click = select + zoom), mounted in BOTH HousePlannerView and HouseSharedView.
│   │   ├── SAVED LAYOUTS (2026-11-04): stores/houseLayouts.ts + components/house/LayoutsDialog.vue ("Layouts" toolbar button)
│   │   │     against ApiRoute.HOUSE_LAYOUT.* (qindom /house-layout, signed in). Save as new / update current / load (one undo step via
│   │   │     housePlan.applyLayout) / delete (inline confirm). Payload = housePlan.layoutData() (same as Export JSON). Logged out:
│   │   │     dialog shows sign-in prompt; planner still uses localStorage. Cleared on sign-out.
│   │   ├── QoL (2026-11-09): double-click / double-tap a piece (interaction.ts `registerTap`, 350 ms / 24 px, works for mouse + touch + after
│   │   │     a no-move press that began a drag) -> hooks.onEdit -> select + openBuilder(true). Keys: Enter = edit shape (ignored on a focused
│   │   │     button), Ctrl/Cmd+D = duplicate.
│   │   ├── WALL SNAP + LABELS (2026-11-09): dragging a piece within 15 cm of a wall face (and running alongside it) snaps it flush —
│   │   │     houseGeometry.snapFlush (flush to walls AND other pieces' footprints, plus edge-alignment with touching neighbours; 15 cm) -> housePlan.snapDrag -> interaction onMove (Alt held = off); uses the edited walls
│   │   │     (wallBoxes). Labels (quiet style, 2026-11-10): the selected piece always shows a chip with name + "W × D × H cm" (W/D swapped when turned 90/270); the toolbar "Labels" toggle (store.showLabels, localStorage `fndom-house-labels`, default on) adds faint name-only text on pieces >= 0.9 m long. furnitureMesh adds a CSS2DObject per labelled piece (PieceLabel); `.item-label` / `.is-selected` in assets/planner.css; PlannerCanvas.labelOf builds it, re-syncs on locale change.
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
│   │   │     (housePlan.addWall splits the host into remainders >= 10 cm) - no erase first. Windows are not walls: `FloorPlan.windows` (constants/houseplan/floorplan.ts) is drawn and counted only where a wall still stands under its span (utilities/windows.ts), so stored walls, drafts and share links are unchanged.
│   │   ├── QoL BATCH (2026-11-11):
│   │   │     • Size fields: InfoBar W/D/H number inputs (cm, plan orientation) -> housePlan.setSelectedSize (stretches own `parts`, keeps the piece in the plan, disabled when locked).
│   │   │     • Autosave + status: houseLayouts store tracks `savedSnapshot` (= house.exportJson() at last save/load) -> `dirty`/`status` (local|saved|unsaved|saving|error),
│   │   │       toolbar chip (click = save now) + "Autosave" toggle (localStorage `fndom-house-autosave`, default on; 2 s debounce, silent updateCurrent(true), never saves an empty plan).
│   │   │       `detach()` after sample/import/delete so those become new drafts instead of overwriting the open saved layout. beforeunload prompt in HousePlannerView while unsaved.
│   │   │     • Shortcuts sheet: ShortcutsDialog.vue (`?` / toolbar "?"), store.helpOpen; `F` = zoom to selection / fit plan (scene.zoomToRect / fitPlan, PlannerCanvas.zoomToSelection).
│   │   │     • PlannerHints.vue: empty-plan card (Sample home) + one-time tips card (store.tipsSeen, localStorage `fndom-house-tips-seen`; hidden < 760 px).
│   │   │     • Distance guides: houseGeometry.nearestGaps -> store.guidesFor -> interaction.showGuides (blue line + cm label to the nearest wall/piece on each side) while dragging/resizing.
│   │   │     • Room totals: floorplan.hdb5RoomAreas + roomIdAt (approximate rects per numbered room) -> store.roomContents; RoomLegend shows a count badge (title = contents) + "Outside rooms".
│   │   │     • Rotate handle: `.rotate-handle` CSS2D circle above the selected piece; click = +90 (rotateSelected), drag = free angle (store.beginRotate/rotateTo, one undo step): whole degrees, clicks onto 0/90/180/270 within 4°, Shift = 15° steps, Alt = no snapping. Rotation is any angle (cleanItem keeps 0.1°): InfoBar Rot field (setSelectedRotation), `[` / `]` = ±15° (rotateBy). houseGeometry: isQuarterTurn/planSize (w/d swap only at quarter turns), footprint = bounding box at free angles, itemPolygon + SAT in findConflicts (itemsOverlap/itemHitsRect); frontZone null for free angles (no 'tight' check); corner resize handles hidden for free angles (resizable().quarter).
│   │   │     • Print / PDF: utilities/housePrint.ts (hidden iframe + window.print): current view image (WebGL canvas only, so no CSS2D labels/room numbers) + furniture list grouped by room.
│   │   │     • Undo toasts: store.toastUndo on delete / cut / clear all (Undo only acts if that delete is still the latest history entry).
│   │   ├── SAMPLE HOME (2026-11-07): constants/houseplan/presets.ts `couplesHome` (20 catalogue pieces for two: main bedroom,
│   │   │     gaming room = Bedroom 2, closet room = Bedroom 3, study nook, living/dining, kitchen). Toolbar "Sample home" (More row)
│   │   │     -> housePlan.applyLayout (one undo step; inline confirm when items exist). Conflict- and clearance-warning-free, with no window blocked.
│   │   ├── FENG SHUI & SUN (components/house/insights/, stores/{houseFacing,houseInsights}.ts,
│   │   │     three/house/insights.ts, utilities/{compass,sun,polygon}.ts + utilities/fengshui/): docked panel,
│   │   │     bottom sheet below 760px on screens over 500px tall (else beside the plan), marked for interest only. The flat faces the side with the living room
│   │   │     windows; set by Rail Green 5-room unit or by hand, kept in localStorage `fndom-house-facing`. Birth
│   │   │     year and gender stay inside PersonalDirections.vue; never store or send them. Mirrored flats: the
│   │   │     scene's plan and overlay groups are flipped on x and pointer positions converted back, so layout data
│   │   │     stays in plan coordinates. Only Rail Green I's 5-room stacks have the main bedroom's side window
│   │   │     (`sideWindow` on the stack, `side: true` on the window in floorplan.ts; flats set by hand have a
│   │   │     switch). A share link carries the flat's shape only (`?mirrored=1` and/or `?noSideWindow=1`, never
│   │   │     block, unit or direction), and the shared view takes it from the link, never from the visitor's own
│   │   │     setting. The panel's button stands beside the info line under the plan (never on the plan or in the
│   │   │     toolbar), and saved or printed pictures leave the panel's drawing out.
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
│   │   └── constants/houseplan/{floorplan,furniture}.ts — typed data (add a plan = new FloorPlan,
│   │         point activePlan at it); room/furniture names are i18n keys (house.rooms.rN /
│   │         house.furniture.<id>); utilities/houseGeometry.ts; interfaces/House.model.ts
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
│   ├── APPLE PAY  (budget.awense.com `/` when signed in; under apps/budget/src)
│   │   └── ApplePayDashboardView.vue — transactions logged by the bank-SMS Shortcut (ingested via qindom's
│   │         api-key-gated /v2/ss/ap/sms, see siri-shortcut/ApplePay.v2.controller.ts; the V1 "When Apple Pay is
│   │         used" route was removed Nov 2026, old v1 rows still list) plus manual entries. Table (cards on phones),
│   │         newest first; a category filter (el-select)
│   │         above narrows the table + the total-spent summary block; each
│   │         row's Category cell is its own el-select (filterable +
│   │         allow-create, categoryOptions merges ApplePayCategories.ts'
│   │         starter list with whatever's already been used), calling
│   │         applepay store's updateCategory on change — v-model binds
│   │         straight to the row object from the store's array, mutate-in-place
│   │
│   └── ADMIN  (admin.awense.com; under apps/admin/src/components/views) — SYSTEM_R5 only
│       ├── logs/LogsView.vue       (/logs) — qindom's 7-day request log (ApiRoute.ADMIN.REQUEST_LOGS + _SUMMARY):
│       │     debounced search, status / method / day chips and a source select (which site or caller; other hosts can
│       │     be typed), errors first, a source column, expandable rows (source, user, IP, error or stack as plain text), copy id, "Show older" by cursor. `?requestId=` finds and opens one request.
│       ├── users/UserManagementView.vue  (/users) — filter by name/email/ID, role drawer, read-back confirm (the
│       │     button arms after 500 ms); your own SYSTEM_R5 is locked. Role labels: constants/Roles + admin.roles.*.
│       │     A user's `id` is qindom's 8-character external id, shown on the row: the `userId` in the request log.
│       ├── domains/DomainsView.vue  (/domains) — awense.com subdomains (ApiRoute.ADMIN.DOMAINS, DELETE_DOMAIN;
│       │     qindom /domains does the Vercel + Cloudflare calls): status per provider, add, "Finish setup" and
│       │     retry for half-done changes, remove after typing the name; locked names have no remove. Names being removed are
│       │     kept in localStorage (`admin.domains.removing`), so a half-done removal offers "Finish removing".
│       ├── tools/TgImageAdminView.vue    (/tg-image) — add / remove bot admins and a "Gets alerts" box per admin
│       │     (ApiRoute.TG_IMG.ADMIN.RECEIVES_ALERTS; crash alerts, contact messages, wedding visit notices), with a
│       │     warning when no ticked admin has sent the bot /start (`hasStarted`; those who haven't are tagged). Admins
│       │     are keyed by telegramUserId; no database id is used.
│       └── tools/AnalyticsAccessView.vue  (/analytics-access) — per analytics system: edit allowed origins (ApiRoute.ANALYTICS.ADMIN_*).
│
├── COMPONENTS (packages/shared/src/components/ unless said)
│   ├── common/
│   │   ├── AppIcon.vue, EmptyState.vue, OtpInput.vue, PageBackButton.vue, PasswordChecklist.vue,
│   │   │   SignInPrompt.vue, StableWidth.vue, StatPill.vue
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
│   ├── navigations/  — what each one links to comes from the site's config (see FIVE SITES)
│   │   ├── TopNavigation.vue      — 64px sticky header: the site’s rose (/brand/<brand>/favicon.svg) + mono AWENSE wordmark, primary
│   │   │     links (none on the house, wedding and budget sites; Workbench, House, then Budget + Camera when signed in; Logs, Users, Analytics for the owner on admin),
│   │   │     EN/中 toggle,
│   │   │     SVG theme toggle, login/profile, hamburger (≤960px, every width with menuAlways; tab bar stays
│   │   │     ≤800px) → MobileNavigation. Sticky now
│   │   │     works: main.css uses overflow-x:clip (was hidden, which made #app a scroll container).
│   │   ├── FooterNavigation.vue   — modules + general links; hidden on meta.hideFooter routes
│   │   ├── MobileNavigation.vue   — numbered drawing-index menu (dialog): links for the header's pages +
│   │   │     Profile, buttons for Login/Logout (login dialog opens on the menu's @closed, so focus returns to
│   │   │     the menu button). At ≤359px the header hides the language toggle + theme button and this menu
│   │   │     shows them instead (CSS media query only).
│   │   └── BottomTabBar.vue       — phone tabs (awense.com only)
│   ├── dialogs/LoadingDialog.vue
│   ├── dialogs/DeleteAccountDialog.vue — ProfileView danger zone, two steps. GET /auth/account/delete/check lists the
│   │     guestbooks affected (secret notes: export reminder, links to the manage page, a required tick);
│   │     password → POST /auth/account/delete/code; the emailed code → POST /auth/account/delete
│   ├── privacy/ContactForm.vue, ConsentCheckbox.vue, ConsentDialog.vue (see PRIVACY CONSENT)
│   ├── views/ — LoginView, PrivacyPolicyView, UnauthorizedView, authenticated/ProfileView
│   └── (apps/main/src/components) cards/flat/{FlatAnalysisCard, BusstopInformationComponent, ResalePriceSection},
│         map/FlatMapComponent.vue (Leaflet map) · (apps/house/src/components) house/ (see HOUSE PLANNER)
│
├── PRIVACY CONSENT (packages/shared/src/components/privacy/; version in constants/Privacy.ts)
│   ├── ConsentCheckbox.vue — unticked; link to the policy (`path`: /guestbook/privacy for guests, else /privacy)
│   │     in a new tab; the form's button stays enabled and sets `error` when pressed without a tick.
│   ├── Used in four places only: LoginView's register step, the guest's NameForm, ContactForm beside Send,
│   │     the wedding's create-guestbook form.
│   │     Each sends `consentVersion`. The budget SetupGuide states it in one line (no box).
│   ├── ConsentDialog.vue (App.vue, not on bare pages) — asks an account once when a session answer says
│   │     `consented: false` (POST ApiRoute.AUTHENTICATE.CONSENT), or sign out. Absent field (older server) =
│   │     never asked. Not shown on /privacy, so the policy can be read.
│   └── A new policy: change `privacy.lastUpdated` (en + zh) and PRIVACY_POLICY_VERSION together (a test
│         checks), and release fndom before qindom's constant (it refuses versions older than its own).
│
├── ANALYTICS (packages/shared/src/analytics/)
│   ├── index.ts               — track() core; fetch POST to VITE_SERVER_BASE_URL/analytics/collect (contract v1: v, screen.{width,height,breakpoint S|M|CALENDAR|L, size small|medium|large}); system='fndom'
│   ├── DASHBOARDS (admin.awense.com): /analytics (AnalyticsHomeView) lists systems from
│   │     apps/admin/src/stores/analytics.ts (GET ApiRoute.ANALYTICS.SYSTEMS — server returns all for SYSTEM_R5,
│   │     none otherwise); /analytics/:systemKey (AnalyticsDashboardView) — KPI tiles, chart.js hourly line
│   │     (24h/7d), horizontal bars + tables for sessions by breakpoint and by size, top pages.
│   └── events.ts              — Analytics.{pageView, authLogin, authRegister, authVerified, authLogout, featureAccess, buttonClick}
│
├── COMPOSABLES (packages/shared/src/composables/)
│   ├── usePermission.ts       — role-based access (module + system level)
│   ├── useBareRoute.ts        — whether the current page is meta.bare
│   ├── useLocale.ts           — language switch
│   ├── usePageTracking.ts     — router.afterEach → Analytics.pageView; called in App.vue. Skips bare pages, and a
│   │         change of only the #part of the page on screen (the wedding demo's `#try`)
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
├── HOOKS (packages/shared/src/hooks/)
│   ├── useRouteGuards.ts      — authGuard, systemR5Guard, landingGuard
│   ├── useNav.ts              — redirectTo*, navigation helpers. redirectToTop for links at the foot of a long
│   │                            page (footer, house landing, the phone menu's site links), signed out only. No router `scrollBehavior`, and no
│   │                            jump when signed in: both lose your place on Back where a page reloads its data
│   ├── useTokenVerification.ts — session check on app init
│   └── useProfileManager.ts   — user profile management
│
├── HTTP / API (packages/shared/src/interceptors/ + packages/shared/src/constants/ApiRoute.ts)
│   ├── HttpClient.ts          — Axios with the session cookie + CSRF header; a 5xx with `X-Request-Id` shows one
│   │     "Reference: req_…" toast with a Copy button (all sites)
│   └── ApiRoute.ts            — all endpoint constants, in groups: AUTHENTICATE, PROFILE, LTA, ADMIN, CONTACT,
│         ANALYTICS, HOUSE_LAYOUT, HOUSE_SHARE, CAMERA, GUESTBOOK, APPLEPAY, TG_IMG,
│         SS_KEY, DATA_GOV_SG
│       └── APPLEPAY: GET list + POST :id/category (mw.auth, the web dashboard), backed by the same
│                 ApplePayService as qindom's api-key-gated /v2/ss/ap/sms (the Shortcuts ingestion endpoint);
│                 uuid-as-public-id; occurred_dt is stamped server-side (Date.now()) rather than trusted from
│                 the Shortcut's own date format
│
├── UTILITIES
│   ├── shared  — RouteUtils (isActivePath, used by the Top/Mobile/BottomTab navigation; isExternalPath), StorageUtils
│   │     (localStorage wrapper; getVisitorSessionId() used by analytics), FileUtils, PasswordUtils, redact
│   ├── house   — houseGeometry, furniturePartsGeometry, housePrint
│   └── wedding — guestbook/ (see GUESTBOOK LOGIC)
│
├── INTERFACES
│   ├── main    — ResaleTransaction, BusstopInformation, BusRouteInformation, MrtStationInformation,
│   │     BusArrivalTiming, OneMapResult, Camera (.model.ts)
│   ├── admin   — analytics, domain, requestLog, user (.model.ts)
│   ├── house   — House.model.ts, RailGreen.model.ts
│   ├── wedding — Guestbook.model.ts
│   ├── budget  — ApplePayTransaction.model.ts
│   └── shared  — forms/LoginForm.model.tsx, AccountDeletion.model.ts
│
├── CONSTANTS
│   ├── shared  — ApiRoute, Breakpoint (S/M/L/CALENDAR), ContactLimits, Country (197 countries), Regex
│   ├── admin   — Roles (role definitions + GRANTABLE_ROLES)
│   ├── house   — houseplan/
│   ├── budget  — ApplePayCategories
│   └── wedding — Guestbook
│
├── VALIDATIONS (packages/shared/src/validations/)
│   ├── LoginFormRules.ts          — getLoginFormRules(t) — accepts t() for i18n messages
│   └── RegisterFormRules.ts       — getRegisterFormRules({ password }, t) — accepts t() for i18n messages
│
├── ROLES & PERMISSIONS
│   ├── Format: {MODULE}_{LEVEL}
│   ├── Modules: TRAVEL, SLP, SYSTEM (PPHS removed Nov 2026; stored PPHS_R* roles are inert)
│   ├── Levels: R3 (officer), R4 (admin), R5 (super admin)
│   ├── SYSTEM_R5 = full platform access
│   └── Checked via the usePermission composable
│
└── ENVIRONMENTS (all from the repo root)
    ├── Dev: npm run dev (awense.com) · npm run dev:house · npm run dev:wedding · npm run dev:budget · npm run dev:admin
    ├── Build: npm run build (type check + vite build for each app, then one dist/) · npm run preview (main only)
    └── Deploy: one Vercel project, root vercel.json (see FIVE SITES). Every response carries
        `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY`
```

## Front page (route '/' on awense.com)
apps/main/src/components/views/home/HomeView.vue: hero banner (greeting and daily tip, `dashboard.workbench.*`
keys) and three site cards (`dashboard.workbench.sites.*`). The movable widget grid and its saved layout were
removed 2026-12-26.
