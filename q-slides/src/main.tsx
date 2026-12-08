import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import ActivityLibrary from './components/slide-studio/ActivityLibrary';
import ActivityPlayer from './components/slide-studio/ActivityPlayer';
import NativeActivityStudio from './components/slide-studio/NativeActivityStudio';
import NativeSlidePreview from './components/slide-studio/NativeSlidePreview';
import Flashcard from './components/slide-studio/Flashcard';
import Player from './components/slide-studio/Player';
import {getStudioHost} from './components/slide-studio/office';
import {defaultActivity} from './lib/studioPlayer';
import {activitySlides,nativeActivities} from './lib/slideStudioActivities';
import styles from './components/slide-studio/Studio.module.css';

function Tools() {
  const [office, setOffice] = useState(false);
  const [page, setPage] = useState(0);
  useEffect(() => {getStudioHost().then(host => setOffice(host.canInsert)).catch(() => setOffice(false));}, []);
  const query = new URLSearchParams(location.search);
  if (query.get('sample') === 'template') return <ActivityPlayer activity={defaultActivity('sort')} />;
  if (query.get('sample') === 'layouts') {
    const slides = activitySlides('flipbook',nativeActivities.flipbook.example);
    return <NativeSlidePreview slides={slides} index={page} setIndex={setPage} />;
  }
  const view = query.get('view');
  return <div className={styles.studio}><a href="index.html">All tools</a>
    {view === 'flashcards' ? <Flashcard office={office}/> : view === 'layouts'
      ? <section><h1>Editable activity layouts</h1><NativeActivityStudio office={office}/></section>
      : <section><h1>Activity templates</h1><ActivityLibrary office={office}/></section>}
  </div>;
}
createRoot(document.getElementById('app')!).render(location.pathname.endsWith('/player.html') ? <Player/> : <Tools/>);
