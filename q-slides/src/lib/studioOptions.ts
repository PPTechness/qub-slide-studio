type Choice = {
  key: string;
  label: string;
  values?: readonly string[];
  initial: string;
  toggle?: boolean;
};
const question: Choice = {
  key: 'question',
  label: 'Question or instruction above the activity',
  initial: '',
};
const toggle = (key: string, label: string, on = false): Choice => ({
  key,
  label,
  toggle: true,
  values: ['Off', 'On'],
  initial: on ? 'On' : 'Off',
});
export const studioOptions: Record<string, Choice[]> = {
  quiz: [toggle('manualReveal', 'Reveal feedback on request')],
  bingo: [
    {
      key: 'size',
      label: 'Board size',
      values: ['Auto', '2 × 2', '3 × 3', '4 × 4'],
      initial: 'Auto',
    },
  ],
  board: [
    question,
    { key: 'columns', label: 'Note columns, separated by commas', initial: '' },
    toggle('voting', 'Allow voting', true),
  ],
  hands: [question, toggle('hide', 'Hide the results chart initially', true)],
  sort: [question],
  hotspots: [{ key: 'alt', label: 'Image description', initial: '' }],
  flipbook: [toggle('spread', 'Show facing pages')],
  timer: [
    {
      key: 'mode',
      label: 'Clock mode',
      values: ['Countdown', 'Stopwatch', 'Current time'],
      initial: 'Countdown',
    },
    { key: 'face', label: 'Clock face', values: ['Bar', 'Ring', 'Disc'], initial: 'Bar' },
    { key: 'done', label: 'Finish message', initial: 'Time is up.' },
    { key: 'warn', label: 'Warning threshold in seconds', initial: '30' },
    toggle('sound', 'Chime at the end'),
    toggle('auto', 'Start automatically'),
    toggle('finish', 'Show finish time'),
  ],
  flow: [
    toggle('advance', 'Advance stages automatically', true),
    toggle('sound', 'Chime between stages'),
  ],
  score: [
    { key: 'step', label: 'Starting points per tap', initial: '1' },
    { key: 'milestones', label: 'Score milestones, separated by commas', initial: '' },
    toggle('sound', 'Play scoring sound'),
  ],
  picker: [
    toggle('noRepeat', 'Prevent repeat picks', true),
    { key: 'group', label: 'Starting group size', initial: '2' },
    { key: 'look', label: 'Draw style', values: ['Name', 'Wheel'], initial: 'Name' },
  ],
  qr: [
    { key: 'instruction', label: 'Instruction below the code', initial: '' },
    { key: 'minutes', label: 'Countdown minutes (0 to hide)', initial: '0' },
  ],
  web: [toggle('linkOnly', 'Show a link card instead of an embedded page')],
};
export function parseOptions(kind: string, input: unknown) {
  if (input != null && (typeof input !== 'object' || Array.isArray(input)))
    throw Error('Invalid presenter settings.');
  const entries: Record<string, string> = {};
  for (const opt of studioOptions[kind] ?? []) {
    const raw =
      input && typeof input === 'object' ? (input as Record<string, unknown>)[opt.key] : undefined;
    if (raw === undefined) continue;
    if (typeof raw !== 'string' || raw.length > 500 || (opt.values && !opt.values.includes(raw)))
      throw Error('Check ' + opt.label + '.');
    if (['step', 'group', 'warn', 'minutes'].includes(opt.key)) {
      const min = opt.key === 'warn' || opt.key === 'minutes' ? 0 : 1;
      const max =
        opt.key === 'group' ? 60 : opt.key === 'step' ? 100 : opt.key === 'warn' ? 3600 : 180;
      if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max)
        throw Error(opt.label + ' must be between ' + min + ' and ' + max + '.');
    }
    entries[opt.key] = raw;
  }
  return entries;
}
export function optionValue(
  kind: string,
  settings: Record<string, string> | undefined,
  key: string
) {
  return settings?.[key] ?? studioOptions[kind]?.find((o) => o.key === key)?.initial ?? '';
}
