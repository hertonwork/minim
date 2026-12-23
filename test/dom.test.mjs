// Drives minim in a browser: npm run test:browser (needs playwright). First the library, on test/library.html and
// test/radio.html, then the site, index.html, the way a visitor uses it. Chromium by default; BROWSER=firefox or
// BROWSER=webkit, Safari's engine, runs the same checks there.
import * as playwright from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');   // repo root
const server = createServer(async (req, res) => {
  const file = path.join(dir, req.url === '/' ? 'index.html' : req.url);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html',
      // strict CSP: no inline scripts allowed except our hashed/none… we use 'self' only → demo-only inline
      // scripts would be blocked, so allow 'unsafe-inline' for the demo helpers but NO unsafe-eval.
      'content-security-policy': "default-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;

const browser = await playwright[process.env.BROWSER || 'chromium'].launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:${port}/test/library.html`);

const results = [];
const check = (label, ok) => results.push(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
const text = sel => page.locator(sel).first().textContent();

check('chromium version ' + browser.version(), true);
check('Invoker Commands supported', await page.evaluate(() => 'command' in HTMLButtonElement.prototype));

// initial render from JSON state
check('data-watch rendered initial text', (await text('[data-watch="text"]')) === 'fruit salad');
check('data-bind set min/max attributes', await page.evaluate(() => {
  const n = document.querySelector('[data-model="number"]'); return n.min === '11' && n.max === '23';
}));
check('data-show hides when false', await page.evaluate(() => document.querySelector('[data-show]').hidden === true));

// two-way model + batched re-render
await page.fill('[data-model="name"]', 'Herton');
check('typing updates state', await page.evaluate(() => app.name === 'Herton'));
check('nested path model: user.city', (await text('[data-watch="user.city"]')) === 'Punta Gorda');
await page.fill('[data-model="user.city"]', 'Naples');
check('nested path round-trips', await page.evaluate(() => app.user.city === 'Naples') && (await text('[data-watch="user.city"]')) === 'Naples');

// number inputs stay numbers
await page.fill('[data-model="smallest"]', '5');
check('number input stores a Number, not a string', await page.evaluate(() => typeof app.smallest === 'number' && app.smallest === 5));
check('dependent attribute updated', await page.evaluate(() => document.querySelector('[data-model="number"]').min === '5'));

// commands: zero JS on the page
await page.click('button[command="--inc"]:not([data-step])');
await page.click('button[command="--inc"]:not([data-step])');
await page.click('button[command="--inc"][data-step="-1"]');
check('--inc / step commands', (await text('[data-watch="count"]')) === '1');
await page.click('button[command="--toggle"]');
check('--toggle shows the hidden block', await page.evaluate(() => app.showName === true && document.querySelector('[data-show]').hidden === false));
await page.click('button[command="--set"]');
check('--set writes a value', (await text('[data-watch="text"]')) === 'tiramisu');
await page.click('button[command="--push"]');
check('--push on an array updates todos.length', (await text('[data-watch="todos.length"]')) === '3');

// console-driven state change (the "fun" part)
await page.evaluate(() => { app.text = 'from console'; });
check('state changed from outside re-renders', (await text('[data-watch="text"]')) === 'from console');

// late DOM binds itself; removed DOM releases its effect
await page.click('#inject');
await page.waitForTimeout(20);
check('late-inserted element bound by MutationObserver', (await text('[data-todo] em')) === 'Herton');
await page.fill('[data-model="name"]', 'H2');
check('late element keeps updating', (await text('[data-todo] em')) === 'H2');
await page.click('#remove');
await page.waitForTimeout(20);
await page.fill('[data-model="name"]', 'H3');
check('removed element no longer in DOM and no errors after update', (await page.locator('[data-todo]').count()) === 0);

// data-each: the two seeded todos render, Enter adds one, the remove button splices
await page.waitForTimeout(400);
check('data-each renders the seeded items', (await page.locator('.todos li').count()) === 3);
await page.fill('[data-command]', 'test the page'); await page.press('[data-command]', 'Enter'); await page.waitForTimeout(500);
check('Enter on data-command input pushes and clears', (await page.locator('.todos li').count()) === 4 && (await page.inputValue('[data-command]')) === '');
check('pushed items render their text (data-as="text")', (await page.locator('.todos li span').allTextContents()).slice(-2).join('|') === 'call mom|test the page');
await page.click('.todos li:nth-child(1) button[command="--remove"]'); await page.waitForTimeout(500);
check('--remove splices the item', (await page.locator('.todos li').count()) === 3 && (await text('[data-watch="todos.length"]')) === '3');
check('data-class toggles a class from item state', await page.evaluate(() => { const li = document.querySelector('.todos li'); return li.querySelector('span').classList.contains('done') === li.querySelector('input').checked; }));
await page.click('button[command="--toggle"][value="spin"]');
check('data-class on the mark, and the spin actually animates', await page.evaluate(() => { const m = document.querySelector('.mark'); return m.classList.contains('an-spin') && getComputedStyle(m).animationName === 'ss-spin'; }));
await page.evaluate(() => { const r = document.querySelector('[data-model="level"]'); r.value = 75; r.dispatchEvent(new Event('input')); }); await page.waitForTimeout(20);
check('data-bind writes a CSS variable', await page.evaluate(() => document.querySelector('.meter').style.getPropertyValue('--pct') === '75'));
await page.click('button[command="show-modal"]');
check('native show-modal opens the dialog', await page.evaluate(() => document.getElementById('profile').open));
await page.fill('dialog [data-model="name"]', 'Dialog');
check('dialog fields write the same state', await page.evaluate(() => app.name === 'Dialog'));
await page.click('dialog button[command="close"]');
// data-model on radios: a group shares one key, each radio keeps its own value (module build)
await page.goto(`http://localhost:${port}/test/radio.html`); await page.waitForTimeout(200);
check('radio values are left alone', await page.evaluate(() => [...document.querySelectorAll('[name="size"]')].map(r => r.value).join() === 's,m,l'));
await page.check('[name="size"][value="l"]'); await page.waitForTimeout(20);
check('choosing a radio stores its value', await page.evaluate(() => app.size === 'l' && document.querySelector('output').textContent === 'l'));
await page.evaluate(() => { app.size = 's'; }); await page.waitForTimeout(20);
check('state checks the matching radio', await page.evaluate(() => document.querySelector('[name="size"][value="s"]').checked && !document.querySelector('[name="size"][value="l"]').checked));
await page.check('[name="crew"][value="1"]'); await page.waitForTimeout(20);
check('radio values are coerced like --set', await page.evaluate(() => app.crew === 1));
await page.check('[name="zip"][value="02134"]'); await page.waitForTimeout(20);
check('a radio value that would change as a number stays a string and stays checked', await page.evaluate(() => app.zip === '02134' && document.querySelector('[name="zip"][value="02134"]').checked));

// data-each over plain values: `$` and `$i` are keys in minim's own attributes, and text in all the others
await page.goto(`http://localhost:${port}/test/list.html`); await page.waitForTimeout(200);
const fruit = () => page.evaluate(() => [...document.querySelectorAll('#fruit li')].map((li) => [li.querySelector('i').textContent, li.querySelector('b').textContent, li.querySelector('em').hidden ? 'hidden' : 'shown', li.querySelector('input').value, li.querySelector('button').value, li.querySelector('button').title].join(' ')).join(' | '));
check('a list of strings shows its items, their index and nothing else', (await fruit()) === '0 fig shown fig 0 fig | 1  hidden  1  | 2 count shown count 2 count');
check('a list inside a list', (await page.evaluate(() => [...document.querySelectorAll('#rows tr')].map((r) => [...r.querySelectorAll('td')].map((d) => d.textContent).join()).join(' | '))) === '1,2 | 3');
await page.fill('#fruit li:nth-child(3) input', 'guava'); await page.waitForTimeout(400);
check('data-model="$" writes the item, and never a key with its name', await page.evaluate(() => app.fruit[2] === 'guava' && app.count === 7 && document.querySelector('#fruit li:nth-child(3) b').textContent === 'guava'));

// ---- the site: a table for as many as you like ----------------------------------------------------------------------
const asked = [];
page.on('request', (r) => asked.push(r.url()));
await page.goto(`http://localhost:${port}/`); await page.waitForTimeout(900);
const seats = () => page.locator('.seat').count(), settle = () => page.waitForTimeout(650);
check('site: three chairs from the state, and one guest already has a hat', (await seats()) === 3 && (await page.locator('.seat.here').count()) === 1);
await page.fill('#who', 'Rafa'); await page.press('#who', 'Enter'); await settle();
check('site: Enter seats a guest once, clears the field and moves the count', (await seats()) === 4 && (await page.inputValue('#who')) === '' && (await page.textContent('h2 [data-watch="guests.length"]')) === '4');
await page.fill('#who', 'Duda'); await page.click('.k-add .press'); await settle();
check('site: so does the Add button, and only once', (await seats()) === 5 && (await page.locator('.place label > span:first-of-type').last().textContent()) === 'Duda');
await page.locator('.place input').nth(1).check();
check('site: ticking a name puts a hat on the chair', (await page.locator('.seat.here').count()) === 2);
await page.locator('.place button').first().click(); await settle();
check('site: a chair can be taken away', (await seats()) === 4 && await page.evaluate(() => app.guests[0].name === 'Bia'));
await page.check('[name="cloth"][value="#0f5a5e"]');
await page.evaluate(() => { const l = document.getElementById('li'); l.value = 20; l.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(30);
check('site: tablecloth and lights are CSS variables', await page.evaluate(() => { const r = document.querySelector('.room').style; return r.getPropertyValue('--cloth') === '#0f5a5e' && r.getPropertyValue('--lights') === '20'; }));
await page.click('.k-candles button');
check('site: the candles light', await page.evaluate(() => document.querySelector('.room').classList.contains('lit')));
await page.fill('.dish [data-model="host"]', 'Ana'); await page.check('.dish [data-model="chili"]'); await page.click('.dish button[aria-label="One more glass"]'); await page.waitForTimeout(30);
check('site: the samples on the menu are live', (await page.locator('.dish [data-show="host"]').innerText()) === 'Good evening, Ana.' && (await page.locator('.dish.hot').count()) === 1 && (await page.textContent('[data-watch="glasses"]')) === '4');
check('site: a list with fields shows every item', (await page.locator('.sides span').allTextContents()).join() === 'rice,beans,greens');
await page.locator('.tabs label', { hasText: 'Laravel' }).click(); await page.waitForTimeout(30);
check('site: the server tabs show one example at a time', (await page.locator('.kitchen pre:visible').count()) === 1 && (await page.locator('.kitchen .laravel').isVisible()));
await page.click('#door'); await page.waitForTimeout(60);
const late = await page.textContent('.late b'); await page.fill('#who', 'Tiago'); await page.press('#who', 'Enter'); await settle();
check('site: a guest who arrives late is bound as well', late === '4' && (await page.textContent('.late b')) === '5');
check('site: one request, the page itself', asked.filter((u) => !u.endsWith('/')).length === 0);

// what is printed on the napkin is the library: put it on an empty page and it works
const napkin = await page.textContent('#lite');
await page.route('**/napkin', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><title>n</title>${napkin}<script type="application/json" data-state="app">{"n":2}</script><b data-watch="n"></b><button type="button" commandfor="x" command="--inc" value="n">+</button><i id="x"></i>` }));
await page.goto(`http://localhost:${port}/napkin`); await page.waitForTimeout(60);
check('site: the napkin works when you paste it', (await page.textContent('b')) === '2' && await page.evaluate(() => { app.n++; return new Promise((r) => setTimeout(() => r(document.querySelector('b').textContent === '3'), 20)); }));

for (const [name, width, colorScheme] of [['phone', 390, 'light'], ['desktop', 1280, 'light'], ['dark', 1280, 'dark']]) {
  const view = await browser.newPage({ viewport: { width, height: 850 }, colorScheme }); view.on('pageerror', (e) => errors.push(String(e)));
  await view.goto(`http://localhost:${port}/`); await view.waitForTimeout(400);
  await view.evaluate(() => app.guests.push({ name: 'Rafa' }, { name: 'Duda' }, { name: 'Tiago' })); await view.waitForTimeout(700);
  check(`site: ${name}, six at the table and nothing sticks out`, await view.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.place label > span:first-of-type')].every((e) => e.scrollWidth <= e.clientWidth)));
  check(`site: ${name}, the wall has its color`, (await view.evaluate(() => getComputedStyle(document.querySelector('.hall')).backgroundColor)) === (colorScheme === 'dark' ? 'rgb(18, 64, 58)' : 'rgb(166, 218, 200)'));
  await view.close();
}
check('no page errors under strict CSP (no unsafe-eval)', errors.length === 0);
if (errors.length) results.push('errors: ' + errors.join(' | '));

console.log(results.join('\n'));
await browser.close();
server.close();
process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
