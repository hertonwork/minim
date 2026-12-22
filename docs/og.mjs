// Renders docs/og.png (1200 x 630), the picture a link to the page shows. Needs Playwright with a Chromium:
//   npm i --no-save playwright && npx playwright install chromium && node docs/og.mjs
// It is committed, so the build needs no browser. Run it again when the first screen changes.
import { chromium } from 'playwright';

const at = (f) => new URL(`../${f}`, import.meta.url);
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await page.goto(at('index.html').href);
await page.addStyleTag({ content: '.hall,.head>div,.spread{display:none!important}.head{display:block!important;padding:34px 0 0!important}h1{font-size:168px!important}.chairs{padding-top:20px!important;gap:22px!important}.seat{flex-basis:158px!important}.cloth{padding-bottom:130px!important}' });
await page.evaluate(() => { app.guests.push({ name: 'Rafa', here: true }, { name: 'Duda', here: false }); app.guests[2].here = true; app.candles = true; });
await page.waitForTimeout(1400);
await page.screenshot({ path: at('docs/og.png').pathname });
await browser.close(); console.log('docs/og.png');
