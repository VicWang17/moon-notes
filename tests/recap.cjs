const { chromium } = require('playwright'),
  path = require('path'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ ...(process.env.MOON_CHROME ? { channel: 'chrome' } : {}) });
  try {
    const page = await b.newPage({ viewport: { width: 1180, height: 840 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(5500);
    let calls = 0,
      state = { phase: 'idle', available: false };
    await page.exposeFunction('testBridge', async (i) => {
      if (i.action === 'save') return true;
      const q = JSON.parse(i.data);
      let answer;
      switch (q.op) {
        case 'sync':
          answer = { local: true, at: '12:25' };
          break;
        case 'scan':
          answer = { items: [], dirs: [] };
          break;
        case 'draftList':
          answer = [];
          break;
        case 'recap':
          calls++;
          if (calls === 1) {
            state = { phase: 'failed', error: '模拟失败' };
            return JSON.stringify({ error: state.error });
          }
          state = {
            phase: 'ready',
            available: true,
            counts: { Codex: 5, Antigravity: 2, Git: 1 },
            time: '21:11',
          };
          answer = state;
          break;
        case 'reviewStatus':
          answer = state;
          break;
        case 'issue':
          answer = {
            day: '2026-12-23',
            dates: ['2026-12-23'],
            review: state,
            sections: ['新闻', '工作', '技术'].map((label, i) => ({
              label,
              source: '月笺',
              body: '# 日报\n\n## 标题\n\n测试一段。',
              title: '测试稿',
              date: '2026-12-23',
              blurb: '示例',
            })),
            ai: {},
          };
          break;
        default:
          throw Error(q.op);
      }
      return JSON.stringify({ result: answer });
    });
    await page.addInitScript(() => {
      window.webkit = { messageHandlers: { moon: { postMessage: (i) => window.testBridge(i) } } };
      window.moonState = JSON.stringify({
        notes: [],
        tasks: [],
        groups: ['未分类'],
        show: [],
        style: 'w',
        font: 16,
        aiProvider: 'codex',
      });
    });
    await page.goto('file://' + path.resolve('build/Moon Notes.app/Contents/Resources/index.html'));
    await page.waitForSelector('.headline');
    const click = async (sel) => page.locator(sel).first().click();
    state = { phase: 'writing', trigger: 'scheduled', scheduledAt: '21:10' };
    await page.evaluate(() => refreshRecap());
    assert.match(await page.locator('.recapState').first().innerText(), /定时复盘.*Gemini/);
    state = {
      phase: 'ready',
      trigger: 'scheduled',
      time: '18:57',
      available: true,
      reused: true,
      checkedAt: '04-18 21:11',
    };
    await page.evaluate(() => refreshRecap());
    assert.match(
      await page.locator('.recapState').first().innerText(),
      /21:11 已检查，材料无变化，沿用 18:57/,
    );
    assert.equal(calls, 0);
    await click('[data-a=morePaper]');
    await click('dialog [data-a=recap]');
    await page.waitForFunction(() => edition.review.phase === 'failed' && !manualReview);
    await click('.digest [data-a=paper]');
    await page.waitForSelector('.pressfoot [data-a=recap]');
    assert.match(await page.locator('.pressfoot [data-a=recap]').innerText(), /重试复盘/);
    await click('.pressfoot [data-a=recap]');
    await page.waitForFunction(() => edition.review.available && !manualReview);
    assert.equal(calls, 2);
    await click('[data-a="section:2"]');
    assert.match(await page.locator('.gazette').innerText(), /Antigravity 2 条/);
    for (const width of [1180, 820, 610]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(100);
      console.log(
        width,
        await page.evaluate(() => {
          const x = document.querySelector('.main');
          return [x.clientWidth, x.scrollWidth];
        }),
      );
    }
    assert.deepEqual(errors, []);
    console.log('PASS homepage, failure, retry and review info');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
