import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CommentText from '../src/components/CommentText.js';

const render = (text) => renderToStaticMarkup(createElement(CommentText, { text }));

test('a link in a DJ comment becomes an anchor that opens outside the page', () => {
  assert.equal(render('New LP https://band.example/lp out now'),
    '<span>New LP </span><a href="https://band.example/lp" target="_blank" rel="noopener noreferrer">https://band.example/lp</a><span> out now</span>');
});

test('a quote inside a comment URL cannot break out of the href', () => {
  const html = render('see https://x.example/"onmouseover="alert(1) ok');
  assert.ok(!html.includes('"onmouseover="'), html);
  assert.ok(html.includes('&quot;onmouseover=&quot;'), html);
});

test('markup in comment text is shown as text', () => {
  assert.equal(render('<img src=x onerror=alert(1)>'), '<span>&lt;img src=x onerror=alert(1)&gt;</span>');
});
