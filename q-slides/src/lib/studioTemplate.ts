import { studioOptions } from './studioOptions';
import {
  defaultActivity,
  playerTools,
  readStudioActivity,
  type PlayerTool,
  type StudioActivity,
} from './studioPlayer';

export function templateXml(activity: StudioActivity) {
  const xml = document.implementation.createDocument(null, 'qslides-activity');
  xml.documentElement.setAttribute('version', '1');
  xml.documentElement.textContent = JSON.stringify(activity, null, 2);
  return new XMLSerializer().serializeToString(xml);
}
function legacyActivity(root: Element): StudioActivity {
  const kind = root.getAttribute('type') as PlayerTool;
  if (!Object.prototype.hasOwnProperty.call(playerTools, kind))
    throw Error('This template uses an unknown activity.');
  const activity = defaultActivity(kind);
  const values = Array.from(root.children);
  const title = values.find((x) => x.tagName === 'title')?.textContent?.trim();
  if (title) activity.title = title;
  const setting = (key: string) =>
    values
      .find((x) => x.tagName === 'setting' && x.getAttribute('name') === key)
      ?.textContent?.trim() ?? '';
  activity.shuffle = setting('shuffle') === 'true';
  activity.answerFirst = setting('start') === 'clue';
  const translations: Record<string, Record<string, string>> = {
    hide: { true: 'On', false: 'Off' },
    look: { wheel: 'Wheel', flash: 'Name' },
    mode: { up: 'Stopwatch', down: 'Countdown', clock: 'Current time' },
    face: { bar: 'Bar', ring: 'Ring', disc: 'Disc' },
    size: { auto: 'Auto', '2': '2 × 2', '3': '3 × 3', '4': '4 × 4' },
    finish: { back: 'On', finish: 'On' },
    manualReveal: { pick: 'Off', button: 'On' },
    spread: { single: 'Off', spread: 'On' },
  };
  const settings: Record<string, string> = {};
  for (const opt of studioOptions[kind] ?? []) {
    const original = setting(
      opt.key === 'manualReveal' ? 'reveal' : opt.key === 'spread' ? 'layout' : opt.key
    );
    if (!original) continue;
    const value =
      translations[opt.key]?.[original] ??
      (opt.values?.includes('On') ? (original === 'true' ? 'On' : 'Off') : original);
    if (!opt.values || opt.values.includes(value)) settings[opt.key] = value;
  }
  activity.settings = settings;
  const names: Partial<Record<PlayerTool, string[]>> = {
    flashcards: ['term', 'definition', 'clue'],
    bingo: ['term', 'clue'],
    board: ['text', 'column'],
    hands: ['option'],
    sort: ['card', 'group'],
    flipbook: ['title', 'text', 'question', 'answer'],
    hotspots: ['x', 'y', 'label', 'question', 'answer'],
    detective: ['evidence', 'question', 'answer'],
    flow: ['name', 'minutes', 'instruction'],
    score: ['name'],
    picker: ['name'],
  };
  const lines = values
    .filter((x) => x.tagName === 'item')
    .map((item) => {
      const field = (key: string) =>
        Array.from(item.children)
          .find((x) => x.tagName === key)
          ?.textContent?.trim() ?? '';
      let cells = (names[kind] ?? []).map(field);
      if (kind === 'quiz') {
        const options = field('options')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const correct = options.filter((s) => s.startsWith('*'));
        if (correct.length !== 1) throw Error('Mark exactly one correct quiz option.');
        cells = [
          field('question'),
          correct[0].slice(1),
          ...options.filter((s) => !s.startsWith('*')),
          field('explanation') || 'Correct.',
        ];
      }
      if (kind === 'flow') cells[1] = String(Math.round(Number(cells[1]) * 60));
      if (['board', 'sort', 'flashcards'].includes(kind) && !cells[cells.length - 1]) cells.pop();
      if (cells.some((s) => s.includes('|')))
        throw Error('A field contains the Studio column separator. Edit it before import.');
      return cells.map((s) => s.replace(/\s+/g, ' ')).join(' | ');
    });
  if (kind === 'hotspots') lines.unshift(setting('phonePicture') || setting('picture'));
  if (kind === 'timer')
    lines.push(
      Number(setting('minutes')) * 60 +
        Number(setting('seconds')) +
        ' | ' +
        (setting('prompt') || 'Time remaining')
    );
  if (kind === 'qr') lines.push(setting('url'));
  activity.content = lines.join('\n');
  return readStudioActivity(activity);
}
export function importTemplate(raw: string) {
  if (raw.length > 100000 || /<!DOCTYPE|<!ENTITY/i.test(raw))
    throw Error('Choose an activity XML template under 100 KB.');
  const xml = raw.trim().replace(/^```(?:xml)?\s*\n([\s\S]*?)\n```$/i, '$1');
  const root = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
  if (root.tagName === 'studio-activity') return legacyActivity(root);
  if (
    root.tagName !== 'qslides-activity' ||
    root.getAttribute('version') !== '1' ||
    root.children.length
  )
    throw Error('Use an activity XML template.');
  return readStudioActivity(JSON.parse(root.textContent ?? ''));
}
