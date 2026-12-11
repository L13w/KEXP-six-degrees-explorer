// Whether a show card opens the player. A show with audio always does. An
// archive event's shows have no audio any more (KEXP's archive keeps ~14 days),
// but their playlists and DJ comments are kept, so they open playlist-only.
export function canOpenShow(show, event) {
  if (show.hasMP3) return true;
  return event?.audioAvailable === false && show.tracks.length > 0;
}

// The transport bar is for a show with audio loaded. Switching events loads
// an empty source to stop playback, and that is not audio.
export function hasLoadedAudio(src) {
  return typeof src === 'string' && src !== '';
}
