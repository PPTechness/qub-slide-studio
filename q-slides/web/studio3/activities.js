/* The teaching tools. Each run() function is copied into the activity it builds,
   so it may only use what it receives through S. */
globalThis.Studio3Activities = {

flashcards: {
  css: `
.card{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;
text-align:center;padding:2rem 3rem;border-radius:1rem;border-width:.1rem;border-top:.8rem solid var(--accent);overflow:hidden}
.card.back{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.card .topic{font-size:1rem;font-weight:600;opacity:.75}
.card .face{font-size:calc(3rem*var(--fit,1));font-weight:700;line-height:1.18;white-space:pre-wrap;max-width:100%;overflow-wrap:anywhere}
.card .extra{font-size:calc(1.35rem*var(--fit,1));font-weight:500;opacity:.85;white-space:pre-wrap;max-width:40rem}
.done{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;text-align:center}
.done strong{font-size:3.4rem;line-height:1.1}`,
  run: S => {
    const {el} = S, cards = S.items;
    let order, pos, flipped, marks;
    const topic = el('span', {class: 'topic'}), face = el('span', {class: 'face'}), extra = el('span', {class: 'extra'});
    const card = el('button', {type: 'button', class: 'card', onclick: () => flip()}, topic, face, extra);
    const done = el('div', {class: 'done'});
    S.stage.append(card, done);
    const prev = S.button('Previous', () => go(-1));
    const again = S.button('Review again', () => mark('again'));
    const turn = S.button('Turn over', () => flip(), {class: 'primary'});
    const got = S.button('Got it', () => mark('got'));
    const next = S.button('Next card', () => go(1));
    S.bar.append(prev, again, turn, got, next);

    function start(only) {
      const list = only || cards.map((c, i) => i);
      order = S.settings.shuffle ? S.shuffle(list) : list;
      pos = 0; flipped = false; if (!only) marks = {};
      show(); S.save();
    }
    function show() {
      const finished = pos >= order.length;
      card.hidden = finished; done.hidden = !finished;
      for (const b of [again, turn, got, next]) b.hidden = finished;
      prev.disabled = pos === 0;
      if (finished) {
        const review = order.filter(i => marks[i] === 'again');
        const known = order.filter(i => marks[i] === 'got').length;
        S.meta('Finished');
        done.replaceChildren(el('strong', {text: `${known} of ${order.length}`}), el('p', {text: 'marked “Got it”'}),
          S.button('Review each card', () => S.report('Flashcard review', cards.map((c, i) => {
            return [c.term, marks[i] === 'got' ? 'Self-assessment · Got it' : marks[i] === 'again' ? 'Practise again' : 'Not rated', c.clue, c.definition];
          }))),
          review.length ? S.button(`Go through the ${review.length} to review`, () => start(review), {class: 'primary'}) : document.createTextNode(''),
          S.button('Start again', () => start()));
        return;
      }
      const c = cards[order[pos]], termFirst = S.settings.start === 'term';
      const question = termFirst ? c.term : (c.clue || c.definition);
      const answer = termFirst ? c.definition : c.term;
      const more = termFirst ? (c.clue || '') : (c.clue ? c.definition : '');
      card.classList.toggle('back', flipped);
      topic.textContent = c.topic || '';
      face.textContent = flipped ? answer : question;
      extra.textContent = flipped ? more : '';
      S.meta(`Card ${pos + 1} of ${order.length}`);
      S.fit(card);
    }
    function flip() { if (pos < order.length) { flipped = !flipped; show(); } }
    function go(step) { pos = Math.max(0, Math.min(order.length, pos + step)); flipped = false; show(); S.save(); }
    function mark(value) { marks[order[pos]] = value; go(1); }

    start();
    S.persist({
      snapshot: () => ({order, pos, marks}),
      restore: s => {
        if (!Array.isArray(s.order) || s.order.some(i => !cards[i])) return;
        order = s.order; pos = Math.min(s.pos | 0, order.length); marks = s.marks || {}; flipped = false; show();
      },
      reset: () => start()
    });
    S.onResize(show);
  }
},

quiz: {
  css: `
.q{font-size:calc(2.4rem*var(--fit,1));font-weight:700;line-height:1.2;white-space:pre-wrap}
.wrap{flex:1;min-height:0;display:flex;flex-direction:column;gap:.8rem;overflow:hidden}
.options{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
.options.one{grid-template-columns:1fr}
.option{display:flex;gap:.8rem;align-items:center;text-align:left;font-size:calc(1.55rem*var(--fit,1));padding:calc(1rem*var(--fit,1)) 1rem;min-height:calc(4rem*var(--fit,1));border-radius:.8rem}
.option b{flex:none;width:2.1em;height:2.1em;display:grid;place-items:center;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-size:.8em}
.option.chosen{border-color:var(--accent);box-shadow:inset 0 0 0 .15rem var(--accent)}
.option.right{border-color:var(--good);box-shadow:inset 0 0 0 .2rem var(--good)}
.option.right b{background:var(--good);color:var(--bg)}
.option.wrong{border-color:var(--bad);box-shadow:inset 0 0 0 .2rem var(--bad)}
.option.wrong b{background:var(--bad);color:var(--bg)}
.option:disabled{opacity:1}
.why{font-size:calc(1.3rem*var(--fit,1));border-left:.35rem solid var(--accent);padding:.2rem 0 .2rem .8rem;white-space:pre-wrap}
.done{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem}
.done strong{font-size:4rem;line-height:1}
@media (max-aspect-ratio:1/1){.options{grid-template-columns:1fr}}`,
  run: S => {
    const {el} = S;
    const questions = S.items.map(item => ({
      question: item.question, explanation: item.explanation,
      options: item.options.split('\n').filter(Boolean).map(o => ({text: o.replace(/^\*\s*/, ''), right: o.startsWith('*')}))
    }));
    const immediate = S.settings.reveal !== 'button';
    let pos, chosen, shown, order;
    const wrap = el('div', {class: 'wrap'}), done = el('div', {class: 'done'});
    S.stage.append(wrap, done);
    const prev = S.button('Previous', () => go(-1));
    const reveal = S.button('Reveal answer', () => { shown[pos] = true; show(); next.focus(); S.save(); }, {class: 'primary'});
    const next = S.button('Next question', () => go(1));
    S.bar.append(prev, reveal, next);

    function reset() {
      pos = 0; chosen = {}; shown = {};
      order = questions.map(q => S.settings.shuffle ? S.shuffle(q.options.map((o, i) => i)) : q.options.map((o, i) => i));
      show();
    }
    function show() {
      const finished = pos >= questions.length;
      wrap.hidden = finished; done.hidden = !finished;
      reveal.hidden = finished || immediate;
      next.hidden = finished;
      prev.disabled = pos === 0;
      if (finished) {
        const answered = Object.keys(chosen).length;
        const score = questions.filter((q, i) => q.options[chosen[i]]?.right).length;
        S.meta('Finished');
        done.replaceChildren(el('strong', {text: answered ? `${score} / ${questions.length}` : 'End of quiz'}),
          el('p', {text: answered ? 'answered correctly on this screen' : 'No answers were chosen on this screen.'}),
          S.button('Review each question', () => S.report('Quiz review', questions.map((q, i) => {
            const pick = q.options[chosen[i]];
            return [q.question, pick ? (pick.right ? 'Correct' : 'Practise again') + ' · You chose ' + pick.text : 'Skipped',
              'Correct answer · ' + q.options.filter(o => o.right).map(o => o.text).join(', '), q.explanation];
          })), {class: 'primary'}),
          S.button('Start again', () => { reset(); S.save(); }));
        return;
      }
      const q = questions[pos], open = Boolean(shown[pos]);
      const long = q.options.some(o => o.text.length > 48);
      const buttons = order[pos].map((index, n) => {
        const option = q.options[index];
        const b = el('button', {type: 'button', class: 'option', onclick: () => pick(index)}, el('b', {text: String.fromCharCode(65 + n)}), el('span', {text: option.text}));
        b.setAttribute('aria-pressed', String(chosen[pos] === index));
        if (chosen[pos] === index) b.classList.add('chosen');
        if (open) {
          b.disabled = true;
          if (option.right) { b.classList.add('right'); b.append(el('span', {class: 'spacer'}), el('span', {text: '✓', 'aria-label': 'Correct answer'})); }
          else if (chosen[pos] === index) { b.classList.add('wrong'); b.append(el('span', {class: 'spacer'}), el('span', {text: '✗', 'aria-label': 'Not correct'})); }
        }
        return b;
      });
      wrap.replaceChildren(el('p', {class: 'q', text: q.question}), el('div', {class: 'options' + (long ? ' one' : '')}, buttons),
        ...(open && q.explanation ? [el('p', {class: 'why', text: q.explanation})] : []));
      reveal.disabled = open;
      next.textContent = pos === questions.length - 1 ? 'See result' : 'Next question';
      S.meta(`Question ${pos + 1} of ${questions.length}`);
      S.fit(wrap);
    }
    function pick(index) {
      if (shown[pos]) return;
      chosen[pos] = index;
      if (immediate) {
        shown[pos] = true;
        show();
        next.focus();
      } else {
        wrap.querySelectorAll('.option').forEach((button, n) => {
          const selected = order[pos][n] === index;
          button.classList.toggle('chosen', selected);
          button.setAttribute('aria-pressed', String(selected));
        });
      }
      S.save();
    }
    function go(step) {
      pos = Math.max(0, Math.min(questions.length, pos + step));
      show();
      if (pos === questions.length) done.querySelector('button').focus();
      S.save();
    }

    reset();
    S.persist({
      snapshot: () => ({pos, chosen, shown, order}),
      restore: s => {
        if (!Array.isArray(s.order) || s.order.length !== questions.length) return;
        pos = Math.min(s.pos | 0, questions.length); chosen = s.chosen || {}; shown = s.shown || {}; order = s.order; show();
      },
      reset
    });
    S.onResize(() => S.fit(wrap));
  }
},

bingo: {
  qr: true,
  css: `
.tabs{display:flex;gap:.4rem}
.tabs button[aria-selected=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.caller{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:1.2rem;
background:var(--panel);border:.1rem solid var(--line);border-radius:1rem;padding:2rem 3rem;overflow:hidden}
.caller .clue{font-size:calc(2.9rem*var(--fit,1));font-weight:700;line-height:1.2}
.caller .answer{font-size:calc(2rem*var(--fit,1));font-weight:700;color:var(--accent);min-height:1.3em}
.card{flex:1;min-height:0;display:grid;gap:.5rem;grid-template-columns:repeat(var(--side),minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}
.tile{font-size:calc(1.5rem*var(--fit,1));line-height:1.15;padding:.3rem;overflow:hidden;overflow-wrap:anywhere;min-height:0}
.tile[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.join{display:flex;gap:1.2rem;align-items:center}
.join>div:first-child{width:min(52vh,20rem);height:min(52vh,20rem);flex:none}
.sheet.wide{width:min(46rem,100%)}`,
  run: S => {
    const {el} = S, terms = S.items;
    const wanted = Number(S.settings.size) || (terms.length >= 16 ? 4 : terms.length >= 9 ? 3 : 2);
    const side = Math.min(wanted, Math.floor(Math.sqrt(terms.length)));
    let view, deck, turn, answer, card, marked, renderedCard;
    const callerTab = S.button('Caller', () => setView('caller'), {role: 'tab'});
    const cardTab = S.button('Player card', () => setView('card'), {role: 'tab'});
    S.header.insertBefore(el('div', {class: 'tabs', role: 'tablist'}, callerTab, cardTab), S.header.lastChild);
    const clue = el('p', {class: 'clue'}), reveal = el('p', {class: 'answer', 'aria-live': 'polite'});
    const caller = el('section', {class: 'caller'}, clue, reveal);
    const grid = el('section', {class: 'card'});
    grid.style.setProperty('--side', side);
    S.stage.append(caller, grid);
    const prev = S.button('Previous clue', () => move(-1));
    const show = S.button('Show answer', () => { answer = !answer; draw(); }, {class: 'primary'});
    const next = S.button('Next clue', () => move(1));
    const deal = S.button('Deal a new card', () => { dealCard(); draw(); S.save(); });
    const phones = S.settings.phones && S.data.joinUrl ? S.button('Audience QR code', join) : null;
    S.bar.append(...[prev, show, next, deal, phones].filter(Boolean));

    S.bar.append(S.button('Review this card', () => S.report('Bingo card review', card.map(i =>
      [terms[i].term, marked.includes(i) ? 'Marked on this card' : 'Unmarked', terms[i].clue]))));

    function dealCard() { card = S.shuffle(terms.map((t, i) => i)).slice(0, side * side); marked = []; }
    function reset() { view = 'caller'; deck = S.shuffle(terms.map((t, i) => i)); turn = 0; answer = false; dealCard(); draw(); }
    function setView(v) { view = v; draw(); S.save(); }
    function move(step) { turn = Math.max(0, Math.min(deck.length - 1, turn + step)); answer = false; draw(); S.save(); }
    function lines() {
      let count = 0;
      const all = list => list.every(i => marked.includes(card[i]));
      const range = Array.from({length: side}, (_, i) => i);
      for (const i of range) count += all(range.map(j => i * side + j)) + all(range.map(j => j * side + i));
      count += all(range.map(i => i * side + i)) + all(range.map(i => (i + 1) * side - i - 1));
      return count;
    }
    function toggle(index, tile) {
      const before = lines();
      marked = marked.includes(index) ? marked.filter(i => i !== index) : [...marked, index];
      tile.setAttribute('aria-pressed', String(marked.includes(index)));
      updateCardCount();
      S.save();
      if (lines() > before) { S.toast(marked.length === card.length ? 'Full house!' : 'Bingo! A full line.'); S.chime(); }
    }
    function updateCardCount() { S.meta(`${marked.length} of ${card.length} marked`); }
    function draw() {
      const calling = view === 'caller';
      callerTab.setAttribute('aria-selected', String(calling));
      cardTab.setAttribute('aria-selected', String(!calling));
      caller.hidden = !calling; grid.hidden = calling;
      for (const b of [prev, show, next]) b.hidden = !calling;
      deal.hidden = calling;
      if (calling) {
        clue.textContent = terms[deck[turn]].clue;
        reveal.textContent = answer ? terms[deck[turn]].term : '';
        show.textContent = answer ? 'Hide answer' : 'Show answer';
        prev.disabled = turn === 0; next.disabled = turn === deck.length - 1;
        S.meta(`Clue ${turn + 1} of ${deck.length}`);
        S.fit(caller);
      } else {
        if (renderedCard !== card) {
          grid.replaceChildren(...card.map(i => el('button', {type: 'button', class: 'tile', 'aria-pressed': String(marked.includes(i)), onclick: event => toggle(i, event.currentTarget)}, terms[i].term)));
          renderedCard = card;
        }
        grid.querySelectorAll('.tile').forEach(t => S.fit(t, 0.35));
        updateCardCount();
      }
    }
    function join() {
      const box = el('div', {}, S.qr(S.data.joinUrl));
      const panel = S.sheet('Get your own card', el('div', {class: 'join'}, box,
        el('p', {text: 'Scan with your phone camera. Each phone gets a shuffled card. Your marks stay on your phone.'})));
      panel.sheet.classList.add('wide');
      const close = S.button('Close', panel.close, {class: 'primary'});
      panel.sheet.append(S.studentLink(S.data.joinUrl), el('div', {class: 'row'}, close));
      close.focus();
    }

    reset();
    S.persist({
      snapshot: () => ({view, deck, turn, card, marked}),
      restore: s => {
        if (!Array.isArray(s.deck) || s.deck.some(i => !terms[i]) || !Array.isArray(s.card) || s.card.length !== side * side) return;
        view = s.view === 'card' ? 'card' : 'caller'; deck = s.deck; turn = s.turn | 0; card = s.card; marked = s.marked || []; answer = false; draw();
      },
      reset
    });
    S.onResize(draw);
  }
},

board: {
  css: `
.question{font-size:2rem;font-weight:700;line-height:1.2}
.area{flex:1;min-height:0}
.board{height:100%;display:grid;gap:.8rem;grid-template-columns:repeat(var(--cols),minmax(0,1fr));align-content:start;align-items:start}
.column{display:flex;flex-direction:column;gap:.55rem;min-width:0}
.column h2{font-size:1.1rem;padding-bottom:.25rem;border-bottom:.25rem solid var(--accent)}
.wall{display:grid;gap:.6rem;grid-template-columns:repeat(auto-fill,minmax(12rem,1fr));align-items:start}
.note{position:relative;color:#1f2233;background:#ffe680;border-radius:.2rem .2rem .9rem .2rem;padding:.65rem .75rem;display:flex;flex-direction:column;gap:.35rem}
.note[data-c="1"]{background:#b9ecd0}.note[data-c="2"]{background:#d9d0ff}.note[data-c="3"]{background:#ffcfd9}.note[data-c="4"]{background:#c4e4ff}.note[data-c="5"]{background:#ffd9ad}
.note .text{all:unset;cursor:pointer;white-space:pre-wrap;overflow-wrap:anywhere;font-size:1.15rem;line-height:1.3}
.note .text:focus-visible{outline:.2rem solid #1f2233}
.note .vote{align-self:flex-end;min-height:1.8rem;padding:.05rem .6rem;font-size:.9rem;background:rgba(255,255,255,.65);color:#1f2233;border-color:transparent}
.empty{color:var(--muted);font-size:1.3rem;text-align:center;margin:auto}
#print-notes{display:none}
@media print{html,body{height:auto!important;overflow:visible!important;background:white!important;color:black!important;font:12pt sans-serif!important}body>*{display:none!important}body>#print-notes{display:block!important}#print-notes section{break-inside:avoid;padding:10pt 0;white-space:pre-wrap;overflow-wrap:anywhere}}
.sheet textarea{height:9rem}
.list{height:min(55vh,18rem);font-size:.95rem}
@media (max-aspect-ratio:1/1){.board{grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}}`,
  run: S => {
    const {el} = S;
    const names = String(S.settings.columns || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 6);
    const columnOf = text => Math.max(0, names.findIndex(n => n.toLowerCase() === String(text || '').toLowerCase()));
    const initial = () => S.items.map(item => ({t: item.text, c: columnOf(item.column), v: 0}));
    let notes = initial(), sorted = false;
    if (S.settings.question) S.stage.append(el('p', {class: 'question', text: S.settings.question}));
    const board = el('div', {class: 'board'});
    board.style.setProperty('--cols', names.length || 1);
    const area = el('div', {class: 'area'}, board);
    S.stage.append(area);
    const pager = S.pager(area);
    const add = S.button('+ Add note', () => edit(-1), {class: 'primary'});
    const sort = S.button('Sort by votes', () => { sorted = !sorted; sort.setAttribute('aria-pressed', String(sorted)); draw(); }, {'aria-pressed': 'false'});
    const copy = S.button('Notes as text', asText);
    S.bar.append(add, ...(S.settings.voting ? [sort] : []), copy, el('span', {class: 'spacer'}), pager.nav);

    if (S.data.phone) S.bar.append(S.button('Print / save PDF', () => {
      document.querySelector('#print-notes')?.remove();
      document.body.append(el('article', {id:'print-notes'}, el('h1', {text:S.data.title || 'My sticky notes'}),
        el('p', {text:S.settings.question}), notes.map(n => el('section', {}, el('b', {text:names[n.c] || ''}), el('p', {text:n.t})))));
      window.print();
    }));
    function noteNode(note, index) {
      return el('div', {class: 'note', 'data-c': names.length ? note.c : index % 6},
        el('button', {type: 'button', class: 'text', title: 'Edit this note', onclick: () => edit(index)}, note.t),
        S.settings.voting ? S.button(`▲ ${note.v}`, () => { note.v++; draw(); S.save(); }, {class: 'vote', 'aria-label': `Add a vote, ${note.v} so far`}) : null);
    }
    function draw() {
      const order = notes.map((n, i) => i);
      if (sorted) order.sort((a, b) => notes[b].v - notes[a].v);
      if (names.length) {
        board.className = 'board';
        board.replaceChildren(...names.map((name, c) => el('section', {class: 'column'}, el('h2', {text: name}),
          order.filter(i => notes[i].c === c).map(i => noteNode(notes[i], i)))));
      } else {
        board.className = notes.length ? 'wall' : 'board';
        board.replaceChildren(...(notes.length ? order.map(i => noteNode(notes[i], i)) : [el('p', {class: 'empty', text: 'Add the first note.'})]));
      }
      S.meta(notes.length === 1 ? '1 note' : `${notes.length} notes`);
      pager.update();
    }
    function edit(index) {
      const note = notes[index];
      const input = el('textarea', {maxlength: 600, 'aria-label': 'Note text', placeholder: 'Type a note'});
      input.value = note?.t || '';
      const column = names.length ? el('select', {'aria-label': 'Column'}, names.map((n, i) => el('option', {value: i}, n))) : null;
      if (column) column.value = note?.c || 0;
      const save = () => {
        const t = input.value.trim();
        if (!t) { input.focus(); return; }
        if (!note && notes.length >= 150) { S.toast('This board is full. Add another board slide.'); return; }
        const item = {t, c: column ? Number(column.value) : 0, v: note?.v || 0};
        if (note) notes[index] = item; else notes.push(item);
        panel.close(); draw(); S.save();
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); });
      const panel = S.sheet(note ? 'Edit note' : 'New note', input, ...(column ? [column] : []));
      panel.sheet.append(el('div', {class: 'row'},
        note ? S.button('Delete', () => { notes.splice(index, 1); panel.close(); draw(); S.save(); }, {class: 'quiet'}) : null,
        S.button('Cancel', () => panel.close()), S.button('Save note', save, {class: 'primary'})));
      input.focus();
    }
    function asText() {
      const text = notes.map(n => `${names.length ? names[n.c] + ': ' : ''}${n.t}${n.v ? ` (${n.v} votes)` : ''}`).join('\n');
      const box = el('textarea', {class: 'list', readonly: true, 'aria-label': 'All notes'});
      box.value = text || 'No notes yet.';
      const panel = S.sheet('Notes as text', el('p', {text: 'Select all, then copy: Command+C on Mac, Ctrl+C on Windows.'}), box);
      panel.sheet.append(el('div', {class: 'row'}, S.button('Select all', () => { box.focus(); box.select(); }), S.button('Close', panel.close, {class: 'primary'})));
    }
    draw();
    S.persist({
      snapshot: () => ({notes}),
      restore: s => {
        if (!Array.isArray(s.notes)) return;
        notes = s.notes.filter(n => typeof n?.t === 'string').map(n => ({t: n.t, c: Math.min(n.c | 0, Math.max(0, names.length - 1)), v: n.v | 0}));
        draw();
      },
      reset: () => { notes = initial(); draw(); }
    });
  }
},

flipbook: {
  css: `
.book{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr)}
.book.pair{grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem}
.book.pair .page:not(.single){grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,.85fr) minmax(0,1.15fr)}
.book.pair .page{border-top:.22rem solid var(--accent)}
.page{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:1.4rem;background:var(--panel);
border:.1rem solid var(--line);border-radius:1rem;padding:1.4rem;overflow:hidden}
.page.single{grid-template-columns:minmax(0,1fr)}
.picture{min-height:0;display:flex;align-items:center;justify-content:center}
.picture img{max-width:100%;max-height:100%;object-fit:contain;border-radius:.4rem}
.words{min-width:0;min-height:0;display:flex;flex-direction:column;gap:.85rem;overflow:hidden;overflow-wrap:anywhere}
.words>*{flex:none}
.words>:first-child{margin-block-start:auto}
.words>:last-child{margin-block-end:auto}
.page.single .words{width:100%;max-width:48rem;justify-self:center}
.words h2{font-size:calc(2.65rem*var(--fit,1));line-height:1.12}
.words p{font-size:calc(1.85rem*var(--fit,1));line-height:1.32;white-space:pre-wrap}
.pair .words h2{font-size:calc(2.1rem*var(--fit,1))}
.pair .words p{font-size:calc(1.58rem*var(--fit,1))}
.practice{border-top:.12rem solid var(--line);padding-top:.7rem;display:flex;flex-direction:column;gap:.5rem;align-items:flex-start}
.practice .q{font-weight:700}
.practice .a{color:var(--accent)}
.dots{display:flex;gap:.35rem;flex-wrap:wrap;justify-content:center;max-width:26rem}
.dots button{min-height:0;width:.85rem;height:.85rem;padding:0;border-radius:50%;background:var(--line);border:0}
.dots button[aria-current=true]{background:var(--accent)}
.phone-player .book .page{display:flex;flex-direction:column;overflow:visible;gap:1rem;padding:1rem}
.phone-player .picture img{max-height:42vh}
.phone-player .words{overflow:visible;overflow-wrap:anywhere}
.phone-player .words h2{font-size:1.4rem}
.phone-player .words p{font-size:1rem}
.phone-player .dots{display:none}
.phone-player .practice button{min-height:44px}
@media (max-aspect-ratio:1/1){.page{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(6rem,1fr) minmax(0,auto);padding:1rem}.page.single{grid-template-rows:minmax(0,1fr)}}`,
  run: S => {
    const {el} = S, pages = S.items;
    const book = el('div', {class: 'book'});
    S.stage.append(book);
    let pos = 0, shown = {}, answers = {};
    const width = () => !S.data.phone && S.settings.layout === 'spread' && matchMedia('(min-aspect-ratio: 1/1)').matches ? 2 : 1;
    const start = () => pos - pos % width();
    const prev = S.button('Previous page', () => go(start() - width()));
    const next = S.button('Next page', () => go(start() + width()), {class: 'primary'});
    const dots = el('div', {class: 'dots'});
    S.bar.append(prev, dots, next);
    function makePage(p, index) {
      const words = el('div', {class: 'words'}, p.title ? el('h2', {text: p.title}) : null, p.text ? el('p', {text: p.text}) : null);
      if (p.question) {
        const practice = el('div', {class: 'practice'}, el('p', {class: 'q', text: p.question}), S.phoneAnswer(answers, index));
        if (p.answer) {
          const answer = el('p', {class: 'a', text: p.answer, hidden: !shown[index]});
          const reveal = S.button(shown[index] ? 'Hide answer' : 'Show answer', () => {
            shown[index] = !shown[index];
            answer.hidden = !shown[index];
            reveal.setAttribute('aria-expanded', String(shown[index]));
            reveal.textContent = shown[index] ? 'Hide answer' : 'Show answer';
            S.fit(words, .75); S.save();
          }, {'aria-expanded': String(Boolean(shown[index]))});
          practice.append(reveal, answer);
        }
        words.append(practice);
      }
      const hasWords = p.title || p.text || p.question;
      return el('article', {class: p.image && hasWords ? 'page' : 'page single', 'aria-label': 'Page ' + (index + 1)},
        p.image ? el('div', {class: 'picture'}, el('img', {src: p.image, alt: p.alt || p.title || ''})) : null,
        hasWords ? words : null);
    }
    function show() {
      const step = width(), first = start(), end = Math.min(first + step, pages.length);
      book.classList.toggle('pair', step === 2);
      book.replaceChildren(...pages.slice(first, end).map((p, i) => makePage(p, first + i)));
      prev.disabled = first === 0; next.disabled = end === pages.length;
      const label = i => step === 2 && i + 1 < pages.length ? `Pages ${i + 1}–${i + 2}` : `Page ${i + 1}`;
      prev.textContent = step === 2 ? 'Previous spread' : 'Previous page';
      next.textContent = step === 2 ? 'Next spread' : 'Next page';
      dots.replaceChildren(...(pages.length <= 24 ? pages.flatMap((_, i) => i % step ? [] : [
        S.button('', () => go(i), {'aria-label': label(i), 'aria-current': String(i === first)})]) : []));
      S.meta(label(first) + ' of ' + pages.length);
      book.querySelectorAll('.words').forEach(words => S.fit(words, .75));
    }
    function go(to) { pos = Math.max(0, Math.min(pages.length - 1, to)); show(); S.save(); }
    show();
    S.persist({snapshot: () => ({pos, shown, answers}), restore: s => { answers = s.answers || {}; shown = s.shown || {}; go(s.pos | 0); }, reset: () => { answers = {}; shown = {}; go(0); }});
    if (!S.data.phone) S.onResize(show);
  }
},

hotspots: {
  css: `
.split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:1rem}
.canvas{min-width:0;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
.frame{position:relative;flex:none}
.frame img{display:block;width:100%;height:100%;border-radius:.5rem}
.pin{position:absolute;transform:translate(-50%,-50%);width:2.3rem;height:2.3rem;min-height:0;padding:0;border-radius:50%;
background:var(--accent);color:var(--accent-ink);border:.18rem solid #fff;box-shadow:0 .15rem .5rem rgba(0,0,0,.45)}
.pin[aria-current=true]{transform:translate(-50%,-50%) scale(1.3);z-index:2;background:#111;color:#fff}
.pin-key{display:grid;gap:.3rem;border-top:1px solid var(--line);padding-top:.6rem}
.pin-key button{text-align:left;width:100%;overflow-wrap:anywhere}
.pin-key [aria-current=true]{border-color:var(--accent);font-weight:700}
.info{min-height:0;display:flex;flex-direction:column;gap:.8rem;background:var(--panel);border:.1rem solid var(--line);border-radius:.9rem;padding:1rem;overflow:auto}
.info>*{flex-shrink:0}
.info h2{font-size:calc(1.6rem*var(--fit,1))}
.info p{font-size:calc(1.2rem*var(--fit,1));white-space:pre-wrap}
.info .a{border-left:.3rem solid var(--accent);padding-left:.7rem}
.info button{align-self:flex-start}
.phone-player .split{display:flex;flex-direction:column}
.phone-player .canvas{height:clamp(12rem,38vh,28rem)}
.phone-player .info{overflow:visible;overflow-wrap:anywhere}
.phone-player .info h2{font-size:1.35rem}
.phone-player .info p{font-size:1rem}
.phone-player .info button{min-height:44px}
@media (max-aspect-ratio:1/1){.split{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1.5fr) minmax(0,1fr)}}`,
  run: S => {
    const {el} = S, pins = S.items;
    let pos = -1, shown = {}, answers = {}, labels = false;
    const img = el('img', {src: S.settings.picture, alt: S.settings.alt || 'Picture with numbered points'});
    const frame = el('div', {class: 'frame'}, img);
    const canvas = el('div', {class: 'canvas'}, frame);
    const info = el('aside', {class: 'info', 'aria-live': 'polite'});
    S.stage.append(el('div', {class: 'split'}, canvas, info));
    const prev = S.button('Previous point', () => select(pos - 1));
    const next = S.button('Next point', () => select(pos + 1), {class: 'primary'});
    const all = S.button('Show all labels', () => { labels = !labels; all.textContent = labels ? 'Hide all labels' : 'Show all labels'; draw(); });
    S.bar.append(prev, next, all);
    const markers = pins.map((p, i) => {
      const b = S.button(String(i + 1), () => select(i), {class: 'pin', 'aria-label': `Point ${i + 1}`});
      b.style.left = `clamp(1.5rem,${p.x}%,calc(100% - 1.5rem))`;
      b.style.top = `clamp(1.5rem,${p.y}%,calc(100% - 1.5rem))`;
      frame.append(b);
      return b;
    });
    function size() {
      if (!img.naturalWidth) return;
      const scale = Math.min(canvas.clientWidth / img.naturalWidth, canvas.clientHeight / img.naturalHeight);
      frame.style.width = `${img.naturalWidth * scale}px`;
      frame.style.height = `${img.naturalHeight * scale}px`;
    }
    function draw() {
      markers.forEach((marker, i) => marker.setAttribute('aria-current', String(i === pos)));
      all.setAttribute('aria-expanded', String(labels));
      prev.disabled = pos <= 0; next.disabled = pos >= pins.length - 1;
      const p = pins[pos];
      info.replaceChildren(...(p ? [el('h2', {text: labels || shown[pos] || !p.answer ? p.label : `Point ${pos + 1}`}), el('p', {text: p.question}),
        S.phoneAnswer(answers, pos),
        p.answer && shown[pos] ? el('p', {class: 'a', text: p.answer}) : null,
        p.answer && !shown[pos] ? S.button('Show answer', () => { shown[pos] = true; draw(); S.save(); }) : null].filter(Boolean)
        : [el('p', {text: 'Choose a numbered point on the picture.'})]));
      if (labels) info.append(el('div', {class: 'pin-key', role: 'group', 'aria-label': 'Picture key'},
        pins.map((pin, i) => S.button((i + 1) + '. ' + pin.label, () => { select(i); markers[i].focus(); }, {'aria-current': String(i === pos)}))));
      S.meta(pos >= 0 ? `Point ${pos + 1} of ${pins.length}` : `${pins.length} points`);
      S.fit(info);
    }
    function select(i) { pos = Math.max(0, Math.min(pins.length - 1, i)); draw(); S.save(); }
    img.addEventListener('load', size);
    S.onResize(() => { size(); if (!S.data.phone) draw(); });
    draw(); size();
    S.persist({snapshot: () => ({pos, shown, answers}), restore: s => { answers = s.answers || {}; pos = Math.max(-1, Math.min(pins.length - 1, s.pos ?? -1)); shown = s.shown || {}; draw(); }, reset: () => { pos = -1; shown = {}; answers = {}; draw(); }});
  }
},

detective: {
  css: `
.split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem}
.source,.work{min-height:0;background:var(--panel);border:.1rem solid var(--line);border-radius:.9rem;padding:1rem 1.1rem;display:flex;flex-direction:column;gap:.7rem;overflow:hidden}
.source img{flex:1;min-height:0;max-width:100%;object-fit:contain}
.source blockquote{font-size:calc(1.3rem*var(--fit,1));white-space:pre-wrap;font-family:Charter,"Iowan Old Style",Georgia,serif;line-height:1.5}
.work p{font-size:calc(1.1rem*var(--fit,1));white-space:pre-wrap}
.work .q{font-weight:700;font-size:calc(1.3rem*var(--fit,1))}
.work textarea{flex:1;min-height:3.5rem}
.model{border-left:.3rem solid var(--accent);padding-left:.7rem}
@media (max-aspect-ratio:1/1){.split{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1.2fr)}}
@media screen and (max-width:640px){
  html:has(.phone-player){font-size:16px}
  .phone-player,.phone-player #app{height:auto;min-height:100%;overflow:visible}
  .phone-player .split{display:flex;flex-direction:column}
  .phone-player .stage,.phone-player .source,.phone-player .work{overflow:visible}
  .phone-player .source img{flex:none;max-height:30vh}
  .phone-player .work textarea{min-height:7rem}
  .phone-player .bar{flex-wrap:wrap}
  .phone-player .bar button,.phone-player .sheet button{min-height:44px}
}
`,
  run: S => {
    const {el} = S, cases = S.items;
    let pos = 0, notes = {}, shown = {};
    const source = el('section', {class: 'source', 'aria-label': 'Source'}), work = el('section', {class: 'work', 'aria-label': 'Question'});
    S.stage.append(el('div', {class: 'split'}, source, work));
    const prev = S.button('Previous case', () => go(-1));
    const compare = S.button('Compare with model answer', () => { shown[pos] = !shown[pos]; show(); S.save(); }, {class: 'primary'});
    const next = S.button('Next case', () => go(1));
    S.bar.append(prev, compare, next);
    if (S.data.caseUrls) S.header.append(S.button('Audience QR for this case', () => S.showQR(S.data.caseUrls[pos])));
    function show() {
      const c = cases[pos];
      source.replaceChildren(...[el('h2', {text: c.title}), c.image ? el('img', {src: c.image, alt: c.title}) : null, c.evidence ? el('blockquote', {text: c.evidence}) : null].filter(Boolean));
      const input = el('textarea', {placeholder: 'Write your reasoning before you compare', 'aria-label': 'Your reasoning', maxlength: 1500});
      input.value = notes[pos] || '';
      input.addEventListener('input', () => { notes[pos] = input.value; S.save(); });
      work.replaceChildren(...[c.scenario ? el('p', {text: c.scenario}) : null, el('p', {class: 'q', text: c.question}),
        shown[pos] ? el('p', {class: 'model', text: c.answer}) : input,
        shown[pos] && notes[pos] ? el('p', {text: `You wrote: ${notes[pos]}`}) : null].filter(Boolean));
      compare.textContent = shown[pos] ? 'Back to your reasoning' : 'Compare with model answer';
      prev.disabled = pos === 0; next.disabled = pos === cases.length - 1;
      S.meta(`Case ${pos + 1} of ${cases.length}`);
      S.fit(source); S.fit(work);
    }
    S.bar.append(S.button('Review reasoning', () => S.report('Case reflections', cases.map((c,i) =>
      [c.title, c.evidence, c.image && S.data.phone ? c.image : null, c.scenario, c.question, 'Your reasoning · ' + (notes[i] || 'No response recorded'), 'Model answer · ' + c.answer]))));
    function go(step) { pos = Math.max(0, Math.min(cases.length - 1, pos + step)); show(); S.save(); }
    show();
    S.persist({
      snapshot: () => ({pos, notes, shown}),
      restore: s => { pos = Math.max(0, Math.min(cases.length - 1, s.pos | 0)); notes = s.notes || {}; shown = s.shown || {}; show(); },
      reset: () => { pos = 0; notes = {}; shown = {}; show(); }
    });
    S.onResize(() => { S.fit(source); S.fit(work); });
  }
},

timer: {
  css: `
.clock{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6rem;text-align:center}
.prompt{font-size:2rem;font-weight:600;line-height:1.2;max-width:44rem}
.digits{font-size:min(30vh,22vw);line-height:1;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.03em}
.track{width:min(80%,44rem);height:.8rem;border-radius:1rem;background:var(--line);overflow:hidden}
.track i{display:block;height:100%;background:var(--accent);width:100%}
.note{font-size:1.8rem;font-weight:700;min-height:1.4em}
.ends{font-size:1.2rem;color:var(--muted);min-height:1.4em}
.dial{position:relative;height:min(58vh,36vw);width:min(58vh,36vw);flex:0 1 auto;display:grid;place-items:center}
.dial i{position:absolute;inset:0;border-radius:50%;background:conic-gradient(var(--line) var(--gone,0%),var(--accent) 0)}
.face-ring .dial i{-webkit-mask:radial-gradient(closest-side,transparent 84%,#000 85%);mask:radial-gradient(closest-side,transparent 84%,#000 85%)}
.face-ring .digits{position:relative;font-size:min(16vh,10vw)}
.face-disc .digits{font-size:min(15vh,11vw)}
.face-disc .dial{height:min(44vh,28vw);width:min(44vh,28vw)}
.clock.warn .digits{color:var(--warn)}.clock.warn .track i{background:var(--warn)}
.clock.warn .dial i{background:conic-gradient(var(--line) var(--gone,0%),var(--warn) 0)}
.clock.over .digits,.clock.over .note{color:var(--bad);animation:pulse 1s steps(2,start) infinite}
.clock.over .dial i{background:var(--bad)}
@keyframes pulse{to{opacity:.35}}`,
  run: S => {
    const {el, settings} = S;
    if (settings.mode === 'clock') {
      const now = el('div', {class: 'digits', role: 'timer'});
      const day = el('p', {class: 'ends'});
      S.stage.append(el('div', {class: 'clock'}, settings.prompt ? el('p', {class: 'prompt', text: settings.prompt}) : null, now, day));
      S.bar.hidden = true;
      const tick = () => {
        const d = new Date();
        now.textContent = d.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', second: '2-digit'});
        day.textContent = d.toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long'});
      };
      tick();
      setInterval(tick, 500);
      return;
    }
    const up = settings.mode === 'up';
    const face = !up && (settings.face === 'ring' || settings.face === 'disc') ? settings.face : 'bar';
    const alerts = up ? [] : String(settings.alerts || '').split(/[^0-9.]+/).map(Number).filter(m => m > 0).map(m => ({at: m * 60, minutes: m}));
    let before = Infinity, announce = '', announceUntil = 0;
    const length = (Number(settings.minutes) || 0) * 60 + (Number(settings.seconds) || 0);
    const warn = Number(settings.warn) || 0;
    const shared = String(settings.clock || '').trim().slice(0, 40);
    let total = length, running = false, anchor = 0, banked = 0, rang = false, sound = settings.sound !== false;
    const digits = el('div', {class: 'digits', role: 'timer'}), bar = el('i'), track = el('div', {class: 'track'}, bar), note = el('p', {class: 'note', 'aria-live': 'assertive'});
    const sweep = el('i'), dial = el('div', {class: 'dial'}, sweep, face === 'ring' ? digits : null), ends = el('p', {class: 'ends'});
    const clock = el('div', {class: 'clock face-' + face}, settings.prompt ? el('p', {class: 'prompt', text: settings.prompt}) : null,
      face === 'bar' ? null : dial, face === 'ring' ? null : digits, face === 'bar' && !up ? track : null, note, settings.finish && !up ? ends : null);
    S.stage.append(clock);
    const elapsed = () => banked + (running ? (Date.now() - anchor) / 1000 : 0);
    const play = S.button('Start', () => toggle(), {class: 'primary'});
    const reset = S.button('Reset', () => { running = false; banked = 0; total = length; rang = false; draw(); publish(); });
    const less = S.button('−1 minute', () => { if (total - elapsed() > 60) { total -= 60; draw(); publish(); } });
    const more = S.button('+1 minute', () => { total += 60; rang = false; draw(); publish(); });
    const mute = S.button('', () => { sound = !sound; if (sound) S.chime(1); draw(); }, {class: 'quiet', title: 'Turning sound on plays a test chime'});
    S.bar.append(play, reset, ...(up ? [] : [less, more]), mute);
    digits.addEventListener('click', () => toggle());
    if (face !== 'bar') sweep.addEventListener('click', () => toggle());

    function toggle() {
      if (!up && !running && elapsed() >= total) { banked = 0; total = length; rang = false; }
      if (running) { banked = elapsed(); running = false; } else { anchor = Date.now(); running = true; }
      draw(); publish();
    }
    function draw() {
      const gone = elapsed();
      const left = Math.max(0, total - gone);
      const over = !up && left <= 0;
      if (over && running) { running = false; banked = total; if (!rang && sound) S.chime(3); rang = true; publish(); }
      digits.textContent = S.time(up ? gone : Math.ceil(left - 0.001));
      bar.style.width = `${total ? (left / total) * 100 : 0}%`;
      sweep.style.setProperty('--gone', `${total ? Math.min(100, (gone / total) * 100) : 0}%`);
      clock.classList.toggle('warn', !up && !over && warn > 0 && left <= warn && gone > 0);
      clock.classList.toggle('over', over);
      if (running) for (const alert of alerts) {
        if (before > alert.at && left <= alert.at && left > 0 && total > alert.at) {
          announce = alert.at < 60 ? `${Math.round(alert.at)} seconds left` : alert.minutes === 1 ? '1 minute left' : `${alert.minutes} minutes left`;
          announceUntil = Date.now() + 9000;
          if (sound) S.chime(1);
        }
      }
      before = left;
      note.textContent = over ? settings.done : Date.now() < announceUntil ? announce : '';
      const word = settings.finish === 'back' ? 'Back at ' : 'Finishes at ';
      ends.textContent = running ? word + new Date(Date.now() + left * 1000).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'}) : '';
      less.disabled = left <= 60;
      play.textContent = running ? 'Pause' : gone > 0 && !over ? 'Resume' : 'Start';
      mute.textContent = sound ? 'Sound on' : 'Sound off';
    }
    /* A shared clock keeps one time across slides when the player offers it. */
    function publish() {
      if (shared) window.parent.postMessage({type: 'studio-clock-set', name: shared, value: {total, banked, running, anchor, length}}, '*');
    }
    if (shared) {
      let received = false;
      window.addEventListener('message', event => {
        const m = event.data;
        if (event.source !== window.parent || m?.type !== 'studio-clock' || m.name !== shared) return;
        const first = !received;
        received = true;
        const v = m.value;
        if (!v) { if (first && settings.auto && !running && !banked) toggle(); return; }
        total = Number(v.total) || length; banked = Number(v.banked) || 0; running = Boolean(v.running); anchor = Number(v.anchor) || Date.now();
        rang = !up && elapsed() >= total;
        if (rang) { running = false; banked = total; }
        draw();
      });
      window.parent.postMessage({type: 'studio-clock-get', name: shared}, '*');
      setTimeout(() => { if (!received && settings.auto && !running && !banked) toggle(); }, 600);
    } else if (settings.auto) toggle();
    draw();
    setInterval(() => { if (running) draw(); }, 200);
  }
},

flow: {
  css: `
.split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:1.2rem}
.stages{min-height:0;list-style:none;display:flex;flex-direction:column;gap:.4rem}
.stages button{width:100%;display:flex;justify-content:space-between;gap:.6rem;text-align:left;align-items:center}
.stages button[aria-current=step]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.stages button.past{opacity:.55}
.now{min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.5rem;overflow:hidden}
.now h2{font-size:calc(2.6rem*var(--fit,1));line-height:1.15}
.now .what{font-size:calc(1.5rem*var(--fit,1));white-space:pre-wrap;max-width:36rem}
.digits{font-size:min(22vh,13vw);line-height:1;font-weight:700;font-variant-numeric:tabular-nums}
.now.warn .digits{color:var(--warn)}.now.over .digits{color:var(--bad)}
.track{display:flex;gap:.25rem;height:.7rem}
.track span{background:var(--line);border-radius:.2rem;overflow:hidden;min-width:.3rem}
.track i{display:block;height:100%;background:var(--accent)}
@media (max-aspect-ratio:1/1){.split{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.digits{font-size:min(20vh,24vw)}}`,
  run: S => {
    const {el, settings} = S, steps = S.items.map(i => ({...i, seconds: Math.round(Number(i.minutes) * 60)}));
    const total = steps.reduce((a, s) => a + s.seconds, 0);
    let pos = 0, running = false, anchor = 0, banked = 0, extra = 0, sound = settings.sound !== false;
    const list = el('ol', {class: 'stages'}), name = el('h2'), digits = el('div', {class: 'digits', role: 'timer'}), what = el('p', {class: 'what'});
    const now = el('div', {class: 'now'}, name, digits, what);
    const listBox = el('div', {}, list);
    listBox.style.minHeight = '0';
    const track = el('div', {class: 'track'}, steps.map(s => { const span = el('span', {}, el('i')); span.style.flex = String(s.seconds); return span; }));
    S.stage.append(el('div', {class: 'split'}, listBox, now), track);
    const pager = S.pager(listBox);
    listBox.style.overflowY = 'auto';
    const prev = S.button('Previous stage', () => jump(pos - 1));
    const play = S.button('Start', () => toggle(), {class: 'primary'});
    const next = S.button('Next stage', () => jump(pos + 1));
    const more = S.button('+1 minute', () => { extra += 60; draw(); });
    const mute = S.button('', () => { sound = !sound; draw(); }, {class: 'quiet'});
    S.bar.append(prev, play, next, more, mute, el('span', {class: 'spacer'}), pager.nav);

    const elapsed = () => banked + (running ? (Date.now() - anchor) / 1000 : 0);
    function toggle() { if (running) { banked = elapsed(); running = false; } else { anchor = Date.now(); running = true; } draw(); }
    function jump(to) {
      pos = Math.max(0, Math.min(steps.length - 1, to)); banked = 0; extra = 0; anchor = Date.now();
      layout(); S.save();
    }
    function layout() {
      list.replaceChildren(...steps.map((s, i) => el('li', {}, S.button([el('span', {text: s.name}), el('span', {text: S.time(s.seconds)})], () => jump(i),
        {'aria-current': i === pos ? 'step' : undefined, class: i < pos ? 'past' : undefined}))));
      name.textContent = steps[pos].name;
      what.textContent = steps[pos].instruction || '';
      pager.update();
      list.querySelector('[aria-current]')?.scrollIntoView({block: 'nearest'});
      draw();
      S.fit(now);
    }
    function draw() {
      const length = steps[pos].seconds + extra;
      let left = length - elapsed();
      if (running && left <= 0) {
        if (sound) S.chime(pos === steps.length - 1 ? 3 : 1);
        if (settings.advance && pos < steps.length - 1) { jump(pos + 1); return; }
        running = false; banked = length; left = 0;
      }
      left = Math.max(0, left);
      digits.textContent = S.time(Math.ceil(left - 0.001));
      now.classList.toggle('warn', left > 0 && left <= 15 && elapsed() > 0);
      now.classList.toggle('over', left <= 0);
      track.querySelectorAll('i').forEach((bar, i) => { bar.style.width = i < pos ? '100%' : i > pos ? '0%' : `${Math.min(100, (1 - left / length) * 100)}%`; });
      play.textContent = running ? 'Pause' : elapsed() > 0 && left > 0 ? 'Resume' : 'Start';
      prev.disabled = pos === 0; next.disabled = pos === steps.length - 1;
      mute.textContent = sound ? 'Sound on' : 'Sound off';
      S.meta(`Stage ${pos + 1} of ${steps.length}, ${S.time(total)} in all`);
    }
    layout();
    setInterval(() => { if (running) draw(); }, 200);
    S.persist({snapshot: () => ({pos}), restore: s => { pos = Math.max(0, Math.min(steps.length - 1, s.pos | 0)); layout(); }, reset: () => { running = false; jump(0); }});
    S.onResize(layout);
  }
},

sort: {
  css: `
.question{font-size:1.5rem;font-weight:700;line-height:1.2}
.table{flex:1;min-height:0;display:flex;flex-direction:column;gap:.6rem;overflow:hidden;font-size:calc(1.15rem*var(--fit,1))}
.tray{display:flex;flex-wrap:wrap;gap:.5em;min-height:3.2em;align-content:flex-start;padding:.4em;border:.12rem dashed var(--line);border-radius:.7rem;flex:none}
.bins{flex:1;min-height:0;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:.6rem}
.bin{display:flex;flex-direction:column;gap:.45em;background:var(--panel);border:.1rem solid var(--line);border-top:.45rem solid var(--accent);border-radius:.7rem;padding:.5em;min-width:0;cursor:pointer}
.bin .bin-target{font:inherit;min-height:0;padding:.2em .45em}.bin .bin-target:disabled{color:inherit;opacity:1;background:transparent;border-color:transparent}
.bin h2{font-size:1.05em;text-align:center;overflow-wrap:anywhere}
.table button.item{font-size:1em;font-weight:600;text-align:left;line-height:1.25;min-height:0;padding:.45em .7em;touch-action:none;cursor:grab;overflow-wrap:anywhere;user-select:none}
button.item.picked{border-color:var(--accent);background:var(--accent);color:var(--accent-ink)}
button.item.right{border-color:var(--good);box-shadow:inset 0 0 0 .15rem var(--good)}
button.item.wrong{border-color:var(--bad);box-shadow:inset 0 0 0 .15rem var(--bad)}
button.item.right::after{content:" ✓";color:var(--good)}button.item.wrong::after{content:" ✗";color:var(--bad)}
.ghost{position:fixed;z-index:40;pointer-events:none;opacity:.9;background:var(--accent);color:var(--accent-ink);padding:.4rem .7rem;border-radius:.5rem;font-weight:600;max-width:40vw}
.order{flex:1;min-height:0;display:flex;flex-direction:column;gap:.4em}
.rank{display:grid;grid-template-columns:2em minmax(0,1fr) auto auto;gap:.4em;align-items:center}
.rank>span{font-weight:700;color:var(--muted);text-align:center}
.table .rank button.step{min-height:0;padding:.35em .6em;font-size:.9em}
@media (max-aspect-ratio:1/1){.bins{grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(min-content,1fr)}}`,
  run: S => {
    const {el} = S, cards = S.items;
    const groups = [];
    for (const c of cards) if (c.group && !groups.some(g => g.toLowerCase() === c.group.toLowerCase())) groups.push(c.group);
    const sorting = groups.length > 0;
    const answer = cards.map(c => groups.findIndex(g => g.toLowerCase() === String(c.group).toLowerCase()));
    let place, order, chosen = null, checked = false;
    const table = el('div', {class: 'table'});
    if (S.settings.question) S.stage.append(el('p', {class: 'question', text: S.settings.question}));
    S.stage.append(table);
    const check = S.button('Check', () => { checked = true; chosen = null; draw(); }, {class: 'primary'});
    const reveal = S.button('Show answers', () => {
      if (sorting) place = answer.slice(); else order = cards.map((c, i) => i);
      checked = true; chosen = null; draw(); S.save();
    });
    const again = S.button('Start again', () => { start(); S.save(); });
    S.bar.append(check, reveal, again, S.button('Review placements', () => S.report('Current placements', cards.map((c,i) => [c.card, sorting ? 'Placed in ' + (groups[place[i]] || 'no group') : 'Position ' + (order.indexOf(i)+1), sorting ? 'Expected group · ' + c.group : 'Expected position · ' + (i+1)]))));

    function start() {
      checked = false; chosen = null;
      place = cards.map(() => -1);
      const straight = cards.map((c, i) => i);
      order = S.shuffle(straight);
      if (cards.length > 1 && order.every((v, i) => v === i)) order.push(order.shift());
      tray = S.shuffle(straight);
      draw();
    }
    let tray = [];
    function move(card, bin) { place[card] = bin; chosen = null; checked = false; draw(); S.save(); }
    function swap(a, b) { [order[a], order[b]] = [order[b], order[a]]; chosen = null; checked = false; draw(); S.save(); }

    /* Drag with mouse or finger; a tap without movement selects instead. */
    function draggable(node, drop) {
      let start0 = null, ghost = null, dragged = false;
      node.addEventListener('pointerdown', e => { start0 = [e.clientX, e.clientY]; dragged = false; node.setPointerCapture?.(e.pointerId); });
      node.addEventListener('pointermove', e => {
        if (!start0) return;
        if (!ghost && Math.hypot(e.clientX - start0[0], e.clientY - start0[1]) < 8) return;
        if (!ghost) { ghost = el('div', {class: 'ghost', text: node.dataset.text}); document.body.append(ghost); dragged = true; }
        ghost.style.left = `${e.clientX + 8}px`; ghost.style.top = `${e.clientY + 8}px`;
      });
      const end = e => {
        start0 = null;
        if (!ghost) return;
        ghost.remove(); ghost = null;
        if (e.type === 'pointerup') drop(document.elementFromPoint(e.clientX, e.clientY));
      };
      node.addEventListener('pointerup', end);
      node.addEventListener('pointercancel', end);
      node.addEventListener('click', e => { if (dragged) { e.stopImmediatePropagation(); dragged = false; } }, true);
    }
    function cardNode(i, mark) {
      const node = el('button', {type: 'button', class: 'item' + (chosen === i ? ' picked' : '') + mark, 'data-card': i, 'data-text': cards[i].card, 'aria-pressed': String(chosen === i)}, cards[i].card);
      draggable(node, target => {
        const bin = target?.closest?.('[data-bin]');
        if (bin) move(i, Number(bin.dataset.bin));
      });
      node.addEventListener('click', e => {
        e.stopPropagation(); chosen = chosen === i ? null : i; draw();
        table.querySelector('[data-card="' + i + '"]').focus();
      });
      return node;
    }
    function draw() {
      table.style.setProperty('--fit', '1');
      if (sorting) {
        const mark = i => (checked && place[i] >= 0 ? (place[i] === answer[i] ? ' right' : ' wrong') : '');
        const top = el('div', {class: 'tray', 'data-bin': -1, 'aria-label': 'Cards still to sort', onclick: () => { if (chosen !== null) move(chosen, -1); }},
          tray.filter(i => place[i] < 0).map(i => cardNode(i, '')));
        const bins = el('div', {class: 'bins'}, groups.map((name, g) => el('section', {class: 'bin', 'data-bin': g, onclick: () => { if (chosen !== null) move(chosen, g); }},
          el('h2', {}, el('button', {type: 'button', class: 'bin-target', 'aria-label': 'Place selected card in ' + name,
            disabled: chosen === null, onclick: e => {
              e.stopPropagation();
              const selected = chosen;
              move(selected, g);
              table.querySelector('[data-card="' + selected + '"]').focus();
            }}, name)), tray.filter(i => place[i] === g).map(i => cardNode(i, mark(i))))));
        bins.style.setProperty('--cols', groups.length);
        table.replaceChildren(top, bins);
        const placed = place.filter(p => p >= 0).length, correct = place.filter((p, i) => p === answer[i]).length;
        S.meta(checked ? `${correct} of ${cards.length} in the right place` : `${placed} of ${cards.length} placed`);
        bins.classList.remove('spills');
        for (let f = 1, floor = S.floor(0.55); f > floor && (bins.scrollHeight > bins.clientHeight + 1 || table.scrollHeight > table.clientHeight + 1); ) {
          f = Math.max(floor, f - 0.05);
          table.style.setProperty('--fit', f.toFixed(2));
        }
        bins.classList.toggle('spills', bins.scrollHeight > bins.clientHeight + 1);
      } else {
        const list = el('div', {class: 'order'}, order.map((i, at) => {
          const row = el('div', {class: 'rank', 'data-at': at},
            el('span', {text: at + 1}), null,
            S.button('▲', () => swap(at, at - 1), {class: 'step', 'aria-label': 'Move up', disabled: at === 0}),
            S.button('▼', () => swap(at, at + 1), {class: 'step', 'aria-label': 'Move down', disabled: at === order.length - 1}));
          const node = el('button', {type: 'button', class: 'item' + (chosen === at ? ' picked' : '') + (checked ? (i === at ? ' right' : ' wrong') : ''), 'data-text': cards[i].card}, cards[i].card);
          draggable(node, target => {
            const over = target?.closest?.('[data-at]');
            if (!over) return;
            const to = Number(over.dataset.at);
            order.splice(to, 0, order.splice(at, 1)[0]);
            chosen = null; checked = false; draw(); S.save();
          });
          node.addEventListener('click', () => { if (chosen === null) { chosen = at; draw(); } else if (chosen === at) { chosen = null; draw(); } else swap(chosen, at); });
          row.insertBefore(node, row.children[1]);
          return row;
        }));
        table.replaceChildren(list);
        S.meta(checked ? `${order.filter((v, at) => v === at).length} of ${cards.length} in the right place` : 'Put these in order');
        S.fit(table, 0.55);
      }
    }
    start();
    S.persist({
      snapshot: () => ({place, order, tray}),
      restore: s => {
        const good = list => Array.isArray(list) && list.length === cards.length;
        if (good(s.place) && good(s.order) && good(s.tray)) { place = s.place; order = s.order; tray = s.tray; draw(); }
      },
      reset: start
    });
    S.onResize(draw);
  }
},

hands: {
  css: `
.question{font-size:calc(1.9rem*var(--fit,1));font-weight:700;line-height:1.2}
.polls{flex:1;min-height:0;display:flex;flex-direction:column;gap:.5em;justify-content:center;overflow:hidden;font-size:calc(1.2rem*var(--fit,1))}
.choice{display:grid;grid-template-columns:2em minmax(0,1fr) 4.6em auto auto;gap:.55em;align-items:center}
.letter{display:grid;place-items:center;width:2em;height:2em;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-weight:700}
.choice .label{display:flex;flex-direction:column;gap:.2em;min-width:0;cursor:pointer}
.choice .words{font-weight:600;overflow-wrap:anywhere;line-height:1.2}
.meter{height:.75em;background:var(--line);border-radius:1em;overflow:hidden}
.meter i{display:block;height:100%;background:var(--accent);width:0;transition:width .35s}
.meter.earlier{height:.3em}.meter.earlier i{background:var(--muted)}
.tally{text-align:right;font-variant-numeric:tabular-nums;font-weight:700;line-height:1.1}
.tally small{display:block;font-weight:500;color:var(--muted);font-size:.75em}
.polls button{font-size:1em;min-height:0;padding:.35em .85em}
.choice.correct .letter{background:var(--good);color:var(--bg)}.choice.correct .meter i{background:var(--good)}
.choice.correct .words::after{content:" ✓ correct";color:var(--good)}`,
  run: S => {
    const {el, settings} = S;
    const options = S.items.map(i => ({text: i.option.replace(/^\*\s*/, ''), correct: i.option.startsWith('*')}));
    const hasAnswer = options.some(o => o.correct);
    let counts, earlier, shown, answered;
    const question = settings.question ? el('p', {class: 'question', text: settings.question}) : null;
    const polls = el('div', {class: 'polls'});
    if (question) S.stage.append(question);
    S.stage.append(polls);
    const show = S.button('', () => { shown = !shown; draw(); }, {class: 'primary'});
    const reveal = S.button('Show answer', () => { answered = !answered; shown = true; draw(); });
    const again = S.button('Discuss, then vote again', () => {
      if (!counts.some(Boolean)) { S.toast('Count the first vote before starting a second.'); return; }
      earlier = counts.slice(); counts = options.map(() => 0); shown = !settings.hide; answered = false; draw(); S.save();
    });
    const reset = S.button('Reset', () => { start(); S.save(); }, {class: 'quiet'});
    S.bar.append(show, ...(hasAnswer ? [reveal] : []), again, reset, S.button('Review votes', () => S.report(settings.question || 'Votes on this screen', options.map((o,i) => [o.text, 'Current votes · ' + counts[i], earlier && 'First vote · ' + earlier[i]]))));

    function start() { counts = options.map(() => 0); earlier = null; shown = !settings.hide; answered = false; draw(); }
    function add(i, by) { counts[i] = Math.max(0, Math.min(9999, counts[i] + by)); draw(); S.save(); }
    function draw() {
      const total = counts.reduce((a, b) => a + b, 0), before = earlier ? earlier.reduce((a, b) => a + b, 0) : 0;
      polls.replaceChildren(...options.map((o, i) => {
        const share = total ? Math.round(counts[i] / total * 100) : 0;
        const bar = el('i'); bar.style.width = shown ? `${share}%` : '0';
        let was = null;
        if (earlier && shown) { const old = el('i'); old.style.width = `${before ? earlier[i] / before * 100 : 0}%`; was = el('div', {class: 'meter earlier', title: 'First vote'}, old); }
        return el('div', {class: 'choice' + (answered && o.correct ? ' correct' : '')},
          el('span', {class: 'letter', text: String.fromCharCode(65 + i)}),
          el('div', {class: 'label', onclick: () => add(i, 1)}, el('span', {class: 'words', text: o.text}), el('div', {class: 'meter'}, bar), was),
          el('span', {class: 'tally'}, shown ? `${share}%` : String(counts[i]),
            el('small', {text: shown ? `${counts[i]}${earlier ? `, was ${before ? Math.round(earlier[i] / before * 100) : 0}%` : ''}` : 'counted'})),
          S.button('−', () => add(i, -1), {'aria-label': `Take one from ${o.text}`, disabled: !counts[i]}),
          S.button('+1', () => add(i, 1), {'aria-label': `Add one to ${o.text}`}));
      }));
      show.textContent = shown ? 'Hide results' : 'Show results';
      reveal.textContent = answered ? 'Hide answer' : 'Show answer';
      S.meta(`${total} vote${total === 1 ? '' : 's'}${earlier ? ', second round' : ''}`);
      S.stage.style.setProperty('--fit', '1');
      polls.classList.remove('spills');
      for (let f = 1, floor = S.floor(0.5); f > floor && polls.scrollHeight > polls.clientHeight + 1; ) { f = Math.max(floor, f - 0.05); S.stage.style.setProperty('--fit', f.toFixed(2)); }
      polls.classList.toggle('spills', polls.scrollHeight > polls.clientHeight + 1);
    }
    /* Keys A to H, or 1 to 8, add a vote. */
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const i = key >= '1' && key <= '8' ? Number(key) - 1 : key.length === 1 ? key.charCodeAt(0) - 97 : -1;
      if (i >= 0 && i < options.length) { e.preventDefault(); add(i, 1); }
    });
    start();
    S.persist({
      snapshot: () => ({counts, earlier}),
      restore: s => {
        if (Array.isArray(s.counts) && s.counts.length === options.length) { counts = s.counts; earlier = Array.isArray(s.earlier) ? s.earlier : null; draw(); }
      },
      reset: start
    });
    S.onResize(draw);
  }
},

score: {
  css: `
.teams{flex:1;min-height:0;display:grid;gap:.7rem;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-auto-rows:minmax(0,1fr)}
.team{min-height:0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:.3rem;background:var(--panel);border:.15rem solid var(--line);border-radius:1rem;padding:.6rem;overflow:hidden}
.team.leads{border-color:var(--accent);box-shadow:inset 0 0 0 .2rem var(--accent)}
.team button.who{background:none;border:0;font-size:1.35rem;font-weight:700;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-height:0;padding:.1rem .4rem}
.points{font-size:var(--digits,6rem);line-height:1;font-weight:800;font-variant-numeric:tabular-nums;color:var(--ink)}
.team{position:relative;overflow:hidden}
.team .award{font-size:.8rem;text-align:center;overflow-wrap:anywhere}
.team.celebrate::after{content:'✦　✧　✦';position:absolute;inset:24% 0 auto;text-align:center;color:var(--accent);font-size:2rem;pointer-events:none;animation:team-stars 1.6s ease-out forwards}
@keyframes team-stars{from{opacity:1;transform:translateY(.5rem)}to{opacity:0;transform:translateY(-1.5rem)}}
@media(prefers-reduced-motion:reduce){.team.celebrate::after{animation:none;display:none}}
.team.leads .points{color:var(--accent)}
.team .row{display:flex;gap:.4rem}
.team .row button.give{min-width:5rem}
.empty{color:var(--muted);font-size:1.4rem;text-align:center;margin:auto}
.sheet input{width:100%}`,
  run: S => {
    const {el, settings} = S;
    const step = Math.max(1, Number(settings.step) || 1);
    const goals = [...new Set(String(settings.milestones || '').split(',').map(Number).filter(n => n > 0))].sort((a,b) => a-b);
    const initial = () => S.items.map(i => ({name: i.name, points: 0, awards: [], first: []}));
    let teams = initial(), history = [];
    const board = el('div', {class: 'teams'});
    S.stage.append(board);
    const add = S.button('+ Add team', () => rename(-1));
    const undo = S.button('Undo', () => { const last = history.pop(); if (last) { teams = last; draw(); S.save(); } });
    const reset = S.button('Reset scores', () => { remember(); teams.forEach(t => { t.points = 0; t.awards = []; t.first = []; }); draw(); S.save(); }, {class: 'quiet'});
    S.bar.append(add, undo, reset);
    const remember = () => { history.push(teams.map(t => ({...t}))); if (history.length > 50) history.shift(); };
    function give(i, by) {
      remember();
      const team = teams[i], before = team.points;
      team.points += by;
      const reached = goals.filter(n => before < n && team.points >= n && !team.awards.includes(n));
      const first = reached.filter(n => !teams.some(t => t.first.includes(n)));
      team.first = team.first.concat(first);
      team.awards = team.awards.concat(reached);
      draw();
      if (reached.length) {
        board.children[i].classList.add('celebrate');
        S.toast(team.name + ' reached ' + reached.join(', ') + ' points!');
      }
      if (by > 0 && settings.sound) S.chime(reached.length ? 3 : 1);
      S.save();
    }
    function rename(i) {
      if (i < 0 && teams.length >= 8) { S.toast('Eight teams is the most one slide can show.'); return; }
      const input = el('input', {type: 'text', maxlength: 24, 'aria-label': 'Team name', placeholder: 'Team name'});
      input.value = teams[i]?.name || '';
      const save = () => {
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        remember();
        if (i < 0) teams.push({name, points: 0, awards: [], first: []}); else teams[i].name = name;
        panel.close(); draw(); S.save();
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
      const panel = S.sheet(i < 0 ? 'New team' : 'Rename team', input);
      panel.sheet.append(el('div', {class: 'row'},
        i >= 0 ? S.button('Remove team', () => { remember(); teams.splice(i, 1); panel.close(); draw(); S.save(); }, {class: 'quiet'}) : null,
        S.button('Cancel', panel.close), S.button('Save', save, {class: 'primary'})));
      input.focus();
    }
    function draw() {
      const wide = window.innerWidth >= window.innerHeight;
      const cols = !teams.length ? 1 : wide ? (teams.length <= 4 ? teams.length : Math.ceil(teams.length / 2)) : (teams.length <= 3 ? 1 : 2);
      board.style.setProperty('--cols', cols);
      const best = Math.max(0, ...teams.map(t => t.points));
      board.replaceChildren(...(teams.length ? teams.map((t, i) => el('section', {class: 'team' + (best > 0 && t.points === best ? ' leads' : '')},
        S.button(t.name, () => rename(i), {class: 'who', title: 'Rename this team'}),
        el('div', {class: 'points', text: t.points}),
        goals.length ? el('span', {class:'award', text:t.awards.length ? t.awards.map(n => t.first.includes(n) ? '★ First to ' + n : '✓ ' + n).join(' · ') : 'Target ' + goals[0]}) : null,
        el('div', {class: 'row'}, S.button('−', () => give(i, -step), {'aria-label': `Take ${step} from ${t.name}`}), S.button(`+${step}`, () => give(i, step), {class: 'give primary', 'aria-label': `Give ${step} to ${t.name}`}))))
        : [el('p', {class: 'empty', text: 'Add your first team.'})]));
      const card = board.querySelector('.team');
      if (card) board.style.setProperty('--digits', `${Math.max(20, Math.min(card.clientHeight * 0.42, card.clientWidth * 0.34))}px`);
      undo.disabled = !history.length;
      const leaders = teams.filter(t => best > 0 && t.points === best);
      S.meta(leaders.length === 1 ? `${leaders[0].name} is ahead` : leaders.length > 1 ? 'Level at the top' : '');
    }
    draw();
    S.persist({
      snapshot: () => ({teams}),
      restore: s => { if (Array.isArray(s.teams)) { teams = s.teams.filter(t => t && typeof t.name === 'string').map(t => ({name: t.name, points: Number(t.points) || 0, awards: goals.filter(n => t.awards?.includes(n)), first: goals.filter(n => t.first?.includes(n))})); draw(); } },
      reset: () => { teams = initial(); history = []; draw(); }
    });
    S.onResize(draw);
  }
},

picker: {
  css: `
.split{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);gap:1rem}
.hero{min-height:0;display:flex;align-items:center;justify-content:center;text-align:center;background:var(--panel);border:.1rem solid var(--line);border-radius:1rem;overflow:hidden;padding:1rem}
.hero strong{font-size:calc(6rem*var(--fit,1));line-height:1.1;overflow-wrap:anywhere}
.hero.chosen{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.hero p{font-size:1.5rem;color:var(--muted)}
.groups{min-height:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.7rem;align-content:start}
.group{background:var(--panel);border:.1rem solid var(--line);border-top:.4rem solid var(--accent);border-radius:.6rem;padding:.55rem .75rem;font-size:1.1rem}
.group h2{font-size:1rem;color:var(--muted)}
.size{display:flex;align-items:center;gap:.35rem}
.size output{min-width:6.5em;text-align:center;font-weight:600}
.sheet textarea{height:min(50vh,14rem)}
.hero.wheeled{position:relative;flex-direction:column;gap:.4rem;padding:.6rem}
.hero.wheeled svg{flex:1;min-height:0;width:100%}
.hero.wheeled strong{font-size:calc(2.8rem*var(--fit,1));color:var(--accent);min-height:1.2em;flex:none}
.hero .turn{transform-origin:0 0}`,
  run: S => {
    const {el} = S;
    const wheel = S.settings.look !== 'flash';
    let angle = 0;
    const initial = () => S.items.map(i => i.name);
    let names = initial(), picked = [], groups = null, size = Number(S.settings.group) || 4, rolling;
    const hero = el('div', {class: 'hero', 'aria-live': 'polite'}), board = el('div', {class: 'groups'});
    const area = el('div', {}, board);
    area.style.cssText = 'min-height:0;overflow-y:auto';
    const split = el('div', {class: 'split'}, hero, area);
    S.stage.append(split);
    const pager = S.pager(area);
    const pick = S.button(wheel ? 'Spin' : 'Pick someone', roll, {class: 'primary'});
    const make = S.button('Make groups', makeGroups);
    const sizeOut = el('output');
    const sizer = el('div', {class: 'size'}, S.button('−', () => resize(-1), {'aria-label': 'Smaller groups'}), sizeOut, S.button('+', () => resize(1), {'aria-label': 'Larger groups'}));
    const edit = S.button('Names', editNames);
    const again = S.button('Reset', () => { picked = []; groups = null; draw(); S.save(); }, {class: 'quiet'});
    S.bar.append(pick, make, sizer, edit, again, pager.nav);

    function resize(step) { size = Math.max(2, Math.min(20, size + step)); if (groups) makeGroups(); else draw(); }
    const NS = 'http://www.w3.org/2000/svg';
    const shape = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
    const HUES = ['#4a3fe0', '#e2574c', '#0f8a6a', '#b8860b', '#7a3bb0', '#1f7fbf', '#c2561a', '#4b5675'];
    const pool = () => { const left = S.settings.noRepeat ? names.filter(n => !picked.includes(n)) : names; return left.length ? left : names; };
    function drawWheel(list, winner) {
      const svg = shape('svg', {viewBox: '-106 -110 212 218', role: 'img', 'aria-label': `Wheel of ${list.length} names`});
      const turn = shape('g', {class: 'turn'});
      const slice = 360 / list.length;
      const point = (degrees, radius) => [radius * Math.sin(degrees * Math.PI / 180), -radius * Math.cos(degrees * Math.PI / 180)];
      list.forEach((name, i) => {
        const colour = HUES[(i === list.length - 1 && i % HUES.length === 0 ? 3 : i) % HUES.length];
        if (list.length === 1) turn.append(shape('circle', {r: 100, fill: colour}));
        else {
          const [x1, y1] = point(i * slice, 100), [x2, y2] = point((i + 1) * slice, 100);
          turn.append(shape('path', {d: `M0 0L${x1} ${y1}A100 100 0 ${slice > 180 ? 1 : 0} 1 ${x2} ${y2}Z`, fill: colour, stroke: '#fff', 'stroke-width': 0.6}));
        }
        if (list.length <= 40) {
          const size = Math.max(4.2, Math.min(10, 150 / list.length));
          const label = shape('text', {x: 92, y: 0, 'text-anchor': 'end', 'dominant-baseline': 'middle', fill: '#fff', 'font-size': size, 'font-weight': 700,
            transform: `rotate(${(i + 0.5) * slice - 90})`});
          label.textContent = name.length > 14 ? name.slice(0, 13) + '…' : name;
          turn.append(label);
        }
      });
      turn.style.transform = `rotate(${angle}deg)`;
      svg.append(turn, shape('circle', {r: 11, fill: '#fff'}), shape('path', {d: 'M-9 -109L9 -109L0 -91Z', fill: 'var(--ink)'}));
      const label = el('strong', {text: winner || (list.length ? 'Ready when you are.' : '')});
      hero.classList.add('wheeled');
      hero.replaceChildren(svg, label);
      return {turn, label, slice, svg};
    }
    function spin(winner, list) {
      const {turn, label, slice, svg} = drawWheel(list, ' ');
      const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const target = 360 - (list.indexOf(winner) + 0.2 + Math.random() * 0.6) * slice;
      angle = Math.ceil(angle / 360) * 360 + (quick ? 0 : 360 * 5) + target;
      svg.getBoundingClientRect();
      turn.style.transition = quick ? 'none' : 'transform 3.6s cubic-bezier(.12,.72,.08,1)';
      turn.style.transform = `rotate(${angle}deg)`;
      pick.disabled = true;
      clearTimeout(rolling);
      rolling = setTimeout(() => {
        pick.disabled = false;
        picked.push(winner);
        label.textContent = winner;
        updateMeta();
        S.save();
      }, quick ? 50 : 3700);
    }
    function updateMeta() {
      const left = names.filter(n => !picked.includes(n)).length;
      S.meta(!names.length ? '' : S.settings.noRepeat ? `${left} of ${names.length} still to be picked` : `${names.length} names`);
    }
    function draw() {
      clearInterval(rolling);
      clearTimeout(rolling);
      sizeOut.textContent = `${size} per group`;
      hero.hidden = Boolean(groups); area.hidden = !groups;
      pick.disabled = make.disabled = names.length === 0;
      if (groups) {
        board.replaceChildren(...groups.map((g, i) => el('section', {class: 'group'}, el('h2', {text: `Group ${i + 1}`}), g.map(n => el('div', {text: n})))));
      } else if (wheel && names.length) {
        drawWheel(pool(), picked[picked.length - 1]);
      } else {
        const last = picked[picked.length - 1];
        hero.classList.remove('wheeled');
        hero.classList.toggle('chosen', Boolean(last));
        hero.replaceChildren(last ? el('strong', {text: last}) : el('p', {text: names.length ? 'Ready when you are.' : 'Choose “Names” and paste your class list.'}));
        S.fit(hero);
      }
      updateMeta();
      pager.update();
    }
    function roll() {
      groups = null;
      let left = S.settings.noRepeat ? names.filter(n => !picked.includes(n)) : names;
      if (!left.length) { picked = []; left = names; S.toast('Everyone has had a turn. Starting a new round.'); }
      const winner = left[Math.floor(Math.random() * left.length)];
      draw();
      if (wheel) { spin(winner, pool()); return; }
      const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let ticks = quick ? 0 : 14;
      const label = el('strong');
      hero.classList.remove('chosen');
      hero.replaceChildren(label);
      const finish = () => { clearInterval(rolling); picked.push(winner); draw(); S.save(); };
      if (!ticks) { finish(); return; }
      rolling = setInterval(() => {
        label.textContent = names[Math.floor(Math.random() * names.length)];
        S.fit(hero);
        if (--ticks <= 0) finish();
      }, 85);
    }
    function makeGroups() {
      const mixed = S.shuffle(names), count = Math.max(1, Math.ceil(mixed.length / size));
      groups = Array.from({length: count}, () => []);
      mixed.forEach((n, i) => groups[i % count].push(n));
      draw();
    }
    function editNames() {
      const box = el('textarea', {placeholder: 'One name per line', 'aria-label': 'Names, one per line'});
      box.value = names.join('\n');
      const panel = S.sheet('Class list', box, el('p', {text: 'Names typed here are saved in this presentation.'}));
      panel.sheet.append(el('div', {class: 'row'}, S.button('Cancel', panel.close), S.button('Use these names', () => {
        names = box.value.split(/\n|,/).map(n => n.trim()).filter(Boolean).slice(0, 300);
        picked = []; groups = null; panel.close(); draw(); S.save();
      }, {class: 'primary'})));
      box.focus();
    }
    draw();
    S.persist({
      snapshot: () => ({names, picked}),
      restore: s => { if (Array.isArray(s.names)) { names = s.names; picked = Array.isArray(s.picked) ? s.picked : []; draw(); } },
      reset: () => { names = initial(); picked = []; groups = null; draw(); }
    });
    S.onResize(draw);
  }
},

qr: {
  qr: true,
  css: `
.join{flex:1;min-height:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2.4rem;align-items:center}
.code{height:100%;aspect-ratio:1;max-width:50vw;max-height:min(74vh,50vw)}
.words{display:flex;flex-direction:column;gap:1rem;min-width:0}
.words h2{font-size:3.4rem;line-height:1.08;overflow-wrap:anywhere}
.words p{font-size:1.7rem}
.words .url{font-size:1.15rem;color:var(--muted);overflow-wrap:anywhere}
.count{font-size:4.4rem;font-weight:700;font-variant-numeric:tabular-nums;line-height:1}
.count.over{color:var(--bad)}
@media (max-aspect-ratio:1/1){.join{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;gap:1rem;text-align:center;justify-items:center}.code{height:100%;max-width:90vw;max-height:52vh}.words{align-items:center;gap:.7rem}.words h2{font-size:2.4rem}.words p{font-size:1.4rem}.count{font-size:3rem}}`,
  run: S => {
    const {el, settings} = S;
    const url = settings.url;
    const minutes = Number(settings.minutes) || 0;
    const count = el('div', {class: 'count', role: 'timer'});
    const words = el('div', {class: 'words'}, el('h2', {text: settings.heading || 'Scan to join'}), settings.instruction ? el('p', {text: settings.instruction}) : null,
      el('p', {class: 'url', text: url.replace(/^https:\/\//, '').slice(0, 140)}), minutes ? count : null);
    S.stage.append(el('div', {class: 'join'}, el('div', {class: 'code'}, S.qr(url)), words));
    S.bar.append(S.button('Show link to copy', () => {
      const box = el('textarea', {readonly: true, rows: 4, 'aria-label': 'Link'});
      box.value = url;
      const panel = S.sheet('Link', box);
      const status = el('p', {role: 'status'});
      const copy = S.button('Copy link', async () => {
        try {
          await navigator.clipboard.writeText(url);
          status.textContent = 'Link copied.';
        } catch {
          box.focus();
          box.select();
          status.textContent = 'Link selected. Use the Copy command to copy it.';
        }
      });
      panel.sheet.append(status, el('div', {class: 'row'}, copy, S.button('Close', panel.close, {class: 'primary'})));
    }));
    if (window.self === window.top) {
      const open = el('a', {href: url, target: '_blank', rel: 'noopener noreferrer'});
      S.bar.append(S.button('Open link', () => open.click()));
    }
    if (minutes) {
      let left = minutes * 60, timer;
      const draw = () => { count.textContent = S.time(left); count.classList.toggle('over', left <= 0); };
      const go = S.button('Start countdown', () => {
        if (timer) { clearInterval(timer); timer = null; go.textContent = 'Start countdown'; left = minutes * 60; draw(); return; }
        const end = Date.now() + left * 1000;
        go.textContent = 'Reset countdown';
        timer = setInterval(() => { left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); draw(); if (!left) { clearInterval(timer); S.chime(2); } }, 200);
      }, {class: 'primary'});
      S.bar.prepend(go);
      draw();
    }
  }
}
};
