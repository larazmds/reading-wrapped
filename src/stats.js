// Crunches one year of books into the numbers the story cards show.

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString('en-GB', { month: 'long' })
);

function formatOf(binding) {
  const b = binding.toLowerCase();
  if (/audio|audible/.test(b)) return 'Audio';
  if (/kindle|ebook|e-book|nook|digital/.test(b)) return 'Ebook';
  return 'Print';
}

export function computeStats(allBooks, year) {
  const books = allBooks.filter((b) => b.year === year).sort((a, b) => a.dateRead - b.dateRead);
  const withPages = books.filter((b) => b.pages);
  const pages = withPages.reduce((t, b) => t + b.pages, 0);

  // Pages per day: whole year for past years, up to today for the current one.
  const now = new Date();
  const start = new Date(year, 0, 1);
  const end = year === now.getFullYear() ? now : new Date(year, 11, 31);
  const days = Math.max(1, Math.round((end - start) / 86400000) + 1);

  // Months
  const months = MONTHS.map((name, i) => {
    const list = books.filter((b) => b.dateRead.getMonth() === i);
    return { name, count: list.length, pages: list.reduce((t, b) => t + (b.pages || 0), 0) };
  });
  const biggestMonth = [...months].sort((a, b) => b.count - a.count || b.pages - a.pages)[0];

  // Authors
  const byAuthor = {};
  books.forEach((b) => (byAuthor[b.author] ||= []).push(b));
  const topAuthors = Object.entries(byAuthor)
    .map(([name, list]) => ({ name, books: list }))
    .sort((a, b) => b.books.length - a.books.length);
  const maxCount = topAuthors[0]?.books.length || 0;
  const favouriteAuthors = maxCount > 1 ? topAuthors.filter((a) => a.books.length === maxCount) : [];

  // Genres (only once Open Library has been asked)
  const genreCounts = {};
  books.forEach((b) => b.genre && b.genre !== 'Unknown' && (genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1));
  const genres = Object.entries(genreCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Lengths
  const byLength = [...withPages].sort((a, b) => b.pages - a.pages);

  // Publication years
  const dated = books.filter((b) => b.originalYear != null).sort((a, b) => a.originalYear - b.originalYear);
  const newThisYear = books.filter((b) => b.originalYear === year).length;

  // Ratings
  const rated = books.filter((b) => b.rating);
  const avgRating = rated.length ? rated.reduce((t, b) => t + b.rating, 0) / rated.length : null;
  const topRated = rated.filter((b) => b.rating === Math.max(...rated.map((x) => x.rating)));

  // Formats
  const formats = {};
  books.forEach((b) => {
    const f = formatOf(b.binding);
    formats[f] = (formats[f] || 0) + 1;
  });

  // Busiest single day and longest gap between finishes
  const byDay = {};
  books.forEach((b) => (byDay[b.dateRead.toDateString()] ||= []).push(b));
  const busiestDay = Object.values(byDay).sort((a, b) => b.length - a.length)[0] || [];
  let longestGap = 0;
  for (let i = 1; i < books.length; i++) {
    longestGap = Math.max(longestGap, Math.round((books[i].dateRead - books[i - 1].dateRead) / 86400000));
  }

  return {
    year,
    books,
    count: books.length,
    pages,
    unknownPages: books.length - withPages.length,
    pagesPerDay: pages / days,
    months,
    biggestMonth,
    favouriteAuthors,
    genres,
    longest: byLength[0] || null,
    shortest: byLength.length > 1 ? byLength[byLength.length - 1] : null,
    oldest: dated[0] || null,
    newest: dated[dated.length - 1] || null,
    newThisYear,
    avgRating,
    rated: rated.length,
    topRated,
    formats,
    busiestDay,
    longestGap,
    extraNames: books.filter((b) => b.extraNames).length,
  };
}
