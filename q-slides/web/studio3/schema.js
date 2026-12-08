/* Activity definitions, smart paste and XML load/save. Shared by every teaching tool. */
(() => {
'use strict';

const THEMES = [
  ['paper', 'Paper'], ['midnight', 'Midnight'], ['lightwave', 'Lightwave'], ['ocean', 'Ocean'],
  ['forest', 'Forest'], ['sunset', 'Sunset'], ['crimson', 'Crimson'], ['lavender', 'Lavender'],
  ['citrus', 'Citrus'], ['slate', 'Slate'], ['chalk', 'Chalkboard'], ['contrast', 'High contrast']
];

const field = (k, label, extra = {}) => ({k, label, type: 'text', ...extra});
const area = (k, label, extra = {}) => field(k, label, {type: 'textarea', ...extra});
const image = (k, label, extra = {}) => field(k, label, {type: 'image', ...extra});
const check = (k, label, def = false) => ({k, label, type: 'check', def});
const select = (k, label, choices, def) => ({k, label, type: 'select', choices, def: def ?? choices[0][0]});
const number = (k, label, def, min, max) => ({k, label, type: 'number', def, min, max});
const setting = (k, label, def = '', extra = {}) => ({k, label, type: 'text', def, ...extra});
const theme = (def = 'paper') => ({k: 'theme', label: 'Colour theme', type: 'theme', def, choices: THEMES});
const explorePhones = () => [check('phones', 'Let the audience scan for their own activity'), setting('phoneCopyUrl', 'Link to your hosted phone copy (optional)')];
const PATTERNS = [['none', 'Plain'], ['dots', 'Dots'], ['stripes', 'Stripes'], ['glow', 'Soft glow']];

const TYPES = {
  flashcards: {
    name: 'Flashcards', blurb: 'Cards to recall, flip and sort', group: 'practise', hue: '#6a4cf0', icon: 'cards',
    noun: 'card', min: 1,
    fields: [field('term', 'Term', {req: true}), area('definition', 'Definition or answer', {req: true}),
      field('clue', 'Recall clue (optional)'), field('topic', 'Topic (optional)')],
    settings: [check('phones', 'Let the audience scan for their own activity', false), select('start', 'Each card shows first', [['clue', 'The clue or definition'], ['term', 'The term']]),
      check('shuffle', 'Shuffle the cards', true), theme()],
    guide: 'Use a clue learners can answer from memory. Mix easily confused ideas and revisit a missed card in the next session.',
    paste: 'Paste the whole AI response at once. Each card starts with CARDSTART and uses term | definition | clue. One card per line also works. Columns copied from Excel or a Word table work too, as does “term: definition”.',
    example: {title: 'Study skills', items: [
      {term: 'Retrieval practice', definition: 'Bringing information to mind without looking at it.', clue: 'What do you call testing yourself from memory?'},
      {term: 'Spacing', definition: 'Spreading study sessions out over time.', clue: 'What is the opposite of cramming?'},
      {term: 'Interleaving', definition: 'Mixing different kinds of problem in one session.', clue: 'What is mixing up problem types called?'}
    ]},
    ai: n => `Write ${n} flashcards. ${TYPES.flashcards.guide} Start EVERY card with the plain word CARDSTART, even the first. Use exactly two vertical bars per card. End each recall question with a question mark. Output only the cards in plain text, one per line:\nCARDSTART term | definition | recall question?`
  },

  quiz: {
    name: 'Quiz', blurb: 'Multiple choice with instant feedback', group: 'practise', hue: '#e0398c', icon: 'quiz',
    noun: 'question', min: 1,
    fields: [area('question', 'Question', {req: true}),
      area('options', 'Answers, one per line. Start the correct one with *', {req: true, rows: 4}),
      area('explanation', 'Explanation shown afterwards (optional)')],
    settings: [check('phones', 'Let the audience scan for their own activity', false), select('reveal', 'Show the answer', [['pick', 'As soon as an answer is chosen'], ['button', 'Only when I press Reveal']]),
      check('shuffle', 'Shuffle the answers', false), theme()],
    guide: 'Begin with recall of a familiar idea. Mix concrete application and comparison questions. Base distractors on plausible misunderstandings and explain why the answer fits. Include an item the presenter can reuse later.',
    paste: 'Write the question on the first line and each answer on its own line. Start the correct answer with *. You can add an Explanation: line after the answers. Leave a blank line before the next question.',
    example: {title: 'Quick check', items: [
      {question: 'Which study method asks you to recall from memory?', options: 'Re-reading\n*Retrieval practice\nHighlighting', explanation: 'Recalling strengthens the memory you are testing.'},
      {question: 'Spacing means…', options: '*Spreading study over time\nLeaving gaps in your notes\nStudying the night before', explanation: 'Shorter sessions over several days.'}
    ]},
    ai: n => activityPrompt('quiz', n, 'multiple-choice questions with three answers each and exactly one correct answer marked with *')
  },

  bingo: {
    name: 'Vocabulary bingo', blurb: 'Read clues, participants mark terms', group: 'practise', hue: '#f06a2b', icon: 'grid',
    noun: 'term', min: 4,
    fields: [field('term', 'Term', {req: true}), area('clue', 'Clue you read out', {req: true})],
    settings: [select('size', 'Card size', [['auto', 'Fit to the number of terms'], ['2', '2 × 2'], ['3', '3 × 3'], ['4', '4 × 4']]),
      check('phones', 'Include an audience QR code for individual bingo cards', false), theme()],
    guide: 'Use distinct terms. Mix concrete examples and definitions in the clues so learners practise recognising the same concept in different contexts.',
    paste: 'One per line: term | clue. At least 4 terms; 9 fills a 3 × 3 card, 16 a 4 × 4.',
    example: {title: 'Study skills bingo', items: [
      {term: 'Retrieval', clue: 'Pulling an answer from memory'}, {term: 'Spacing', clue: 'Study spread over several days'},
      {term: 'Interleaving', clue: 'Mixing problem types'}, {term: 'Elaboration', clue: 'Asking how and why'},
      {term: 'Dual coding', clue: 'Words together with pictures'}, {term: 'Feedback', clue: 'Information that closes a gap'},
      {term: 'Metacognition', clue: 'Thinking about your own thinking'}, {term: 'Chunking', clue: 'Grouping items into meaningful units'},
      {term: 'Reflection', clue: 'Looking back to learn forward'}
    ]},
    ai: n => activityPrompt('bingo', n, 'short terms with clues that do not contain the term')
  },

  board: {
    name: 'Sticky notes', blurb: 'Collect ideas and vote on them', group: 'discuss', hue: '#d29a00', icon: 'note',
    noun: 'starter note', min: 0,
    fields: [area('text', 'Note', {req: true}), field('column', 'Column (optional)')],
    settings: [check('phones', 'Let the audience scan for their own activity', false), setting('question', 'Question at the top of the board', '', {placeholder: 'What is still unclear?'}),
      setting('columns', 'Column names, separated by commas (leave empty for one wall)', ''),
      check('voting', 'Let notes collect votes', true), theme()],
    guide: 'Ask for an example, an explanation or a remaining question. Choose headings that help participants compare ideas when a grouped board is requested.',
    paste: 'Optional starter notes, one per line. Add “| Column name” to place a note in a column.',
    example: {title: 'Exit board', settings: {question: 'What will you take away, and what is still unclear?', columns: 'Takeaway, Question, Next step'}, items: []},
    ai: (n, columns) => activityPrompt('board', n, 'short discussion starter notes') +
      (columns ? '\nChoose up to six short column headings suited to the topic. Include settings.columns as a comma-separated string of these headings. Give every note a text field and a column field matching one heading exactly. Use each heading.'
        : '\nUse a single wall. Set settings.columns and every note column to an empty string.')
  },

  flipbook: {
    name: 'Flipbook', blurb: 'Turn pages of images and text', group: 'explore', hue: '#1f8f76', icon: 'book',
    noun: 'page', min: 1,
    fields: [field('title', 'Page heading'), image('image', 'Picture (optional)'), area('text', 'Page text'),
      area('question', 'Practice question (optional)'), area('answer', 'Answer to compare (optional)'), field('alt', 'Describe the picture (optional)'), field('phoneImage', 'HTTPS link to the same picture for phones (optional)')],
    settings: [...explorePhones(), select('layout', 'Pages on the slide', [['single', 'One page'], ['spread', 'Two facing pages']]), theme()],
    guide: 'Give each page one idea, a concrete example and a question participants can attempt before revealing the answer. Pair related pages for comparison. On a later page ask participants to recall an earlier idea and suggest a question to revisit next week. For images, edit a page and choose a picture or paste a screenshot. Describe the feature participants should notice.',
    paste: 'One page per block, blocks separated by a line with ---. The first line is the heading. Add Question: and Answer: lines for practice. Add Image: with a direct HTTPS picture URL and Alt: with its description, or choose a picture in the page editor.',
    example: {title: 'Design a revision schedule', diagram: 'page', items: [
      {title: 'Read the timetable', text: 'Two students have the same amount of time. Trace a row from Monday to Friday.', alt: 'Plan A studies for 30 minutes on Monday. Plan B studies for 10 minutes on Monday, Wednesday and Friday.', question: 'What stays the same in both plans?', answer: 'The topic and the total of 30 minutes.'},
      {title: 'Explain the difference', text: 'Suppose both students put away their notes and recall the topic at the start of each session.', question: 'Which plan makes them recall it after a delay? Explain using a day on the timetable.', answer: 'Plan B does this on Wednesday and Friday. Each gap gives the student a chance to retrieve the idea again.'},
      {title: 'Revisit next week', text: 'Close the timetable. A student has 45 minutes and three free mornings.', question: 'Sketch a plan that uses spacing and explain what the student could do at the start of each session.', answer: 'One option is 15 minutes on each morning. Begin by recalling the previous material before checking the notes.'}
    ]},
    ai: n => activityPrompt('flipbook', n, 'teaching pages with a practice question and model answer')
  },

  hotspots: {
    name: 'Image hotspots', blurb: 'Pins on your diagram, with questions', group: 'explore', hue: '#0d7fd1', icon: 'pin',
    noun: 'pin', min: 1, pinned: true,
    fields: [field('label', 'Pin label', {req: true}), area('question', 'Question or description', {req: true}), area('answer', 'Answer (optional)'),
      field('x', 'Across %', {type: 'hidden'}), field('y', 'Down %', {type: 'hidden'})],
    guide: 'A topic is enough to draft questions for a diagram. Describe or attach your picture for a closer match. Ask about visible features, starting with observation and moving to explanation or comparison. In Studio drag each pin onto its feature. Add another slide for another picture.',
    settings: [image('picture', 'Your picture or diagram'), field('alt', 'Describe the picture for screen readers'), ...explorePhones(), setting('phonePicture', 'HTTPS link to the same diagram for phones (optional)'), theme()],
    paste: 'One pin per line: label | question | answer. Then drag each pin into place on your picture.',
    example: {title: 'Read a revision timetable', diagram: 'board', settings: {alt: 'Both plans total 30 minutes. A has one Monday session. B has ten-minute sessions on Monday, Wednesday and Friday.'}, items: [
      {label: 'One long session', x: '38', y: '48', question: 'Read Plan A across the week. How is its time distributed?', answer: 'All 30 minutes fall on Monday.'},
      {label: 'Return after a gap', x: '66', y: '70', question: 'What does the Wednesday session let this student do that Plan A cannot?', answer: 'Try to recall Monday’s learning after a delay and check what was forgotten.'},
      {label: 'Compare total time', x: '93', y: '70', question: 'Add up the three sessions. What does that let you compare fairly?', answer: 'Each plan totals 30 minutes. You can compare their timing while holding total study time constant.'}
    ]},
    ai: n => activityPrompt('hotspots', n, 'labelled diagram hotspots with questions and answers')
  },

  detective: {
    name: 'Source detective', blurb: 'Study a source, reason, then compare', group: 'explore', hue: '#8a4b2d', icon: 'lens',
    noun: 'case', min: 1,
    fields: [field('title', 'Case title', {req: true}), image('image', 'Source picture (optional)'), area('evidence', 'Source text (quote, data, extract)'),
      area('scenario', 'Situation (optional)'), area('question', 'Question', {req: true}), area('answer', 'Model answer', {req: true})],
    settings: [check('phones', 'Let the audience scan, write their reasoning and save a PDF'), theme()],
    guide: 'Give a short source and a claim to investigate. For a topic-only draft, label any invented scenario or data as illustrative. Never invent a quotation or attribute it to a real source. Vary the task across cases: weigh competing explanations, compare a second example, or state what evidence would change a judgement. Ask participants to cite a detail, consider an alternative explanation or identify missing evidence. In the model answer connect the evidence to the claim and acknowledge a limitation. Label invented examples as illustrative. Use genuine quotations only when a source is supplied.',
    paste: 'One case per block, blocks separated by ---. First line is the title; then “Source:”, “Scenario:”, “Question:” and “Answer:” lines.',
    example: {title: 'Reading claims carefully', items: [
      {title: 'Does the figure show that?', evidence: 'Illustrative class data: students who attended an optional session averaged 8 marks higher than other students.', scenario: 'A colleague concludes that the session raised marks by 8.', question: 'What else could explain the difference?', answer: 'Attendance was optional, so keener students may have chosen to attend. The comparison is not controlled.'}
    ]},
    ai: n => activityPrompt('detective', n, 'source analysis cases')
  },

  timer: {
    name: 'Timer', blurb: 'Countdown or stopwatch on the slide', group: 'run', hue: '#d63a3a', icon: 'clock',
    noun: '', min: 0, noItems: true, fields: [],
    settings: [select('mode', 'Type', [['down', 'Countdown'], ['up', 'Stopwatch'], ['clock', 'Clock showing the time now']]),
      select('face', 'Look', [['bar', 'Big digits and a bar'], ['ring', 'Ring around the digits'], ['disc', 'Shrinking disc']]),
      number('minutes', 'Minutes', 5, 0, 600), number('seconds', 'Seconds', 0, 0, 59),
      setting('prompt', 'Instruction above the clock (optional)', '', {placeholder: 'Discuss with your neighbour'}),
      setting('done', 'Message when time is up', 'Time is up'),
      number('warn', 'Turn amber this many seconds before the end', 30, 0, 3600),
      check('sound', 'Chime at the end', true), check('auto', 'Start as soon as the slide opens', false),
      select('finish', 'Show the clock time as well', [['', 'No'], ['finish', 'When it finishes, for tests'], ['back', 'When to be back, for breaks']]),
      setting('alerts', 'Announce when these minutes are left', '', {placeholder: '30, 5, 1'}),
      setting('clock', 'Shared timer name on this computer (optional)', '', {placeholder: 'Use the same name, timer type and duration on each slide'}),
      select('pattern', 'Background', PATTERNS), theme()],
    example: null
  },

  flow: {
    name: 'Session flow', blurb: 'Timed stages that move on by themselves', group: 'run', hue: '#0e9aa7', icon: 'flow',
    noun: 'stage', min: 1,
    fields: [field('name', 'Stage', {req: true}), field('minutes', 'Minutes', {req: true, type: 'minutes'}), area('instruction', 'What participants do (optional)')],
    settings: [check('advance', 'Move to the next stage automatically', true), check('sound', 'Chime between stages', true), theme()],
    guide: 'Allow time to think individually, explain a choice and revisit it after feedback. Give each stage one observable task.',
    paste: 'One stage per line: name | minutes | instruction. “Think (2 min): on your own” also works.',
    example: {title: 'Think, pair, share', items: [
      {name: 'Think', minutes: '2', instruction: 'On your own, write one answer.'},
      {name: 'Pair', minutes: '4', instruction: 'Compare with the person next to you.'},
      {name: 'Share', minutes: '6', instruction: 'Report one point to the room.'}
    ]},
    ai: n => activityPrompt('flow', n, 'timed session stages')
  },

  sort: {
    name: 'Card sort', blurb: 'Drag cards into groups or into order', group: 'practise', hue: '#0f8a6a', icon: 'sort',
    noun: 'card', min: 2,
    fields: [field('card', 'Card', {req: true}), field('group', 'Belongs in (leave empty for a put-in-order task)')],
    settings: [check('phones', 'Let the audience scan for their own activity', false), field('question', 'Instruction (optional)', {placeholder: 'Sort these into the right column'}), theme()],
    guide: 'Use examples learners can distinguish by a meaningful feature. Mix similar cases across groups and ask learners to explain a borderline placement.',
    paste: 'For groups, write one group per line, such as “Mammals: dog, whale, bat”. You can also copy two columns from a spreadsheet (card first, group second) or use “dog | Mammals”. For an ordering task, enter one card per line in the correct order.',
    example: {title: 'Which kind of source?', settings: {question: 'Drag each card to the right column'}, items: [
      {card: 'A diary written at the time', group: 'Primary'}, {card: 'A textbook summary', group: 'Secondary'},
      {card: 'Raw survey responses', group: 'Primary'}, {card: 'A review article', group: 'Secondary'},
      {card: 'An interview recording', group: 'Primary'}, {card: 'A documentary about an event', group: 'Secondary'}
    ]},
    ai: n => activityPrompt('sort', n, 'cards spread across two to four named groups')
  },

  hands: {
    name: 'Show of hands', blurb: 'Count votes and show the chart', group: 'discuss', hue: '#c2561a', icon: 'bars',
    noun: 'choice', min: 2,
    fields: [field('option', 'Choice (start with * if it is correct)', {req: true})],
    settings: [field('question', 'Question', {placeholder: 'Which of these would you choose?'}),
      check('hide', 'Hide the bars until you press Show results', true), theme()],
    guide: 'Use one decision participants can justify to a partner before a second vote. Match each answer choice to the question.',
    paste: 'Paste a complete AI poll and choose Replace the list. For a manual poll, enter your question under Activity details and paste one answer per line. Mark a factual answer with * if you want to reveal it.',
    example: {title: 'Quick vote', settings: {question: 'Which would help you revise most?'}, items: [
      {option: 'Testing myself'}, {option: 'Re-reading notes'}, {option: 'Explaining to a friend'}, {option: 'Highlighting'}
    ]},
    ai: n => activityPrompt('hands', Math.max(2, Math.min(n, 5)), 'distinct, plausible answers to ONE question about the topic') + '\nWrite the full question in settings.question. Every option must answer that exact question directly. For a question asking which event, name events. Use True and False only for a declarative statement. For a factual question prefix the single correct option with *. For opinion or confidence questions leave every option unmarked. Use the requested number of choices unless the topic explicitly asks for true/false; then supply exactly two.'
  },

  score: {
    name: 'Scoreboard', blurb: 'Team points for games and quizzes', group: 'run', hue: '#b8860b', icon: 'trophy',
    noun: 'team', min: 0,
    fields: [field('name', 'Team name', {req: true})],
    settings: [setting('milestones', 'Celebrate at these scores (optional)', '', {placeholder: '10, 50, 100'}), number('step', 'Points per tap', 1, 1, 100), check('sound', 'Sound when points are added', false), theme()],
    paste: 'One team name per line, or separated by commas. You can also add teams on the slide.',
    example: {title: 'Team scores', items: [{name: 'Lagan'}, {name: 'Foyle'}, {name: 'Bann'}]}
  },

  picker: {
    name: 'Name picker', blurb: 'Spin or flash a name, or make groups', group: 'run', hue: '#3a62d8', icon: 'people',
    noun: 'name', min: 0,
    fields: [field('name', 'Name', {req: true})],
    settings: [select('look', 'Picking looks like', [['wheel', 'A spinning wheel'], ['flash', 'Names flashing past']]),
      check('noRepeat', 'Do not pick the same person twice', true), number('group', 'Suggested group size', 4, 2, 20), theme()],
    paste: 'One name per line, or separated by commas. You can also leave this empty and paste names on the slide. Names are saved inside the presentation, so first names are safest.',
    example: {title: 'Who is next?', items: ['Aoife', 'Ben', 'Chen', 'Dara', 'Emeka', 'Farah', 'Gethin', 'Hana'].map(name => ({name}))}
  },

  qr: {
    name: 'QR join card', blurb: 'A big code the audience can scan', group: 'discuss', hue: '#2b3150', icon: 'qr',
    noun: '', min: 0, noItems: true, fields: [],
    settings: [setting('url', 'Link to share (https)', '', {req: true, placeholder: 'https://…'}),
      setting('heading', 'Heading', 'Scan to join'),
      setting('instruction', 'Instruction (optional)', '', {placeholder: 'Add one question to the board'}),
      number('minutes', 'Countdown in minutes (0 for none)', 0, 0, 180), theme()],
    example: null
  }
};

function activityPrompt(type, count, description) {
  const def = TYPES[type];
  const example = def.example?.items[0] || Object.fromEntries(def.fields
    .filter(field => field.type !== 'image' && field.type !== 'hidden')
    .map(field => [field.k, field.label]));
  const sample = {items: [example]};
  if (type === 'hotspots') sample.items = [{label: 'Visible feature', question: 'What detail supports your explanation?', answer: 'Name the visual evidence and explain the connection.'}];
  if (type === 'flipbook') sample.items[0] = {...sample.items[0], image: '', alt: ''};
  if (type === 'hands') sample.settings = {question: 'Your question?'};
  const guidance = [def.guide, type === 'flipbook' ? 'Include an alt field describing a useful diagram where appropriate. Leave image empty unless the author supplied a direct HTTPS image URL. Never invent links.' : '', type === 'hotspots' ? 'If a picture or description is supplied, use its visible or described features. With just a topic, draft labels and questions for a typical diagram that the author can supply later. Leave coordinates unset for the author to place.' : ''].filter(Boolean).join(' ');
  return `${guidance}\nCreate ${count} ${description}. Return only valid JSON in a single code block, using this structure. Replace the example with your own content for the topic. Include exactly ${count} objects in items. Preserve the field names and use strings for each field.\n${JSON.stringify(sample)}`;
}

const GROUPS = [['practise', 'Practise'], ['discuss', 'Discuss'], ['explore', 'Explore'], ['run', 'Run the room']];

function defaults(type) {
  const settings = {};
  for (const s of TYPES[type].settings) settings[s.k] = s.def ?? '';
  return {title: '', settings, items: []};
}

/* ---------- smart paste ---------- */
const tidy = text => String(text ?? '').replace(/\r\n?/g, '\n').replace(/^\s*```.*$/gm, '').replace(/\*\*([^*\n]+)\*\*/g, '$1').trim();
const lines = text => tidy(text).split('\n').filter(line => line.trim());
const unbullet = line => line.replace(/^\s*(?:[-•▪◦]|\d{1,3}[.)])\s+/, '');

function csvRows(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  const source = String(text).replace(/\r\n?/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.map(r => r.map(v => v.trim())).filter(r => r.some(Boolean));
}

function tableRows(text) {
  const all = lines(text);
  if (!all.length) return [];
  const tabbed = all.filter(l => l.includes('\t')).length > all.length / 2;
  const piped = !tabbed && all.filter(l => l.includes('|')).length > all.length / 2;
  let rows;
  if (tabbed) rows = all.map(l => l.split('\t'));
  else if (piped) rows = all.filter(l => !/^\s*\|?\s*:?-{2,}[\s:|-]*$/.test(l))
    .map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|'));
  else rows = all.map(l => {
    const value = unbullet(l.trim());
    const m = /^(.{1,120}?)(?:\s+[-–—=]\s+|:\s+)(.+)$/.exec(value);
    return m ? [m[1], m[2]] : [value];
  });
  return rows.map(r => r.map((c, i) => (i === 0 ? unbullet(c.trim()) : c.trim()))).filter(r => r.some(Boolean));
}

function mapRows(fields, rows) {
  const usable = fields.filter(f => f.type !== 'hidden' && f.type !== 'image');
  if (!rows.length) return [];
  const names = new Map();
  for (const f of usable) { names.set(f.k.toLowerCase(), f.k); names.set(f.label.toLowerCase().split(' (')[0], f.k); }
  const head = rows[0].map(c => names.get(c.toLowerCase()));
  const hasHeader = rows[0].length > 1 && head.every(Boolean);
  const keys = hasHeader ? head : usable.map(f => f.k);
  return rows.slice(hasHeader ? 1 : 0).map(row => {
    const item = {};
    keys.forEach((k, i) => { item[k] = row[i] ?? ''; });
    if (row.length > keys.length) item[keys.at(-1)] = [item[keys.at(-1)], ...row.slice(keys.length)].filter(Boolean).join(' | ');
    return item;
  });
}

const labelKeys = {title: 'title', heading: 'title', text: 'text', body: 'text', image: 'image', alt: 'alt', question: 'question', q: 'question',
  answer: 'answer', 'model answer': 'answer', scenario: 'scenario', situation: 'scenario', source: 'evidence', evidence: 'evidence'};

function blockItems(text, bodyKey) {
  const t = tidy(text);
  if (!t) return [];
  const parts = /^\s*-{3,}\s*$/m.test(t) ? t.split(/^\s*-{3,}\s*$/m) : t.split(/\n\s*\n/);
  return parts.map(p => p.trim()).filter(Boolean).map(part => {
    const item = {};
    let current = '';
    for (const raw of part.split('\n')) {
      const line = raw.trim();
      const m = /^(title|heading|text|body|image|alt|question|q|answer|model answer|scenario|situation|source|evidence)\s*:\s*(.*)$/i.exec(line);
      if (m) {
        current = labelKeys[m[1].toLowerCase()];
        item[current] = m[2];
      } else if (!current && !item.title) item.title = line.replace(/^#+\s*/, '');
      else {
        const key = !current || current === 'title' ? bodyKey : current;
        item[key] = item[key] ? item[key] + '\n' + line : line;
      }
    }
    return item;
  });
}

function quizItems(text) {
  const out = [];
  let q = null;
  const push = () => { if (q?.question) out.push(q); q = null; };
  // Older replies may put the entire quiz on one line, including the explanations.
  const expanded = tidy(text).replace(/\\\*/g, '*')
    .replace(/([.!?])[^\S\n]+(?=(?:Which|What|Who|Where|When|Why|How|Is|Does|Can)\b[^?\n]*\?\s+\*?A\))/gi, '$1\n')
    .replace(/[^\S\n]+(?=\*?[A-H]\)\s+|Explanation\s*:)/g, '\n');
  const rows = expanded.split('\n').map(line => line.trim());
  const questionPrefix = /^(?:(?:question\s*|q)\d{1,3}\s*[).:]\s*|\d{1,3}\s*[).:]\s+|(?:q|question)\s*:\s*)/i;
  const firstLetter = /^(?:\*\s*)?\(?[Aa][).]\s+/;
  const optionPrefix = /^(\*\s*)?(?:\(?[A-Ha-h][).]|[-•])\s+|^(\*)\s*/;
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i];
    if (!line || /^-{3,}$/.test(line)) { if (q?.options.length) push(); continue; }
    let m;
    if (q && (m = /^(?:correct\s+)?answer\s*[:\-]\s*\(?([A-H])\b/i.exec(line))) { q.letter = m[1].toUpperCase(); continue; }
    if (q && (m = /^(?:explanation|why|because|feedback)\s*:\s*(.*)$/i.exec(line))) { q.explanation = m[1]; continue; }
    const prefix = optionPrefix.exec(line);
    // A fresh A) starts another lettered set, even when AI omitted the blank line.
    const beforeLetters = !prefix && firstLetter.test(rows[i + 1] || '');
    const beforeBullets = !prefix && /^[-•]\s+/.test(rows[i + 1] || '') && q?.options.at(-1)?.labelled;
    if (!q || questionPrefix.test(line) || (q.options.length && !prefix && (beforeLetters || beforeBullets || q.explanation || q.letter))) {
      push();
      q = {question: line.replace(questionPrefix, ''), options: [], explanation: ''};
      continue;
    }
    const continuedStem = beforeLetters || (!prefix && /[?:]$/.test(line) && /^[-•]\s+/.test(rows[i + 1] || ''));
    if (continuedStem && !q.options.length) {
      q.question += ' ' + line;
      continue;
    }
    const value = line.replace(optionPrefix, '');
    const tail = /\s*(\*+|\(correct\)|✓|✔)\s*$/i;
    const correct = Boolean(prefix?.[1] || prefix?.[2]) || value.startsWith('*') || tail.test(value);
    q.options.push({option: value.replace(/^\*\s*/, '').replace(tail, '').trim(), correct, labelled: Boolean(prefix && !prefix[2])});
  }
  push();
  return out.map(item => {
    if (item.letter) { const i = item.letter.charCodeAt(0) - 65; item.options.forEach((o, j) => { o.correct = j === i; }); }
    return {question: item.question, options: item.options.map(o => (o.correct ? '*' : '') + o.option).join('\n'), explanation: item.explanation};
  });
}

function flowItems(text) {
  return lines(text).map(raw => {
    const line = unbullet(raw.trim()).replace(/^\||\|$/g, '').trim();
    if (/^:?-{2,}/.test(line) || /^(stage|name)\s*[|\t]\s*minutes/i.test(line)) return null;
    const cells = line.split(/\t|\|/).map(c => c.trim());
    if (cells.length > 1) return {name: cells[0], minutes: (cells[1].match(/\d+(?:\.\d+)?/) || [''])[0], instruction: cells.slice(2).join(' | ')};
    const m = /^(.*?)\s*[\(\[,:–—-]?\s*(\d+(?:\.\d+)?)\s*(?:minutes|minute|mins|min|m)\b\s*[\)\]]?\s*[:–—,-]?\s*(.*)$/i.exec(line);
    return m ? {name: m[1].trim() || 'Stage', minutes: m[2], instruction: m[3].trim()} : {name: line, minutes: '', instruction: ''};
  }).filter(Boolean);
}

function nameItems(text) {
  const parts = csvRows(tidy(text)).flat().flatMap(cell => cell.split(';'));
  return parts.map(p => unbullet(p.split('\t').filter(Boolean).join(' ').trim())).filter(Boolean).map(name => ({name}));
}

function parseText(type, text, {csv = false} = {}) {
  const def = TYPES[type];
  const t = tidy(text);
  if (!t) return {items: []};
  if (t.startsWith('<')) return fromXML(text, type);
  if (t.startsWith('{')) {
    let data;
    try { data = JSON.parse(t); } catch { throw Error('This looks like JSON but part of it is missing. Paste the whole file.'); }
    return {title: data.title, settings: data.settings || {}, items: Array.isArray(data.items) ? data.items : []};
  }
  if (csv) {
    const rows = csvRows(text);
    return {items: type === 'quiz' ? mapRows(def.fields, rows).map(i => ({...i, options: String(i.options).split(/\s*;\s*/).join('\n')})) : mapRows(def.fields, rows)};
  }
  if (type === 'flashcards') {
    let rows;
    // AI Copy can wrap the reply in a math fence and drop the first opening bracket.
    const marker = /\bCARDSTART\b|\\*\[(?:\\*\[)?CARD\\*\]\\*\]/gi;
    const parts = t.split(marker);
    if (parts.length > 1 && !parts[0].trim()) {
      let records = parts.slice(1);
      // A copied math block can contain both its compact rendering and its plain text.
      const half = records.length / 2;
      const compact = value => value.replace(/\s+/g, '').replace(/∣/g, '|').replace(/−/g, '-');
      if (Number.isInteger(half) && records.slice(0, half).every((record, index) =>
        record.includes('∣') && records[half + index].includes('|') &&
        compact(record) === compact(records[half + index]))) {
        records = records.slice(half);
      }
      rows = records.map(part => {
        part = part.replace(/\\\|/g, '|');
        const fields = part.trim().split('|').map(value => value.trim());
        if (fields.length !== 3 || fields.some(value => !value)) throw Error('Each [[CARD]] needs a term, definition and clue separated by two | symbols.');
        return fields;
      });
    } else {
      rows = tableRows(t).flatMap(row => {
        if (row.length <= 4) return [row];
        // In older AI replies a lost newline joins a question to the next term.
        const cards = [];
        let term = row[0];
        for (let i = 1; i < row.length; i += 2) {
          const clue = row[i + 1];
          if (i + 2 === row.length) return [...cards, [term, row[i], clue]];
          const boundary = clue?.match(/^(.*\?)\s+([^?]+)$/);
          if (!boundary) throw Error('Some card boundaries are unclear. Put each card on a new line or use [[CARD]] before each term.');
          cards.push([term, row[i], boundary[1]]);
          term = boundary[2].replace(/\\_/g, '_');
        }
      });
    }
    return {items: mapRows(def.fields, rows)};
  }
  if (type === 'quiz') return {items: quizItems(t)};
  if (type === 'flow') return {items: flowItems(t)};
  if (type === 'picker') return {items: nameItems(t)};
  if (type === 'flipbook') return {items: blockItems(t, 'text')};
  if (type === 'detective') return {items: blockItems(t, 'evidence')};
  if (type === 'score') return {items: nameItems(t)};
  if (type === 'hands') {
    let question = '';
    const rows = lines(t).filter(line => { const m = /^\s*(?:question|q)\s*:\s*(.*)$/i.exec(line); if (m) question = m[1]; return !m; });
    if (!question && rows.length > 2 && /\?\s*$/.test(rows[0])) question = rows.shift().trim();
    const parts = rows.length === 1 ? rows[0].split(/[,;]/) : rows;
    const items = parts.map(line => {
      let option = line.trim().replace(/^(?:[-•]|\(?[A-Ha-h][).]|\d{1,2}[.)])\s+/, '');
      const correct = /^\*/.test(option) || /\s(\*|✓|✔|\(correct\))$/i.test(option);
      option = option.replace(/^\*\s*/, '').replace(/\s(\*|✓|✔|\(correct\))$/i, '').trim();
      return {option: (correct ? '*' : '') + option};
    }).filter(i => i.option && i.option !== '*');
    return question ? {settings: {question}, items} : {items};
  }
  if (type === 'sort') {
    const rows = lines(t).map(l => unbullet(l.trim()));
    if (rows.some(l => /\t|\|/.test(l))) {
      return {items: mapRows(def.fields, tableRows(t))};
    }
    const items = [];
    for (const line of rows) {
      const m = /^([^:]{1,60}):\s+(.+)$/.exec(line);
      if (m) for (const card of m[2].split(/[,;]/).map(c => c.trim()).filter(Boolean)) items.push({card, group: m[1].trim()});
      else items.push({card: line, group: ''});
    }
    return {items};
  }
  if (type === 'board') {
    return {items: lines(t).map(line => {
      const [note, column = ''] = line.split(/\t|\|/);
      return {text: unbullet(note.trim()), column: column.trim()};
    })};
  }
  if (type === 'flashcards' && /^\s*q\s*[:.)]/im.test(t) && /^\s*a\s*[:.)]/im.test(t)) {
    const items = [];
    for (const line of lines(t)) {
      const q = /^\s*q\s*[:.)]\s*(.*)$/i.exec(line), a = /^\s*a\s*[:.)]\s*(.*)$/i.exec(line);
      if (q) items.push({term: q[1], definition: ''});
      else if (items.length) items.at(-1).definition += (items.at(-1).definition ? ' ' : '') + (a ? a[1] : line.trim());
    }
    return {items};
  }
  return {items: mapRows(def.fields, tableRows(t))};
}

/* ---------- XML ---------- */
const xmlEscape = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  .replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

function toXML(type, data, {includeEmpty = false} = {}) {
  let out = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Q Slides software. Designed by Patrick Phillips, Educational Technologist, Q Slides. All rights reserved for the original software. -->\n<studio-activity type="${type}" version="1">\n  <title>${xmlEscape(data.title)}</title>\n`;
  for (const [k, v] of Object.entries(data.settings || {})) out += `  <setting name="${xmlEscape(k)}">${xmlEscape(v)}</setting>\n`;
  for (const item of data.items || []) {
    out += '  <item>\n';
    for (const f of TYPES[type].fields) if (includeEmpty || (item[f.k] !== undefined && item[f.k] !== '')) out += `    <${f.k}>${xmlEscape(item[f.k])}</${f.k}>\n`;
    out += '  </item>\n';
  }
  return out + '</studio-activity>\n';
}

function fromXML(text, expected) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('This XML contains a document type declaration, which Studio does not accept.');
  const doc = new DOMParser().parseFromString(String(text).trim(), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw Error('The XML has a mistake. Check that every tag is closed and that & is written as &amp;.');
  const root = doc.documentElement;
  if (root.localName === 'OfficeApp') throw Error('This is an add-in XML. Choose “Webpage, HTML or add-in file” to place it.');
  if (root.localName !== 'studio-activity') throw Error('This is not a Studio activity file. Download a blank template to see the layout.');
  const type = root.getAttribute('type');
  if (!TYPES[type]) throw Error('Studio does not recognise the activity type in this file.');
  if (expected && type !== expected) throw Error(`This file holds a ${TYPES[type].name.toLowerCase()} activity. Open that tool, then load it.`);
  const data = {type, title: '', settings: {}, items: []};
  for (const node of root.children) {
    if (node.localName === 'title') data.title = node.textContent.trim();
    else if (node.localName === 'setting') {
      if (node.getAttribute('name') === 'colours' && /^#[0-9a-f]{6}( #[0-9a-f]{6}){2}$/i.test(node.textContent.trim())) data.settings.colours = node.textContent.trim();
      const spec = TYPES[type].settings.find(s => s.k === node.getAttribute('name'));
      if (!spec) continue;
      const v = node.textContent.trim();
      data.settings[spec.k] = spec.type === 'check' ? v === 'true' : spec.type === 'number' ? Number(v) : v;
    } else if (node.localName === 'item') {
      const item = {};
      for (const child of node.children) if (TYPES[type].fields.some(f => f.k === child.localName)) item[child.localName] = child.textContent.trim();
      data.items.push(item);
    }
  }
  return data;
}

/* ---------- validation ---------- */
const safeImage = value => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value) || /^https:\/\/[^\s"'<>]+$/i.test(value);

function validate(type, data) {
  const def = TYPES[type];
  const items = (data.items || []).map(item => {
    const out = {};
    for (const f of def.fields) out[f.k] = String(item[f.k] ?? '').trim();
    return out;
  }).filter(item => def.fields.some(f => f.type !== 'hidden' && item[f.k]));
  const settings = {...defaults(type).settings, ...(data.settings || {})};
  if (type === 'score' && String(settings.milestones || '').trim()) {
    const values = String(settings.milestones).split(',').map(v => v.trim());
    if (values.length > 10 || values.some(v => !/^\d+$/.test(v) || !Number.isSafeInteger(Number(v)) || Number(v) < 1))
      throw Error('Enter up to ten positive whole-number targets separated by commas, for example 10, 50, 100.');
  }
  const fail = message => { throw Error(message); };

  if (items.length < def.min) fail(def.min > 1 ? `Add at least ${def.min} ${def.noun}s.` : `Add at least one ${def.noun}.`);
  if (items.length > 300) fail('Use 300 items or fewer on one slide.');
  items.forEach((item, i) => {
    for (const f of def.fields) {
      if (f.req && !item[f.k]) fail(`${def.noun[0].toUpperCase() + def.noun.slice(1)} ${i + 1} needs “${f.label.split(' (')[0].toLowerCase()}”.`);
      if (f.type === 'image' && item[f.k] && !safeImage(item[f.k])) fail(`The picture on ${def.noun} ${i + 1} must be an uploaded image or an https address.`);
    }
    if (type === 'quiz') {
      const options = item.options.split('\n').map(s => s.trim()).filter(Boolean);
      if (options.length < 2) fail(`Question ${i + 1} needs at least two answers.`);
      if (!options.some(o => o.startsWith('*'))) fail(`Question ${i + 1} has no correct answer. Start the correct line with *.`);
      item.options = options.join('\n');
    }
    if (type === 'flow') {
      const minutes = Number(item.minutes);
      if (!(minutes > 0 && minutes <= 600)) fail(`Stage ${i + 1} needs a number of minutes, such as 5.`);
    }
    if (type === 'hotspots') {
      item.x = String(Math.min(100, Math.max(0, item.x !== '' && Number.isFinite(Number(item.x)) ? Number(item.x) : 50)));
      item.y = String(Math.min(100, Math.max(0, item.y !== '' && Number.isFinite(Number(item.y)) ? Number(item.y) : 50)));
    }
  });
  if (type === 'sort') {
    const groups = [...new Set(items.map(i => i.group.toLowerCase()).filter(Boolean))];
    if (groups.length && items.some(i => !i.group)) fail('Give every card a group, or leave them all empty for a put-in-order task.');
    if (groups.length === 1) fail('Sorting needs at least two groups.');
    if (groups.length > 5) fail('Use five groups or fewer.');
    if (items.length > (groups.length ? 30 : 10)) fail(groups.length ? 'Use 30 cards or fewer on one slide.' : 'Use 10 cards or fewer for an ordering task.');
  }
  if (type === 'hands' && items.length > 8) fail('Use eight choices or fewer.');
  if (type === 'score' && items.length > 8) fail('Use eight teams or fewer.');
  if (type === 'bingo') {
    const seen = new Set(items.map(i => i.term.toLowerCase()));
    if (seen.size !== items.length) fail('Each bingo term must be different.');
  }
  if (type === 'hotspots' && !safeImage(settings.picture || '')) fail('Add the picture your pins sit on.');
  if (type === 'detective') items.forEach((item, i) => { if (!item.image && !item.evidence) fail(`Case ${i + 1} needs a source: a picture or some text.`); });
  if (type === 'flipbook') items.forEach((item, i) => { if (!item.title && !item.text && !item.image) fail(`Page ${i + 1} is empty.`); });
  if (type === 'timer') {
    settings.minutes = Math.min(600, Math.max(0, Number(settings.minutes) || 0));
    settings.seconds = Math.min(59, Math.max(0, Number(settings.seconds) || 0));
    if (settings.mode === 'down' && !settings.minutes && !settings.seconds) fail('Set the countdown to more than zero.');
    if (settings.finish === true) settings.finish = 'finish';
  }
  if (type === 'qr') {
    let url;
    try { url = new URL(String(settings.url).trim()); } catch { fail('Paste the full https link you want the audience to open.'); }
    if (url.protocol !== 'https:' || url.username || url.password) fail('Use an https link without a username or password in it.');
    if (url.href.length > 600) fail('This link is too long for a code that scans from the back of a room. Use a shorter share link.');
    settings.url = url.href;
  }
  return {type, title: String(data.title || '').trim().slice(0, 90), settings, items};
}

globalThis.Studio3Schema = Object.freeze({TYPES, GROUPS, THEMES, defaults, parseText, toXML, fromXML, validate, csvRows, safeImage});
})();
