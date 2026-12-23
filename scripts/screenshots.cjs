// No system bridge, user folders or model calls. Every string below is a demo fixture.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const date = '2026-04-18';
const folders = [
  '个人同步',
  '个人同步/日记',
  '个人同步/随笔',
  '个人同步/笔记',
  '个人同步/笔记/设计札记',
  '个人同步/笔记/每日技术点',
  '个人同步/笔记/工作总结',
  '仅本机',
];
const notes = [
  [
    '设计札记',
    '给阅读器留一点呼吸的空间',
    [
      '周末做了一个很小的实验。拿同一篇散文，排成三个版本，调节行长、字号和段间距。读到第三段时，差异才真正浮现。',
      '## 从一行能读多少字开始',
      '短行让眼睛不停换行，长行让视线在回到左侧时找不到起点。最后留下的那个版本，在笔记本屏幕上每行能装下三十多个汉字。',
      '> 试着把窗口缩到一半，看看自己会不会读错行。',
      '## 让工具退到一边',
      '只在选中文字时出现格式工具。阅读时，页面上只剩标题、正文和一条细细的滚动条。',
      '- 在白天和夜晚分别读一遍',
      '- 记录第一次读错行的位置',
      '- 用一首短诗检查段落间距',
    ].join('\n\n'),
  ],
  ['每日技术点', '离线地图怎样省下重复下载', '把地图分成小块，移动时只请求刚刚进入屏幕的部分。'],
  ['工作总结', '第一版步行路线编辑器', '给路线加入途经点，完成了拖拽排序和撤销。'],
  ['设计札记', '小屏幕上的标题层级', '缩小副标题的对比度，试着用间距标明段落关系。'],
  ['每日技术点', '用索引加快本地检索', '给每个关键词建立一份出现过它的文档清单。'],
  ['设计札记', '从河岸的石头里找一组颜色', '青灰、雾白、松绿，还有傍晚最后一点暖橙。'],
].map(([folder, title, body], i) => ({
  file: '个人同步/笔记/' + folder + '/' + title + '.md',
  text: '# ' + title + '\n\n' + body,
  rev: String(i),
  time: 1776470400 - i * 3600,
}));
const state = {
  notes: [],
  groups: ['未分类', '开发', '阅读', '生活'],
  style: 'w',
  appearance: { auto: false, day: '07:00', night: '19:00' },
  font: 17,
  show: [],
  aiProvider: 'codex',
  autoArt: false,
  tasks: [
    ['完成离线地图的缩放交互', '开发', true],
    ['读完《月球旅行记》最后两章', '阅读'],
    ['整理周末徒步路线', '生活'],
    ['补一组断网重试测试', '开发'],
    ['给窗边的薄荷浇水', '生活', false, true],
  ].map(([title, group, star = false, done = false]) => ({
    title,
    group,
    star,
    done,
    due: date,
    note: '',
  })),
};
const intro =
  '把常走的路线预先下载到设备上。经过隧道或山谷时，即使没有信号，地图依然可以缩放，标记也会留在原处。';
const issue = {
  day: date,
  dates: [date],
  sections: [
    ['新闻', '离线地图，先把路装进口袋', intro],
    [
      '工作',
      '步行路线编辑器的第一版',
      '拖动途经点调整顺序，误操作也能一步撤销。明天带着它去河边走一圈。',
    ],
    [
      '技术',
      '为什么地图只加载眼前的一小块？',
      '把大图切成一格格小图。平移时复用已有部分，只请求刚进入视野的几格。',
    ],
  ].map(([label, title, blurb]) => ({
    label,
    title,
    blurb,
    date,
    source: '本地示例',
    body: '## ' + title + '\n\n' + blurb,
  })),
  ai: {
    headline: '离线地图，先把路装进口袋',
    tech: intro,
    net: '社区图书馆开放散步路线征集，读者可以把一本书和一处街景连在一起。',
    sport: '周末的环湖跑新增亲子组，沿途设置了三个观鸟点。',
    flow: '选择出行范围|下载地图分块|离线读取缓存',
    provider: 'Gemini',
    time: '08:00',
  },
};
const draft = {
  id: 'a'.repeat(32),
  rev: 'demo',
  origin: 'Codex',
  scope: 'personal',
  created: date + 'T09:20:00',
  state: 'ready',
  title: '搜索框怎样跟上打字的速度？',
  body: '在搜索框里输入「山间小路」，可能发出四次查询。如果「山间」的结果最后才到，屏幕就会突然倒回去。\n\n## 等人停一下再查\n\n每敲一个字，就把短暂的倒计时重新开始。等输入停下来，再用完整的关键词搜索。这种做法叫防抖。\n\n## 只显示最后一次请求的结果\n\n给查询按顺序编号。收到结果时，对比它和当前的编号。只有相同，才更新列表。\n\n## 怎样验证\n\n在模拟慢网下让前一次请求晚到，确认列表仍然显示完整关键词的结果。还没在移动网络上测试。',
  card: {
    topic: '搜索交互',
    problem: '旧请求覆盖新结果',
    decision: '等待输入停止，并检查请求编号',
    verified: '模拟过慢网',
  },
};
(async () => {
  const browser = await chromium.launch(process.env.MOON_CHROME ? { channel: 'chrome' } : {});
  try {
    const page = await browser.newPage({
      viewport: { width: 1260, height: 890 },
      deviceScaleFactor: 1.5,
      timezoneId: 'Asia/Shanghai',
      locale: 'zh-CN',
    });
    page.setDefaultTimeout(5000);
    await page.clock.setFixedTime(new Date(date + 'T09:30:00+08:00'));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (r) => r.abort());
    await page.exposeFunction('demoBridge', (i) => {
      if (i.action === 'save') return true;
      const { op } = JSON.parse(i.data);
      const replies = {
        issue,
        draftList: [draft],
        scan: { items: notes, dirs: folders },
        sync: { local: true },
      };
      if (!(op in replies)) throw Error(op);
      return JSON.stringify({ result: replies[op] });
    });
    await page.addInitScript((s) => {
      window.moonState = JSON.stringify(s);
      window.webkit = { messageHandlers: { moon: { postMessage: (i) => window.demoBridge(i) } } };
    }, state);
    await page.goto(pathToFileURL('build/index.html').href);
    await page.waitForSelector('.draftBanner');
    await page.waitForSelector('.headline');
    await page.waitForFunction(() => diskOK && !syncing);
    fs.mkdirSync('docs/images', { recursive: true });
    const click = (a) =>
      page
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click();
    async function shot(name) {
      await page.mouse.move(1, 1);
      await page.waitForTimeout(330);
      await page.screenshot({ path: 'docs/images/' + name + '.png', animations: 'disabled' });
      assert.deepEqual(errors, []);
    }
    await shot('today');
    await click('paper');
    await page.waitForSelector('.mast');
    await shot('daily');
    await click('library');
    await page.waitForSelector('.frow');
    await shot('library');
    await page.locator('.frow').filter({ hasText: '给阅读器' }).first().locator('.fn').click();
    await page.waitForSelector('.editor');
    await shot('editor');
    await click('inbox');
    await click('review:' + draft.id);
    await page.waitForSelector('#readDraft');
    await shot('draft');
    await page.keyboard.press('Escape');
    await click('home');
    await click('theme');
    await shot('night');
    console.log('Rendered six screenshots from synthetic fixtures.');
  } finally {
    await browser.close();
  }
})();
