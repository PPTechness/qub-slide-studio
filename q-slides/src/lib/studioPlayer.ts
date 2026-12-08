import { parseOptions } from './studioOptions';
export const playerTools = {
  flashcards: [
    'Flashcards',
    'Term | definition | optional clue',
    'Retrieval | Bringing an idea back to mind | Recall',
  ],
  quiz: [
    'Quiz',
    'Question | correct choice | alternative choices in separate columns | feedback',
    'How many sides does a triangle have? | Three | Four | Count the three edges.',
  ],
  bingo: [
    'Vocabulary bingo',
    'Term | clue',
    'Angle | Two rays with a common endpoint\nCircle | All points the same distance from a centre\nTriangle | A three-sided polygon\nSquare | Four equal sides and right angles',
  ],
  sort: [
    'Card sort',
    'Card | group, or one item per line in the correct sequence',
    'Triangle | Polygons\nSquare | Polygons\nCircle | Curves',
  ],
  board: ['Sticky notes', 'Note | optional column', 'What would you like to explore?'],
  hands: ['Show of hands', 'One voting option per line', 'Agree\nDisagree\nUnsure'],
  qr: ['QR join card', 'One HTTPS address', 'https://www.qub.ac.uk'],
  flipbook: [
    'Flipbook',
    'Heading | text | question | comparison answer',
    'Recall | Close your notes and explain an idea. | What should you do next? | Check your explanation against the source.',
  ],
  hotspots: [
    'Image hotspots',
    'First row: HTTPS image address or ribbons.webp. Other rows: horizontal % | vertical % | label | question | answer',
    'ribbons.webp\n50 | 65 | Ribbon | Which colours meet here? | Inspect the overlapping bands.',
  ],
  detective: [
    'Source detective',
    'Extract | question | model answer',
    'An illustrative survey records 8 walkers among 10 respondents. | What does this tell us? | Most respondents walked. The sample alone cannot establish a wider trend.',
  ],
  timer: ['Timer', 'Seconds | instruction', '60 | Write one question about the topic.'],
  flow: [
    'Session flow',
    'Stage | seconds | instruction',
    'Think | 30 | Write down one idea.\nPair | 60 | Discuss it with a partner.\nShare | 30 | Share one point.',
  ],
  score: ['Scoreboard', 'One team per line', 'Team A\nTeam B'],
  picker: ['Name picker', 'One name per line', 'Alex\nSam\nTaylor\nMorgan'],
  web: ['Website or video', 'One HTTPS address', 'https://www.qub.ac.uk'],
  file: [
    'HTML or XML file',
    'Paste a self-contained HTML or XML document',
    '<html><body><h1>Observe and discuss</h1><p>What detail do you notice first?</p></body></html>',
  ],
  branded: [
    'Branded slide',
    'Heading | text',
    'Welcome | What question would you like to explore?',
  ],
  mouse: [
    'MouseBio 3D atlas',
    'HTTPS atlas address',
    'https://qasim-hussain-code.github.io/MouseBio_3D/',
  ],
  theatre: [
    'Theatre blocking studio',
    'Performer | horizontal % | depth %',
    'Alex | 25 | 60\nSam | 75 | 40',
  ],
} as const;
export type PlayerTool = keyof typeof playerTools;
export const themes = {
  Paper: ['#ffffff', '#192143'],
  Midnight: ['#131b35', '#ffffff'],
  Ocean: ['#e1f6fd', '#163748'],
  Forest: ['#e8f5ea', '#163d23'],
  Sunset: ['#fff0dd', '#532609'],
  Crimson: ['#ffebee', '#601728'],
  Lavender: ['#f2ebff', '#322052'],
  Citrus: ['#fbffd9', '#344000'],
  Slate: ['#e8edf2', '#253041'],
  Chalkboard: ['#163c32', '#ffffff'],
  Lightwave: ['#e5f5ff', '#232457'],
  'High contrast': ['#000000', '#ffffff'],
} as const;
export type StudioActivity = {
  version: 1;
  kind: PlayerTool;
  title: string;
  content: string;
  theme: keyof typeof themes;
  shuffle: boolean;
  answerFirst: boolean;
  settings?: Record<string, string>;
};
export const playerSetting = 'qslides.studio.activity.v1';
export const viewerId = 'cd30d7c1-b08c-4999-a312-db52362f7741';
export function defaultActivity(kind: PlayerTool): StudioActivity {
  return {
    version: 1,
    kind,
    title: playerTools[kind][0],
    content: playerTools[kind][2],
    theme: 'Paper',
    shuffle: false,
    answerFirst: false,
  };
}
export function activityRows(value: StudioActivity) {
  return value.content
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split('|').map((x) => x.trim()));
}
export function safeWebAddress(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}
export function readStudioActivity(input: unknown): StudioActivity {
  if (!input || typeof input !== 'object') throw Error('Choose a Q Slides activity.');
  const a = input as StudioActivity;
  if (
    a.version !== 1 ||
    typeof a.kind !== 'string' ||
    !Object.prototype.hasOwnProperty.call(playerTools, a.kind) ||
    !Object.prototype.hasOwnProperty.call(themes, a.theme) ||
    typeof a.title !== 'string' ||
    !a.title.trim() ||
    a.title.length > 120 ||
    typeof a.content !== 'string' ||
    !a.content.trim() ||
    a.content.length > 16000 ||
    typeof a.shuffle !== 'boolean' ||
    typeof a.answerFirst !== 'boolean'
  )
    throw Error('Check the title, content and template version.');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uFFFE\uFFFF]/u.test(a.title + a.content))
    throw Error('Remove unsupported control characters.');
  const rows = activityRows(a);
  if (a.kind !== 'file') {
    if (rows.length > 60) throw Error('Use up to 60 items.');
    const counts: Partial<Record<PlayerTool, number[]>> = {
      flashcards: [2, 3],
      quiz: [4, 5, 6, 7, 8],
      board: [1, 2],
      bingo: [2],
      sort: [1, 2],
      flipbook: [4],
      detective: [3],
      timer: [2],
      flow: [3],
      branded: [2],
      theatre: [3],
    };
    const percent = (s: string) => /^\d{1,3}$/.test(s) && Number(s) <= 100;
    rows.forEach((row, index) => {
      const lengths = a.kind === 'hotspots' && index > 0 ? [5] : counts[a.kind] ?? [1];
      if (!lengths.includes(row.length) || row.some((s) => !s || s.length > 2000))
        throw Error('Check row ' + (index + 1) + ' against the format.');
      if (
        (a.kind === 'qr' ||
          a.kind === 'web' ||
          a.kind === 'mouse' ||
          (a.kind === 'hotspots' && index === 0)) &&
        !safeWebAddress(row[0]) &&
        !(a.kind === 'hotspots' && row[0] === 'ribbons.webp')
      )
        throw Error('Use an HTTPS address.');
      if (a.kind === 'hotspots' && index > 0 && (!percent(row[0]) || !percent(row[1])))
        throw Error('Pin positions must be percentages from 0 to 100.');
      if (a.kind === 'theatre' && (!percent(row[1]) || !percent(row[2])))
        throw Error('Performer positions must be percentages from 0 to 100.');
      const seconds = a.kind === 'flow' ? row[1] : a.kind === 'timer' ? row[0] : null;
      if (seconds !== null && (!/^\d+$/.test(seconds) || +seconds < 1 || +seconds > 3600))
        throw Error('Use a duration of 1 to 3600 seconds.');
    });
    if (a.kind === 'sort' && rows.some((r) => r.length !== rows[0].length))
      throw Error('Use grouped cards or a sequence consistently.');
    if (['qr', 'web', 'mouse', 'timer'].includes(a.kind) && rows.length !== 1)
      throw Error('This activity uses one row.');
    if (a.kind === 'hotspots' && rows.length < 2)
      throw Error('Add at least one pin after the image address.');
  }
  return {
    version: 1,
    kind: a.kind,
    title: a.title,
    content: a.content,
    theme: a.theme,
    shuffle: a.shuffle,
    answerFirst: a.answerFirst,
    ...(a.settings ? { settings: parseOptions(a.kind, a.settings) } : {}),
  };
}
