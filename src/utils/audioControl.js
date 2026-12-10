// Small stateful helpers behind the player's audio controls, kept free of
// React so the races they prevent can be tested directly.

// One pending action at a time: scheduling replaces whatever was pending, and
// cancel() reports whether something was. Used for auto-advance, so a show
// the listener picks during the "Up next" overlay isn't overridden by it.
export function createDelayedAction() {
  let timer = null;
  return {
    schedule(fn, ms) {
      this.cancel();
      timer = setTimeout(() => {
        timer = null;
        fn();
      }, ms);
    },
    cancel() {
      if (timer === null) return false;
      clearTimeout(timer);
      timer = null;
      return true;
    },
  };
}

// KEXP archive MP3s start 10–15 min before the show, so a new show seeks to
// its start offset once metadata has loaded. Each request replaces the last
// (even a request with no offset), so a slow-loading show can never seek the
// show loaded after it; cancel() drops it when the listener scrubs first.
export function createStartSeek() {
  let dropPending = null;
  return {
    request(media, offset) {
      this.cancel();
      if (!(offset > 0)) return;
      if (media.readyState >= 1) {
        media.currentTime = offset;
        return;
      }
      const onMetadata = () => {
        dropPending = null;
        media.removeEventListener('loadedmetadata', onMetadata);
        media.currentTime = offset;
      };
      media.addEventListener('loadedmetadata', onMetadata);
      dropPending = () => media.removeEventListener('loadedmetadata', onMetadata);
    },
    cancel() {
      if (dropPending) dropPending();
      dropPending = null;
    },
  };
}

// A saved volume is only trusted if it is a number between 0 and 1.
export function parseSavedVolume(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const v = Number(raw);
  return Number.isFinite(v) && v >= 0 && v <= 1 ? v : fallback;
}
