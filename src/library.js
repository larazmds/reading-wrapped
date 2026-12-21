// The saved library: every finished book from Goodreads plus everything added in the review step.
// Saved on this device (browser storage) so later features can build on it.
import { load, save, remove } from './storage.js';

const KEY = 'library';

export function loadLibrary() {
  const lib = load(KEY);
  return lib?.version === 1 && Array.isArray(lib.books) ? lib.books : null;
}

export function saveLibrary(books) {
  // Keys starting with _ are temporary screen state and aren't saved.
  const clean = JSON.parse(JSON.stringify(books, (k, v) => (k.startsWith('_') ? undefined : v)));
  save(KEY, { version: 1, savedAt: new Date().toISOString(), books: clean });
}

export function deleteLibrary() {
  remove(KEY);
}

// A fresh Goodreads export replaces the Goodreads data, but keeps lookups and your own edits.
export function mergeWithSaved(fresh, saved) {
  if (!saved) return fresh;
  const old = new Map(saved.map((b) => [b.id, b]));
  return fresh.map((b) => {
    const o = old.get(b.id);
    if (!o) return b;
    const merged = {
      ...b,
      subjects: o.subjects,
      covers: o.covers,
      coverChoice: o.coverChoice,
      genre: o.genre,
      lookedUp: o.lookedUp,
      source: { ...b.source, genre: o.source?.genre ?? null },
    };
    // Values that came from Open Library or from you win over a missing Goodreads value;
    // values you typed yourself always win.
    for (const field of ['pages', 'originalYear', 'rating', 'format']) {
      const src = o.source?.[field];
      if (src === 'you' || (src === 'openlibrary' && merged[field] == null)) {
        merged[field] = o[field];
        merged.source[field] = src;
      }
    }
    return merged;
  });
}

// ---------- The 12-month window ----------
export function lastTwelveMonths(today = new Date()) {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate() + 1);
  const fmt = (d) => d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  return { start, end, label: `${fmt(start)} – ${fmt(end)}` };
}

export const readDate = (book) => {
  const [y, m, d] = book.dateRead.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const inPeriod = (book, period) => {
  const d = readDate(book);
  return d >= period.start && d <= period.end;
};

// ---------- What's still missing ----------
export const FIELDS = {
  pages: 'Pages',
  originalYear: 'First published',
  rating: 'Your rating',
  format: 'Format',
  genre: 'Genre',
};

export function missingFields(book) {
  const missing = [];
  if (!book.pages) missing.push('pages');
  if (book.originalYear == null) missing.push('originalYear');
  if (!book.rating) missing.push('rating');
  if (!book.format) missing.push('format');
  if (!book.genre || book.genre === 'Unknown') missing.push('genre');
  return missing;
}

// Lets people keep a copy outside the browser (or move it to another device later).
export function downloadLibrary(books, rankingPrefs) {
  const data = { version: 1, exportedAt: new Date().toISOString(), books, rankingPrefs };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `my-reading-library-${new Date().toISOString().slice(0, 10)}.json`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
