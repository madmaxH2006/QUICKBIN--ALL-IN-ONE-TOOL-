import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatBytes,
  formatSavings,
  parsePageRanges,
  replaceExtension,
  sanitizeFilename,
} from '../fileUtils';
import { cleanTextContent, computeTextMetrics, convertTextCase, deduplicateLines } from '../textUtils';

test('sanitizeFilename removes unsafe characters and path traversal', () => {
  assert.equal(sanitizeFilename('../../secret/my:file*name?.pdf'), 'my_file_name_.pdf');
  assert.equal(sanitizeFilename('...hidden.pdf'), 'hidden.pdf');
  assert.equal(replaceExtension('lab report.docx', 'pdf'), 'lab report.pdf');
});

test('formatBytes and formatSavings produce readable tabular strings', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.00 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.00 MB');
  assert.equal(formatSavings(1000, 750), '25.0% smaller');
  assert.equal(formatSavings(1000, 1200), '20.0% larger');
});

test('parsePageRanges parses single pages, ranges, reverse ranges, and rejects out-of-bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5', 6), { indices: [0, 1, 2, 4] });
  assert.deepEqual(parsePageRanges('3-1', 5), { indices: [2, 1, 0] });
  assert.ok(parsePageRanges('1-8', 5).error);
  assert.ok(parsePageRanges('', 5).error);
  assert.ok(parsePageRanges('abc', 5).error);
});

test('student text utilities compute accurate counts, case transforms, and deduplication', () => {
  const m = computeTextMetrics('Hello world.\n\nSecond paragraph here!');
  assert.equal(m.words, 5);
  assert.equal(m.paragraphs, 2);
  assert.equal(m.sentences, 2);

  assert.equal(convertTextCase('hello world test', 'camel'), 'helloWorldTest');
  assert.equal(convertTextCase('HelloWorld', 'kebab'), 'hello-world');

  const cleaned = cleanTextContent('Hello   world  \n\nline two', {
    collapseSpaces: true,
    trimLines: true,
    removeBlankLines: true,
    unwrapPdfLines: false,
  });
  assert.equal(cleaned, 'Hello world\nline two');

  const deduped = deduplicateLines('B\na\nA\nC\nb', {
    caseSensitive: false,
    trim: true,
    sort: 'asc',
    dropEmpty: true,
  });
  assert.equal(deduped.uniqueCount, 3);
  assert.equal(deduped.removedCount, 2);
});
