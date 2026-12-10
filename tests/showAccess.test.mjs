import test from 'node:test';
import assert from 'node:assert/strict';
import { canOpenShow, hasLoadedAudio } from '../src/utils/showAccess.js';

const CURRENT = { audioAvailable: true };
const ARCHIVE = { audioAvailable: false };
const tracks = [{ song: 'x' }];

test('a show with audio opens, in any event', () => {
  assert.equal(canOpenShow({ hasMP3: true, tracks }, CURRENT), true);
  assert.equal(canOpenShow({ hasMP3: true, tracks: [] }, CURRENT), true);
});

test('an archive show opens playlist-only when it has a playlist', () => {
  assert.equal(canOpenShow({ hasMP3: false, tracks }, ARCHIVE), true);
  assert.equal(canOpenShow({ hasMP3: false, tracks: [] }, ARCHIVE), false);
});

test('a current-event show whose audio is missing stays closed', () => {
  assert.equal(canOpenShow({ hasMP3: false, tracks }, CURRENT), false);
  assert.equal(canOpenShow({ hasMP3: false, tracks }, null), false);
});

test('an empty source is not loaded audio', () => {
  assert.equal(hasLoadedAudio(null), false);
  assert.equal(hasLoadedAudio(''), false);
  assert.equal(hasLoadedAudio('https://archive.example/show.mp3'), true);
});
