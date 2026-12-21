// Reads a Goodreads "Export Library" CSV and turns it into clean book objects.
import Papa from 'papaparse';

const clean = (s) => (s ?? '').toString().replace(/\s+/g, ' ').trim();
const cleanIsbn = (s) => clean(s).replace(/[="]/g, ''); // Goodreads wraps ISBNs like ="9780316243919"
const num = (s) => {
  const n = parseFloat(clean(s));
  return Number.isFinite(n) ? n : null;
};

export function parseGoodreads(text) {
  const { data, meta } = Papa.parse(text, { header: true, skipEmptyLines: true });
  if (!meta.fields?.includes('Date Read') || !meta.fields?.includes('Title')) {
    throw new Error("This doesn't look like a Goodreads export. Use “Export Library” on the Goodreads website.");
  }

  return data
    .filter((r) => clean(r['Date Read'])) // only books with a finish date can be placed in a year
    .map((r) => {
      const pages = num(r['Number of Pages']);
      const [y, m, d] = clean(r['Date Read']).split('/').map(Number);
      return {
        id: clean(r['Book Id']) || clean(r['Title']),
        title: clean(r['Title']),
        author: clean(r['Author']),
        isbn13: cleanIsbn(r['ISBN13']),
        isbn10: cleanIsbn(r['ISBN']),
        rating: num(r['My Rating']) || null, // 0 means unrated; decimals like 4.25 are allowed
        pages: pages && pages > 0 ? pages : null,
        originalYear: num(r['Original Publication Year']) ?? num(r['Year Published']),
        dateRead: new Date(y, (m || 1) - 1, d || 1),
        year: y,
        binding: clean(r['Binding']),
        extraNames: !!clean(r['Additional Authors']), // translators, co-authors, editors…
        // filled in later from Open Library:
        subjects: [],
        genre: null,
        covers: [],
        coverIdx: 0,
        filled: {},
      };
    });
}

// Years that have at least one finished book, newest first.
export function availableYears(books) {
  return [...new Set(books.map((b) => b.year))].filter(Boolean).sort((a, b) => b - a);
}
