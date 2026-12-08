export const sampleFlashcard = {
  prompt: 'What makes a question useful for active recall?',
  answer: 'It asks you to retrieve one clear idea from memory before you check the answer.',
};
export const flashcardTextLimit = 240;

export function readFlashcard(input: unknown): typeof sampleFlashcard | null {
  if (!input || typeof input !== 'object') return null;
  const clean = (value: unknown) => {
    if (typeof value !== 'string' || value.length > flashcardTextLimit) return '';
    const text = value.trim().replace(/\s+/gu, ' ');
    return Array.from(text).every((char) => {
      const code = char.codePointAt(0)!;
      return code >= 32 && (code < 0xd800 || code > 0xdfff) && code !== 0xfffe && code !== 0xffff;
    })
      ? text
      : '';
  };
  const prompt = clean('prompt' in input && input.prompt);
  const answer = clean('answer' in input && input.answer);
  return prompt && answer ? { prompt, answer } : null;
}
