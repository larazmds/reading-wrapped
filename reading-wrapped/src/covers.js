// Draws book covers. If an image is missing, it quietly tries the next edition's cover,
// and falls back to a coloured tile with the title when there are none left.
import { save } from './storage.js';

const registry = new Map(); // book id -> book
export const registerBooks = (books) => books.forEach((b) => registry.set(b.id, b));

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const TILE_COLOURS = ['#ff7a59', '#6c5ce7', '#00b894', '#fdcb6e', '#e84393', '#0984e3', '#d63031'];
function tileColour(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return TILE_COLOURS[h % TILE_COLOURS.length];
}

function tile(book) {
  return `<span class="cover-tile" style="--tile:${tileColour(book.title)}"><span>${esc(book.title.replace(/\s*\(.*?\)\s*$/, ''))}</span></span>`;
}

export function coverHTML(book, extraClass = '') {
  const url = book.covers?.[book.coverIdx];
  const inner = url ? `<img src="${esc(url)}" alt="" data-cover-id="${esc(book.id)}" loading="lazy">` : tile(book);
  return `<span class="cover ${extraClass}" data-book-id="${esc(book.id)}">${inner}</span>`;
}

function replaceCover(el, book) {
  const fresh = document.createElement('span');
  fresh.innerHTML = coverHTML(book);
  el.querySelector('img, .cover-tile')?.replaceWith(fresh.firstElementChild.firstElementChild);
}

// Missing image → next candidate (not remembered, since it's automatic).
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.dataset.coverId) return;
    const book = registry.get(img.dataset.coverId);
    if (!book) return;
    book.coverIdx = book.coverIdx + 1 < book.covers.length ? book.coverIdx + 1 : book.covers.length; // past the end = tile
    replaceCover(img.closest('.cover'), book);
  },
  true
);

// User asks for a different cover → step to the next one and remember the choice.
export function cycleCover(id) {
  const book = registry.get(id);
  if (!book?.covers.length) return;
  book.coverIdx = (book.coverIdx + 1) % book.covers.length;
  save('cover:' + id, book.coverIdx);
  document.querySelectorAll(`.cover[data-book-id="${CSS.escape(id)}"]`).forEach((el) => replaceCover(el, book));
}
