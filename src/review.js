// Review step: fill in what's missing, pick covers (or none) and correct genres.
// Every change is saved straight away to the library on this device.
import { coverHTML, refreshCovers, esc, cleanTitle } from './covers.js';
import { GENRES } from './genres.js';
import { FIELDS, missingFields, readDate } from './library.js';

const SOURCE_LABEL = { goodreads: 'Goodreads', openlibrary: 'Open Library', you: 'you' };

export function showReview(root, books, { onSave, onDone, intro = false }) {
  let filter = books.some((b) => missingFields(b).length) ? 'missing' : 'all';
  const byNewest = [...books].sort((a, b) => readDate(b) - readDate(a));

  root.innerHTML = `
    <div class="page review">
      <header class="review-head">
        <div>
          <p class="kicker">${intro ? 'Step 2 of 2' : 'Your books'}</p>
          <h1>Review your books</h1>
          <p class="muted">Fill in anything that's missing, choose the right cover (or none) and check the genres.
          Changes are saved on this device as you go.</p>
        </div>
        <div class="tabs" role="tablist">
          <button data-filter="missing" role="tab"></button>
          <button data-filter="all" role="tab"></button>
        </div>
      </header>
      <div class="review-list"></div>
      <div class="sticky-bar"><span class="muted" id="summary"></span><button class="button" id="done">Save & continue</button></div>
    </div>`;

  const list = root.querySelector('.review-list');

  function updateTabs() {
    const missing = books.filter((b) => missingFields(b).length).length;
    const [m, a] = root.querySelectorAll('.tabs button');
    m.textContent = `Needs attention (${missing})`;
    a.textContent = `All books (${books.length})`;
    m.classList.toggle('active', filter === 'missing');
    a.classList.toggle('active', filter === 'all');
    root.querySelector('#summary').textContent = missing
      ? `${missing} book${missing === 1 ? '' : 's'} still missing something. You can carry on anyway.`
      : 'Everything is filled in.';
  }

  function render() {
    const shown = filter === 'missing' ? byNewest.filter((b) => missingFields(b).length) : byNewest;
    list.innerHTML = shown.length
      ? shown.map(rowHTML).join('')
      : `<p class="empty">Nothing missing. Nice! Switch to “All books” to check covers and genres.</p>`;
    updateTabs();
  }

  root.querySelectorAll('.tabs button').forEach(
    (btn) =>
      (btn.onclick = () => {
        filter = btn.dataset.filter;
        render();
      })
  );
  root.querySelector('#done').onclick = () => {
    onSave();
    onDone();
  };

  // ----- Edits -----
  const bookOf = (el) => books.find((b) => b.id === el.closest('[data-row]').dataset.row);
  const refreshRow = (book) => {
    const row = list.querySelector(`[data-row="${CSS.escape(book.id)}"]`);
    row.querySelector('.missing-chips').innerHTML = chipsHTML(book);
    row.classList.toggle('complete', !missingFields(book).length);
    updateTabs();
  };

  list.addEventListener('change', (e) => {
    const el = e.target;
    const field = el.dataset.field;
    if (!field) return;
    const book = bookOf(el);
    let value = el.value.trim();
    if (field === 'pages' || field === 'originalYear' || field === 'rating') {
      value = value === '' ? null : Number(value);
      if (value != null && !Number.isFinite(value)) value = null;
      if (field === 'rating' && value != null) value = Math.min(5, Math.max(0.25, Math.round(value * 4) / 4));
      if (field === 'pages' && value != null) value = Math.max(1, Math.round(value));
    }
    if (value === '') value = null;
    book[field] = value;
    book.source[field] = value == null || value === 'Unknown' ? null : 'you';
    el.closest('label').querySelector('.source').textContent = value == null ? '' : 'by you';
    el.classList.toggle('is-missing', value == null || value === 'Unknown');
    onSave();
    refreshRow(book);
  });

  list.addEventListener('click', (e) => {
    const thumb = e.target.closest('[data-choice]');
    if (!thumb) return;
    const book = bookOf(thumb);
    if (thumb.dataset.choice === 'link') {
      const url = prompt('Paste the address of a cover image (it should start with https://):', '');
      if (!url || !/^https:\/\/\S+$/i.test(url.trim())) return;
      book.coverChoice = url.trim();
    } else {
      book.coverChoice = thumb.dataset.choice;
    }
    book._broken = false;
    book._autoIdx = 0;
    onSave();
    const row = thumb.closest('[data-row]');
    row.querySelector('.thumbs').outerHTML = thumbsHTML(book);
    refreshCovers(book);
  });

  render();
}

function chipsHTML(book) {
  const missing = missingFields(book);
  return missing.length
    ? missing.map((f) => `<span class="chip warn">${FIELDS[f]} missing</span>`).join('')
    : '<span class="chip ok">Complete</span>';
}

function sourceText(book, field) {
  const s = book.source?.[field];
  return s ? `from ${SOURCE_LABEL[s]}`.replace('from you', 'by you') : '';
}

function fieldHTML(book, field, input) {
  return `<label class="field"><span>${FIELDS[field]}</span>${input}<em class="source">${sourceText(book, field)}</em></label>`;
}

function thumbsHTML(book) {
  const custom = book.coverChoice && !['auto', 'none'].includes(book.coverChoice) && !book.covers.includes(book.coverChoice);
  const options = [...book.covers, ...(custom ? [book.coverChoice] : [])];
  const isSelected = (url, i) => book.coverChoice === url || (book.coverChoice === 'auto' && i === (book._autoIdx || 0));
  return `<div class="thumbs">
    ${options
      .map(
        (url, i) => `<button class="thumb ${isSelected(url, i) ? 'selected' : ''}" data-choice="${esc(url)}" title="Use this cover">
          <img src="${esc(url)}" alt="" loading="lazy" data-thumb></button>`
      )
      .join('')}
    <button class="thumb none ${book.coverChoice === 'none' ? 'selected' : ''}" data-choice="none" title="Show no cover">No cover</button>
    <button class="thumb none" data-choice="link" title="Use an image from the web">Paste link</button>
  </div>`;
}

function rowHTML(book) {
  const missing = missingFields(book);
  const cls = (f) => (missing.includes(f) ? 'is-missing' : '');
  const date = readDate(book).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `
  <article class="review-row ${missing.length ? '' : 'complete'}" data-row="${esc(book.id)}">
    ${coverHTML(book, 'review-cover')}
    <div class="review-body">
      <div class="review-title">
        <h3>${esc(cleanTitle(book.title))}</h3>
        <p class="muted">${esc(book.author)} · finished ${date}</p>
        <div class="missing-chips">${chipsHTML(book)}</div>
      </div>
      <div class="fields">
        ${fieldHTML(book, 'pages', `<input type="number" min="1" inputmode="numeric" data-field="pages" class="${cls('pages')}" value="${book.pages ?? ''}" placeholder="e.g. 320">`)}
        ${fieldHTML(book, 'originalYear', `<input type="number" inputmode="numeric" data-field="originalYear" class="${cls('originalYear')}" value="${book.originalYear ?? ''}" placeholder="e.g. 1952">`)}
        ${fieldHTML(book, 'rating', `<input type="number" min="0.25" max="5" step="0.25" inputmode="decimal" data-field="rating" class="${cls('rating')}" value="${book.rating ?? ''}" placeholder="1–5">`)}
        ${fieldHTML(
          book,
          'format',
          `<select data-field="format" class="${cls('format')}"><option value="">Choose…</option>${['Print', 'Ebook', 'Audio']
            .map((f) => `<option ${book.format === f ? 'selected' : ''}>${f}</option>`)
            .join('')}</select>`
        )}
        ${fieldHTML(
          book,
          'genre',
          `<select data-field="genre" class="${cls('genre')}">${GENRES.map(
            (g) => `<option ${g === (book.genre || 'Unknown') ? 'selected' : ''}>${g}</option>`
          ).join('')}</select>`
        )}
      </div>
      <div class="cover-picker"><span class="muted small">Cover</span>${thumbsHTML(book)}</div>
    </div>
  </article>`;
}
