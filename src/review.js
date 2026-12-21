// "Your books": a grid to check and correct covers and genres.
import { coverHTML, cycleCover, esc } from './covers.js';
import { GENRES } from './genres.js';
import { save } from './storage.js';

export function showReview(root, books, { onBack }) {
  root.innerHTML = `
    <div class="page">
      <button class="link-button" id="back">← Back</button>
      <h1>Your books</h1>
      <p class="muted">Wrong cover? Tap it to try another edition. Wrong genre? Pick the right one. Your choices are saved on this device.</p>
      <div class="review-grid">${books
        .map(
          (b) => `<div class="review-book">
            <button class="cover-button" data-id="${esc(b.id)}" aria-label="Try another cover">${coverHTML(b)}</button>
            <div class="review-meta">
              <strong>${esc(b.title)}</strong>
              <span class="muted">${esc(b.author)}</span>
              <span class="${b.filled.pages ? 'filled' : ''}">${b.pages ? b.pages + ' pages' : 'pages unknown'}</span>
              <select data-id="${esc(b.id)}">${GENRES.map(
                (g) => `<option ${g === b.genre ? 'selected' : ''}>${g}</option>`
              ).join('')}</select>
            </div>
          </div>`
        )
        .join('')}</div>
      <p class="muted small"><span class="filled">Green</span> = filled in from Open Library.</p>
    </div>`;

  root.querySelector('#back').onclick = onBack;
  root.querySelectorAll('.cover-button').forEach((btn) => (btn.onclick = () => cycleCover(btn.dataset.id)));
  root.querySelectorAll('select[data-id]').forEach(
    (sel) =>
      (sel.onchange = () => {
        const book = books.find((b) => b.id === sel.dataset.id);
        book.genre = sel.value;
        save('genre:' + book.id, sel.value);
      })
  );
}
