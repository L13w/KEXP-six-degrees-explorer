import { useMemo } from 'react';

export default function usePlaylistSync(tracks, currentTime) {
  // Whole seconds, so the search reruns once a second rather than on every
  // timeupdate.
  const second = Math.floor(currentTime);
  const currentTrackIndex = useMemo(() => {
    if (!tracks || tracks.length === 0) return -1;

    // Find the last track that has started
    let idx = -1;
    for (let i = 0; i < tracks.length; i++) {
      if (tracks[i].offset_seconds <= second) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [tracks, second]);

  return currentTrackIndex;
}
