// Builds index.html, the site, from docs/index.template.html. The template leaves {{slots}} open and this file fills them:
//   the rail, the footer, the five drawings and the shared rules   docs/house.mjs, the same file in minim, sscss, rotor, solos and radar
//   the CSS                                                        written by sscss (skills/minim-page/scripts/sscss.mjs) and rotor
//                                                                  (docs/rotor.mjs), only the rules this page uses
//   the napkin                                                     lite/minim.min.js, the paste-in build, printed whole
//   the bill                                                       minim's own sizes from this build, the others from docs/weights.json
// minim itself (dist/minim.min.js) goes in at the end of the body, so the page makes no request for a script.
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { cssFor, classesIn } from '../skills/minim-page/scripts/sscss.mjs';
import { write as rotor } from './rotor.mjs';
import * as house from './house.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => readFile(path.join(root, p), 'utf8');
const gz = (s) => gzipSync(s, { level: 9 }).length;
const n = (x) => x.toLocaleString('en-US');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mark = (s) => esc(s).replace(/data-(?:state|watch|show)|\$state|@state|@json|json_encode|json_escape|JSON\.stringify/g, '<b>$&</b>');

const [template, minim, lite, weights] = await Promise.all([read('docs/index.template.html'), read('dist/minim.min.js'), read('lite/minim.min.js'), read('docs/weights.json').then(JSON.parse)]);
for (const js of [minim, lite]) if (js.includes('</script')) throw new Error('a build contains </script and cannot be inlined');

const tag = (state) => `<script type="application/json" data-state="app">\n${state}\n</script>\n\n`;
const servers = {
  php: tag('<?= json_encode($state, JSON_HEX_TAG | JSON_HEX_AMP) ?>') + `<h2>Table for <span data-watch="guests.length"><?= count($state['guests']) ?></span></h2>
<p data-show="open"<?= $state['open'] ? '' : ' hidden' ?>>We are open.</p>`,
  laravel: tag('@json($state)') + `<h2>Table for <span data-watch="guests.length">{{ count($state['guests']) }}</span></h2>
<p data-show="open" @if (! $state['open']) hidden @endif>We are open.</p>`,
  rails: tag('<%= raw json_escape(@state.to_json) %>') + `<h2>Table for <span data-watch="guests.length"><%= @state[:guests].size %></span></h2>
<p data-show="open" <%= "hidden" unless @state[:open] %>>We are open.</p>`,
  node: `const json = JSON.stringify(state).replace(/</g, "\\\\u003c");

res.send(\`<script type="application/json" data-state="app">\${json}</script>
<h2>Table for <span data-watch="guests.length">\${state.guests.length}</span></h2>
<p data-show="open"\${state.open ? "" : " hidden"}>We are open.</p>\`);`,
};

const ours = [{ name: 'minim, the napkin', bytes: gz(lite.trim()), ours: true }, { name: 'minim, everything', bytes: gz(minim.trim()), ours: true }];
const all = [...ours, ...weights.others], most = Math.max(...all.map((x) => x.bytes));
const paint = house.palette('minim');

const page = house.build(template, {
  house: house.css('minim'), symbols: house.symbols, wallLight: paint.light.wall, wallDark: paint.dark.wall,
  rail: house.rail('minim', '<a class="ro-line hd m-ib" href="#menu">Menu</a><a class="ro-line" href="https://github.com/hertonwork/minim">GitHub</a><a class="ro-line hd m-ib" href="https://www.npmjs.com/package/@labs_kai/minim">npm</a>'),
  foot: house.foot('minim', 'Push your chair back in.'),
  install: house.copy('npm i @labs_kai/minim'),
  candle: '<svg viewBox="0 0 34 120"><path fill="var(--wood)" d="M2 110h30v8H2z"/><path fill="var(--brass)" d="M9 100h16v10H9z"/><path fill="#fff" d="M11 36h12v66H11z"/><path fill="#0c2b2e" opacity=".12" d="M19 36h4v66h-4z"/><path stroke="#0c2b2e" stroke-width="2" d="M17 36v-7"/><g class="flame"><path fill="#f08a24" d="M17 2q12 15 6 24-3 6-6 6t-6-6q-6-9 6-24z"/><path fill="#ffe28a" d="M17 14q6 8 3 13-1 3-3 3t-3-3q-3-5 3-13z"/></g></svg>',
  hat: '<g transform="translate(143 9) rotate(13)"><g class="hat"><path fill="#e09b0a" d="M-15 2q-3-26 4-27 6-1 11 3 5-4 11-3 7 1 4 27z"/><path fill="var(--red)" d="M-15.600-6h31.200l-.4 7h-30.400z"/><path fill="#f2b430" d="M-28 1q28 9 56 0 2 8-28 8T-28 1z"/></g></g>',
  lite: esc(`<script>${lite.trim()}</script>`), liteBytes: n(gz(lite.trim())), fullBytes: n(gz(minim.trim())),
  servers: Object.entries(servers).map(([k, code]) => `<pre class="${k}">${mark(code)}</pre>`).join('\n'),
  bill: all.map((x) => `<li${x.ours ? ' class="ours"' : ''}><span class="f jb g3"><span>${x.name}</span><span class="tn nw">${n(x.bytes)} B</span></span><i class="bar" style="width:${(x.bytes / most * 100).toFixed(1)}%"></i></li>`).join('\n'),
  weighed: `Bytes after gzip, on ${weights.date}: ${weights.others.map((x) => `${x.name} ${x.version}`).join(' and ')} from npm, minified with terser. The <a href="https://github.com/hertonwork/minim#the-numbers">README</a> has more.`,
  prompt: esc((await read('docs/prompt.txt')).trim()),
  minim: minim.trim(),
}, { cssFor, classesIn, rotor });

await writeFile(path.join(root, 'index.html'), page.html);
console.log(`index.html: ${(page.html.length / 1024).toFixed(1)} KB, ${(gz(page.html) / 1024).toFixed(1)} KB gzipped; minim ${gz(minim.trim())} B; sscss ${page.used.length} classes, ${gz(page.sheet)} B; rotor ${page.effects.length} effects, ${gz(page.motion)} B; script ${page.script.length} B`);
