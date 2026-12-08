import {useState, type FormEvent} from 'react';
import {readFlashcard,sampleFlashcard,flashcardTextLimit} from '../../lib/slideStudio';
import {makeFlashcard} from '../../lib/deck';
import {downloadStudioFile} from '../../lib/slideStudioXml';
import {insertFlashcard} from './office';
import CardSources from './CardSources';
import styles from './Studio.module.css';
export default function Flashcard({office}:{office:boolean}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [cards, setCards] = useState([sampleFlashcard]);
  const [selected, setSelected] = useState(0);
  const card = cards[selected];
  function setCard(next: typeof sampleFlashcard) {
    setCards((previous) => previous.map((entry, i) => (i === selected ? next : entry)));
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    if (!readFlashcard(card) || busy) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const insert = office && submitter?.getAttribute('value') !== 'download';
    setBusy(true);
    setStatus('');
    try {
      const file = await makeFlashcard(card);
      if (insert) {
        await insertFlashcard(file);
        setStatus('Prompt and answer inserted at the start of your presentation.');
      } else {
        downloadStudioFile(file, 'qslides-flashcard.pptx');
        setStatus('Download started. Open your flashcard in PowerPoint.');
      }
    } catch {
      setStatus(
        insert
          ? 'PowerPoint could not confirm insertion. Check your slides or download a PowerPoint copy.'
          : 'Download failed. Check your connection and try again.'
      );
    } finally { setBusy(false); }
  }
  return (
            <form onSubmit={create}>
              <h1>Editable flashcard</h1>

              <p>
                Create two slides, one for the question and one for the answer. You can edit both
                directly in PowerPoint.
              </p>
              {cards.length > 1 && (
                <label>
                  Current card
                  <select
                    value={selected}
                    onChange={(e) => {
                      setSelected(Number(e.target.value));
                    }}
                  >
                    {cards.map((entry, i) => (
                      <option key={i} value={i}>
                        {i + 1}. {entry.prompt.slice(0, 45)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {(['prompt', 'answer'] as const).map((key) => (
                <div key={key} className={styles.field}>
                  <label htmlFor={key}>{key === 'prompt' ? 'Question' : 'Answer'}</label>
                  <textarea
                    id={key}
                    required
                    maxLength={flashcardTextLimit}
                    rows={3}
                    value={card[key]}
                    onChange={(e) => setCard({ ...card, [key]: e.target.value })}
                  />
                </div>
              ))}
              <button className={styles.primary} disabled={busy || !readFlashcard(card)}>
                {busy
                  ? 'Preparing slides…'
                  : office
                  ? 'Insert two slides'
                  : 'Download editable slides'}
              </button>
              {office && (
                <button type="submit" value="download" disabled={busy || !readFlashcard(card)}>
                  Download a PowerPoint copy
                </button>
              )}
              <details className={styles.sources}>
                <summary>Import, export or ask AI</summary>
                <CardSources
                  
                  cards={cards}
                  onImport={(imported, append) => {
                    setCards(append ? [...cards, ...imported] : imported);
                    setSelected(append ? cards.length : 0);
                  }}
                />
              </details>
</form>);
}
