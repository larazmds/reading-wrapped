// App start-up and the main screens:
// upload → finding covers & genres → review → home (Wrapped, Ultimate ranking, review, backup).
import './style.css';
import { parseGoodreads } from './goodreads.js';
import { enrichBooks } from './openlibrary.js';
import { computeStats } from './stats.js';
import { registerBooks, esc } from './covers.js';
import { showStories } from './stories.js';
import { showReview } from './review.js';
import { showRanking } from './rankui.js';
import { loadPrefs } from './ranking.js';
import {
  loadLibrary,
  saveLibrary,
  deleteLibrary,
  mergeWithSaved,
  lastTwelveMonths,
  inPeriod,
  missingFields,
  downloadLibrary,
} from './library.js';
import { remove } from './storage.js';

const app = document.getElementById('app');
let books = []; // the whole library
const period = lastTwelveMonths();
const recent = () => books.filter((b) => inPeriod(b, period));
const persist = () => saveLibrary(books);

// ---------- Upload ----------
function showUpload(error = '') {
  const returning = !!loadLibrary();
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">${returning ? 'Update your books' : 'Step 1 of 2'}</p>
      <h1 class="hero">Your year in books</h1>
      <p class="muted">Upload your Goodreads export to see everything you read in the last 12 months
      (${esc(period.label)}).${returning ? ' Your earlier edits, covers and rankings are kept.' : ''}</p>
      <label class="button big">Choose Goodreads file<input type="file" accept=".csv,text/csv" hidden id="file"></label>
      ${error ? `<p class="error">${esc(error)}</p>` : ''}
      <details class="help">
        <summary>How do I get my Goodreads file?</summary>
        <ol>
          <li>Open <b>goodreads.com</b> in a browser (the Goodreads app can't export). On iPhone, use Safari and tap <b>aA → Request Desktop Website</b>.</li>
          <li>Go to <b>My Books</b>, then <b>Import and export</b> under Tools.</li>
          <li>Click <b>Export Library</b>, wait a moment, then click the download link that appears.</li>
          <li>Come back here and choose the downloaded file.</li>
        </ol>
      </details>
      ${returning ? '<button class="link-button" id="cancel">Cancel</button>' : ''}
      <p class="muted small">Your file stays on your device. Only book titles and ISBNs are sent to Open Library to find covers and genres.</p>
    </div>`;
  app.querySelector('#cancel')?.addEventListener('click', showHome);
  app.querySelector('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const fresh = parseGoodreads(await file.text());
      books = mergeWithSaved(fresh, loadLibrary());
      registerBooks(books);
      persist();
      if (!recent().length) throw new Error(`No books with a “Date Read” between ${period.label} were found in this file.`);
      lookUp();
    } catch (err) {
      showUpload(err.message);
    }
  };
}

// ---------- Finding covers & genres ----------
async function lookUp() {
  const todo = recent().filter((b) => !b.lookedUp);
  if (!todo.length) return review(true);
  let skipped = false;
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">Getting ready</p>
      <h1>Finding covers & genres</h1>
      <div class="meter"><span id="meter"></span></div>
      <p class="muted" id="progress">0 / ${todo.length}</p>
      <button class="link-button" id="skip">Skip</button>
    </div>`;
  app.querySelector('#skip').onclick = () => {
    skipped = true;
    persist();
    review(true);
  };
  await enrichBooks(
    recent(),
    (done, total) => {
      if (skipped) return;
      app.querySelector('#progress').textContent = `${done} / ${total}`;
      app.querySelector('#meter').style.width = (done / total) * 100 + '%';
    },
    () => skipped
  );
  persist();
  if (!skipped) review(true);
}

function review(intro = false) {
  showReview(app, recent(), { onSave: persist, onDone: showHome, intro });
}

// ---------- Home ----------
function showHome() {
  const stats = computeStats(books, period);
  const needs = recent().filter((b) => missingFields(b).length).length;
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">Reading Wrapped · ${esc(period.label)}</p>
      <h1 class="hero">${stats.count} books in the last 12 months</h1>
      <button class="button big" id="play">▶ Play my Wrapped</button>
      <button class="button secondary" id="rank">🏆 Ultimate ranking</button>
      <button class="button secondary" id="review">Review my books${needs ? ` <span class="badge">${needs}</span>` : ''}</button>
      <div class="home-links">
        <button class="link-button" id="upload">Upload a newer Goodreads export</button>
        <button class="link-button" id="download">Download a backup of my library</button>
        <button class="link-button" id="delete">Delete my data from this device</button>
      </div>
    </div>`;
  app.querySelector('#play').onclick = () => showStories(app, computeStats(books, period), { onClose: showHome });
  app.querySelector('#rank').onclick = () => showRanking(app, recent(), { onBack: showHome });
  app.querySelector('#review').onclick = () => review(false);
  app.querySelector('#upload').onclick = () => showUpload();
  app.querySelector('#download').onclick = () => downloadLibrary(books, loadPrefs());
  app.querySelector('#delete').onclick = () => {
    if (!confirm('Delete your saved books, edits and rankings from this device? This can’t be undone.')) return;
    deleteLibrary();
    try {
      localStorage.clear(); // also removes cached lookups and ranking decisions
    } catch {}
    books = [];
    showUpload();
  };
}

// ---------- Start ----------
remove('csv'); // left over from the first version of the app
const saved = loadLibrary();
if (saved?.length) {
  books = saved;
  registerBooks(books);
  showHome();
} else {
  showUpload();
}
