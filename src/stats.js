// Crunches the books from the last 12 months into the numbers the story cards show.
import { inPeriod, readDate } from './library.js';

export function computeStats(allBooks, period) {
  const books = allBooks.filter((b) => inPeriod(b, period)).sort((a, b) => readDate(a) - readDate(b));
  const withPages = books.filter((b) => b.pages);
  const pages = withPages.reduce((t, b) => t + b.pages, 0);
  const days = Math.round((period.end - period.start) / 86400000) + 1;

  // Months in the window, oldest first (the first and last can be partial months)
  const months = [];
  for (let d = new Date(period.start.getFullYear(), period.start.getMonth(), 1); d <= period.end; d.setMonth(d.getMonth() + 1)) {
    const list = books.filter((b) => {
      const r = readDate(b);
      return r.getFullYear() === d.getFullYear() && r.getMonth() === d.getMonth();
    });
    months.push({
      name: d.toLocaleString('en-GB', { month: 'long', year: 'numeric' }),
      short: d.toLocaleString('en-GB', { month: 'narrow' }),
      count: list.length,
      pages: list.reduce((t, b) => t + (b.pages || 0), 0),
    });
  }
  const biggestMonth = [...months].sort((a, b) => b.count - a.count || b.pages - a.pages)[0];

  // Authors
  const byAuthor = {};
  books.forEach((b) => (byAuthor[b.author] ||= []).push(b));
  const topAuthors = Object.entries(byAuthor)
    .map(([name, list]) => ({ name, books: list }))
    .sort((a, b) => b.books.length - a.books.length);
  const maxCount = topAuthors[0]?.books.length || 0;
  const favouriteAuthors = maxCount > 1 ? topAuthors.filter((a) => a.books.length === maxCount) : [];

  // Genres
  const genreCounts = {};
  books.forEach((b) => b.genre && b.genre !== 'Unknown' && (genreCounts[b.genre] = (genreCounts[b.genre] || 0) + 1));
  const genres = Object.entries(genreCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Lengths
  const byLength = [...withPages].sort((a, b) => b.pages - a.pages);

  // Publication years
  const dated = books.filter((b) => b.originalYear != null).sort((a, b) => a.originalYear - b.originalYear);
  const newlyPublished = books.filter((b) => b.originalYear >= period.start.getFullYear()).length;

  // Ratings
  const rated = books.filter((b) => b.rating);
  const avgRating = rated.length ? rated.reduce((t, b) => t + b.rating, 0) / rated.length : null;
  const best = rated.length ? Math.max(...rated.map((x) => x.rating)) : null;
  const topRated = rated.filter((b) => b.rating === best);

  // Formats
  const formats = {};
  books.forEach((b) => b.format && (formats[b.format] = (formats[b.format] || 0) + 1));

  // Busiest single day
  const byDay = {};
  books.forEach((b) => (byDay[b.dateRead] ||= []).push(b));
  const busiestDay = Object.values(byDay).sort((a, b) => b.length - a.length)[0] || [];

  return {
    period,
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
    newlyPublished,
    avgRating,
    topRated,
    formats,
    busiestDay,
    extraNames: books.filter((b) => b.extraNames).length,
  };
}
