import { useState, useEffect, useCallback } from 'react';
import { loadShows } from './utils/loadShows';
import { CURRENT_EVENT_SLUG, EVENTS } from './data/events';
import useAudioPlayer from './hooks/useAudioPlayer';
import ShowSelector from './components/ShowSelector';
import Player from './components/Player';
import Transport from './components/Transport';

// Hash shapes:
//   #/show/<filename>                        → current event, player
//   #/archive/<slug>                         → archive event, selector
//   #/archive/<slug>/show/<filename>         → archive event, player
//   (empty)                                  → current event, selector
function parseHash() {
  const hash = window.location.hash;
  const arch = hash.match(/^#\/archive\/([^/]+)(?:\/show\/(.+))?$/);
  if (arch) {
    const slug = arch[1];
    return {
      eventSlug: EVENTS[slug] ? slug : CURRENT_EVENT_SLUG,
      showFilename: arch[2] ? decodeURIComponent(arch[2]) : null,
    };
  }
  const show = hash.match(/^#\/show\/(.+)$/);
  return {
    eventSlug: CURRENT_EVENT_SLUG,
    showFilename: show ? decodeURIComponent(show[1]) : null,
  };
}

function hashFor(eventSlug, showFilename) {
  const isCurrent = eventSlug === CURRENT_EVENT_SLUG;
  if (isCurrent) {
    return showFilename ? '#/show/' + encodeURIComponent(showFilename) : '';
  }
  const base = '#/archive/' + eventSlug;
  return showFilename ? base + '/show/' + encodeURIComponent(showFilename) : base;
}

function pushHash(eventSlug, showFilename) {
  const h = hashFor(eventSlug, showFilename);
  const url = h ? window.location.pathname + h : window.location.pathname;
  window.history.pushState(null, '', url);
}

export default function App() {
  const [{ eventSlug }, setRoute] = useState(() => parseHash());
  const [shows, setShows] = useState([]);
  const [dayGroups, setDayGroups] = useState([]);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentShowIndex, setCurrentShowIndex] = useState(null);
  const [view, setView] = useState('selector');
  const [transition, setTransition] = useState(null);
  const audio = useAudioPlayer();
  const canSeek = !!window.electronAPI;

  // Load (or reload) shows whenever the event slug changes.
  useEffect(() => {
    setLoading(true);
    setError(null);
    setCurrentShowIndex(null);
    setView('selector');
    audio.load(''); // stop any audio from the previous event
    loadShows(eventSlug).then(result => {
      if (result.error) setError(result.error);
      setShows(result.shows);
      setDayGroups(result.dayGroups);
      setEvent(result.event);

      // Deep-link: if URL has a show filename for this event, open it.
      const { showFilename } = parseHash();
      if (showFilename) {
        const idx = result.shows.findIndex(s => s.filename === showFilename);
        if (idx >= 0) {
          setCurrentShowIndex(idx);
          setView('player');
          const s = result.shows[idx];
          if (s.hasMP3 && s.mp3Path) audio.load(s.mp3Path, s.showStartOffset);
        }
      }

      setLoading(false);
    });
  }, [eventSlug]);

  // Handle browser back/forward and in-app hash changes.
  useEffect(() => {
    const handlePopState = () => {
      const next = parseHash();
      setRoute(prev => (prev.eventSlug === next.eventSlug ? prev : next));
      if (next.showFilename) {
        const idx = shows.findIndex(s => s.filename === next.showFilename);
        if (idx >= 0) {
          setCurrentShowIndex(idx);
          setView('player');
          return;
        }
      }
      setView('selector');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [shows]);

  const handleSelectShow = useCallback((show) => {
    const idx = shows.indexOf(show);
    const i = idx >= 0 ? idx : 0;

    if (i !== currentShowIndex) {
      setCurrentShowIndex(i);
      if (shows[i].hasMP3 && shows[i].mp3Path) {
        audio.loadAndPlay(shows[i].mp3Path, shows[i].showStartOffset);
      }
    }

    setView('player');
    pushHash(eventSlug, shows[i].filename);
  }, [shows, audio, currentShowIndex, eventSlug]);

  const handleBack = useCallback(() => {
    setView('selector');
    pushHash(eventSlug, null);
  }, [eventSlug]);

  const handleSwitchEvent = useCallback((nextSlug) => {
    if (nextSlug === eventSlug) return;
    window.history.pushState(null, '', window.location.pathname + hashFor(nextSlug, null));
    setRoute({ eventSlug: nextSlug, showFilename: null });
  }, [eventSlug]);

  const handleNextShow = useCallback(() => {
    if (currentShowIndex !== null && currentShowIndex < shows.length - 1) {
      const nextIdx = currentShowIndex + 1;
      const nextShow = shows[nextIdx];
      setCurrentShowIndex(nextIdx);
      pushHash(eventSlug, nextShow.filename);
      setTransition(nextShow);
      setTimeout(() => {
        setTransition(null);
        if (nextShow.hasMP3 && nextShow.mp3Path) {
          audio.loadAndPlay(nextShow.mp3Path, nextShow.showStartOffset);
        }
      }, 3000);
      return nextShow;
    }
    return null;
  }, [currentShowIndex, shows, audio, eventSlug]);

  useEffect(() => {
    return audio.onEnded(() => {
      handleNextShow();
    });
  }, [audio.onEnded, handleNextShow]);

  const currentShow = currentShowIndex !== null ? shows[currentShowIndex] : null;
  const hasAudio = audio.src !== null;

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-text">Loading shows...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-screen">
        <div className="loading-text error-text">{error}</div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className={`view-container ${view === 'selector' ? 'view-active' : 'view-hidden'}`}
           style={hasAudio ? { paddingBottom: '64px' } : undefined}>
        <ShowSelector
          event={event}
          dayGroups={dayGroups}
          onSelectShow={handleSelectShow}
          onSwitchEvent={handleSwitchEvent}
        />
      </div>
      {currentShow && (
        <div className={`view-container ${view === 'player' ? 'view-active' : 'view-hidden'}`}>
          <Player
            show={currentShow}
            audio={audio}
            onBack={handleBack}
            canSeek={canSeek}
          />
        </div>
      )}

      {hasAudio && currentShow && (
        <Transport
          audio={audio}
          show={currentShow}
          canSeek={canSeek}
          onShowClick={view === 'selector' ? () => setView('player') : undefined}
        />
      )}

      {transition && (
        <div className="transition-overlay">
          <div className="transition-label">Up next</div>
          <div className="transition-show-name">{transition.programName}</div>
          <div className="transition-host">with {transition.hosts.join(', ')}</div>
        </div>
      )}
    </div>
  );
}
