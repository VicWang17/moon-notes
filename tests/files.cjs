const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  os = require('os'),
  assert = require('node:assert/strict'),
  { execFileSync } = require('child_process');
(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'moon-files-'));
  const disk = path.join(temp, 'Library/Application Support/Moon Notes Open/个人同步');
  fs.mkdirSync(disk + '/随笔', { recursive: true });
  fs.writeFileSync(disk + '/随笔/自动生成.md', '# 自动生成\n\n一小段文字。');
  const b = await chromium.launch({ ...(process.env.MOON_CHROME ? { channel: 'chrome' } : {}) });
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 800 } });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e.message);
    });
    let saved;
    await p.exposeFunction('testBridge', async (req) => {
      if (req.action === 'save') {
        saved = JSON.parse(req.data);
        return true;
      }
      const q = JSON.parse(req.data);
      const fake = {
        sync: { local: true, at: '12:25' },
        draftList: [],
        reviewStatus: {},
        issue: {
          day: '2026-12-23',
          dates: ['2026-12-23'],
          review: {},
          sections: ['新闻', '工作', '技术'].map((label, i) => ({
            label,
            source: '月笺',
            body: '# 日报',
            title: '测试稿',
            date: '2026-12-23',
            blurb: '示例',
          })),
          ai: {},
        },
      };
      if (q.op in fake) return JSON.stringify({ result: fake[q.op] });
      assert(['scan', 'write', 'move', 'trash', 'trashList', 'restore'].includes(q.op));
      return execFileSync(
        '/usr/bin/python3',
        ['-I', 'build/Moon Notes.app/Contents/Resources/moon.py'],
        { env: { ...process.env, HOME: temp }, input: req.data },
      ).toString();
    });
    await p.addInitScript(() => {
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
    await p.goto('file://' + path.resolve('build/Moon Notes.app/Contents/Resources/index.html'));
    const click = (sel) => p.locator(sel).first().click();
    const wait = (sel) => p.waitForSelector(sel);
    const act = (str) => p.evaluate((s) => act(s), str);
    await p.waitForFunction(() => diskOK && syncHint === '本机模式' && !syncing);
    await act('quick');
    await click('.managed .docMenu');
    await p.fill('#fname', '重新命名');
    await click('#manage .primary');
    await wait('.managed .meta:has-text("重新命名")');
    assert(fs.existsSync(disk + '/随笔/重新命名.md'));
    await p.locator('.managed .entry').click({ button: 'right' });
    await click('dialog [data-a^="trash:"]');
    await click('#doTrash');
    await wait('.library #results p');
    assert(!fs.existsSync(disk + '/随笔/重新命名.md'));
    await click('.library [data-a=bin]');
    await click('dialog [data-a^="restore:"]');
    await wait('.managed .entry');
    assert.equal(fs.readFileSync(disk + '/随笔/重新命名.md', 'utf8'), '# 自动生成\n\n一小段文字。');
    await click('.managed .entry');
    await click('.tools [data-a^="manage:"]');
    await p.selectOption('#dest', '个人同步/笔记');
    await click('#manage .primary');
    await wait('.where:has-text("笔记")');
    await act('quick');
    assert.equal(await p.locator('.managed').count(), 0);
    console.log('PASS 随笔改名、右键删除、还原原文、编辑页移动与分类刷新');
    await act('journal');
    const [today, tomorrow, yesterday] = await p.evaluate(() => [
      dateKey(),
      shift(dateKey(), 1),
      shift(dateKey(), -1),
    ]);
    assert.equal(await p.getAttribute('#cal', 'max'), today);
    assert(await p.locator('[data-a="day:1"]').isDisabled());
    await act('day:1');
    await p.fill('#cal', tomorrow);
    assert.equal(await p.inputValue('#cal'), today);
    await click('[data-a="day:-1"]');
    assert.equal(await p.inputValue('#cal'), yesterday);
    await click('[data-a="day:1"]');
    await act('history');
    assert.equal(await p.locator('dialog .managed').count(), 0);
    assert(!saved.notes.some((n) => n.day));
    assert(!fs.existsSync(disk + '/日记') || fs.readdirSync(disk + '/日记').length === 0);
    await act('close');
    await p.locator('.editor').pressSequentially('test journal');
    await act('history');
    await click('dialog .managed .docMenu');
    await wait('#manage');
    assert(fs.readFileSync(disk + '/日记/' + today + '.md', 'utf8').includes('test journal'));
    await click('dialog [data-a^="trash:"]');
    await click('#doTrash');
    await wait('.main[data-view=home]');
    await act('journal');
    assert.equal((await p.innerText('.editor')).trim(), '');
    await act('history');
    await click('dialog [data-a=bin]');
    await click('dialog [data-a^="restore:"]');
    await wait('.editor:has-text("test journal")');
    assert.equal(fs.readdirSync(disk + '/日记').length, 1);
    assert.equal(saved.notes.filter((n) => n.day).length, 1);
    assert.deepEqual(errors, []);
    console.log('PASS 日记上限，日期输入、空白翻页、输入保存、历史删除、原位还原');
  } finally {
    await b.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
