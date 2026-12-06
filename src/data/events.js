// Registry of Six Degrees Week events.
//
// `current` is the event shown at the root URL. Older events are reachable
// at `#/archive/<slug>`. Archive events have `audioAvailable: false` because
// KEXP's streaming archive only serves the last ~14 days — the playlist data
// (track listings, DJ commentary, cover art) is preserved; the audio is not.

import { HIGHLIGHTED_ARTISTS_MARCH_2026 } from './highlighted-artists-march-2026';
import { HIGHLIGHTED_ARTISTS_DECEMBER_2026 } from './highlighted-artists-december-2026';

export const EVENTS = {
  'december-2026': {
    slug: 'december-2026',
    label: 'Six Degrees Week',
    dateLabel: 'December 7–11, 2026',
    tagline: 'Every song connected to the last · Monday through Friday · 5am to 7pm Pacific',
    // Dec 7 (Mon) 5am PT through Dec 11 (Fri) 7pm PT. PST = UTC-8.
    start: '2026-12-07T05:00:00-08:00',
    end:   '2026-12-11T19:00:00-08:00',
    dataModule: () => import('./shows-data-december-2026.json'),
    highlightedArtists: HIGHLIGHTED_ARTISTS_DECEMBER_2026,
    audioAvailable: true,
    kexpPageUrl: 'https://www.kexp.org/events/kexp-events/6-degrees-week-returns/',
    kexpPageLabel: "About KEXP's December Six Degrees Week",
  },
  'march-2026': {
    slug: 'march-2026',
    label: 'Six Degrees Week — March 2026 (archive)',
    dateLabel: 'March 20–27, 2026',
    tagline: 'Every song connected to the last · 24 hours a day · 7 days',
    start: '2026-03-20T19:00:00-07:00',
    end:   '2026-03-27T16:04:00-07:00',
    dataModule: () => import('./shows-data-march-2026.json'),
    highlightedArtists: HIGHLIGHTED_ARTISTS_MARCH_2026,
    audioAvailable: false,
    kexpPageUrl: 'https://www.kexp.org/sixdegrees/2026-six-degrees-week/',
    kexpPageLabel: "About KEXP's March Six Degrees Week",
  },
};

export const CURRENT_EVENT_SLUG = 'december-2026';

export function getEvent(slug) {
  return EVENTS[slug] || EVENTS[CURRENT_EVENT_SLUG];
}

export function getHighlightedArtist(event, filename) {
  return event.highlightedArtists[filename] || null;
}
