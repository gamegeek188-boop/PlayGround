#!/usr/bin/env bash
set -euo pipefail
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR for screenshots}"
CAPTURE_DIR="$(mkdir -p "$CAPTURE_DIR" && cd "$CAPTURE_DIR" && pwd)"
export CAPTURE_DIR
/usr/bin/time -p test -n "$CAPTURE_URL"
/usr/bin/time -p test -d "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module <<'NODE'
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const started = Date.now();
const logTime = (label, at) => console.log(`Timing ${label}: ${((Date.now() - at) / 1000).toFixed(3)}s`);
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright');
const require = createRequire(join(runtime, 'package.json'));
let chromium;
try { ({ chromium } = require('playwright')); }
catch (error) { console.error(`Browser runtime unavailable: ${error.message}`); process.exit(75); }
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'));
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim();
const url = process.env.CAPTURE_URL;
const output = resolve(process.env.CAPTURE_DIR);
const project = process.env.PROJECT_DIR ? resolve(process.env.PROJECT_DIR) : '';
if (!/^https?:\/\//.test(url)) { console.error('CAPTURE_URL must be an absolute HTTP(S) URL.'); process.exit(1); }
if (project && (output === project || output.startsWith(project + '/'))) { console.error('CAPTURE_DIR must be outside PROJECT_DIR.'); process.exit(1); }
try { mkdirSync(output, { recursive: true }); }
catch (error) { console.error(`Cannot create CAPTURE_DIR: ${error.message}`); process.exit(1); }
let browser;
let exitCode = 0;
try {
  let at = Date.now();
  try { browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }); }
  catch (error) { console.error(`Browser launch failed: ${error.message}`); exitCode = 75; }
  if (browser) logTime('browser launch', at);
  if (browser) {
    for (const [name, width, height, mobile] of [['desktop', 1440, 900, false], ['mobile', 390, 844, true]]) {
      at = Date.now();
      let context;
      let page;
      try {
        context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
        page = await context.newPage();
      } catch (error) {
        console.error(`${name} browser page setup failed: ${error.message}`); exitCode = 75; break;
      }
      const pageErrors = [];
      const badResponses = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) badResponses.push(`${response.status()} ${response.url()}`);
      });
      try {
        let response;
        try { response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }); }
        catch (error) { console.error(`${name} navigation failed: ${error.message}`); exitCode = 75; break; }
        if (!response?.ok()) {
          const status = response?.status() || 0;
          console.error(`${name} preview returned HTTP ${status}.`);
          exitCode = !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1;
          break;
        }
        try {
          await page.locator('body').waitFor({ state: 'visible', timeout: 15000 });
          await page.waitForFunction(() => {
            const canvas = document.querySelector('canvas');
            return !!canvas && canvas.getBoundingClientRect().width > 0 && canvas.getBoundingClientRect().height > 0;
          }, { timeout: 15000 });
          await page.waitForFunction(() => document.fonts.status === 'loaded', { timeout: 15000 });
          const play = page.getByRole('button', { name: /^play$/i });
          if (await play.count()) await play.click({ timeout: 5000 });
          await page.waitForTimeout(1200);
          const rendered = await page.locator('canvas').first().evaluate(canvas => {
            if (!canvas.width || !canvas.height) return false;
            const c = canvas.getContext('2d');
            if (!c) return false;
            const points = [[.18,.2],[.5,.2],[.82,.2],[.18,.5],[.5,.5],[.82,.5],[.18,.8],[.5,.8],[.82,.8]];
            const colors = points.map(([x,y]) => [...c.getImageData(Math.floor(canvas.width*x), Math.floor(canvas.height*y), 1, 1).data].join(','));
            return new Set(colors).size >= 3;
          });
          if (!rendered) throw new Error('Canvas did not render visible scene content.');
        } catch (error) {
          console.error(`${name} render check failed: ${error.message}`); exitCode = 1; break;
        }
        if (pageErrors.length || badResponses.length) {
          console.error(`${name} app errors: ${[...pageErrors, ...badResponses].join('; ')}`); exitCode = 1; break;
        }
        try { await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 }); }
        catch (error) { console.error(`${name} screenshot failed: ${error.message}`); exitCode = 75; break; }
        console.log(`Captured ${name}: ${join(output, `final-${name}.png`)}`);
        logTime(`${name} navigation, render, and capture`, at);
      } finally {
        await context?.close().catch(error => { console.error(`${name} page cleanup failed: ${error.message}`); exitCode ||= 75; });
      }
    }
  }
} finally {
  if (browser) await browser.close().catch(error => { console.error(`Browser close failed: ${error.message}`); exitCode ||= 75; });
  logTime('capture total', started);
}
process.exitCode = exitCode;
NODE
