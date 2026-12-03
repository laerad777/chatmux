import assert from 'node:assert/strict';
import test from 'node:test';

import { extractUrlsFromText } from './url-detection.js';

test('consecutive terminal links stay separate with LF or CRLF output', () => {
  const links = ['https://docs.invalid/first', 'HTTP://notes.invalid/second'];
  for (const newline of ['\n', '\r\n']) {
    assert.deepEqual(extractUrlsFromText(links.join(newline)), links);
  }
});

test('a wrapped URL is recovered up to the next standalone link', () => {
  const prefix = 'https://docs.invalid/guide/';
  const next = 'https://notes.invalid/index';
  const links = extractUrlsFromText(`Open this URL: ${prefix}\r\nchapter-one\r\n${next}`);
  assert.ok(links.includes(`${prefix}chapter-one`));
  assert.ok(links.includes(next));
  assert.ok(!links.includes(`${prefix}chapter-one${next}`));
});
