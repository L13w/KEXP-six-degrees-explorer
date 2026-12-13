import { createElement, Fragment } from 'react';
import { splitLinks } from '../utils/linkify.js';

// DJ comments come from the KEXP API, so they are third-party text: React builds
// the nodes and escapes them, and nothing here is ever inserted as HTML. Plain JS
// (no JSX) so node tests can render it.
export default function CommentText({ text }) {
  return createElement(Fragment, null, ...splitLinks(text).map((seg, i) => (
    seg.type === 'link'
      ? createElement('a', { key: i, href: seg.value, target: '_blank', rel: 'noopener noreferrer' }, seg.value)
      : createElement('span', { key: i }, seg.value)
  )));
}
