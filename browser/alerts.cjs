const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const webpack = require('webpack');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const { chromium } = require('playwright-core');
const config = require('../webpack.config')({}, { mode: 'production' });

test('alert playback with real CSS and layout', async t => {
  const output = await mkdtemp(path.join(tmpdir(), 'monitor-alerts-'));
  t.after(() => rm(output, { recursive: true }));
  await new Promise((resolve, reject) => {
    webpack(
      {
        mode: 'production',
        entry: './browser/alerts.jsx',
        module: config.module,
        resolve: config.resolve,
        optimization: { minimize: false },
        output: { path: output, filename: 'alerts.js' },
        plugins: [new MiniCssExtractPlugin({ filename: 'alerts.css' })],
      },
      (error, stats) => {
        if (error) return reject(error);
        if (stats.hasErrors())
          return reject(new Error(stats.toString('errors-only')));
        resolve();
      },
    );
  });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 640, height: 365 } });
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ path: path.join(output, 'alerts.css') });
  await page.addScriptTag({ path: path.join(output, 'alerts.js') });
  await page.evaluate(() => window.showAlerts());
  const track = page.locator('.horizontal .alert-text');
  await track.waitFor({ state: 'visible', timeout: 5000 });
  await track.evaluate(el => {
    window.animation = el.getAnimations()[0];
    window.animation.currentTime = 15000;
    window.showAlerts(false, 'static', undefined, ['B', 'A']);
  });
  await page.locator('[data-platform="B"]').waitFor({ state: 'attached' });
  assert.ok(
    await track.evaluate(el => el.getAnimations()[0].currentTime >= 15000),
  );
  await page.evaluate(() =>
    window.showAlerts(false, 'static', undefined, ['B', 'A'], 'Updated'),
  );
  await page.locator('[data-swedish="Updated"]').waitFor({ state: 'attached' });
  assert.ok(
    await track.evaluate(el => el.getAnimations()[0].currentTime >= 15000),
  );
  await page.evaluate(() => window.showAlerts(true));
  await track.waitFor({ state: 'hidden' });
  const pausedAt = await page.evaluate(async () => {
    await window.animation.ready;
    return window.animation.currentTime;
  });
  assert.ok(pausedAt >= 15000);
  await page.waitForTimeout(150);
  assert.equal(
    await page.evaluate(() => window.animation.currentTime),
    pausedAt,
  );
  await page.evaluate(() => window.showAlerts());
  await track.waitFor({ state: 'visible' });
  assert.ok(
    await track.evaluate(el => el.getAnimations()[0] === window.animation),
  );
  await page.waitForFunction(
    time => window.animation.currentTime > time,
    pausedAt,
    { timeout: 1500 },
  );
  await page.evaluate(() => window.showAlerts(false, 'static', 'Short'));
  await page
    .locator('.static .alert-row')
    .waitFor({ state: 'visible', timeout: 2000 });
  assert.equal(await track.count(), 0);

  await page.evaluate(() => window.showAlerts(false, 'vertical'));
  const vertical = page.locator('.vertical .alert-text');
  await vertical.waitFor({ state: 'visible' });
  const positions = await vertical.evaluate(el => {
    const animation = el.getAnimations()[0];
    animation.pause();
    const row = el.parentElement.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(el.querySelector('span'));
    animation.currentTime = 0;
    const entry = text.getBoundingClientRect().top - row.bottom;
    animation.currentTime = animation.effect.getTiming().duration - 1;
    const bounds = text.getBoundingClientRect();
    return {
      entry,
      exit: bounds.bottom - row.top,
      fitsWidth: bounds.left >= row.left - 1 && bounds.right <= row.right + 1,
    };
  });
  assert.ok(
    positions.entry >= -1 && positions.exit <= 1 && positions.fitsWidth,
    JSON.stringify(positions),
  );

  // The entry padding must not grow a row whose height is not fixed.
  await page.evaluate(() =>
    window.showAlerts(false, 'vertical', undefined, undefined, undefined, null),
  );
  const distance = () =>
    vertical.evaluate(el => el.style.getPropertyValue('--alert-distance'));
  const first = await distance();
  await page.waitForTimeout(300);
  assert.equal(await distance(), first);
});
