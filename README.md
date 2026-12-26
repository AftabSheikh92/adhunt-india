# AdHunt India

[Open the website](https://adhunt-india.vercel.app/) · [Check the search service](#how-search-works) · [Run locally](#run-locally)

AdHunt helps shoppers in India find sellers they might miss in a regular product search. Enter a product such as **laptop backpack** or a model such as **MJX Hyper Go 10210 RC car** to compare Google India listings with active ads from Facebook and Instagram.

## Using AdHunt

1. Choose **Google + social ads**, **Google only**, or **Social ads only**, then select **Search**.
2. Compare links, listed rupee prices, delivery details and availability. The Google ranking favours product and model matches, available stock and lower listed prices.
3. Filter social ads by platform, advertiser or product terms. **Running today** includes older ads still active at the last check. **Started today** uses the ad's start date in India.
4. Save interesting offers in the current browser. Saved items stay on that device and website address.

The opening MJX comparison is an example dated 26 December 2026. Search to request current results. Check the displayed time, since repeated queries may come from the cache. The provider may omit ads, and some appear on both platforms. Verify final prices, delivery, stock and warranty with each seller.

## Run locally

Use Node.js 24 with npm. The app uses built-in Node modules and has no third-party runtime packages.

```sh
git clone https://github.com/AftabSheikh92/adhunt-india.git
cd adhunt-india
npm test
npm run dev
```

Open [http://127.0.0.1:4377/](http://127.0.0.1:4377/). Without a key, you can view the example and use direct Google and Meta links. Stop the server with Ctrl+C. Restart it after editing the browser assets or worker source.

### Optional local live search

Create a file named `.env.local` at the repository root. Replace the placeholder with your own SerpApi key.

```dotenv
SERPAPI_KEY=replace_with_your_own_key
```

Restart `npm run dev`. Live queries use that key's quota. The local database runs in memory and resets on restart. The deployed service keeps its own limits and credentials. Keep `.env.local` private. Never put the key in frontend JavaScript, screenshots, issues or commits.

## How search works

The browser submits a same-origin JSON request to Vercel. Three server functions validate it and call the existing [AdHunt search service](https://adhunt-india.nearlabel64.chatgpt.site/). That service queries SerpApi and manages the cache and request budget in a D1 database. It holds the server-side key. The Vercel project does not need a copy.

| Endpoint | JSON body | Response |
| --- | --- | --- |
| `POST /api/status` | `{}` | Whether the key and database bindings are configured |
| `POST /api/google` | `{"q":"laptop backpack"}` | Organic Google India results with available price and stock details |
| `POST /api/search` | `{"q":"laptop backpack"}` | Active Meta ads in India and an optional next-page reference |

For another Meta page, send the same `q` with the previous response's `next` and `day`. A query can contain up to 130 characters. Requests need an Origin matching the site and an `application/json` content type.

**Shared limits** are six new provider requests per day in India and 180 per month. A new combined search normally uses two requests. Additional pages use one each. Repeated searches within 30 minutes can reuse results. Failed provider calls also count. Where available, a hashed network identifier limits new requests to four per ten minutes. Vercel visitors can share that limit.

## Project files

| Path | Purpose |
| --- | --- |
| `public/` | Browser interface, ranking, saved items and the dated example |
| `api/` and `lib/handler.js` | Vercel entry points and the shared request handler |
| `backend/index.js` | Search logic, caching, pagination and request limits |
| `backend/google.mjs` and `backend/adverts.mjs` | Provider parameters and result formatting |
| `backend/0000_search_budget.sql` | Database schema and indexes, without any search data |
| `backend/build.mjs`, `preview.mjs` and `local-db.mjs` | Worker build, local HTTP server and SQLite adapter |
| `test.mjs` and `backend/test.mjs` | Offline tests with simulated provider responses |
| `vercel.json` and `.vercelignore` | Vercel routing, security headers, function settings and upload rules |

## Deployment and verification

The Vercel site and the search service are separate deployments. The initial website deployment used Vercel Drop. Pushing to this repository alone does not update either service.

### Vercel website

Use the repository root, the Other framework preset and the `public` output directory. To publish manually from the project folder, link the existing `adhunt-india` project and review the upload list before deploying.

```sh
npx vercel login
npx vercel link
npx vercel deploy --dry
npx vercel deploy --prod
npm run check:live
```

The live check compares the deployed HTML, CSS and JavaScript with this checkout, tests request validation and checks backend readiness. It spends no SerpApi search credits. The current deployment is for personal, non-commercial testing under [Vercel's Hobby terms](https://vercel.com/legal/terms).

### Search service

Run `npm run build:backend` to generate `dist/server/index.js` and the database migration. The build shares the browser assets with Vercel and enables direct links if the service has no key. The build does not publish anything.

For a Sites deployment, supply the target project's `SITES_PROJECT_ID` to the build so it generates the hosting manifest. Bind a D1 database as `DB`, apply the migration to a new database once and configure `SERPAPI_KEY` through the host's secret settings. Keep the existing service active while the Vercel handler points to it. If the service moves, update its origin in `lib/handler.js` and the matching test, then redeploy the website.
