# AdHunt India

[Open the website](https://adhunt-india.vercel.app/) · [Check the search service](#how-search-works) · [Run locally](#run-locally)

AdHunt helps shoppers in India find sellers they might miss in a regular product search. Enter a product such as **laptop backpack** or a model such as **MJX Hyper Go 10210 RC car** to compare Google India listings with active ads from Facebook and Instagram.

<!-- GITDIAGRAM:START -->
## 🏗️ Architecture

```mermaid
flowchart TD

subgraph group_shopper["Shopper"]
  node_shopper_2(("Shopper"))
  node_search_and_filter_app["Search and filter app<br/>[app.js]"]
end

subgraph group_api_endpoints["API endpoints"]
  node_google_search_endpoint["Google search endpoint<br/>[google.js]"]
  node_social_ads_endpoint["Social ads endpoint<br/>[search.js]"]
  node_status_endpoint["Status endpoint<br/>[status.js]"]
  node_shared_request_handler["Shared request handler<br/>[handler.js]"]
end

subgraph group_search_service["Search service"]
  node_search_service_2["Search service<br/>[index.js]"]
  node_google_results_normalizer["Google results normalizer<br/>[google.mjs]"]
  node_meta_ads_fetcher["Meta ads fetcher<br/>[adverts.mjs]"]
  node_local_results_database[("Local results database<br/>[local-db.mjs]")]
end

subgraph group_outside_providers["Outside providers"]
  node_serpapi{{"SerpApi"}}
  node_meta_ad_library{{"Meta ad library"}}
end

node_shopper_2 -->|"enters query"| node_search_and_filter_app
node_search_and_filter_app -.->|"requests Google results"| node_google_search_endpoint
node_search_and_filter_app -.->|"requests social ads"| node_social_ads_endpoint
node_search_and_filter_app -.->|"checks readiness"| node_status_endpoint
node_google_search_endpoint -->|"validates request"| node_shared_request_handler
node_shared_request_handler -.->|"forwards search request"| node_search_service_2
node_search_service_2 -.->|"normalizes Google listings"| node_google_results_normalizer
node_search_service_2 -.->|"fetches Meta ads"| node_meta_ads_fetcher
node_search_service_2 -.->|"caches results"| node_local_results_database
node_google_results_normalizer -->|"queries Google India"| node_serpapi
node_meta_ads_fetcher -->|"queries active ads"| node_meta_ad_library

click node_search_and_filter_app "https://github.com/AftabSheikh92/adhunt-india/blob/main/public/app.js"
click node_google_search_endpoint "https://github.com/AftabSheikh92/adhunt-india/blob/main/api/google.js"
click node_social_ads_endpoint "https://github.com/AftabSheikh92/adhunt-india/blob/main/api/search.js"
click node_status_endpoint "https://github.com/AftabSheikh92/adhunt-india/blob/main/api/status.js"
click node_shared_request_handler "https://github.com/AftabSheikh92/adhunt-india/blob/main/lib/handler.js"
click node_search_service_2 "https://github.com/AftabSheikh92/adhunt-india/blob/main/backend/index.js"
click node_google_results_normalizer "https://github.com/AftabSheikh92/adhunt-india/blob/main/backend/google.mjs"
click node_meta_ads_fetcher "https://github.com/AftabSheikh92/adhunt-india/blob/main/backend/adverts.mjs"
click node_local_results_database "https://github.com/AftabSheikh92/adhunt-india/blob/main/backend/local-db.mjs"

classDef toneNeutral fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
classDef toneBlue fill:#dbeafe,stroke:#2563eb,stroke-width:1.5px,color:#172554
classDef toneAmber fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#78350f
classDef toneMint fill:#dcfce7,stroke:#16a34a,stroke-width:1.5px,color:#14532d
classDef toneRose fill:#ffe4e6,stroke:#e11d48,stroke-width:1.5px,color:#881337
classDef toneIndigo fill:#e0e7ff,stroke:#4f46e5,stroke-width:1.5px,color:#312e81
classDef toneTeal fill:#ccfbf1,stroke:#0f766e,stroke-width:1.5px,color:#134e4a
class node_shopper_2,node_search_and_filter_app toneBlue
class node_google_search_endpoint,node_social_ads_endpoint,node_status_endpoint,node_shared_request_handler toneAmber
class node_search_service_2,node_google_results_normalizer,node_meta_ads_fetcher,node_local_results_database toneMint
class node_serpapi,node_meta_ad_library toneRose
```

[Open in GitDiagram](https://gitdiagram.com/AftabSheikh92/adhunt-india)
<!-- GITDIAGRAM:END -->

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
