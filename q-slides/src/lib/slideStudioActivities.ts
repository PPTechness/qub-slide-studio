// Each line describes one editable item in the authoring pane.
export const nativeActivities = {
  quiz: {
    name: 'Quiz',
    format: 'Question | correct choice | other choice | feedback',
    example:
      'Which value is the median of 2, 4 and 9? | 4 | 5 | In an ordered list of three values, the median is the middle value.',
  },
  detective: {
    name: 'Source detective',
    format: 'Source extract | question | comparison answer',
    example:
      'In this invented survey, 8 of 10 respondents walked to class. | What can we conclude about these respondents? | Most respondents walked. We need evidence about sampling before generalising.',
  },
  flipbook: {
    name: 'Flipbook',
    format: 'Page title | page text',
    example:
      'Plan | Choose one idea to practise.\nRecall | Close your notes and explain the idea.\nReview | Check your explanation against the source.',
  },
  flow: {
    name: 'Session flow',
    format: 'Stage | seconds (1 to 3600) | instruction',
    example:
      'Think | 30 | Write one question about the example.\nPair | 60 | Compare your questions with a partner.\nShare | 30 | Share a question with the group.',
  },
  branded: {
    name: 'Branded slide',
    format: 'Heading | message',
    example: 'Welcome | What would you like to learn today?',
  },
  comparison: {
    name: 'Branded comparison',
    format: 'Slide heading | left heading | left text | right heading | right text',
    example:
      'Two ways to practise | Recall | Explain an idea from memory. | Review | Compare your explanation with the source.',
  },
  table: {
    name: 'Branded table',
    format: 'Two cells per row. The first row contains the column headings',
    example:
      'Stage | Task\nRecall | Explain the idea from memory.\nReview | Check it against the source.',
  },
  web: {
    name: 'Website or video link',
    format: 'Link label | HTTPS address',
    example: 'Visit the Q Slides website | https://www.qub.ac.uk',
  },
} as const;
export type NativeTool = keyof typeof nativeActivities;
export type ActivitySlide = {
  label: string;
  text: string;
  links?: { label: string; target: number | string }[];
  seconds?: number;
  cells?: string[][];
};
export function activitySlides(kind: unknown, input: unknown): ActivitySlide[] {
  if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(nativeActivities, kind))
    throw Error('Choose an activity.');
  if (
    typeof input !== 'string' ||
    input.length > 12000 ||
    /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(input)
  )
    throw Error('Use plain text up to 12,000 characters.');
  const lines = input.trim().split(/\r?\n/);
  if (lines.length > 30) throw Error('Use up to 30 rows.');
  const slides: ActivitySlide[] = [];
  for (const [i, line] of lines.entries()) {
    const fields = line.split('|').map((x) => x.trim());
    const count =
      kind === 'comparison'
        ? 5
        : kind === 'quiz'
        ? 4
        : kind === 'flow' || kind === 'detective'
        ? 3
        : 2;
    if (fields.length !== count || fields.some((x) => !x || x.length > 400))
      throw Error(
        'Row ' + (i + 1) + ' needs ' + count + ' fields of up to 400 characters separated by |.'
      );
    const [a, b, c, d] = fields;
    const start = slides.length;
    switch (kind) {
      case 'quiz': {
        if (b.toLowerCase() === c.toLowerCase()) throw Error('Give each choice different text.');
        const choices = [
          { label: b, target: start + 2 },
          { label: c, target: start + 1 },
        ];
        slides.push(
          { label: 'Question ' + (i + 1), text: a, links: i % 2 ? choices : choices.reverse() },
          {
            label: 'Try again',
            text: 'Revisit the question and choose another answer.',
            links: [{ label: 'Try again', target: start }],
          },
          {
            label: 'Correct',
            text: d,
            links: i + 1 < lines.length ? [{ label: 'Next question', target: start + 3 }] : [],
          }
        );
        break;
      }
      case 'detective':
        slides.push(
          {
            label: 'Source ' + (i + 1),
            text: a,
            links: [{ label: 'Consider the question', target: start + 1 }],
          },
          {
            label: 'Your reasoning',
            text: b,
            links: [{ label: 'Compare your answer', target: start + 2 }],
          },
          { label: 'Comparison answer', text: c }
        );
        break;
      case 'flow': {
        if (!/^\d+$/.test(b) || Number(b) < 1 || Number(b) > 3600)
          throw Error('Row ' + (i + 1) + ' needs a duration from 1 to 3600 seconds.');
        slides.push({ label: a, text: c, seconds: Number(b) });
        break;
      }
      case 'comparison':
        slides.push({
          label: a,
          text: '',
          cells: [
            [b, d],
            [c, fields[4]],
          ],
        });
        break;
      case 'table': {
        if (lines.length < 2 || lines.length > 7)
          throw Error('Use a header and one to six table rows.');
        if (i === 0) slides.push({ label: 'Comparison table', text: '', cells: [] });
        slides[0].cells!.push(fields);
        break;
      }
      case 'web': {
        let url: URL;
        try {
          url = new URL(b);
        } catch {
          throw Error('Enter a full HTTPS address.');
        }
        if (url.protocol !== 'https:' || url.username || url.password)
          throw Error('Use an HTTPS address without credentials.');
        slides.push({
          label: 'Website or video',
          text: a,
          links: [{ label: 'Open link', target: url.href }],
        });
        break;
      }
      default:
        slides.push({ label: a, text: b });
        break;
    }
  }
  return slides;
}
