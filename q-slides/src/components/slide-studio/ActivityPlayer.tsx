import { useEffect, useMemo, useState } from 'react';

import { optionValue } from '../../lib/studioOptions';
import qr from 'qrcode-generator';
import { activityRows, themes, type StudioActivity } from '../../lib/studioPlayer';
import styles from './Studio.module.css';

function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function JoinCode({ url }: { url: string }) {
  const image = useMemo(() => {
    try {
      const code = qr(0, 'M');
      code.addData(url, 'Byte');
      code.make();
      return code.createDataURL(5, 20);
    } catch {
      return null;
    }
  }, [url]);
  return (
    <div>
      {image ? (
        <img
          
          width={320}
          height={320}
          src={image}
          alt="QR code for the activity link"
          style={{ maxWidth: '100%', height: 'auto' }}
        />
      ) : (
        <p>This address is too long for a QR code.</p>
      )}
      <p>
        <a href={url} target="_blank" rel="noreferrer">
          Open activity link
        </a>
      </p>
    </div>
  );
}
function chime() {
  try {
    const audio = new AudioContext();
    const gain = audio.createGain();
    const tone = audio.createOscillator();
    tone.frequency.value = 660;
    gain.gain.setValueAtTime(0.065, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.28);
    tone.connect(gain);
    gain.connect(audio.destination);
    tone.onended = () => {
      void audio.close().catch(() => undefined);
    };
    tone.start();
    tone.stop(audio.currentTime + 0.3);
  } catch {
    /* The visible signal remains available without sound. */
  }
}
function Clock({
  rows,
  flow,
  settings,
}: {
  rows: string[][];
  flow: boolean;
  settings?: Record<string, string>;
}) {
  const option = (key: string) => optionValue(flow ? 'flow' : 'timer', settings, key);
  const [wall, setWall] = useState(option('mode') === 'Current time');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!wall) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [wall]);
  const [stage, setStage] = useState(0),
    [stopwatch, setStopwatch] = useState(option('mode') === 'Stopwatch'),
    [auto, setAuto] = useState(option('advance') === 'On');
  const duration = (i: number) => Number(rows[i][flow ? 1 : 0]);
  const [left, setLeft] = useState(stopwatch ? 0 : duration(0)),
    [deadline, setDeadline] = useState<number | null>(() =>
      option('auto') === 'On' && !wall ? Date.now() + (stopwatch ? 0 : duration(0) * 1000) : null
    );
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const seconds = stopwatch
        ? Math.floor((Date.now() - deadline) / 1000)
        : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(seconds);
      if (!stopwatch && seconds === 0) {
        if (settings?.sound === 'On') chime();
        if (flow && auto && stage + 1 < rows.length) {
          const next = stage + 1;
          setStage(next);
          setExtra(0);
          setLeft(Number(rows[next][1]));
          setDeadline(Date.now() + Number(rows[next][1]) * 1000);
        } else setDeadline(null);
      }
    };
    const timer = window.setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [deadline, stopwatch, flow, auto, stage, rows, settings]);
  function reset(i: number, watch = stopwatch) {
    setStage(i);
    setDeadline(null);
    setExtra(0);
    setLeft(watch ? 0 : duration(i));
  }
  return (
    <>
      <p>{rows[stage][flow ? 2 : 1]}</p>
      {flow ? (
        <>
          <h3>{rows[stage][0]}</h3>
          <label>
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />{' '}
            Advance automatically
          </label>
        </>
      ) : (
        <label>
          Clock
          <select
            value={wall ? 'wall' : stopwatch ? 'up' : 'down'}
            onChange={(e) => {
              const up = e.target.value === 'up';
              setWall(e.target.value === 'wall');
              setStopwatch(up);
              reset(0, up);
            }}
          >
            <option value="down">Countdown</option>
            <option value="up">Stopwatch</option>
            <option value="wall">Current time</option>
          </select>
        </label>
      )}
      {wall ? (
        <strong className={styles.clock}>{now.toLocaleTimeString()}</strong>
      ) : (
        <>
          <strong
            className={styles.clock}
            style={{ color: !stopwatch && left <= Number(option('warn')) ? '#a44800' : undefined }}
          >
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </strong>
          {!stopwatch && option('face') !== 'Bar' && !flow && (
            <svg aria-label="Remaining time" viewBox="0 0 100 100" width="100" height="100">
              <circle cx="50" cy="50" r="43" stroke="#d9d7ed" strokeWidth="7" fill="none" />
              <circle
                cx="50"
                cy="50"
                r={
                  option('face') === 'Disc'
                    ? 43 * Math.sqrt(Math.min(1, left / (duration(stage) + extra)))
                    : 43
                }
                fill={option('face') === 'Disc' ? '#8171c1' : 'none'}
                stroke="#6144a9"
                strokeWidth="7"
                pathLength="100"
                strokeDasharray={String((100 * left) / (duration(stage) + extra)) + ' 100'}
                transform="rotate(-90 50 50)"
              />
            </svg>
          )}
          {option('finish') === 'On' && deadline && !stopwatch && (
            <p>Finish time: {new Date(deadline).toLocaleTimeString()}</p>
          )}
          {!stopwatch && (
            <progress max={duration(stage) + extra} value={left} aria-label="Time remaining" />
          )}
          <div className={styles.actions}>
            <button
              type="button"
              onClick={() => {
                if (deadline !== null) setDeadline(null);
                else {
                  const t = stopwatch ? left : left || duration(stage);
                  setDeadline(Date.now() + (stopwatch ? -1 : 1) * t * 1000);
                }
              }}
            >
              {deadline === null ? 'Start' : 'Pause'}
            </button>
            <button type="button" onClick={() => reset(stage)}>
              Reset
            </button>
            {!stopwatch && (
              <button
                type="button"
                onClick={() => {
                  setExtra(extra + 60);
                  setLeft(left + 60);
                  if (deadline !== null) setDeadline(deadline + 60000);
                }}
              >
                +1 minute
              </button>
            )}
            {flow && stage > 0 && (
              <button type="button" onClick={() => reset(stage - 1)}>
                Previous stage
              </button>
            )}
            {flow && stage + 1 < rows.length && (
              <button type="button" onClick={() => reset(stage + 1)}>
                Next stage
              </button>
            )}
          </div>
          {!stopwatch && left === 0 && <p role="status">{option('done') || 'Time is up.'}</p>}
        </>
      )}
    </>
  );
}
function Stage({ rows }: { rows: string[][] }) {
  const [angle, setAngle] = useState(12),
    [actors, setActors] = useState(
      rows.map((r) => ({ label: r[0], x: Number(r[1]), y: Number(r[2]) }))
    ),
    [selected, setSelected] = useState(0),
    [seat, setSeat] = useState(50);
  const radians = (angle * Math.PI) / 180;
  const project = (x: number, z: number) => ({
    x: 50 + (x - 50) * Math.cos(radians) - (z - 50) * Math.sin(radians) * 0.55,
    y: 52 + ((x - 50) * Math.sin(radians) + (z - 50) * Math.cos(radians)) * 0.45,
  });
  const eye = { x: seat, y: 130 };
  const target = actors[selected];
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const blockers = actors.filter((actor, i) => {
    if (i === selected) return false;
    const t = ((actor.x - eye.x) * dx + (actor.y - eye.y) * dy) / (dx * dx + dy * dy);
    return t > 0 && t < 1 && Math.hypot(actor.x - eye.x - t * dx, actor.y - eye.y - t * dy) < 5;
  });
  const corners = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ].map(([x, y]) => project(x, y));
  const viewer = project(eye.x, eye.y);
  const sight = project(target.x, target.y);
  return (
    <>
      <svg
        role="img"
        aria-label="Performer positions on stage"
        viewBox="-30 -5 160 115"
        className={styles.scene}
      >
        <polygon
          points={corners.map((p) => p.x + ',' + p.y).join(' ')}
          fill="#eee8fc"
          stroke="#877e9d"
        />
        <line
          x1={viewer.x}
          y1={viewer.y}
          x2={sight.x}
          y2={sight.y}
          stroke="#514672"
          strokeDasharray="2 1"
        />
        <circle cx={viewer.x} cy={viewer.y} r="2" fill="#154e5b" />
        {actors.map((actor, i) => {
          const p = project(actor.x, actor.y);
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.y - 4} r="2.5" fill={i === selected ? '#c24776' : '#5d529d'} />
              <path d={`M${p.x} ${p.y}v6`} stroke="#42365e" strokeWidth="2" />
              <text x={p.x} y={p.y + 10} fontSize="3" textAnchor="middle">
                {actor.label}
              </text>
            </g>
          );
        })}
      </svg>
      <label>
        Audience seat
        <select value={seat} onChange={(e) => setSeat(Number(e.target.value))}>
          <option value={10}>Left</option>
          <option value={50}>Centre</option>
          <option value={90}>Right</option>
        </select>
      </label>
      <p role="status">
        {blockers.length
          ? 'Potential obstruction from ' + blockers.map((actor) => actor.label).join(', ') + '.'
          : 'Clear sightline to ' + target.label + '.'}
      </p>
      <label>
        Rotate view
        <input
          type="range"
          min="-180"
          max="180"
          value={angle}
          onChange={(e) => setAngle(+e.target.value)}
        />
      </label>
      <label>
        Performer
        <select value={selected} onChange={(e) => setSelected(+e.target.value)}>
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {r[0]}
            </option>
          ))}
        </select>
      </label>
      {(['x', 'y'] as const).map((axis) => (
        <label key={axis}>
          {axis === 'x' ? 'Across the stage' : 'Stage depth'}
          <input
            type="range"
            min="0"
            max="100"
            value={actors[selected][axis]}
            onChange={(e) =>
              setActors(
                actors.map((actor, i) =>
                  i === selected ? { ...actor, [axis]: +e.target.value } : actor
                )
              )
            }
          />
        </label>
      ))}
    </>
  );
}

export default function ActivityPlayer({ activity }: { activity: StudioActivity }) {
  const { kind } = activity;
  const option = (key: string) => optionValue(kind, activity.settings, key);
  const rows = useMemo(() => {
    const all = activityRows(activity);
    return activity.shuffle && ['flashcards', 'quiz', 'bingo', 'picker'].includes(activity.kind)
      ? shuffled(all)
      : all;
  }, [activity]);
  const [index, setIndex] = useState(0),
    [reveal, setReveal] = useState(false),
    [message, setMessage] = useState(''),
    [text, setText] = useState('');
  const [marked, setMarked] = useState<number[]>([]),
    [choices, setChoices] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState(rows.map((r) => r[0])),
    [scores, setScores] = useState<number[]>([]),
    [history, setHistory] = useState<number[][]>([]);
  const [groupSize, setGroupSize] = useState(Number(option('group')) || 2),
    [groups, setGroups] = useState<string[][]>([]);
  const [repeat, setRepeat] = useState(option('noRepeat') !== 'On'),
    [picked, setPicked] = useState<number[]>([]);
  const [points, setPoints] = useState(Number(option('step')) || 1),
    [results, setResults] = useState(option('hide') === 'Off'),
    [lastRound, setLastRound] = useState<number[] | null>(null);
  const [columns, setColumns] = useState(rows.map((r) => r[1] ?? '')),
    [column, setColumn] = useState('');
  const [order, setOrder] = useState(() => shuffled(rows.map((_, i) => i)));
  const list = kind === 'hotspots' ? rows.slice(1) : rows,
    row = list[index],
    [background, color] = themes[activity.theme];
  const quizChoices = useMemo(() => {
    const options = row.slice(1, -1).map((_, i) => i + 1);
    return activity.shuffle ? shuffled(options) : [...options.slice(1), ...options.slice(0, 1)];
  }, [row, activity.shuffle]);
  function go(i: number) {
    setIndex(i);
    setReveal(false);
    setMessage('');
    setText('');
  }
  function score(i: number, delta: number) {
    setHistory((prev) => [...prev.slice(-49), scores]);
    const next = [...scores];
    next[i] = Math.max(0, (next[i] ?? 0) + delta);
    setScores(next);
    if (kind === 'score' && delta > 0) {
      if (option('sound') === 'On') chime();
      const reached = option('milestones')
        .split(',')
        .map(Number)
        .filter((n) => n > 0 && n > (scores[i] ?? 0) && n <= next[i]);
      if (reached.length) setMessage(rows[i][0] + ' reached ' + Math.max(...reached) + ' points.');
    }
  }
  function mark(i: number) {
    setMarked((prev) => (prev.includes(i) ? prev.filter((n) => n !== i) : [...prev, i]));
  }
  const pages = ['flashcards', 'quiz', 'flipbook', 'detective', 'branded'].includes(kind);
  return (
    <section className={styles.player} style={{ background, color }} aria-label="Activity player">
      <h2>{activity.title}</h2>
      {option('question') && <p>{option('question')}</p>}
      {kind === 'flashcards' && (
        <>
          <p>{row[reveal !== activity.answerFirst ? 1 : 0]}</p>
          {row[2] && (
            <details>
              <summary>Clue</summary>
              {row[2]}
            </details>
          )}
          <button type="button" onClick={() => setReveal(!reveal)}>
            Flip card
          </button>
          <button type="button" aria-pressed={marked.includes(index)} onClick={() => mark(index)}>
            Revisit this card
          </button>
        </>
      )}
      {kind === 'quiz' && (
        <>
          <h3>{row[0]}</h3>
          <div className={styles.actions}>
            {quizChoices.map((i) => (
              <button
                type="button"
                key={i}
                onClick={() => {
                  setChoices({ ...choices, [index]: String(i) });
                  setMessage(
                    option('manualReveal') === 'On'
                      ? 'Choice recorded.'
                      : i === 1
                      ? 'Correct. ' + row[row.length - 1]
                      : 'Try again.'
                  );
                }}
              >
                {row[i]}
              </button>
            ))}
          </div>
        </>
      )}
      {kind === 'quiz' && option('manualReveal') === 'On' && (
        <button
          type="button"
          disabled={!choices[index]}
          onClick={() =>
            setMessage(choices[index] === '1' ? 'Correct. ' + row[row.length - 1] : 'Try again.')
          }
        >
          Reveal feedback
        </button>
      )}
      {kind === 'bingo' && (
        <>
          <p>Clue: {row[1]}</p>
          <button type="button" onClick={() => go((index + 1) % list.length)}>
            Next clue
          </button>
          <div
            className={styles.bingo}
            style={
              option('size') !== 'Auto'
                ? { gridTemplateColumns: 'repeat(' + parseInt(option('size')) + ',minmax(0,1fr))' }
                : undefined
            }
          >
            {rows.map((r, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={marked.includes(i)}
                onClick={() => mark(i)}
              >
                {marked.includes(i) ? '✓ ' : ''}
                {r[0]}
              </button>
            ))}
          </div>
          <p>
            {marked.length} of {rows.length} marked
          </p>
        </>
      )}
      {kind === 'sort' && rows[0].length === 1 && (
        <>
          <ol>
            {order.map((item, i) => (
              <li key={item}>
                {rows[item][0]}{' '}
                <button
                  type="button"
                  disabled={i === 0}
                  aria-label={'Move ' + rows[item][0] + ' up'}
                  onClick={() => {
                    const next = [...order];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    setOrder(next);
                    setMessage('');
                  }}
                >
                  Move up
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() =>
              setMessage(
                order.every((item, i) => item === i) ? 'Correct sequence.' : 'Try another sequence.'
              )
            }
          >
            Check sequence
          </button>
        </>
      )}
      {kind === 'sort' && rows[0].length === 2 && (
        <>
          {rows.map((r, i) => (
            <label key={i}>
              {r[0]}
              <select
                value={choices[i] ?? ''}
                onChange={(e) => {
                  setChoices({ ...choices, [i]: e.target.value });
                  setMessage('');
                }}
              >
                <option value="">Choose a group</option>
                {Array.from(new Set(rows.map((x) => x[1]))).map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
          ))}
          <button
            type="button"
            onClick={() =>
              setMessage(
                rows.filter((r, i) => choices[i] === r[1]).length +
                  ' of ' +
                  rows.length +
                  ' correctly grouped.'
              )
            }
          >
            Check groups
          </button>
        </>
      )}
      {kind === 'board' && (
        <>
          <label>
            Column
            <datalist id="note-columns">
              {option('columns')
                .split(',')
                .filter((s) => s.trim())
                .map((s, i) => (
                  <option key={i} value={s.trim()} />
                ))}
            </datalist>
            <input
              list="note-columns"
              value={column}
              maxLength={60}
              onChange={(e) => setColumn(e.target.value)}
            />
          </label>
          <label>
            New note
            <textarea value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={!text.trim() || notes.length >= 100}
            onClick={() => {
              setNotes([...notes, text.trim()]);
              setColumns([...columns, column.trim()]);
              setText('');
            }}
          >
            Add note
          </button>
        </>
      )}
      {kind === 'hands' && (
        <div className={styles.actions}>
          <button type="button" onClick={() => setResults(!results)}>
            {results ? 'Hide results' : 'Show results'}
          </button>
          <button
            type="button"
            onClick={() => {
              setLastRound([...scores]);
              setScores([]);
              setHistory([]);
              setResults(false);
            }}
          >
            Discuss, then vote again
          </button>
        </div>
      )}
      {kind === 'score' && (
        <label>
          Points per tap
          <input
            type="number"
            min="1"
            max="100"
            value={points}
            onChange={(e) =>
              setPoints(Math.min(100, Math.max(1, Math.floor(+e.target.value) || 1)))
            }
          />
        </label>
      )}
      {['board', 'hands', 'score'].includes(kind) && (
        <>
          {(kind === 'board' ? notes : rows.map((r) => r[0])).map((name, i) => (
            <div key={i} className={styles.actions}>
              <strong>
                {kind === 'board' && columns[i] ? columns[i] + ' / ' : ''}
                {name}: {scores[i] ?? 0}
              </strong>
              {kind === 'hands' && results && (
                <>
                  <progress
                    aria-label={'Votes for ' + name}
                    value={scores[i] ?? 0}
                    max={Math.max(
                      1,
                      scores.reduce((sum, v) => sum + v, 0)
                    )}
                  />
                  {lastRound && <span>Previous round: {lastRound[i] ?? 0}</span>}
                </>
              )}
              {(kind !== 'board' || option('voting') === 'On') && (
                <>
                  <button
                    type="button"
                    aria-label={'Add one to ' + name}
                    onClick={() => score(i, kind === 'score' ? points : 1)}
                  >
                    +{kind === 'score' ? points : 1}
                  </button>
                  <button
                    type="button"
                    aria-label={'Subtract one from ' + name}
                    disabled={!scores[i]}
                    onClick={() => score(i, kind === 'score' ? -points : -1)}
                  >
                    −{kind === 'score' ? points : 1}
                  </button>
                </>
              )}
            </div>
          ))}
          <button
            type="button"
            disabled={!history.length}
            onClick={() => {
              setScores(history[history.length - 1]);
              setHistory(history.slice(0, -1));
            }}
          >
            Undo last vote or point
          </button>
        </>
      )}
      {kind === 'qr' && (
        <>
          <JoinCode url={row[0]} />
          <p>{option('instruction')}</p>
          {Number(option('minutes')) > 0 && (
            <Clock rows={[[String(Number(option('minutes')) * 60), 'Time to join']]} flow={false} />
          )}
        </>
      )}
      {kind === 'flipbook' && (
        <>
          <div className={styles.spread}>
            <article>
              <h3>{row[0]}</h3>
              <p>{row[1]}</p>
              <strong>{row[2]}</strong>
            </article>
            {option('spread') === 'On' && list[index + 1] && (
              <article>
                <h3>{list[index + 1][0]}</h3>
                <p>{list[index + 1][1]}</p>
                <strong>{list[index + 1][2]}</strong>
              </article>
            )}
          </div>
        </>
      )}
      {kind === 'hotspots' && (
        <>
          <div className={styles.hotspots}>
            <img
              
              width={960}
              height={540}
              src={rows[0][0]}
              alt={option('alt') || activity.title}
              referrerPolicy="no-referrer"
            />
            {list.map((p, i) => (
              <button
                key={i}
                type="button"
                style={{ left: p[0] + '%', top: p[1] + '%' }}
                aria-label={'Point ' + (i + 1) + ': ' + p[2]}
                onClick={() => go(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <h3>{row[2]}</h3>
          <p>{row[3]}</p>
        </>
      )}
      {kind === 'detective' && (
        <>
          <blockquote>{row[0]}</blockquote>
          <label>
            {row[1]}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write your reasoning"
            />
          </label>
        </>
      )}
      {['flipbook', 'hotspots', 'detective'].includes(kind) && (
        <>
          <button type="button" onClick={() => setReveal(!reveal)}>
            {reveal ? 'Hide answer' : 'Compare with answer'}
          </button>
          {reveal && <p>{row[row.length - 1]}</p>}
        </>
      )}
      {(kind === 'timer' || kind === 'flow') && (
        <Clock rows={rows} flow={kind === 'flow'} settings={activity.settings} />
      )}
      {kind === 'picker' && (
        <>
          {option('look') === 'Wheel' && (
            <svg role="img" aria-label="Name wheel" viewBox="0 0 120 120" width="180" height="180">
              {rows.map((r, i) => {
                const a = (2 * Math.PI * i) / rows.length - Math.PI / 2,
                  b = (2 * Math.PI * (i + 1)) / rows.length - Math.PI / 2;
                const x = (angle: number) => 60 + 52 * Math.cos(angle),
                  y = (angle: number) => 60 + 52 * Math.sin(angle);
                return (
                  <g key={i}>
                    <path
                      fill={r[0] === message ? '#b63765' : i % 2 ? '#7972ba' : '#564575'}
                      d={
                        rows.length === 1
                          ? 'M60 8a52 52 0 1 1 -.1 0z'
                          : `M60 60 L${x(a)} ${y(a)} A52 52 0 0 1 ${x(b)} ${y(b)} Z`
                      }
                    />
                    {rows.length <= 16 && (
                      <text
                        x={60 + 32 * Math.cos((a + b) / 2)}
                        y={60 + 32 * Math.sin((a + b) / 2)}
                        fill="white"
                        fontSize="5"
                        textAnchor="middle"
                      >
                        {r[0].slice(0, 8)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
          <strong>{message || 'Choose a name or make groups.'}</strong>
          <button
            type="button"
            onClick={() => {
              const available = rows.map((_, i) => i).filter((i) => repeat || !picked.includes(i));
              if (!available.length) {
                setMessage('Everyone has been picked. Reset the list to begin again.');
                return;
              }
              const next = shuffled(available)[0];
              setMessage(rows[next][0]);
              setPicked([...picked, next]);
              setGroups([]);
            }}
          >
            Pick a name
          </button>
          <label>
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />{' '}
            Allow repeat picks
          </label>
          <button
            type="button"
            onClick={() => {
              setPicked([]);
              setMessage('');
            }}
          >
            Reset picks
          </button>
          <label>
            Group size
            <input
              type="number"
              min={1}
              max={60}
              value={groupSize}
              onChange={(e) => setGroupSize(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const names = shuffled(rows.map((r) => r[0]));
              setGroups(
                Array.from({ length: Math.ceil(names.length / groupSize) }, (_, i) =>
                  names.slice(i * groupSize, (i + 1) * groupSize)
                )
              );
              setMessage('');
            }}
          >
            Make groups
          </button>
          {groups.map((g, i) => (
            <p key={i}>
              Group {i + 1}: {g.join(', ')}
            </p>
          ))}
        </>
      )}
      {(kind === 'web' || kind === 'mouse') && (
        <>
          {option('linkOnly') !== 'On' && (
            <iframe
              title={activity.title}
              src={row[0]}
              sandbox={
                kind === 'mouse' && row[0] === 'https://qasim-hussain-code.github.io/MouseBio_3D/'
                  ? 'allow-scripts allow-same-origin allow-presentation'
                  : 'allow-scripts allow-presentation'
              }
              referrerPolicy="no-referrer"
            />
          )}
          <a target="_blank" href={row[0]} rel="noreferrer">
            Open website in browser
          </a>
        </>
      )}
      {kind === 'file' && (
        <iframe
          title={activity.title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={
            '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; script-src &apos;unsafe-inline&apos;; style-src &apos;unsafe-inline&apos;; form-action &apos;none&apos;; base-uri &apos;none&apos;">' +
            activity.content
          }
        />
      )}
      {kind === 'branded' && (
        <>
          <h3>{row[0]}</h3>
          <p>{row[1]}</p>
        </>
      )}
      {kind === 'theatre' && <Stage rows={rows} />}
      {pages && list.length > 1 && (
        <div className={styles.actions}>
          <button type="button" disabled={!index} onClick={() => go(index - 1)}>
            Previous
          </button>
          <span>
            {index + 1} / {list.length}
          </span>
          <button type="button" disabled={index === list.length - 1} onClick={() => go(index + 1)}>
            Next
          </button>
        </div>
      )}
      {kind !== 'picker' && <p role="status">{message}</p>}
      {['detective', 'board', 'sort', 'bingo', 'flipbook'].includes(kind) && (
        <button type="button" onClick={() => window.print()}>
          Print or save PDF
        </button>
      )}
    </section>
  );
}
