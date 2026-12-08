import { getEvent, getHighlightedArtist } from '../data/events';

function getDayKey(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find(p => p.type === 'year').value;
  const m = parts.find(p => p.type === 'month').value;
  const d = parts.find(p => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function formatTime(date) {
  return date.toLocaleTimeString('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDayHeader(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Normalize a show item from either source into a common shape.
 * Electron IPC returns { filename, json: { show, tracks }, hasMP3, mp3Path }
 * Baked JSON returns { filename, programName, hosts, startTime, tracks, mp3Url, ... }
 */
function normalizeItem(item) {
  if (item.json) {
    // Electron mode
    return {
      filename: item.filename,
      programName: item.json.show.program_name,
      programTags: item.json.show.program_tags || '',
      hosts: item.json.show.hosts || [],
      tagline: item.json.show.tagline || '',
      startTimeStr: item.json.show.start_time,
      mp3StartTime: item.json.show.mp3_start_time || null,
      hostImage: item.json.show.host_image || '',
      programImage: item.json.show.program_image || '',
      tracks: item.json.tracks || [],
      hasMP3: item.hasMP3,
      mp3Path: item.mp3Path,
    };
  }
  // Web/baked mode
  return {
    filename: item.filename,
    programName: item.programName,
    programTags: item.programTags || '',
    hosts: item.hosts || [],
    tagline: item.tagline || '',
    startTimeStr: item.startTime,
    mp3StartTime: item.mp3StartTime || null,
    hostImage: item.hostImage || '',
    programImage: item.programImage || '',
    tracks: item.tracks || [],
    hasMP3: item.hasMP3 !== false && !!item.mp3Url,
    mp3Path: item.mp3Url || '',
  };
}

export async function loadShows(eventSlug) {
  const event = getEvent(eventSlug);
  const start = new Date(event.start);
  const end = new Date(event.end);

  let rawItems;

  if (window.electronAPI) {
    // Electron mode — load from local filesystem
    const result = await window.electronAPI.scanShows();
    if (result.error) {
      console.error(result.error);
      return { shows: [], dayGroups: [], event, error: result.error };
    }
    rawItems = result.shows;
  } else {
    // Web mode — load this event's baked data
    try {
      const mod = await event.dataModule();
      rawItems = mod.default || mod;
    } catch {
      return { shows: [], dayGroups: [], event, error: 'Show data not found. Run: npm run build:data' };
    }
  }

  const shows = [];
  const indexByKey = new Map();

  for (const raw of rawItems) {
    const item = normalizeItem(raw);
    const startTime = new Date(item.startTimeStr);

    // Filter to this event's date range
    if (startTime < start || startTime >= end) continue;

    // Deduplicate by start_time + hosts. The KEXP API sometimes returns the
    // same airing under two program names from different locations (e.g.
    // both "Early" and "The Morning Show" for the 7:01 AM slot with the
    // same hosts and the same tracks). Prefer whichever entry has a non-
    // empty tagline — that's the one with the correct show metadata.
    const hostsKey = [...(item.hosts || [])].sort().join(',');
    const dedupeKey = startTime.toISOString() + '|' + hostsKey;
    const existingIdx = indexByKey.get(dedupeKey);
    if (existingIdx !== undefined) {
      const existing = shows[existingIdx];
      const prevTagline = (existing.tagline || '').trim();
      const currTagline = (item.tagline || '').trim();
      if (!(currTagline && !prevTagline)) continue;
      // fall through to rebuild and replace
    }

    // Adjust track offsets: offset_seconds is relative to show start_time,
    // but the MP3 archive starts at mp3_start_time (earlier).
    const mp3Start = item.mp3StartTime ? new Date(item.mp3StartTime) : null;
    const showStartMs = startTime.getTime();
    const mp3StartMs = mp3Start ? mp3Start.getTime() : showStartMs;
    const deltaSeconds = (showStartMs - mp3StartMs) / 1000;

    const tracks = item.tracks
      .filter(t => t.play_type === 'trackplay')
      .map(t => {
        const adjusted = t.offset_seconds + deltaSeconds;
        const h = Math.floor(adjusted / 3600);
        const m = Math.floor((adjusted % 3600) / 60);
        const s = Math.floor(adjusted % 60);
        return {
          ...t,
          offset_seconds: adjusted,
          offset_display: `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
        };
      });

    const showObj = {
      filename: item.filename,
      programName: item.programName,
      programTags: item.programTags,
      hosts: item.hosts,
      tagline: item.tagline,
      startTime,
      startTimeStr: item.startTimeStr,
      hostImage: item.hostImage,
      programImage: item.programImage,
      tracks,
      hasMP3: event.audioAvailable && item.hasMP3,
      mp3Path: event.audioAvailable ? item.mp3Path : '',
      showStartOffset: Math.max(0, deltaSeconds),
      displayTime: formatTime(startTime),
      dayKey: getDayKey(startTime),
      highlightedArtist: getHighlightedArtist(event, item.filename),
    };
    if (existingIdx !== undefined) {
      shows[existingIdx] = showObj;
    } else {
      indexByKey.set(dedupeKey, shows.length);
      shows.push(showObj);
    }
  }

  // Merge split shows: same program name, same hosts, start times within 3
  // hours. "Same hosts" is what distinguishes one show split across a KEXP
  // archive block boundary (Street Sounds's 1-track + 18-track blocks, etc.)
  // from two consecutive airings of the same program by different DJs.
  shows.sort((a, b) => a.startTime - b.startTime);
  const THREE_HOURS = 3 * 60 * 60 * 1000;
  const sameHosts = (a, b) => {
    if (a.hosts.length !== b.hosts.length) return false;
    const as = [...a.hosts].sort();
    const bs = [...b.hosts].sort();
    return as.every((h, i) => h === bs[i]);
  };
  for (let i = shows.length - 1; i > 0; i--) {
    const curr = shows[i];
    const prev = shows[i - 1];
    if (
      curr.programName === prev.programName &&
      sameHosts(curr, prev) &&
      curr.startTime - prev.startTime < THREE_HOURS
    ) {
      // Merge curr's tracks into prev, skip duplicates by airdate
      const existingAirdates = new Set(prev.tracks.map(t => t.airdate));
      for (const track of curr.tracks) {
        if (!existingAirdates.has(track.airdate)) {
          prev.tracks.push(track);
        }
      }
      prev.tracks.sort((a, b) => a.offset_seconds - b.offset_seconds);
      shows.splice(i, 1);
    }
  }

  const dayMap = new Map();
  for (const show of shows) {
    if (!dayMap.has(show.dayKey)) {
      dayMap.set(show.dayKey, {
        key: show.dayKey,
        label: formatDayHeader(show.dayKey),
        shows: [],
      });
    }
    dayMap.get(show.dayKey).shows.push(show);
  }

  return { shows, dayGroups: Array.from(dayMap.values()), event };
}
