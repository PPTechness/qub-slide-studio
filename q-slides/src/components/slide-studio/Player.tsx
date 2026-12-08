import {useState,useEffect} from 'react';
import {
  defaultActivity,
  playerSetting,
  readStudioActivity,
  type StudioActivity,
} from '../../lib/studioPlayer';
import ActivityPlayer from './ActivityPlayer';
import ActivityLibrary from './ActivityLibrary';
import styles from './Studio.module.css';


type PlayerDocument = {
  settings: {
    get(key: string): unknown;
    set(key: string, value: unknown): void;
    saveAsync(callback: (result: { status: string }) => void): void;
  };
  getActiveViewAsync?: (cb: (result: { value?: string }) => void) => void;
  addHandlerAsync?: (event: string, callback: () => void) => void;
  removeHandlerAsync?: (event: string, opts: { handler: () => void }) => void;
};
function getPlayerOffice() {
  return (
    window as Window & {
      Office?: {
        onReady(): Promise<unknown>;
        context: { document?: PlayerDocument; platform?: string };
        EventType?: { ActiveViewChanged?: string };
      };
    }
  ).Office;
}
function inEditView(doc: PlayerDocument) {
  return new Promise<boolean>((resolve) => {
    if (!doc.getActiveViewAsync) resolve(false);
    else doc.getActiveViewAsync((r) => resolve(r.value === 'edit'));
  });
}

export default function StudioPlayerPage() {
  const [activity, setActivity] = useState<StudioActivity | null>(null),
    [status, setStatus] = useState('Opening activity…');
  const [doc, setDoc] = useState<PlayerDocument | null>(null),
    [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!location.hash.startsWith('#activity=')) return;
    try {
      if (location.hash.length > 210000) throw Error();
      setActivity(readStudioActivity(JSON.parse(decodeURIComponent(location.hash.slice(10)))));
    } catch {
      setStatus('The activity link is incomplete or unsupported.');
    }
  }, []);
  useEffect(() => {
    if (!doc) return;
    let active = true;
    const check = () => {
      void inEditView(doc).then((edit) => {
        if (active) setEditing(edit);
      });
    };
    const event = getPlayerOffice()?.EventType?.ActiveViewChanged;
    check();
    if (event) doc.addHandlerAsync?.(event, check);
    return () => {
      active = false;
      if (event) doc.removeHandlerAsync?.(event, { handler: check });
    };
  }, [doc]);
  useEffect(() => { void readSettings(); }, []);
  async function readSettings() {
    if (location.hash.startsWith('#activity=')) return;
    try {
      const office = getPlayerOffice();
      await office?.onReady();
      const document = office?.context.document;
      if (!document) throw Error();
      const raw = document.settings.get(playerSetting);
      if (
        !raw &&
        (typeof document.settings.get('qSlides.html.v1') === 'string' ||
          typeof document.settings.get('slideWebViewer.url.v1') === 'string')
      ) {
        location.replace('viewer/viewer.html');
        return;
      }
      if (!raw) {
        setStatus(
          'Use Q Slides on the Home ribbon to create an activity, or try a sample flashcard here.'
        );
        return;
      }
      setActivity(readStudioActivity(typeof raw === 'string' ? JSON.parse(raw) : raw));
      setDoc(document);
    } catch {
      setStatus('Open a slide created in Studio or a shared activity link.');
    }
  }
  async function apply(next: StudioActivity) {
    if (!doc || !(await inEditView(doc))) throw Error('Switch to the editing view first.');
    next = readStudioActivity(next);
    const prior = doc.settings.get(playerSetting);
    doc.settings.set(playerSetting, next);
    try {
      await new Promise<void>((resolve, reject) =>
        doc.settings.saveAsync((result) =>
          result.status === 'succeeded' ? resolve() : reject(new Error())
        )
      );
    } catch (error) {
      doc.settings.set(playerSetting, prior);
      throw error;
    }
    setActivity(next);
  }
  return (
    <main className={styles.studio}>
      {activity ? (
        <ActivityPlayer key={JSON.stringify(activity)} activity={activity} />
      ) : (
        <section>
          <p role="status">{status}</p>
          {status.startsWith('Use Q Slides') && (
            <button type="button" onClick={() => setActivity(defaultActivity('flashcards'))}>
              Try a sample flashcard
            </button>
          )}
        </section>
      )}
      {activity && editing && (
        <ActivityLibrary office={false} initial={activity} onApply={apply} />
      )}
    </main>
  );
}
