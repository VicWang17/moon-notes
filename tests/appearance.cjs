const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch(process.env.MOON_CHROME ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage({ timezoneId: 'Asia/Shanghai' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(3000);
    const at = (t) => new Date('2026-04-18T' + t + '+08:00');
    await page.clock.install({ time: at('06:59:40') });
    await page.clock.pauseAt(at('06:59:55'));
    const url = pathToFileURL(process.argv[2] || 'build/index.html').href;
    await page.goto(url);
    const style = () => page.getAttribute('body', 'data-s');
    const act = (k) => page.evaluate((k) => act(k), k);
    const wake = async (t) => {
      await page.clock.setSystemTime(at(t));
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    };
    assert.equal(await style(), 't');
    await act('journal');
    await page.evaluate(() => {
      const e = document.querySelector('.editor');
      e.focus();
      document.execCommand('insertText', false, '还在输入');
      window.savedEditor = e;
    });
    await page.clock.fastForward(6000);
    assert.equal(await style(), 'w');
    assert(
      await page.evaluate(
        () =>
          document.activeElement === window.savedEditor &&
          window.savedEditor.innerText.includes('还在输入'),
      ),
    );
    await act('theme');
    assert.equal(await style(), 't');
    await page.reload();
    assert.equal(await style(), 't');
    await act('theme');
    await wake('19:04:00');
    assert.equal(await style(), 't');
    await act('about');
    await page.fill('#lightAt', '19:00');
    await act('prefs');
    assert(await page.isVisible('#themeHelp.danger'));
    await page.fill('#lightAt', '20:00');
    await act('prefs');
    await wake('20:01:00');
    assert.equal(await style(), 'w');
    await act('about');
    await page.uncheck('#autoTheme');
    await act('prefs');
    await page.reload();
    await wake('19:30:00');
    assert.equal(await style(), 'w');
    assert.deepEqual(errors, []);
    console.log(
      'PASS local clock, editor focus and contents, one-period override, restart, wake, custom times, validation and opt-out',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
