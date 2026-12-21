// Screens for the Ultimate Ranking: an overview per genre, head-to-head decisions, and the final list.
import { coverHTML, esc, cleanTitle } from './covers.js';
import { rankableGenres, rankGenre, recordChoice, resetChoices } from './ranking.js';

const stars = (r) => (r ? `${+r.toFixed(2)}★` : 'unrated');

export function showRanking(root, books, { onBack }) {
  const genres = rankableGenres(books);
  const remaining = genres.filter((g) => !g.done).length;

  root.innerHTML = `
    <div class="page">
      <button class="link-button" id="back">← Back</button>
      <p class="kicker">Ultimate ranking</p>
      <h1>Your books, ranked</h1>
      <p class="muted">Within each genre your books are ordered by your rating. Where two books have the same rating,
      you decide which one you preferred. Your decisions are saved, so you can stop and carry on any time.</p>
      ${remaining ? `<button class="button big" id="all">Rank everything (${remaining} genre${remaining === 1 ? '' : 's'} to go)</button>` : ''}
      ${
        genres.length
          ? `<div class="genre-list">${genres
              .map(
                (g) => `<button class="genre-card" data-genre="${esc(g.genre)}">
                <span class="genre-cover">${g.favourite ? coverHTML(g.favourite, 'small') : '<span class="cover small cover-q">?</span>'}</span>
                <span class="genre-text">
                  <b>${esc(g.genre)}</b>
                  <span class="muted">${g.books.length} books</span>
                  <span>${g.favourite ? `Favourite: ${esc(cleanTitle(g.favourite.title))}` : 'Favourite not decided yet'}</span>
                </span>
                <span class="status ${g.done ? 'ok' : 'warn'}">${g.done ? 'Ranked' : 'Decide'}</span>
              </button>`
              )
              .join('')}</div>`
          : '<p class="empty">You need at least two books in the same genre to rank them. Check genres in “Review my books”.</p>'
      }
    </div>`;

  root.querySelector('#back').onclick = onBack;
  root.querySelector('#all')?.addEventListener('click', () => {
    const next = () => {
      const g = rankableGenres(books).find((x) => !x.done);
      if (g) showDuel(root, g.genre, g.books, { onFinished: next, onExit: () => showRanking(root, books, { onBack }) });
      else showRanking(root, books, { onBack });
    };
    next();
  });
  root.querySelectorAll('[data-genre]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const g = genres.find((x) => x.genre === btn.dataset.genre);
        const back = () => showRanking(root, books, { onBack });
        const result = () => showGenreResult(root, g.genre, g.books, { onBack: back });
        if (g.done) result();
        else showDuel(root, g.genre, g.books, { onFinished: result, onExit: back });
      })
  );
}

function showDuel(root, genre, books, { onFinished, onExit }) {
  let decisions = 0;
  function next() {
    const { pending } = rankGenre(books);
    if (!pending) return onFinished();
    const [a, b] = pending.pair;
    root.innerHTML = `
      <div class="page duel">
        <button class="link-button" id="exit">← Stop for now</button>
        <p class="kicker">${esc(genre)} · both ${stars(pending.rating)}</p>
        <h1>Which did you enjoy more?</h1>
        <div class="duel-pair">
          ${[a, b]
            .map(
              (book) => `<button class="duel-choice" data-id="${esc(book.id)}">
                ${coverHTML(book, 'duel-cover')}
                <b>${esc(cleanTitle(book.title))}</b>
                <span class="muted">${esc(book.author)}</span>
              </button>`
            )
            .join('<span class="vs">vs</span>')}
        </div>
        <p class="muted small">${decisions ? `${decisions} decision${decisions === 1 ? '' : 's'} made` : 'Tap the one you preferred.'}</p>
      </div>`;
    root.querySelector('#exit').onclick = onExit;
    root.querySelectorAll('.duel-choice').forEach(
      (btn) =>
        (btn.onclick = () => {
          const winner = btn.dataset.id === a.id ? a : b;
          recordChoice(winner, winner === a ? b : a);
          decisions++;
          next();
        })
    );
  }
  next();
}

function showGenreResult(root, genre, books, { onBack }) {
  const { order } = rankGenre(books);
  root.innerHTML = `
    <div class="page">
      <button class="link-button" id="back">← All genres</button>
      <p class="kicker">Ultimate ranking</p>
      <h1>${esc(genre)}</h1>
      <ol class="ranked">${order
        .map(
          ({ book }, i) => `<li class="${i === 0 ? 'first' : ''}">
            <span class="rank">${i + 1}</span>${coverHTML(book, 'small')}
            <span><b>${esc(cleanTitle(book.title))}</b><br><span class="muted">${esc(book.author)} · ${stars(book.rating)}</span></span>
          </li>`
        )
        .join('')}</ol>
      <button class="link-button" id="redo">Start this genre again</button>
    </div>`;
  root.querySelector('#back').onclick = onBack;
  root.querySelector('#redo').onclick = () => {
    if (!confirm(`Forget your ${genre} decisions and start again?`)) return;
    resetChoices(books);
    showDuel(root, genre, books, { onFinished: () => showGenreResult(root, genre, books, { onBack }), onExit: onBack });
  };
}
