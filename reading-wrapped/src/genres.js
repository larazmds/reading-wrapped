// Turns Open Library's free-form subject tags into a short list of genres.
// The tags are community-made and messy, so this is a best guess; users can correct it in "Your books".

const FICTION = [
  ['Fantasy', ['fantasy', 'magic', 'dragons', 'witches', 'fairy', 'mythology']],
  ['Science Fiction', ['science fiction', 'time travel', 'dystopia', 'robots', 'space opera']],
  ['Horror', ['horror', 'ghost stories', 'supernatural']],
  ['Mystery & Thriller', ['mystery', 'detective', 'thriller', 'suspense', 'crime fiction', 'murder']],
  ['Historical Fiction', ['historical fiction', 'fiction, historical', 'history, fiction']],
  ['Romance', ['romance', 'love stories']],
  ['Short Stories', ['short stories']],
  ['Poetry', ['poetry', 'poems']],
];

const NONFICTION = [
  ['Biography & Memoir', ['biography', 'autobiography', 'memoir', 'correspondence', 'letters']],
  ['Philosophy', ['philosophy', 'stoic', 'ethics', 'existential']],
  ['Psychology & Self-help', ['psychology', 'self-help', 'self-actualization', 'success', 'habit', 'mindfulness']],
  ['Science & Nature', ['science', 'neuroscience', 'brain', 'physics', 'biology', 'nature']],
  ['Politics & Society', ['politic', 'economics', 'social', 'human rights', 'government']],
  ['History', ['history']],
  ['Travel', ['travel']],
  ['Poetry', ['poetry', 'poems']],
];

export const GENRES = [
  ...new Set([...FICTION, ...NONFICTION].map((g) => g[0]).concat(['Literary Fiction', 'Nonfiction', 'Unknown'])),
];

export function guessGenre(subjects = []) {
  if (!subjects.length) return 'Unknown';
  const s = subjects.map((x) => x.toLowerCase());
  const has = (words) => words.some((w) => s.some((x) => x.includes(w)));
  const isFiction =
    s.some((x) => /\bfiction\b|novel|stories/.test(x)) && !has(['biography', 'autobiography', 'memoir']);
  for (const [name, words] of isFiction ? FICTION : NONFICTION) if (has(words)) return name;
  return isFiction ? 'Literary Fiction' : 'Nonfiction';
}
