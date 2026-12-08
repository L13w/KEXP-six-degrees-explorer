/**
 * Build-time data pipeline for the Six Degrees Week web app.
 *
 * Reads JSON files from the all-shows directory, filters to a specific
 * Six Degrees Week event, resolves KEXP streaming archive URLs, and writes
 * that event's baked JSON file that the web app imports at load time.
 *
 * Usage:
 *   node scripts/build-data.js                          # defaults to december-2026
 *   node scripts/build-data.js --event march-2026       # explicit event
 *
 * Add a new event by extending EVENTS below.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

// Current downloads land in ~/Music/KEXP (the parent); the all-shows subfolder
// now only holds the March 2026 archive, which is already baked into
// src/data/shows-data-march-2026.json and does not need rebuilding.
const DATA_DIR = path.join(require('os').homedir(), 'Music', 'KEXP');

const EVENTS = {
  'december-2026': {
    // Dec 7 (Mon) 5am PT through Dec 11 (Fri) 7pm PT.
    start: new Date('2026-12-07T05:00:00-08:00'),
    end:   new Date('2026-12-11T19:00:00-08:00'),
    output: 'shows-data-december-2026.json',
  },
  'march-2026': {
    start: new Date('2026-03-20T00:00:00-07:00'),
    end:   new Date('2026-03-28T00:00:00-07:00'),
    output: 'shows-data-march-2026.json',
  },
};

function parseArgs() {
  const args = process.argv.slice(2);
  let eventSlug = 'december-2026';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--event' && args[i + 1]) {
      eventSlug = args[i + 1];
      i++;
    }
  }
  if (!EVENTS[eventSlug]) {
    console.error(`Unknown event: ${eventSlug}. Valid: ${Object.keys(EVENTS).join(', ')}`);
    process.exit(1);
  }
  return { eventSlug, event: EVENTS[eventSlug] };
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'KEXP-Six-Degrees-Builder/1.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { reject(new Error('Invalid JSON from ' + url)); }
      });
    }).on('error', reject);
  });
}

async function getStreamingUrl(timestampStr, location) {
  const url = `https://api.kexp.org/get_streaming_url/?bitrate=256&timestamp=${encodeURIComponent(timestampStr)}&location=${location}`;
  try {
    const data = await httpGet(url);
    return data['sg-url'] || null;
  } catch (e) {
    console.error('  API error:', e.message);
    return null;
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const { eventSlug, event } = parseArgs();
  const output = path.join(__dirname, '..', 'src', 'data', event.output);

  console.log(`Event: ${eventSlug}`);
  console.log(`Window: ${event.start.toISOString()} → ${event.end.toISOString()}`);
  console.log('Reading JSON files from:', DATA_DIR);

  if (!fs.existsSync(DATA_DIR)) {
    console.error('Data dir not found. (This script runs locally; the GitHub Actions deploy ships the committed JSON.)');
    process.exit(1);
  }

  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).sort();
  console.log(`Found ${files.length} JSON files`);

  const shows = [];
  const seen = new Set();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(DATA_DIR, file), 'utf-8');
    const data = JSON.parse(raw);
    const startTime = new Date(data.show.start_time);

    if (startTime < event.start || startTime >= event.end) continue;

    const key = startTime.toISOString() + '|' + data.show.program_name;
    if (seen.has(key)) continue;
    seen.add(key);

    const baseName = file.replace('.json', '');
    shows.push({
      filename: baseName,
      show: data.show,
      tracks: data.tracks || [],
    });
  }

  console.log(`${shows.length} shows in ${eventSlug}`);

  console.log('Resolving streaming archive URLs...');

  const resolved = [];

  for (let i = 0; i < shows.length; i++) {
    const s = shows[i];
    const startTime = new Date(s.show.start_time);
    const utcH = startTime.getUTCHours();
    const utcDate = startTime.toISOString().slice(0, 10);
    const ts = `${utcDate}T${String(utcH).padStart(2, '0')}:00:01Z`;

    let location = 1;
    if (s.filename.includes('Vinelands')) location = 2;
    else if (s.filename.includes('Audioasis')) location = 3;

    const mp3Url = await getStreamingUrl(ts, location);

    if (mp3Url) {
      console.log(`  [${i + 1}/${shows.length}] ${s.show.program_name} -> OK`);
    } else {
      console.log(`  [${i + 1}/${shows.length}] ${s.show.program_name} -> NO URL`);
    }

    resolved.push({
      filename: s.filename,
      programName: s.show.program_name,
      programTags: s.show.program_tags || '',
      hosts: s.show.hosts || [],
      tagline: s.show.tagline || '',
      startTime: s.show.start_time,
      mp3StartTime: s.show.mp3_start_time || null,
      mp3Url: mp3Url,
      hostImage: s.show.host_image || '',
      programImage: s.show.program_image || '',
      tracks: s.tracks,
      hasMP3: !!mp3Url,
    });

    await sleep(200);
  }

  const withUrl = resolved.filter(s => s.mp3Url).length;
  console.log(`\nResolved ${withUrl}/${resolved.length} streaming URLs`);

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(resolved, null, 0));

  const sizeMB = (fs.statSync(output).size / (1024 * 1024)).toFixed(2);
  console.log(`Wrote ${output} (${sizeMB} MB)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
