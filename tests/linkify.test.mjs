import test from 'node:test';
import assert from 'node:assert/strict';
import { splitLinks } from '../src/utils/linkify.js';

test('splitLinks separates http(s) URLs from surrounding text', () => {
  assert.deepEqual(splitLinks('New LP out now https://band.example/lp on Sub Pop'), [
    { type: 'text', value: 'New LP out now ' },
    { type: 'link', value: 'https://band.example/lp' },
    { type: 'text', value: ' on Sub Pop' },
  ]);
});

test('splitLinks keeps markup in comments as plain text segments', () => {
  assert.deepEqual(splitLinks('<img src=x onerror=alert(1)>'), [
    { type: 'text', value: '<img src=x onerror=alert(1)>' },
  ]);
});

test('splitLinks never treats non-http schemes as links', () => {
  const segs = splitLinks('javascript:alert(1) file:///C:/x');
  assert.ok(segs.every(s => s.type === 'text'));
});

test('a URL carrying a quote stays one link segment, for React to escape', () => {
  // Previously spliced into an href="..." string, this broke out of the attribute.
  const segs = splitLinks('see https://x.example/"onmouseover="alert(1) ok');
  const link = segs.find(s => s.type === 'link');
  assert.equal(link.value, 'https://x.example/"onmouseover="alert(1)');
});

test('splitLinks handles empty and missing comments', () => {
  assert.deepEqual(splitLinks(''), []);
  assert.deepEqual(splitLinks(undefined), []);
});

test('splitLinks finds several links', () => {
  const segs = splitLinks('a https://one.example b http://two.example');
  assert.deepEqual(segs.filter(s => s.type === 'link').map(s => s.value),
    ['https://one.example', 'http://two.example']);
});
