// Looks books up on Open Library (free, no account needed) to add covers, genres and missing data.
// Runs in the user's own browser; results are cached on their device so each book is only looked up once.
import { load, save } from './storage.js';
import { guessGenre } from './genres.js';

const FIELDS = 'key,title,author_name,number_of_pages_median,subject,cover_i,first_publish_year';
const CACHE_VERSION = 'ol2:';

// "The Girl in the Tower (The Winternight Trilogy, #2)" -> "The Girl in the Tower"; drops subtitles after ":".
export const shortTitle = (t) => t.replace(/\s*\(.*?\)\s*$/, '').split(':')[0].trim();
const norm = (t) => t.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const coverById = (id) => `https://covers.openlibrary.org/b/id/${id}-M.jpg?default=false`;
const coverByIsbn = (isbn) => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`;

async function search(params) {
  const url = 'https://openlibrary.org/search.json?' + new URLSearchParams({ ...params, fields: FIELDS, limit: 1 });
  const res = await fetch(url);
  if (!res.ok) throw new Error('Open Library ' + res.status);
  return (await res.json()).docs?.[0] || null;
}

// Cover options, best first: the user's exact edition (ISBN) → editions with the same title
// → English editions → the work's default cover. The UI steps to the next one if an image is missing.
async function coverCandidates(book, doc) {
  const urls = [book.isbn13, book.isbn10].filter(Boolean).map(coverByIsbn);
  if (doc?.key) {
    try {
      const res = await fetch(`https://openlibrary.org${doc.key}/editions.json?limit=100`);
      const editions = res.ok ? (await res.json()).entries || [] : [];
      const want = norm(shortTitle(book.title));
      const score = (e) =>
        (norm(e.title || '') === want ? 0 : 2) + ((e.languages || []).some((l) => l.key === '/languages/eng') ? 0 : 1);
      editions
        .filter((e) => e.covers?.some((c) => c > 0))
        .sort((a, b) => score(a) - score(b))
        .forEach((e) => urls.push(coverById(e.covers.find((c) => c > 0))));
    } catch {
      /* editions are a nice-to-have */
    }
  }
  if (doc?.cover_i) urls.push(coverById(doc.cover_i));
  return [...new Set(urls)].slice(0, 10);
}

async function lookup(book) {
  const cacheKey = CACHE_VERSION + book.id;
  const cached = load(cacheKey);
  if (cached) return cached;

  let doc = null;
  for (const isbn of [book.isbn13, book.isbn10].filter(Boolean)) {
    doc = await search({ q: 'isbn:' + isbn });
    if (doc) break;
  }
  if (!doc) doc = await search({ title: shortTitle(book.title), author: book.author });
  if (!doc) doc = await search({ q: shortTitle(book.title) + ' ' + book.author.split(' ').pop() });

  const covers = await coverCandidates(book, doc);
  const result = {
    found: !!doc,
    subjects: doc?.subject || [],
    pages: doc?.number_of_pages_median || null,
    firstYear: doc?.first_publish_year || null,
    covers,
  };
  save(cacheKey, result);
  return result;
}

// Applies a lookup result plus anything the user corrected by hand.
export function applyEnrichment(book, r) {
  if (r) {
    book.subjects = r.subjects;
    book.covers = r.covers;
    if (!book.pages && r.pages) {
      book.pages = r.pages;
      book.filled.pages = true;
    }
    if (book.originalYear == null && r.firstYear) {
      book.originalYear = r.firstYear;
      book.filled.originalYear = true;
    }
  }
  book.genre = load('genre:' + book.id) || guessGenre(book.subjects);
  book.coverIdx = load('cover:' + book.id) ?? 0;
}

// Looks up all books, 3 at a time to be polite to Open Library. onProgress(done, total) after each.
export async function enrichBooks(books, onProgress, shouldStop = () => false) {
  const queue = [...books];
  let done = 0;
  async function worker() {
    while (queue.length && !shouldStop()) {
      const book = queue.shift();
      let r = null;
      try {
        r = await lookup(book);
      } catch {
        /* offline or rate-limited: keep the Goodreads data */
      }
      applyEnrichment(book, r);
      onProgress?.(++done, books.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  // Books skipped because the user pressed "skip" still get a genre from any cached data.
  books.filter((b) => !b.genre).forEach((b) => applyEnrichment(b, load(CACHE_VERSION + b.id)));
}
