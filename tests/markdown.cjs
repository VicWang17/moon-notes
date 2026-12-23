// Test the actual app surface with an in-memory vault; no personal data or network.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const day = '2026-04-18';
const example = [
  '# 周末地图手记',
  '',
  '## 路线编辑器的第一版',
  '',
  '带着第一版地图在河边走了一圈。回到家时，才发现有些细节要在路上才能看出来。',
  '',
  '| 途中遇到的问题 | 这次的调整 |',
  '| :--- | :--- |',
  '| 走进隧道，地图变成空白 | 预先保存这条路线的地图，断网后继续显示。 |',
  '| 拖错了路线上的标记 | 增加一步撤销，保留调整前的位置。 |',
  '| 站在太阳下看不清字 | 加深文字颜色，放大站点名称。 |',
  '',
  '1. 周末再走一次河边的路。',
  '2. 打开 [路线笔记](file:///tmp/weekend.md)，补上桥下的照片。',
  '',
  '---',
  '',
  '*说明：今天只试了步行模式，骑行路线还没有验证。*',
  '',
  '## 附录',
  '',
  '**备忘**：检查 ' +
    String.fromCharCode(96) +
    'offline' +
    String.fromCharCode(96) +
    ' 和 [参考资料](https://example.org/demo)。',
].join('\n');
async function check(html, fixtures = [example], preview) {
  const browser = await chromium.launch(process.env.MOON_CHROME ? { channel: 'chrome' } : {});
  try {
    const p = await browser.newPage({ viewport: { width: 1220, height: 950 }, deviceScaleFactor: 1.5 });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route(/^https?:/, (r) => r.abort());
    const file = '个人同步/笔记/工作总结/周末.md';
    let cached = {
      notes: [
        { file, rev: '1', type: '笔记', name: '缓存', body: '<p>旧缓存</p>', date: day, from: '本机' },
      ],
      tasks: [],
      groups: ['未分类'],
      show: [],
      style: 'w',
      font: 16,
      aiProvider: 'codex',
    };
    let current = example,
      revision = '1',
      output = '';
    await p.exposeFunction('testPost', (i) => {
      if (i.action === 'save') return true;
      if (i.action === 'export') {
        output = i.data;
        return true;
      }
      const q = JSON.parse(i.data);
      if (q.op === 'write') {
        current = q.text;
        revision = String(+revision + 1);
        return JSON.stringify({ result: { file, rev: revision } });
      }
      const actions = {
        sync: { local: true, at: '09:41' },
        draftList: [],
        scan: { items: [{ file, rev: revision, text: current, time: 1776470400 }], dirs: [] },
        issue: {
          day,
          dates: [day],
          sections: ['新闻', '工作', '技术'].map((label) => ({
            body: example,
            date: day,
            title: '周末手记',
            blurb: '演示',
            label,
            source: '本地示例',
          })),
          ai: {},
        },
      };
      if (!(q.op in actions)) throw Error('Unexpected operation ' + q.op);
      return JSON.stringify({ result: actions[q.op] });
    });
    await p.addInitScript((s) => {
      window.moonState = JSON.stringify(s);
      window.webkit = { messageHandlers: { moon: { postMessage: (i) => window.testPost(i) } } };
    }, cached);
    await p.goto(pathToFileURL(html).href);
    await p.waitForFunction(() => diskOK && !syncing && edition);
    const results = await p.evaluate(async (sources) => {
      for (const name of ['MoonZhiSong', 'MoonFangSong']) {
        const fonts = await document.fonts.load('18px ' + name, '月笺');
        if (!fonts.length) throw Error('Missing ' + name);
      }
      function inspect(markup) {
        const box = document.createElement('div');
        box.innerHTML = markup;
        const count = (s) => box.querySelectorAll(s).length;
        if (/(\|---\||\]\(file:|\*说明：)/.test(box.textContent)) throw Error('Unparsed markers');
        return ['table', 'td', 'ol', 'ul', 'a[data-destination]', 'em', 'hr', 'code', 'strong'].map(
          count,
        );
      }
      const bad = Markdown.html(
        '<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))\n\n![test](https://example.org/test.png)',
      );
      if (/<img|href=|<script/i.test(bad)) throw Error('Active HTML in rendered content');
      return sources.map((text) => {
        const f = { file: '笔记/示例.md', text, time: 0 },
          n = parseFile(f);
        const before = inspect(n.body);
        if (docMD(n) !== text || String(before) !== String(inspect(richReport(text))))
          throw Error('Preview differs');
        n.body += '<p>新段落</p>';
        n.markdownEdited = true;
        const saved = docMD(n);
        if (String(before) !== String(inspect(parseFile({ ...f, text: saved }).body)))
          throw Error('Round trip lost structure');
        return before;
      });
    }, fixtures);
    console.log('Markdown tables / lists / links / notes round trip', results);
    if (fixtures[0] === example) assert.deepEqual(results[0], [1, 6, 1, 0, 1, 1, 1, 1, 1]);
    await p.evaluate(() => move('edit', 0));
    await p.waitForSelector('.editor table');
    assert.equal(await p.locator('.editor td').count(), 6);
    assert.equal(
      await p.locator('.editor a[data-destination]').getAttribute('data-destination'),
      'file:///tmp/weekend.md',
    );
    async function checkFaces(root, kind) {
      const zhi = /^MoonZhiSong/;
      const zhu = /^MoonFangSong/;
      const personal = kind === 'quick' || kind === 'journal';
      for (const theme of ['w', 't']) {
        if ((await p.locator('body').getAttribute('data-s')) !== theme)
          await p.evaluate(() => act('theme'));
        const family = (selector) =>
          p.locator(root + ' ' + selector).first().evaluate((e) => getComputedStyle(e).fontFamily);
        if (kind === 'journal') {
          for (const part of ['.dayTitle', '.dayTitle em'])
            assert.match(await p.locator(part).evaluate((e) => getComputedStyle(e).fontFamily), zhu);
        } else assert.match(await family('h1'), personal ? zhu : zhi);
        assert.match(await family('h2'), personal ? zhu : zhi);
        for (const body of ['p', 'td', 'li', 'a'])
          assert.match(await family(body), kind === 'note' ? zhi : zhu);
        assert.doesNotMatch(await family('code'), /Moon/);
        const stroke = (selector) =>
          p.locator(root + ' ' + selector).first().evaluate((e) =>
            parseFloat(getComputedStyle(e).webkitTextStrokeWidth),
          );
        for (const part of ['p', 'li', 'td']) assert.equal((await stroke(part)) > 0, !personal);
        for (const part of ['h2', 'strong', 'th', 'code']) assert.equal(await stroke(part), 0);
        if (preview && root === '.editor') {
          await p.evaluate(() => document.fonts.ready);
          await p.screenshot({
            path: preview.replace('.png', '-' + kind + '-' + theme + '.png'),
            animations: 'disabled',
          });
        }
      }
      await p.evaluate(() => act('theme'));
    }
    await checkFaces('.editor', 'note');
    for (const [kind, path] of [
      ['quick', '个人同步/随笔/周末.md'],
      ['journal', '个人同步/日记/2026-04-18.md'],
    ]) {
      await p.evaluate(
        ([file, text]) => {
          const i = notes.push(parseFile({ file, text, time: 1776470400 })) - 1;
          move('edit', i);
        },
        [path, example],
      );
      await checkFaces('.editor', kind);
    }
    await p.evaluate(() => move('edit', 0));
    await checkFaces('.editor', 'note');
    await p.evaluate(() => download());
    assert.equal(output, example);
    await p.evaluate(async () => {
      document.querySelector('.editor td').textContent = '新内容 | 两列';
      document.querySelector('.editor').dispatchEvent(new Event('input'));
      await flushFiles();
    });
    assert(current.includes('新内容 \\| 两列'));
    assert(current.includes('---\n\n*说明'));
    assert(current.includes('[路线笔记](file:///tmp/weekend.md)'));
    await p.reload();
    await p.waitForFunction(() => diskOK && !syncing && edition);
    await p.evaluate(() => move('edit', 0));
    assert.equal(await p.locator('.editor td').first().textContent(), '新内容 | 两列');
    await p.evaluate(() => act('section:1'));
    await p.waitForSelector('.full table');
    await checkFaces('.full', 'daily');
    await p.setViewportSize({ width: 540, height: 720 });
    assert(
      await p.evaluate(
        () =>
          document.querySelector('.main').scrollWidth <= document.querySelector('.main').clientWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log('PASS cache refresh, table edit, export, reopen, report and narrow window');
  } finally {
    await browser.close();
  }
}
module.exports = check;
if (require.main === module) check('build/index.html');
