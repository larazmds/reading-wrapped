// Draws book covers, with a coloured title tile when there's no cover (or the user chose none).
const registry = new Map(); // book id -> book
export const registerBooks = (books) => books.forEach((b) => registry.set(b.id, b));

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const cleanTitle = (t) => t.replace(/\s*\(.*?\)\s*$/, '');

const TILE_COLOURS = ['#ff7a59', '#6c5ce7', '#00b894', '#e1a730', '#e84393', '#0984e3', '#d63031'];
function tileColour(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return TILE_COLOURS[h % TILE_COLOURS.length];
}

export function tileHTML(book) {
  return `<span class="cover-tile" style="--tile:${tileColour(book.title)}"><span>${esc(cleanTitle(book.title))}</span></span>`;
}

// The image address to show right now, or null for a tile.
export function currentCover(book) {
  if (book.coverChoice === 'none') return null;
  if (book.coverChoice && book.coverChoice !== 'auto') return book.coverChoice;
  return book.covers?.[book._autoIdx || 0] || null;
}

export function coverHTML(book, extraClass = '') {
  const url = currentCover(book);
  const inner = url ? `<img src="${esc(url)}" alt="" data-cover-id="${esc(book.id)}">` : tileHTML(book);
  return `<span class="cover ${extraClass}" data-book-id="${esc(book.id)}">${inner}</span>`;
}

export function refreshCovers(book) {
  document.querySelectorAll(`.cover[data-book-id="${CSS.escape(book.id)}"]`).forEach((el) => {
    const fresh = document.createElement('span');
    fresh.innerHTML = coverHTML(book);
    el.replaceChildren(...fresh.firstElementChild.childNodes);
  });
}

// When an image is missing: in 'auto' mode try the next option, otherwise show the tile.
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG') return;
    if (img.dataset.thumb !== undefined) {
      img.closest('.thumb')?.remove(); // review screen: hide cover options that don't exist
      return;
    }
    const book = registry.get(img.dataset.coverId);
    if (!book) return;
    if (book.coverChoice === 'auto' || !book.coverChoice) book._autoIdx = (book._autoIdx || 0) + 1;
    else book._broken = true;
    if (book._broken) img.replaceWith(Object.assign(document.createElement('span'), { innerHTML: tileHTML(book) }).firstChild);
    else refreshCovers(book);
  },
  true
);
