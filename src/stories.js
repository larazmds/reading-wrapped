// The "Wrapped" experience: full-screen cards you tap through, like Instagram stories.
import { coverHTML, esc, cleanTitle } from './covers.js';
import { rankableGenres } from './ranking.js';
import { readDate } from './library.js';

const fmt = (n) => Math.round(n).toLocaleString('en-GB');
const plural = (n, word) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`;
const stars = (r) => +r.toFixed(2);

function list(names) {
  return names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
}

// Each card: a colour theme and its HTML. Cards with nothing to say are left out.
function buildCards(s) {
  const cards = [];
  const add = (theme, html) => cards.push({ theme, html });

  add(
    'sunset',
    `<p class="kicker">Reading Wrapped</p>
     <h1 class="huge">Your year<br>in books</h1>
     <p class="sub">${esc(s.period.label)}</p>
     <p class="hint">Tap to begin →</p>`
  );

  add(
    'violet',
    `<p class="kicker">In the last 12 months you finished</p>
     <div class="big-number">${fmt(s.count)}</div>
     <p class="lead">books</p>
     ${s.pages ? `<p class="sub">That's <b>${fmt(s.pages)} pages</b>${s.unknownPages ? '*' : ''} – about <b>${fmt(s.pagesPerDay)} a day</b>.</p>` : ''}
     ${s.unknownPages ? `<p class="footnote">*not counting ${plural(s.unknownPages, 'book')} with no page count</p>` : ''}`
  );

  if (s.count > 1) {
    const max = Math.max(...s.months.map((m) => m.count));
    add(
      'teal',
      `<p class="kicker">Your biggest month</p>
       <h2 class="title">${esc(s.biggestMonth.name)}</h2>
       <p class="sub">${plural(s.biggestMonth.count, 'book')}, ${fmt(s.biggestMonth.pages)} pages</p>
       <div class="bars">${s.months
         .map(
           (m) => `<div class="bar ${m === s.biggestMonth ? 'is-max' : ''}">
              <span class="bar-fill" style="--h:${max ? (m.count / max) * 100 : 0}%"></span>
              <span class="bar-label">${m.short}</span></div>`
         )
         .join('')}</div>`
    );
  }

  if (s.genres.length) {
    const top = s.genres[0];
    add(
      'rose',
      `<p class="kicker">Your top genre</p>
       <h2 class="title">${esc(top.name)}</h2>
       <p class="sub">${plural(top.count, 'book')}</p>
       <ol class="ranking">${s.genres
         .slice(1, 5)
         .map((g) => `<li><span>${esc(g.name)}</span><span>${g.count}</span></li>`)
         .join('')}</ol>`
    );
  }

  const ranked = rankableGenres(s.books);
  const favourites = ranked.filter((g) => g.favourite);
  if (favourites.length) {
    add(
      'amber',
      `<p class="kicker">The Ultimate Ranking</p>
       <h2 class="title">Your favourites</h2>
       <ul class="favourites">${favourites
         .slice(0, 6)
         .map(
           (g) => `<li>${coverHTML(g.favourite, 'mini')}<span><em>${esc(g.genre)}</em><b>${esc(cleanTitle(g.favourite.title))}</b></span></li>`
         )
         .join('')}</ul>
       ${favourites.length < ranked.length ? `<p class="footnote">${ranked.length - favourites.length} more genre${ranked.length - favourites.length === 1 ? '' : 's'} still to decide in the Ultimate Ranking.</p>` : ''}`
    );
  }

  if (s.favouriteAuthors.length) {
    const authors = s.favouriteAuthors.slice(0, 2);
    add(
      'blue',
      `<p class="kicker">You couldn't get enough of</p>
       <h2 class="title">${esc(list(authors.map((a) => a.name)))}</h2>
       <p class="sub">${plural(authors[0].books.length, 'book')} ${authors.length > 1 ? 'each' : ''}</p>
       <div class="cover-row">${authors
         .flatMap((a) => a.books)
         .slice(0, 8)
         .map((b) => coverHTML(b, 'small'))
         .join('')}</div>`
    );
  }

  if (s.longest) {
    add(
      'amber',
      `<p class="kicker">Your longest read</p>
       <div class="feature">${coverHTML(s.longest, 'large')}
         <div><h3>${esc(cleanTitle(s.longest.title))}</h3><p>${esc(s.longest.author)}</p>
         <p class="big-inline">${fmt(s.longest.pages)} pages</p></div></div>
       ${s.shortest ? `<p class="sub">…and the shortest: <b>${esc(cleanTitle(s.shortest.title))}</b>, just ${fmt(s.shortest.pages)} pages.</p>` : ''}`
    );
  }

  if (s.oldest && s.newest && s.newest.originalYear - s.oldest.originalYear > 10) {
    const span = s.newest.originalYear - s.oldest.originalYear;
    const yr = (y) => (y < 0 ? `${-y} BC` : y);
    add(
      'green',
      `<p class="kicker">Time travel</p>
       <h2 class="title">${fmt(span)} years</h2>
       <p class="sub">between the oldest and newest books you read.</p>
       <div class="duo">
         <div>${coverHTML(s.oldest, 'small')}<p><b>${yr(s.oldest.originalYear)}</b><br>${esc(cleanTitle(s.oldest.title))}</p></div>
         <div>${coverHTML(s.newest, 'small')}<p><b>${yr(s.newest.originalYear)}</b><br>${esc(cleanTitle(s.newest.title))}</p></div>
       </div>
       ${s.newlyPublished ? `<p class="footnote">${plural(s.newlyPublished, 'book')} first came out in ${s.period.start.getFullYear()} or later.</p>` : ''}`
    );
  }

  if (s.avgRating) {
    add(
      'sunset',
      `<p class="kicker">On average you gave</p>
       <div class="big-number">${s.avgRating.toFixed(2)}★</div>
       <p class="sub">Your top-rated ${s.topRated.length === 1 ? 'book' : 'books'} (${stars(s.topRated[0].rating)}★):</p>
       <div class="cover-row">${s.topRated.slice(0, 8).map((b) => coverHTML(b, 'small')).join('')}</div>`
    );
  }

  const formats = Object.entries(s.formats).sort((a, b) => b[1] - a[1]);
  if (formats.length > 1) {
    add(
      'violet',
      `<p class="kicker">How you read</p>
       <div class="formats">${formats
         .map(
           ([f, n]) => `<div class="format"><span class="format-n">${n}</span><span>${f === 'Print' ? 'Print' : f === 'Ebook' ? 'Ebook' : 'Audio'}</span>
              <span class="format-bar" style="--w:${(n / s.count) * 100}%"></span></div>`
         )
         .join('')}</div>`
    );
  }

  if (s.busiestDay.length > 1) {
    const day = readDate(s.busiestDay[0]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    add(
      'teal',
      `<p class="kicker">Binge alert</p>
       <h2 class="title">${s.busiestDay.length} books</h2>
       <p class="sub">finished on ${day}.</p>
       <div class="cover-row">${s.busiestDay.map((b) => coverHTML(b, 'small')).join('')}</div>`
    );
  }

  if (s.extraNames > 1) {
    add(
      'blue',
      `<p class="kicker">Many hands</p>
       <div class="big-number">${s.extraNames}</div>
       <p class="sub">of your books credit a translator, co-author or editor alongside the author.</p>`
    );
  }

  add(
    'summary',
    `<p class="kicker">My year in books · ${esc(s.period.label)}</p>
     <div class="summary-grid">${s.books.map((b) => coverHTML(b, 'tiny')).join('')}</div>
     <div class="summary-stats">
       <div><b>${fmt(s.count)}</b><span>books</span></div>
       <div><b>${fmt(s.pages)}</b><span>pages</span></div>
       ${s.genres[0] ? `<div><b>${esc(s.genres[0].name)}</b><span>top genre</span></div>` : ''}
       ${s.avgRating ? `<div><b>${s.avgRating.toFixed(2)}★</b><span>average</span></div>` : ''}
     </div>
     <p class="footnote">Take a screenshot to share</p>`
  );

  return cards;
}

export function showStories(root, stats, { onClose }) {
  const cards = buildCards(stats);
  let i = 0;

  root.innerHTML = `
    <div class="stories">
      <div class="progress">${cards.map(() => '<span><i></i></span>').join('')}</div>
      <button class="close" aria-label="Close">×</button>
      <div class="card"></div>
      <button class="tap prev" aria-label="Previous"></button>
      <button class="tap next" aria-label="Next"></button>
    </div>`;
  const card = root.querySelector('.card');
  const bars = [...root.querySelectorAll('.progress span')];

  function render() {
    const c = cards[i];
    card.className = `card theme-${c.theme}`;
    card.innerHTML = `<div class="card-inner">${c.html}</div>`;
    bars.forEach((b, j) => b.classList.toggle('done', j <= i));
  }
  const go = (d) => {
    i = Math.min(cards.length - 1, Math.max(0, i + d));
    render();
  };

  root.querySelector('.prev').onclick = () => go(-1);
  root.querySelector('.next').onclick = () => go(1);
  root.querySelector('.close').onclick = () => {
    document.removeEventListener('keydown', onKey);
    onClose();
  };
  function onKey(e) {
    if (e.key === 'ArrowRight' || e.key === ' ') go(1);
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'Escape') root.querySelector('.close').click();
  }
  document.addEventListener('keydown', onKey);
  render();
}
