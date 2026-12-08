import styles from './Studio.module.css';

export const emptyBrief = { topic: '', audience: '', focus: '' };
type Brief = typeof emptyBrief;

export function briefText(brief: Brief) {
  return [
    brief.topic.trim() && 'Topic: ' + brief.topic.trim(),
    brief.audience.trim() && 'Audience or level: ' + brief.audience.trim(),
    brief.focus.trim() && 'Focus: ' + brief.focus.trim(),
  ].filter(Boolean).join('\n');
}

export default function PromptBriefFields({
  value,
  onChange,
}: {
  value: Brief;
  onChange(value: Brief): void;
}) {
  function field(key: keyof Brief, label: string, placeholder: string) {
    return (
      <label>
        {label}
        <input
          value={value[key]}
          placeholder={placeholder}
          onChange={(event) => onChange({ ...value, [key]: event.target.value })}
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
        />
      </label>
    );
  }
  return (
    <>
      <p>A topic is enough. Add any source notes in your AI tool.</p>
      {field('topic', 'Topic', 'e.g. Reading a map')}
      <details className={styles.promptDetails}>
        <summary>Tailor the prompt</summary>
        {field('audience', 'Audience or level', 'e.g. New team members')}
        {field('focus', 'What to focus on', 'e.g. Compare two examples')}
      </details>
    </>
  );
}
