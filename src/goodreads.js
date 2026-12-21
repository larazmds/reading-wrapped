// Reads a Goodreads "Export Library" CSV and turns it into clean book objects.
import Papa from 'papaparse';

const clean = (s) => (s ?? '').toString().replace(/\s+/g, ' ').trim();
const cleanIsbn = (s) => clean(s).replace(/[="]/g, ''); // Goodreads wraps ISBNs like ="9780316243919"
const num = (s) => {
  const n = parseFloat(clean(s));
  return Number.isFinite(n) ? n : null;
};

export function formatOf(binding) {
  const b = clean(binding).toLowerCase();
  if (!b || b.includes('unknown')) return null;
  if (/audio|audible/.test(b)) return 'Audio';
  if (/kindle|ebook|e-book|nook|digital/.test(b)) return 'Ebook';
  return 'Print';
}

export function parseGoodreads(text) {
  const { data, meta } = Papa.parse(text, { header: true, skipEmptyLines: true });
  if (!meta.fields?.includes('Date Read') || !meta.fields?.includes('Title')) {
    throw new Error("This doesn't look like a Goodreads export. Use “Export Library” on the Goodreads website.");
  }

  return data
    .filter((r) => clean(r['Date Read'])) // only books with a finish date can be placed in time
    .map((r) => {
      const pages = num(r['Number of Pages']);
      const rating = num(r['My Rating']);
      const originalYear = num(r['Original Publication Year']) ?? num(r['Year Published']);
      const format = formatOf(r['Binding']);
      const [y, m, d] = clean(r['Date Read']).split('/').map(Number);
      return {
        id: clean(r['Book Id']) || clean(r['Title']),
        title: clean(r['Title']),
        author: clean(r['Author']),
        isbn13: cleanIsbn(r['ISBN13']),
        isbn10: cleanIsbn(r['ISBN']),
        dateRead: `${y}-${String(m || 1).padStart(2, '0')}-${String(d || 1).padStart(2, '0')}`,
        rating: rating || null, // 0 means unrated; decimals like 4.25 are allowed
        pages: pages && pages > 0 ? pages : null,
        originalYear,
        format,
        extraNames: !!clean(r['Additional Authors']), // translators, co-authors, editors…
        // Added later by Open Library or by the user:
        subjects: [],
        covers: [], // cover image options, best first
        coverChoice: 'auto', // 'auto' = best available, 'none' = no cover, or a chosen image address
        genre: null,
        lookedUp: false,
        // Where each value came from: 'goodreads', 'openlibrary' or 'you'
        source: {
          pages: pages && pages > 0 ? 'goodreads' : null,
          originalYear: originalYear != null ? 'goodreads' : null,
          rating: rating ? 'goodreads' : null,
          format: format ? 'goodreads' : null,
          genre: null,
        },
      };
    });
}
