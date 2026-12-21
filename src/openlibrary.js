// Looks books up on Open Library (free, no account needed) to add covers, genres and missing data.
// Runs in the user's own browser; raw results are cached on their device so each book is only looked up once.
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

// Cover options, best first: the exact edition (ISBN) → editions with the same title
// → English editions → the work's default cover.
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

// Adds a lookup result to a book without overwriting anything the user typed in.
function applyLookup(book, r) {
  book.lookedUp = true;
  if (!r) {
    if (book.source.genre !== 'you') book.genre = 'Unknown';
    return;
  }
  book.subjects = r.subjects;
  book.covers = r.covers;
  if (!book.pages && r.pages) {
    book.pages = r.pages;
    book.source.pages = 'openlibrary';
  }
  if (book.originalYear == null && r.firstYear) {
    book.originalYear = r.firstYear;
    book.source.originalYear = 'openlibrary';
  }
  if (book.source.genre !== 'you') {
    book.genre = guessGenre(book.subjects);
    book.source.genre = book.genre === 'Unknown' ? null : 'openlibrary';
  }
}

// Looks up every book not looked up yet, 3 at a time to be polite to Open Library.
export async function enrichBooks(books, onProgress, shouldStop = () => false) {
  const todo = books.filter((b) => !b.lookedUp);
  const queue = [...todo];
  let done = 0;
  async function worker() {
    while (queue.length && !shouldStop()) {
      const book = queue.shift();
      let r = null;
      let failed = false;
      try {
        r = await lookup(book);
      } catch {
        failed = true; // offline or rate-limited: try again next time
      }
      if (!failed) applyLookup(book, r);
      onProgress?.(++done, todo.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}
