// The site, index.html, without a browser: it is one file, its numbers are the real ones, its colors can be read.
// npm test builds first. The parts that move are in test/dom.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { palette, projects, ratio } from '../docs/house.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('index.html'), gz = (s) => gzipSync(s, { level: 9 }).length, n = (x) => x.toLocaleString('en-US');
const words = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<pre[\s\S]*?<\/pre>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('one file: nothing to fetch, and small enough to say so', () => {
  assert.doesNotMatch(html, /<script[^>]+\bsrc=(?!"https:\/\/cdn\.jsdelivr\.net[^>]*&gt;)/); assert.doesNotMatch(html, /<link[^>]+stylesheet|@import|@font-face/);
  assert.doesNotMatch(html, /url\(["']?https?:/); assert.doesNotMatch(html, /\{\{\w+\}\}/, 'every slot is filled');
  assert.ok(gz(html) < 20_000, `${gz(html)} B gzipped`);
});
test('the numbers on the page are the numbers of this build', () => {
  const lite = read('lite/minim.min.js').trim(), full = read('dist/minim.min.js').trim(), weights = JSON.parse(read('docs/weights.json'));
  assert.ok(words.includes(`${n(gz(lite))} bytes when it travels`)); assert.ok(words.includes(`${n(gz(full))} bytes from npm`));
  const napkin = html.match(/<pre id="lite">([\s\S]*?)<\/pre>/)[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.equal(napkin, `<script>${lite}</script>`, 'the napkin is the paste-in build, whole');
  for (const x of weights.others) assert.ok(words.includes(`${x.name} ${x.version}`) && words.includes(`${n(x.bytes)} B`), x.name);
  assert.ok(words.includes(weights.date));
});
test('text can be read by day and by night', () => {
  for (const [when, c] of Object.entries(palette('minim')))
    for (const [ink, on] of [['key', 'wall'], ['ink', 'bg'], ['ink', 'sf'], ['mut', 'bg'], ['mut', 'sf']]) assert.ok(ratio(c[ink], c[on]) >= 4.5, `${when}: ${ink} on ${on} is ${ratio(c[ink], c[on]).toFixed(2)}`);
});
test('the rail leads to the other three, and minim is written in small letters', () => {
  for (const p of projects) assert.equal(html.includes(`href="${p.url}"`), true, p.name);
  assert.doesNotMatch(words, /\bMinim\b/); assert.doesNotMatch(words, /—/);
});
