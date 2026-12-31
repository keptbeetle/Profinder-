# Profinder

Profinder is an independent faculty directory and student review site for IIITDM Jabalpur. Students can search by name, timetable code or branch, including partial names and typos. Each profile has an overall review tab and seven separate five-star discussions covering teaching clarity, proxy easiness, phone use, grading, DFP/PR project mentorship, PYQ repetition and lab grading. Faculty profiles show a decimal average and the number of ratings in each category. The overall rating averages the score of each review equally. Each review's score uses the categories the reviewer rated.

The default HUD uses cyan controls and full-color faculty photos. Displayed ratings of 4.0 and up are green, 3.0–3.9 are amber and lower ratings are red. The leaderboard checks `/api/rankings` every five seconds while visible. It pauses in background tabs and backs off after network errors. Vercel can share public ranking totals for two seconds across requests.

## Run locally

Use Node.js 22.13 or later.

```powershell
npm ci
npm run dev
```

Open [Profinder on localhost](http://127.0.0.1:5173). The server creates `storage/reviews.sqlite` on startup. Reviews are shared by everyone visiting the same running instance. An anonymous browser cookie identifies the author's reviews for editing or deletion. Clearing the cookie removes access to those controls for past reviews. The app does not collect student names or emails or verify college enrollment.

For a production build, run `npm run build` and then `npm start`. Use a persistent disk for SQLite. `HOST` and `PORT` control the listen address. `DB_PATH` sets the database path. Set `APP_ORIGIN` to the exact public HTTPS origin when running behind a reverse proxy so write requests validate the correct origin and review cookies use the Secure attribute.

## Run tests

After `npm ci`, run `npm test` for the Node suite. The Playwright suite exercises the production build on desktop Chromium, Firefox, and WebKit, plus an emulated iPhone in WebKit.

```powershell
npx playwright install --only-shell chromium firefox webkit
npm run test:e2e
```

Playwright builds the frontend and starts the app on `127.0.0.1:4174` with an in-memory SQLite database. On Linux, add `--with-deps` to the browser install command to install system dependencies. Failed runs keep traces in `test-results/`.

## Deploy to Vercel

Vercel builds the Vite frontend and serves the API as a Node.js function. Connect a [Turso Marketplace database](https://vercel.com/marketplace/tursocloud) or set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the Vercel project environment. The API creates the review tables on first use. Deploy again after adding the variables. A deployment without the database credentials serves the directory in read-only mode.

The review schema upgrades older databases in place. The migration imports teaching, grading, optional campus ratings and existing comments. The retired Notes & PDFs category stays in the original table and does not count toward the new scores. Database triggers update directory totals whenever a review changes. A text-only overall review does not count as a vote. Faculty review lists load 12 at a time using an indexed cursor. Vercel briefly caches the public leaderboard at the edge. Responses that know which review belongs to the current browser are kept private.

```powershell
npx vercel login
npx vercel link
npx vercel deploy --prod
```

### Production review smoke test

Connect this repository in the Vercel project's Git settings. Once the workflow is on `main`, Vercel's [production promotion event](https://github.com/vercel/repository-dispatch#supported-events) starts **Profinder production smoke test** in GitHub Actions when it promotes a deployment to `profinder-ten.vercel.app`. You can also run it manually from Actions on `main` after a CLI deployment.

The test posts, edits, and deletes a labeled text-only review through the live UI. It checks the result after each reload. If the test fails, it uses the same anonymous session to remove its review via the API and retries cleanup in a separate Actions step if needed.

## Refresh the faculty data

The checked-in snapshot covers the [IIITDM Jabalpur faculty directory](http://faculty.iiitdmj.ac.in/). It includes 64 directory entries and locally optimized faculty portraits. The importer captures the public profile details hosted by the directory and keeps external profile destinations as links.

```powershell
python -m pip install -r scripts/requirements.txt
npm run scrape
```

The 68 faculty codes from the timetable sheet are maintained separately in `shared/directory.js`. Seven timetable entries are absent from the faculty portal. Their local portraits come from IIITDM department pages, its Asi@Connect project, the workshop linked from the institute's news page, and the IIT Kanpur Computational Propulsion Laboratory former members page. All 71 profiles have a local portrait. [CSE web team](https://cse.iiitdmj.ac.in/webteam.php), [ECE faculty](https://ece.iiitdmj.ac.in/faculty.html), [Asi@Connect team](https://asia-connect.iiitdmj.ac.in/People.html), [Asi@Connect experts](https://www.iiitdmj.ac.in/asia-connect.iiitdmj.ac.in/SDP-2_Expert.html), [IIITDM news and events](https://www.iiitdmj.ac.in/news_events.php), [IIT Kanpur former members](https://home.iitk.ac.in/~ashoke/people.php).

Directory portraits load with each displayed batch. Each frame keeps initials visible until its image loads, retries transient failures twice, and retains the initials after a permanent failure. Fixed image bounds prevent photos with different aspect ratios from shifting the cards.

Both SGM and SGD match Gowthaman S. Three directory records have no supplied code. The combined directory has 71 profiles. Staff rows and timetable placeholders are excluded.

The scraper writes `data/faculty.json`, `data/faculty-details.json`, and WebP portraits in `public/faculty/`. Restart the server after refreshing those files. Build again if serving the production bundle.
