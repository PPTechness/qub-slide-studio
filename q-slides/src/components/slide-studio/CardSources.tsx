import { useRef, useState } from 'react';
import {
  aiFlashcardPrompt,
  downloadStudioFile,
  maxCards,
  maxXmlSize,
  parseFlashcardXml,
  writeFlashcardXml,
  type Flashcard,
} from '../../lib/slideStudioXml';
import { readFlashcard, sampleFlashcard } from '../../lib/slideStudio';
import styles from './Studio.module.css';
import PromptBriefFields, { briefText, emptyBrief } from './PromptBriefFields';

export default function CardSources({
  cards,
  onImport,
}: {
  cards: Flashcard[];
  onImport(cards: Flashcard[], append: boolean): void;
}) {
  const [mode, setMode] = useState<'Content' | 'Load a file'>('Content');
  const [brief, setBrief] = useState(emptyBrief);
  const promptText = [briefText(brief), aiFlashcardPrompt].filter(Boolean).join('\n\n');
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<Flashcard[]>([]);
  const prompt = useRef<HTMLTextAreaElement>(null);
  const revision = useRef(0);
  function previewXml(xml: string) {
    try {
      const parsed = parseFlashcardXml(xml);
      setPreview(parsed);
      setMessage('');
    } catch (error) {
      setPreview([]);
      setMessage(error instanceof Error ? error.message : 'Could not read this XML.');
    }
  }
  function save(rows: Flashcard[]) {
    downloadStudioFile(
      new Blob([writeFlashcardXml(rows)], { type: 'application/xml' }),
      'qslides-flashcards.xml'
    );
  }
  return (
    <section className={styles.sources} aria-label="Flashcard content">
      <h3>Your content</h3>
      <div className={styles.actions}>
        {(['Content', 'Load a file'] as const).map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={mode === option}
            onClick={() => {
              revision.current++;
              setMode(option);
              setPreview([]);
              setMessage('');
            }}
          >
            {option}
          </button>
        ))}
      </div>
      {mode === 'Content' && (
        <>
          <h4>1. Create a prompt</h4>
          <PromptBriefFields value={brief} onChange={setBrief} />
          <details>
            <summary>View prompt</summary>
            <textarea
              aria-label="AI prompt"
              ref={prompt}
              readOnly
              rows={6}
              value={promptText}
            />
          </details>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(promptText);
                setMessage('Prompt copied.');
              } catch {
                const field = prompt.current;
                if (field) {
                  field.closest('details')!.open = true;
                  field.focus();
                  field.select();
                }
                setMessage('Select Copy from the text menu to copy the highlighted prompt.');
              }
            }}
          >
            Copy prompt
          </button>
        </>
      )}
      {mode === 'Content' && (
        <>
          <h4>2. Add your content</h4>
          <p>Paste the XML response or your own flashcard XML below.</p>
          <label htmlFor="studio-xml">Paste flashcard XML</label>
          <textarea
            id="studio-xml"
            rows={5}
            maxLength={maxXmlSize}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setPreview([]);
              setMessage('');
            }}
          />
          <button type="button" disabled={!raw.trim()} onClick={() => previewXml(raw)}>
            Preview import
          </button>
        </>
      )}
      {mode === 'Load a file' && (
        <>
          <button type="button" onClick={() => save([sampleFlashcard])}>
            Download XML template
          </button>
          <label htmlFor="studio-file">Choose a flashcard XML file</label>
          <input
            id="studio-file"
            type="file"
            accept=".xml,application/xml,text/xml"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              const current = ++revision.current;
              setPreview([]);
              setMessage('');
              if (!file) return;
              if (file.size > maxXmlSize) {
                setMessage('Choose an XML file smaller than 128 KB.');
                return;
              }
              try {
                const xml = await file.text();
                if (current === revision.current) previewXml(xml);
              } catch {
                if (current === revision.current)
                  setMessage('This file could not be read. Choose it again or paste the XML.');
              }
            }}
          />
        </>
      )}
      {preview.length > 0 && (
        <div className={styles.importPreview}>
          <strong>Import preview ({preview.length})</strong>
          <ol>
            {preview.map((card, i) => (
              <li key={i}>
                <strong>{card.prompt}</strong>
                <br />
                {card.answer}
              </li>
            ))}
          </ol>
          <div className={styles.actions}>
            {[true, false].map((append) => (
              <button
                type="button"
                key={String(append)}
                disabled={append && cards.length + preview.length > maxCards}
                onClick={() => {
                  onImport(preview, append);
                  setPreview([]);
                  setRaw('');
                  setMessage(append ? 'Cards added.' : 'Card list replaced.');
                }}
              >
                {append ? 'Add to list' : 'Replace list'}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" disabled={!cards.every(readFlashcard)} onClick={() => save(cards)}>
        Save list as XML
      </button>
      <p role="status">{message}</p>
    </section>
  );
}
