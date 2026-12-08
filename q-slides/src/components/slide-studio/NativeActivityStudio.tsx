import { makeActivityDeck } from '../../lib/deck';
import NativeSlidePreview from './NativeSlidePreview';
import { useState } from 'react';
import { activitySlides, nativeActivities, type NativeTool } from '../../lib/slideStudioActivities';
import { downloadStudioFile } from '../../lib/slideStudioXml';
import { insertFlashcard } from './office';
import styles from './Studio.module.css';

export default function NativeActivityStudio({
  office,
}: {
  office: boolean;
}) {
  const [tool, setTool] = useState<NativeTool>('quiz');
  const [drafts, setDrafts] = useState<Partial<Record<NativeTool, string>>>({});
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const definition = nativeActivities[tool],
    content = drafts[tool] ?? definition.example;
  let validation = '',
    slides;
  try {
    slides = activitySlides(tool, content);
  } catch (error) {
    validation = error instanceof Error ? error.message : 'Check the activity.';
  }
  const current = slides?.[index];
  async function create(insert: boolean) {
    setBusy(true);
    setStatus('');
    try {
      const file = new Blob([await makeActivityDeck(activitySlides(tool, content))], {type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
      if (insert) await insertFlashcard(file);
      else downloadStudioFile(file, 'qslides-' + tool + '.pptx');
      setStatus(insert ? 'Slides inserted.' : 'PowerPoint download started.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Try downloading a PowerPoint copy.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.sources}>
      <p>Choose a layout and edit the text before creating your slides.</p>
      <label>
        Activity
        <select
          value={tool}
          onChange={(e) => {
            setTool(e.target.value as NativeTool);
            setIndex(0);
            setStatus('');
          }}
        >
          {Object.entries(nativeActivities).map(([id, t]) => (
            <option key={id} value={id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Activity content
        <textarea
          value={content}
          rows={5}
          maxLength={12000}
          aria-describedby="activity-format"
          onChange={(e) => {
            setDrafts({ ...drafts, [tool]: e.target.value });
            setIndex(0);
            setStatus('');
          }}
        />
      </label>
      <p id="activity-format">One row per item. {definition.format}.</p>
      {validation && <p role="status">{validation}</p>}
      {current && slides && (
        <NativeSlidePreview slides={slides} index={index} setIndex={setIndex} />
      )}
      <div className={styles.actions}>
        {office && (
          <button type="button" disabled={!slides || busy} onClick={() => void create(true)}>
            Insert activity
          </button>
        )}
        <button type="button" disabled={!slides || busy} onClick={() => void create(false)}>
          Download activity slides
        </button>
      </div>
      <p role="status">{status}</p>
    </div>
  );
}
