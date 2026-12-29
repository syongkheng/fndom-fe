# Finderium

## Run and build

Five sites live here: `apps/main` (awense.com), `apps/house` (house.awense.com), `apps/wedding`
(wedding.awense.com), `apps/budget` (budget.awense.com) and `apps/admin` (admin.awense.com, the owner's tools:
request logs, users, domains, analytics), with what they share in `packages/shared`. Use
Node 22, and run everything from the repo root.

- `npm install`
- `npm run dev` runs awense.com (and opens VS Code); `npm run dev:house`, `npm run dev:wedding` and
  `npm run dev:budget` and `npm run dev:admin` run the other sites.
- `npm run build` type-checks and builds each site, then joins them into `dist/`.
- `npm test` (unit), `npm run test:e2e` (browser), `npm run type-check`.

The env files stay at the repo root. A build stops if `VITE_SERVER_BASE_URL` is empty.

## Deploy

One Vercel project serves every site, and a merge to `master` deploys it. The root `vercel.json` builds with
`npm run build`, publishes `dist/` and picks the page by host name: `house.awense.com` gets the house planner,
`wedding.awense.com` the wedding site, `budget.awense.com` the budget site, `admin.awense.com` the owner's tools,
every other host awense.com. The old `/admin` and `/analytics` pages on awense.com redirect there. Old house
planner, guestbook, Apple Pay and API key links on awense.com redirect to their new sites.

The admin tools also ask for a 6-digit code emailed to the owner's account, again after a reload, in a new tab or
after 12 hours. The API enforces it (qindom `src/auth/README.md`); in development no email is sent and `111111`
works. There is no bypass: if the server can't send email, the tools stay shut until that is fixed.

Registering, creating or joining a guestbook and the contact form each need a tick agreeing to the privacy
policy, and accounts from before are asked once. The API records it (needs qindom's consent migration). When the policy
changes, update `privacy.lastUpdated` and `PRIVACY_POLICY_VERSION` (`packages/shared/src/constants/Privacy.ts`,
and qindom's `src/constants/Privacy.ts`) together.

No page of any site may be shown in a frame on another page (`headers` in `vercel.json`).

The admin site's Domains page adds and removes awense.com subdomains on Vercel and Cloudflare for you. A new one
shows awense.com until `vercel.json` gets a rewrite for it.

To add a site, add `apps/<name>` (its `vite.config.ts` calls `appConfig`) and a rewrite for its host in
`vercel.json`. Preview deployments only show awense.com, so try the other sites locally.
A new address also needs adding to qindom's `ALLOWED_ORIGINS`, and to the analytics system's allowed origins
if that list is used.

## Authentication

- Registration [Done]
- Login [Done]
- Token Check [Done]
- User Role [Done]

## Notice

- Create [Done]
- Read [Done]
- Update [Done]
- Delete [Done]
- View Count [Done]
- Poll

## Event

- Create [Done]
- Read [Done]
- Update [Done]
- Delete [Done]
- View Count [Done]

## Profile

- Upload DP [Done]
- Location [Done]
- Change PW [Done]

## Chatroom
