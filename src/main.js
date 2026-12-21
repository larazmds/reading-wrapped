// App start-up and the screens: upload → looking up books → home (stories / your books).
import './style.css';
import { parseGoodreads, availableYears } from './goodreads.js';
import { enrichBooks, applyEnrichment } from './openlibrary.js';
import { computeStats } from './stats.js';
import { registerBooks, esc } from './covers.js';
import { showStories } from './stories.js';
import { showReview } from './review.js';
import { load, save, remove } from './storage.js';

const app = document.getElementById('app');
let books = [];
let year = null;

// ---------- Upload ----------
function showUpload(error = '') {
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">Reading Wrapped</p>
      <h1 class="hero">Your year in books</h1>
      <p class="muted">Upload your Goodreads export and get a summary of everything you read.</p>
      <label class="button big">Choose Goodreads file<input type="file" accept=".csv,text/csv" hidden id="file"></label>
      ${error ? `<p class="error">${esc(error)}</p>` : ''}
      <details class="help">
        <summary>How do I get my Goodreads file?</summary>
        <ol>
          <li>Open <b>goodreads.com</b> in a browser (the Goodreads app can't export). On iPhone, use Safari and tap <b>aA → Request Desktop Website</b>.</li>
          <li>Go to <b>My Books</b>, then <b>Import and export</b> under Tools.</li>
          <li>Tap <b>Export Library</b>, wait a moment, then tap the download link that appears.</li>
          <li>Come back here and choose the downloaded file (it's in the <b>Files</b> app under Downloads).</li>
        </ol>
      </details>
      <p class="muted small">Your file stays on your device. Only book titles and ISBNs are sent to Open Library to find covers and genres.</p>
    </div>`;
  app.querySelector('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      start(text);
      save('csv', text);
    } catch (err) {
      showUpload(err.message);
    }
  };
}

// ---------- Parse + look up ----------
function start(csvText) {
  books = parseGoodreads(csvText);
  if (!books.length) throw new Error('No finished books with a “Date Read” were found in this file.');
  registerBooks(books);
  const years = availableYears(books);
  year = load('year') && years.includes(load('year')) ? load('year') : years[0];
  lookUpYear();
}

async function lookUpYear() {
  const yearBooks = books.filter((b) => b.year === year);
  let skipped = false;
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">Getting ready</p>
      <h1>Finding covers & genres</h1>
      <div class="meter"><span id="meter"></span></div>
      <p class="muted" id="progress">0 / ${yearBooks.length}</p>
      <button class="link-button" id="skip">Skip</button>
    </div>`;
  app.querySelector('#skip').onclick = () => {
    skipped = true;
    yearBooks.forEach((b) => !b.genre && applyEnrichment(b, null));
    showHome();
  };
  await enrichBooks(
    yearBooks,
    (done, total) => {
      if (skipped) return;
      app.querySelector('#progress').textContent = `${done} / ${total}`;
      app.querySelector('#meter').style.width = (done / total) * 100 + '%';
    },
    () => skipped
  );
  if (!skipped) showHome();
}

// ---------- Home ----------
function showHome() {
  const years = availableYears(books);
  const stats = computeStats(books, year);
  app.innerHTML = `
    <div class="page center">
      <p class="kicker">Reading Wrapped</p>
      <h1 class="hero">${stats.count} books in ${year}</h1>
      <button class="button big" id="play">▶ Play my ${year} Wrapped</button>
      <button class="button secondary" id="review">Check my books</button>
      <label class="muted">Year
        <select id="year">${years.map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
      </label>
      <button class="link-button" id="reset">Use a different file</button>
    </div>`;
  app.querySelector('#play').onclick = () => showStories(app, computeStats(books, year), { onClose: showHome });
  app.querySelector('#review').onclick = () =>
    showReview(app, computeStats(books, year).books, { onBack: showHome });
  app.querySelector('#year').onchange = (e) => {
    year = Number(e.target.value);
    save('year', year);
    lookUpYear();
  };
  app.querySelector('#reset').onclick = () => {
    remove('csv');
    showUpload();
  };
}

// ---------- Start ----------
const saved = load('csv');
if (saved) {
  try {
    start(saved);
  } catch {
    showUpload();
  }
} else {
  showUpload();
}
