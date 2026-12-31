# Working in this repository (for agents and people)

minim is a tiny reactive library for server-rendered HTML. Two builds, one page, one skill.

## Layout

| Path | What | Edit? |
|---|---|---|
| `src/index.ts` | the library (module build): core, bindings, commands, boot | yes |
| `lite/minim.js` | the paste-in build, golfed by hand to stay ≈1.2 KB gzipped | yes, measure after (`npm run size`) |
| `dist/` | built output of `src/` (`index.js`, `index.d.ts`, `minim.min.js`) | no — `npm run build` |
| `lite/minim.min.js`, `lite/README.md`, `lite/example.html` | built from `lite/minim.js`, `lite/README.template.md`, `lite/example.template.html` | no — `npm run build` |
| `docs/index.template.html` | the site. `docs/build-page.mjs` fills its `{{slots}}` and writes `index.html`: minim inlined, and only the [sscss](https://github.com/hertonwork/sscss) and [rotor](https://github.com/hertonwork/rotor) rules the page uses | yes (never `index.html` directly) |
| `docs/house.mjs` | the rail, the footer, the five drawings and the colors. The same file in minim, sscss, rotor, solos and radar: change it in one, copy it to the others | yes |
| `docs/rotor.mjs` | rotor's generator, copied from `skills/rotor/scripts/rotor.mjs` in hertonwork/rotor | no |
| `docs/weights.json`, `docs/prompt.txt` | the other libraries' sizes on the bill, and the prompt people copy | yes |
| `docs/og.mjs` | renders `docs/og.png`, the picture a link to the site shows (Playwright) | yes |
| `docs/size-chart.mjs` | the README's size chart + wordmark SVGs; edit the numbers there and rerun | yes |
| `skills/shader-hero/` | the agent skill for GPU hero backgrounds: `assets/hero.js` (the harness: after-load start, GPU-only guard, adaptive resolution, reduced motion, tokens) + `assets/scenes/{ocean,flow,traffic}.js`. The sites of minim, sscss and solos wore them until December 2026 | yes |
| `skills/minim-page/` | the agent skill for building pages this way; `assets/*.min.js`, `scripts/sscss.mjs` and `references/sscss.md` are copied from the builds and from the sscss package | yes (SKILL.md, design/minim references, check.mjs, inline.mjs, starter); copied files via `npm run build:skill` |
| `test/` | `index.test.mjs` (node:test, core), `page.test.mjs` (node:test, the site's numbers and colors) and `dom.test.mjs` (Playwright under a strict CSP: the library on `library.html` and `radio.html`, then the site) | yes |

## Commands

```sh
npm install
npm test               # tsc + esbuild → dist/, lite outputs, index.html, skill assets; then the core and page tests
npm run test:browser   # Playwright checks on the library and on index.html (npm i -D playwright first); BROWSER=firefox or webkit runs them there
npm run test:lite      # the lite build's core tests; npm run test:lite:browser for its page
npm run check:page     # the skill's preflight checker on the built site
npm run size           # current lite size (min / gzip / brotli)
```

## Rules that keep this project what it is

- **Attributes name keys, never expressions.** Nothing is `eval`'d; that is why minim runs under a strict CSP. Do not add an expression language.
- **The lite build is a size claim.** Every byte added there must earn its place; measure with `npm run size` and keep the README's numbers true. New capabilities go in the module build first.
- **The site is one file with one request.** It is built from the template with minim inlined, scores 100 in every Lighthouse category, and must keep doing so. Pre-render initial values, no external scripts, styles or fonts.
- **The table on the first screen has no script.** The claim beside it is that the recipe is all there is. If a new control needs JavaScript, it does not belong there. One `data-each` for a list on a page: each change starts a view transition, and a second one would cancel the first.
- **The site's CSS is sscss.** Layout, spacing and type are sscss classes (`f ac g4`, `gr g6`, `sy5`…), motion is rotor's `ro-*`; the build generates exactly the rules used and fails on a class that nothing styles. The drawings and everything made for this page stay in its own `<style>`. The generator is the one-file bundle vendored at `skills/minim-page/scripts/sscss.mjs` (cheat sheet: `node skills/minim-page/scripts/sscss.mjs --list`); `npm run sync:sscss` refreshes it from the npm package.
- **Measure the same way for everyone.** Size numbers in the README come from the latest npm source of each library, terser, `gzip -9` / brotli 11. Update the chart (`node docs/size-chart.mjs`) when they change.
- **Every build says where it came from.** `/*! minim herton.work */` goes first in `dist/` and `lite/`, `/*! shader-hero herton.work */` in an assembled scene. Once per script, and it counts in `npm run size`.
- **Tests run on the built output** (`dist/`, `index.html`), so run `npm run build` before judging a change.
- Commits are plain; PRs explain what changed and why in the body.

## Building a page with minim

Use the skill in `skills/minim-page/` (`npx skills add hertonwork/minim`, or read `skills/minim-page/SKILL.md`). It
carries both builds, a starter page styled with sscss, the sscss generator and cheat sheet, an inliner and a preflight
checker, and the rules that got the first site to 100.
