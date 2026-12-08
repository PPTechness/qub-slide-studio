import { makePlayerDeck } from '../../lib/deck';
import { useId, useRef, useState } from 'react';
import {
  defaultActivity,
  playerTools,
  readStudioActivity,
  themes,
  type PlayerTool,
  type StudioActivity,
} from '../../lib/studioPlayer';
import { activityTopicGuidance, downloadStudioFile } from '../../lib/slideStudioXml';
import { insertFlashcard, selectedActivity } from './office';
import ActivityPlayer, { JoinCode } from './ActivityPlayer';
import styles from './Studio.module.css';
import PromptBriefFields, { briefText, emptyBrief } from './PromptBriefFields';

import { studioOptions, optionValue } from '../../lib/studioOptions';
import { templateXml, importTemplate } from '../../lib/studioTemplate';
export default function ActivityLibrary({
  office,
  initial,
  onApply,
}: {
  office: boolean;
  initial?: StudioActivity;
  onApply?: (activity: StudioActivity) => Promise<void>;
}) {
  const [tool, setTool] = useState<PlayerTool>(initial?.kind ?? 'quiz'),
    [drafts, setDrafts] = useState<Partial<Record<PlayerTool, StudioActivity>>>(
      initial ? { [initial.kind]: initial } : {}
    );
  const [preview, setPreview] = useState<StudioActivity | null>(null),
    [revision, setRevision] = useState(0),
    [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false),
    [shared, setShared] = useState(false);
  const [xml, setXml] = useState(''),
    [prompt, setPrompt] = useState('');
  const [brief, setBrief] = useState(emptyBrief);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const formatId = useId();
  const draft = drafts[tool] ?? defaultActivity(tool);
  function edit(value: StudioActivity) {
    setDrafts((prev) => ({ ...prev, [value.kind]: value }));
    setPreview(null);
    setShared(false);
    setPrompt('');
    setStatus('');
  }
  function load(raw: string) {
    try {
      const imported = importTemplate(raw);
      edit(imported);
      setTool(imported.kind);
      setXml('');
      setStatus(
        raw.includes('<studio-activity')
          ? 'Legacy content loaded. Review settings and media before presenting.'
          : 'Template loaded. Review the content before presenting.'
      );
    } catch {
      setStatus('Invalid activity template. Your draft is still available.');
    }
  }
  function validate() {
    try {
      return readStudioActivity(draft);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Review the activity.');
      return null;
    }
  }
  async function create(insert: boolean) {
    const activity = validate();
    if (!activity) return;
    setBusy(true);
    setStatus('');
    try {
      const file = await makePlayerDeck(activity);
      if (insert) await insertFlashcard(file);
      else downloadStudioFile(file, 'qslides-' + tool + '.pptx');
      setStatus(insert ? 'Interactive slide inserted.' : 'PowerPoint download started.');
    } catch {
      setStatus('Could not create the slide. Check the activity and try again.');
    } finally {
      setBusy(false);
    }
  }
  const editor = (
    <div className={styles.templateEditor}>
      <label>
        Choose a tool
        <select
          value={tool}
          onChange={(e) => {
            setTool(e.target.value as PlayerTool);
            setPreview(null);
            setShared(false);
            setPrompt('');
            setXml('');
            setStatus('');
          }}
        >
          {Object.entries(playerTools)
            .filter(([id]) => id !== 'mouse' && id !== 'theatre')
            .map(([id, t]) => (
              <option key={id} value={id}>
                {t[0]}
              </option>
            ))}
          <optgroup label="3D model examples">
            <option value="mouse">{playerTools.mouse[0]}</option>
            <option value="theatre">{playerTools.theatre[0]}</option>
          </optgroup>
        </select>
      </label>
      {!onApply && (tool === 'mouse' || tool === 'theatre') && (
        <p>
          {tool === 'mouse'
            ? 'This atlas is hosted by its creator. '
            : 'The full HTML model lets you stage moves and compare sightlines. '}
          <a href={'index.html?example=' + tool}>
            {tool === 'mouse' ? 'Open as a website activity' : 'Open the full theatre model'}
          </a>
        </p>
      )}
      <label>
        Title on the slide
        <input
          value={draft.title}
          maxLength={120}
          onChange={(e) => edit({ ...draft, title: e.target.value })}
        />
      </label>
      <label>
        Your content
        <textarea
          value={draft.content}
          rows={4}
          aria-describedby={formatId}
          maxLength={16000}
          onChange={(e) => edit({ ...draft, content: e.target.value })}
        />
      </label>
      <p id={formatId} className={styles.formatHint}>
        {playerTools[tool][1]}
      </p>
      {tool === 'file' && (
        <label>
          Load a document
          <input
            type="file"
            accept=".html,.htm,.xml"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 100000) {
                setStatus('Choose a template under 100 KB or a teaching document under 16 KB.');
                return;
              }
              try {
                const content = await file.text();
                if (
                  /\.xml$/i.test(file.name) &&
                  /<(qslides-activity|studio-activity)\b/.test(content)
                ) {
                  load(content);
                } else if (file.size <= 16000) {
                  edit({ ...draft, content });
                } else {
                  setStatus('Choose a teaching document under 16 KB.');
                }
              } catch {
                setStatus('Could not read the file.');
              }
            }}
          />
        </label>
      )}
      <details className={styles.templateOptions}>
        <summary>Appearance and playback</summary>
        <div>
          <label>
            Colour theme
            <select
              value={draft.theme}
              onChange={(e) => edit({ ...draft, theme: e.target.value as StudioActivity['theme'] })}
            >
              {Object.keys(themes).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {studioOptions[tool]?.length > 0 && (
            <>
              {studioOptions[tool].map((opt) => {
                const update = (value: string) =>
                  edit({ ...draft, settings: { ...draft.settings, [opt.key]: value } });
                const value = optionValue(tool, draft.settings, opt.key);
                if (opt.toggle)
                  return (
                    <label className={styles.checkRow} key={opt.key}>
                      <input
                        type="checkbox"
                        checked={value === 'On'}
                        onChange={(e) => update(e.target.checked ? 'On' : 'Off')}
                      />
                      {opt.label}
                    </label>
                  );
                return (
                  <label key={opt.key}>
                    {opt.label}
                    {opt.values ? (
                      <select value={value} onChange={(e) => update(e.target.value)}>
                        {opt.values.map((choice) => (
                          <option key={choice}>{choice}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={value}
                        maxLength={500}
                        onChange={(e) => update(e.target.value)}
                      />
                    )}
                  </label>
                );
              })}
            </>
          )}
          {['flashcards', 'quiz', 'bingo', 'picker'].includes(tool) && (
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={draft.shuffle}
                onChange={(e) => edit({ ...draft, shuffle: e.target.checked })}
              />{' '}
              Shuffle items
            </label>
          )}
          {tool === 'flashcards' && (
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={draft.answerFirst}
                onChange={(e) => edit({ ...draft, answerFirst: e.target.checked })}
              />{' '}
              Show definition first
            </label>
          )}
        </div>
      </details>
      <details className={styles.templateOptions}>
        <summary>Ask AI or load an XML template</summary>
        <div>
          <PromptBriefFields value={brief} onChange={setBrief} />
          <button
            type="button"
            onClick={async () => {
              const p =
                [briefText(brief), activityTopicGuidance].filter(Boolean).join('\n\n') +
                ' Create a ' +
                playerTools[tool][0] +
                ' activity. Follow this exact version 1 XML structure with JSON text inside. The content uses one row per item in this format: ' +
                playerTools[tool][1] +
                '. Return XML only. Escape XML text correctly.\n' +
                templateXml(defaultActivity(tool));
              setPrompt(p);
              try {
                await navigator.clipboard.writeText(p);
                setStatus('Prompt copied.');
              } catch {
                setStatus('Select and copy the prompt below.');
              }
            }}
          >
            Copy AI prompt
          </button>
          {prompt && (
            <textarea
              ref={promptRef}
              readOnly
              aria-label="Prompt for any AI tool"
              value={prompt}
              onFocus={(e) => e.target.select()}
            />
          )}
          <label>
            Paste activity XML
            <textarea value={xml} maxLength={100000} onChange={(e) => setXml(e.target.value)} />
          </label>
          <button type="button" disabled={!xml.trim()} onClick={() => load(xml)}>
            Load template
          </button>
          <label>
            Choose activity XML
            <input
              type="file"
              accept=".xml"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file && file.size <= 100000) {
                  try {
                    load(await file.text());
                  } catch {
                    setStatus('Could not read the template.');
                  }
                } else setStatus('Choose an XML template under 100 KB.');
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const a = validate();
              if (a)
                downloadStudioFile(
                  new Blob([templateXml(a)], { type: 'application/xml' }),
                  'qslides-' + tool + '.xml'
                );
            }}
          >
            Save activity XML
          </button>
        </div>
      </details>
      <button
        type="button"
        onClick={() => {
          const activity = validate();
          if (activity) {
            setPreview(activity);
            setRevision(revision + 1);
            setStatus('');
          }
        }}
      >
        Preview activity
      </button>
      {preview && <ActivityPlayer key={revision} activity={preview} />}
      {onApply && (
        <button
          className={styles.templatePrimary}
          type="button"
          disabled={busy}
          onClick={async () => {
            const a = validate();
            if (!a) return;
            setBusy(true);
            try {
              await onApply(a);
              setStatus('Activity updated. Save the presentation to keep the change.');
            } catch {
              setStatus(
                'PowerPoint could not save the update. Save your XML or download a new slide.'
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          Update this slide
        </button>
      )}
      {!onApply && (
        <button
          className={styles.templatePrimary}
          type="button"
          disabled={busy}
          onClick={() => void create(office)}
        >
          {office ? 'Insert interactive slide' : 'Download interactive slide'}
        </button>
      )}
      <p className={styles.formatHint}>
        To present this slide, open it in PowerPoint with Q Slides Player installed.
      </p>
      <details className={styles.templateOptions}>
        <summary>Sharing and other actions</summary>
        <div>
          {office && onApply && (
            <button type="button" disabled={busy} onClick={() => void create(true)}>
              Insert interactive slide
            </button>
          )}
          {(office || onApply) && (
            <button type="button" disabled={busy} onClick={() => void create(false)}>
              Download interactive slide
            </button>
          )}
          {office && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const a = await selectedActivity();
                  edit(a);
                  setTool(a.kind);
                  setStatus('Activity loaded. Insert your changes as a new slide.');
                } catch (error) {
                  setStatus(
                    error instanceof Error ? error.message : 'Could not read the selected slide.'
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Edit a copy of the selected activity
            </button>
          )}
          <button
            type="button"
            aria-expanded={shared}
            onClick={() => {
              if (validate()) setShared(!shared);
            }}
          >
            Audience activity link and QR
          </button>
          {shared &&
            (['localhost', '127.0.0.1'].includes(location.hostname) ? (
              <p>Audience devices need a reachable HTTPS host. This build runs on this Mac only.</p>
            ) : (
              <>
                <p>
                  The link contains the full activity, including answers. Share only material
                  intended for your audience.
                </p>
                <JoinCode
                  url={
                    new URL('player.html', location.href).href + '#activity=' +
                    encodeURIComponent(JSON.stringify(draft))
                  }
                />
              </>
            ))}
        </div>
      </details>
      <p role="status">{status}</p>
    </div>
  );
  return onApply ? (
    <details className={styles.sources}>
      <summary>Edit this activity</summary>
      {editor}
    </details>
  ) : (
    editor
  );
}
