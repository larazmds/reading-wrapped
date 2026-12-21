# Reading Wrapped

A "Spotify Wrapped" for your books from the last 12 months, built from a Goodreads export. It runs in the browser, so friends and family just open a link. It also works when added to the iPhone Home Screen.

## Run it on your computer

```
npm install      # first time only, and after pulling changes that touch package.json
npm run dev
```

Open the address it prints (http://localhost:5173). The second "Network" address lets you open it on your iPhone while both devices are on the same Wi-Fi.

## Daily routine across two laptops

- Sitting down: **Pull** (VS Code: Source Control → ⋯ → Pull).
- Stopping: **Commit** with a short note, then **Push** (or "Sync Changes").

## Publishing

Every push to `main` (or `master`) builds the app and publishes it to GitHub Pages automatically (see `.github/workflows/deploy.yml`).
The link is `https://<your-github-username>.github.io/reading-wrapped/`.

## How it's organised

| File | What it does |
| --- | --- |
| `src/goodreads.js` | Reads the Goodreads CSV and cleans it up |
| `src/openlibrary.js` | Looks up covers, genres and missing page counts on Open Library |
| `src/genres.js` | Turns Open Library's subject tags into genres |
| `src/stats.js` | Calculates the year's numbers |
| `src/stories.js` | The tap-through Wrapped cards |
| `src/library.js` | The saved library, the 12-month window, what's missing, backups |
| `src/review.js` | Review step: fill in missing data, pick covers (or none), fix genres |
| `src/ranking.js` | Ultimate ranking logic (ratings, then head-to-head for ties) |
| `src/rankui.js` | Ultimate ranking screens |
| `src/covers.js` | Shows covers, with fallbacks when one is missing |
| `src/main.js` | Start-up and screens |
| `src/style.css` | All styling |

Everything stays on the user's device (browser storage). Only titles and ISBNs are sent to Open Library.
