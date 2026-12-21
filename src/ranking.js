// The Ultimate Ranking: within each genre, books are ordered by your rating.
// Where ratings are equal, you pick which one you preferred, head to head.
// Every decision is remembered, so you can stop at any point and carry on later.
import { load, save } from './storage.js';

const KEY = 'rankingPrefs';
export const loadPrefs = () => load(KEY) || {};
const pairKey = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);

export function recordChoice(winner, loser) {
  const prefs = loadPrefs();
  prefs[pairKey(winner, loser)] = winner.id;
  save(KEY, prefs);
}

export function resetChoices(books) {
  const ids = new Set(books.map((b) => b.id));
  const prefs = loadPrefs();
  for (const k of Object.keys(prefs)) {
    const [a, b] = k.split('|');
    if (ids.has(a) && ids.has(b)) delete prefs[k];
  }
  save(KEY, prefs);
}

class NeedChoice {
  constructor(a, b) {
    this.pair = [a, b];
  }
}

// Merge sort that asks for a decision whenever it meets a pair it doesn't know yet.
function mergeSort(list, prefs) {
  if (list.length < 2) return list;
  const mid = Math.floor(list.length / 2);
  const left = mergeSort(list.slice(0, mid), prefs);
  const right = mergeSort(list.slice(mid), prefs);
  const out = [];
  while (left.length && right.length) {
    const winner = prefs[pairKey(left[0], right[0])];
    if (!winner) throw new NeedChoice(left[0], right[0]);
    out.push(winner === left[0].id ? left.shift() : right.shift());
  }
  return out.concat(left, right);
}

// Ranks one genre. Returns the ranking so far, the next decision needed (if any) and the favourite once known.
export function rankGenre(books, prefs = loadPrefs()) {
  const groups = {};
  books.forEach((b) => (groups[b.rating || 0] ||= []).push(b));
  const ratings = Object.keys(groups).map(Number).sort((a, b) => b - a);

  const order = [];
  let pending = null;
  let favourite = null;
  ratings.forEach((r, i) => {
    const group = [...groups[r]].sort((a, b) => a.id.localeCompare(b.id)); // same order every time
    if (pending) return order.push(...group.map((book) => ({ book, settled: false })));
    try {
      const sorted = mergeSort(group, prefs);
      order.push(...sorted.map((book) => ({ book, settled: true })));
      if (i === 0) favourite = sorted[0];
    } catch (e) {
      if (!(e instanceof NeedChoice)) throw e;
      pending = { pair: e.pair, rating: r };
      order.push(...group.map((book) => ({ book, settled: false })));
    }
  });
  return { order, pending, favourite, done: !pending };
}

// Genres with at least two books in the period (a ranking of one isn't much of a contest).
export function rankableGenres(books) {
  const byGenre = {};
  books.forEach((b) => b.genre && b.genre !== 'Unknown' && (byGenre[b.genre] ||= []).push(b));
  const prefs = loadPrefs();
  return Object.entries(byGenre)
    .filter(([, list]) => list.length > 1)
    .map(([genre, list]) => ({ genre, books: list, ...rankGenre(list, prefs) }))
    .sort((a, b) => b.books.length - a.books.length);
}
