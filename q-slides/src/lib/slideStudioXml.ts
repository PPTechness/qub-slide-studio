import { flashcardTextLimit, readFlashcard, sampleFlashcard } from './slideStudio';

export type Flashcard = typeof sampleFlashcard;
export const maxCards = 40;
export const maxXmlSize = 128 * 1024;

export function writeFlashcardXml(cards: Flashcard[]) {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<flashcards version="1">',
    ...cards.map(
      (c) =>
        '  <card>\n    <prompt>' +
        escape(c.prompt) +
        '</prompt>\n    <answer>' +
        escape(c.answer) +
        '</answer>\n  </card>'
    ),
    '</flashcards>',
  ].join('\n');
}

export const activityTopicGuidance =
  'Use my topic and audience to draft typical examples. If I provide notes, base the activity on those notes. With a topic alone, proceed using general knowledge and omit uncertain details.';

export const aiFlashcardPrompt = [
  activityTopicGuidance,
  'Create flashcards on my topic. Ask about one idea per card and give a short answer.',
  'Return only well-formed XML, following the example structure below. Replace the example content. You may repeat the card element up to ' +
    maxCards +
    ' times.',
  'Each prompt and answer must contain plain text of 1 to ' +
    flashcardTextLimit +
    ' characters. Escape &, < and > in text. Do not include links, markup or a DTD.',
  writeFlashcardXml([sampleFlashcard]),
].join('\n\n');

export function parseFlashcardXml(input: string): Flashcard[] {
  if (input.length > maxXmlSize) throw new Error('Choose an XML file smaller than 128 KB.');
  const xml = input.trim().replace(/^```(?:xml)?\s*\n([\s\S]*?)\n```$/i, '$1');
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error('Use plain flashcard XML without a DTD or entity declarations.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  if (
    root.tagName !== 'flashcards' ||
    root.getAttribute('version') !== '1' ||
    doc.querySelector('parsererror')
  )
    throw new Error(
      'Use a Q Slides flashcard XML template (version 1). Check the opening and closing tags.'
    );
  const items = Array.from(root.children);
  if (!items.length || items.length > maxCards)
    throw new Error('Include 1 to ' + maxCards + ' cards.');
  return items.map((item, i) => {
    const fields = Array.from(item.children);
    const prompt = fields.find((field) => field.tagName === 'prompt');
    const answer = fields.find((field) => field.tagName === 'answer');
    const card = readFlashcard({ prompt: prompt?.textContent, answer: answer?.textContent });
    if (
      item.tagName !== 'card' ||
      fields.length !== 2 ||
      !card ||
      fields.some((field) => field.children.length)
    )
      throw new Error(
        'Card ' +
          (i + 1) +
          ' needs one plain-text prompt and answer, each up to ' +
          flashcardTextLimit +
          ' characters.'
      );
    return card;
  });
}

export function downloadStudioFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
