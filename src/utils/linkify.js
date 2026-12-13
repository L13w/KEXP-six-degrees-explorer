// Split a DJ comment into plain-text and http(s)-link segments. Comments come
// from the KEXP API, so callers render segments as React text/elements (which
// escape them) and never as HTML.
const URL_PATTERN = /https?:\/\/[^\s<]+/g;

export function splitLinks(text) {
  if (!text) return [];
  const segments = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    if (match.index > last) segments.push({ type: 'text', value: text.slice(last, match.index) });
    segments.push({ type: 'link', value: match[0] });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ type: 'text', value: text.slice(last) });
  return segments;
}
