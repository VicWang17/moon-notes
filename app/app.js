const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s)),
  esc = (t) =>
    String(t)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
const I = (k) => icons[k] || '',
  button = (act, label, icon = '', c = '', title = '') =>
    '<button data-a="' +
    esc(act) +
    '" class="' +
    c +
    '" title="' +
    esc(title || label) +
    '" aria-label="' +
    esc(title || label) +
    '">' +
    I(icon) +
    label +
    '</button>';
let style = 'w',
  view = 'home',
  which = 0,
  focusMode = false,
  timer,
  selectedRange,
  changed = false,
  filter = '',
  font = 16;
const notes = [];
const feed = [],
  cats = [],
  show = [];
const fileTypes = { quick: '随笔', journal: '日记', library: '笔记' },
  navitems = [
    ['home', '今天', 'Sun'],
    ['quick', '随笔', 'Feather'],
    ['journal', '日记', 'CalendarDays'],
    ['library', '笔记', 'NotebookText'],
  ];
const dialog = $('dialog'),
  app = $('#app'),
  topbar = $('#switch');
function toast(t) {
  clearTimeout(timer);
  $('#tip').hidden = false;
  $('#tip').textContent = t;
  timer = setTimeout(() => ($('#tip').hidden = true), 2400);
}
function modal(title, html) {
  dialog.innerHTML =
    '<div class="head"><h2>' +
    title +
    '</h2>' +
    button('close', '', 'X', '', '关闭') +
    '</div>' +
    html;
  if (!dialog.open) dialog.showModal();
}
const native = window.webkit?.messageHandlers?.moon;
const dateKey = (d = new Date()) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
function dayName(day) {
  return new Date(day + 'T12:00:00').toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
}
function shift(day, n) {
  let d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
const storeKey = 'moonnotes-v2.2';
let groups = ['未分类', '开发', '个人', '阅读'],
  group = '',
  status = 'all',
  aiProvider = 'codex',
  autoArt = false,
  report = null;
let tasks = [];
let repoName = '';
let drafts = [],
  checkingInbox = 0,
  reviewing = false;
function draftLabel(d) {
  return d.state === 'ready' ? '待确认' : d.state === 'running' ? 'Gemini 整理中' : '待重试';
}
function draftHome() {
  if (!drafts.length) return '';
  const d = drafts[0];
  return button(
    'inbox',
    '<b>对话沉淀 · ' +
      drafts.length +
      '</b><span>' +
      esc(d.title) +
      '</span><small>' +
      draftLabel(d) +
      '</small>' +
      I('ChevronRight'),
    'Inbox',
    'draftBanner',
    '查看待确认的对话沉淀',
  );
}
function inboxPage() {
  return (
    '<section class="mid draftPage"><div class="head"><h2>待确认 <small>' +
    drafts.length +
    '</small></h2>' +
    button('checkDrafts', '刷新', 'RefreshCw') +
    '</div><p class="sm">Gemini 根据当前对话的要点成稿。采纳前仅保存在本机。</p><div class="queue">' +
    (drafts
      .map((d) =>
        button(
          'review:' + d.id,
          '<div><small>' +
            esc(d.origin) +
            '　·　' +
            esc(d.created.slice(5, 16).replace('T', ' ')) +
            '　·　' +
            (d.scope === 'personal' ? '个人' : '仅本机') +
            '</small><strong>' +
            esc(d.title) +
            '</strong><p>' +
            esc(d.error || d.body?.split('\n')[0] || '等待 Gemini 完成') +
            '</p></div><em>' +
            draftLabel(d) +
            '</em>' +
            I('ChevronRight'),
          'FileText',
          'draftRow',
          d.title,
        ),
      )
      .join('') ||
      '<div class="noDrafts">' +
        I('Inbox') +
        '<h3>还没有待确认的笔记</h3><p>在 Codex、Antigravity 或 Moon Desk 中说「沉淀一下」。</p><p>也可以在 Moon Desk 里输入 /save 加上想记录的主题。</p></div>') +
    '</div></section>'
  );
}
async function pollDrafts(force = false) {
  if (!vault || reviewing) return;
  const seq = ++checkingInbox;
  try {
    const list = await bridge('draftList');
    if (seq !== checkingInbox || reviewing) return;
    if (!force && JSON.stringify(list) === JSON.stringify(drafts)) return;
    drafts = list;
    redrawRail();
    if ($('#pending')) $('#pending').innerHTML = draftHome();
    if (view === 'inbox' && !dialog.open) {
      $('.main').innerHTML = inboxPage();
    }
  } catch (e) {
    if (force) fail(e);
  }
}
function matchDraft(d) {
  const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9一-龥]+/g, '');
  function grams(s) {
    let n = norm(s);
    return new Set(Array.from(n.slice(1), (_, i) => n.slice(i, i + 2)));
  }
  const keys = grams(
    d.title +
      ' ' +
      d.card.topic +
      ' ' +
      d.card.problem +
      ' ' +
      d.card.decision +
      ' ' +
      d.body.slice(0, 120),
  );
  return notes
    .map((n, i) => {
      if (
        n.removed ||
        !n.file ||
        n.pending ||
        n.day ||
        n.file.includes('/日记/') ||
        n.type !== '笔记' ||
        (d.scope !== 'personal' && n.file.startsWith('个人同步/'))
      )
        return null;
      const other = grams(n.name + ' ' + textOf(n.body).slice(0, 170));
      const count = [...other].filter((k) => keys.has(k)).length;
      const exact = norm(n.name) === norm(d.title);
      return exact || (count >= 3 && count / Math.max(1, Math.min(keys.size, other.size)) > 0.11)
        ? { i, n, score: exact ? 2 : count / Math.max(1, Math.sqrt(keys.size * other.size)) }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
function reviewDraft(id) {
  const d = drafts.find((x) => x.id === id);
  if (!d) return pollDrafts(true);
  const ready = d.state === 'ready',
    related = ready ? matchDraft(d) : [];
  const meta =
    esc(d.origin) +
    ' → Gemini　·　' +
    esc(d.created.slice(0, 16).replace('T', ' ')) +
    (d.project ? '　·　' + esc(d.project) : '');
  const card = ['主题', '问题', '选择', '理由', '验证', '下一步']
    .map((l, i) => {
      const s = d.card[['topic', 'problem', 'decision', 'why', 'verified', 'next'][i]];
      return s ? '<p><b>' + l + '</b>　' + esc(s) + '</p>' : '';
    })
    .join('');
  modal(
    '对话沉淀',
    '<section class="reviewNote"><small>' +
      meta +
      '</small>' +
      (d.error ? '<p class="danger">' + esc(d.error) + '</p>' : '') +
      (ready
        ? '<div class="draftToggle"><button id="draftMode" type="button">编辑</button></div><article id="readDraft"></article><section id="editDraft" hidden><input type="text" id="draftTitle" maxlength="120" aria-label="标题"><textarea aria-label="笔记正文" maxlength="30000" id="draftBody"></textarea></section>'
        : '<h3>' + esc(d.title) + '</h3>') +
      '<details ' +
      (!ready ? 'open' : '') +
      '><summary>查看交给 Gemini 的要点</summary>' +
      card +
      '</details>' +
      (related.length
        ? '<label>相似笔记<select id="combineNote"><option value="">新建独立笔记</option>' +
          related
            .map((r) => '<option value="' + r.i + '">追加到 ' + esc(r.n.file) + '</option>')
            .join('') +
          '</select></label><details id="original" hidden><summary>查看原笔记</summary><pre></pre></details>'
        : '') +
      (ready && d.scope === 'personal'
        ? '<label><input type="checkbox" id="uploadDraft" checked> 保存到个人同步区（配置私有仓库后上传）</label>'
        : '<p class="sm">仅本机保存，工作资料不会自动同步。</p>') +
      '<div class="row reviewBar">' +
      button('dropDraft:' + id, '放弃', 'Trash2', 'danger') +
      (d.state === 'running'
        ? button('close', '稍后查看')
        : button('redoDraft:' + id, ready ? '重新成稿' : '重试', 'RefreshCw')) +
      '<i></i>' +
      (ready
        ? button('holdDraft:' + id, '保存草稿') +
          button('keepDraft:' + id, '采纳到本机', 'Check', 'primary')
        : '') +
      '</div></section>',
  );
  if (!ready) return;
  $('#draftTitle').value = d.title;
  $('#draftBody').value = d.body;
  const draw = () => {
    const title = esc($('#draftTitle').value),
      body = $('#draftBody').value;
    $('#readDraft').innerHTML =
      '<h2>' + title + '</h2>' + parseFile({ file: '预览.md', text: body, time: 0 }).body;
  };
  draw();
  $('#draftMode').onclick = () => {
    const edit = $('#editDraft').hidden;
    $('#editDraft').hidden = !edit;
    $('#readDraft').hidden = edit;
    $('#draftMode').textContent = edit ? '预览' : '编辑';
    if (edit) $('#draftBody').focus();
    else draw();
  };
  const pick = $('#combineNote'),
    check = $('#uploadDraft');
  const changed = () => {
    const n = pick?.value ? notes[+pick.value] : null;
    if (check) {
      check.disabled = !!n;
      if (n) check.checked = n.file.startsWith(cloudRoot + '/');
    }
    if (pick) {
      $('#original').hidden = !n;
      $('#original pre').textContent = n ? textOf(n.body).slice(0, 5000) : '';
    }
    $('.reviewBar .primary').textContent = n
      ? check?.checked
        ? repoName
          ? '追加并同步'
          : '追加到个人区'
        : '追加到本机'
      : check?.checked
        ? repoName
          ? '采纳并同步'
          : '采纳到个人区'
        : '采纳到本机';
  };
  if (pick) pick.onchange = changed;
  if (check) check.onchange = changed;
  if (check) changed();
}
async function handleDraft(a, b) {
  if (a === 'cancelPrompt') {
    $('#draftConfirm')?.remove();
    return;
  }
  if (a === 'inbox') {
    move('inbox');
    await pollDrafts(true);
    return;
  }
  if (a === 'checkDrafts') return pollDrafts(true);
  if (a === 'review') return reviewDraft(b);
  const d = drafts.find((x) => x.id === b);
  if (!d || reviewing) return;
  if (a === 'dropDraft' || (a === 'redoDraft' && d.body)) {
    if (
      $('#draftTitle') &&
      ($('#draftTitle').value !== d.title || $('#draftBody').value !== d.body)
    ) {
      let box = $('.reviewNote'),
        existing = $('#draftConfirm');
      if (existing) existing.remove();
      const confirm = document.createElement('div');
      confirm.id = 'draftConfirm';
      confirm.innerHTML =
        '<p>有未保存的编辑。继续会丢失本次编辑。</p>' +
        button('cancelPrompt', '返回编辑') +
        button(
          (a === 'dropDraft' ? 'discardDraft:' : 'rebuildDraft:') + b,
          a === 'dropDraft' ? '确认放弃' : '确认重新成稿',
          '',
          'danger',
        );
      box.append(confirm);
      confirm.scrollIntoView({ block: 'nearest' });
      return;
    }
  }
  if (a === 'dropDraft') {
    modal(
      '放弃这份草稿？',
      '<p>本机会删除草稿和整理要点。已保存的笔记不受影响。</p>' +
        button('review:' + b, '返回') +
        button('discardDraft:' + b, '确认放弃', 'Trash2', 'danger'),
    );
    return;
  }
  if (a === 'redoDraft' && d.body) {
    modal(
      '用 Gemini 重新成稿？',
      '<p>会重新提交原来的要点。成功后替换当前草稿，未保存的编辑会丢失。</p>' +
        button('review:' + b, '返回') +
        button('rebuildDraft:' + b, '重新成稿', 'RefreshCw'),
    );
    return;
  }
  const q = { id: b, rev: d.rev };
  if (a === 'keepDraft' || a === 'holdDraft') {
    q.title = $('#draftTitle').value;
    q.body = $('#draftBody').value;
    q.sync = !!$('#uploadDraft')?.checked;
    if ($('#combineNote')?.value) {
      const n = notes[+$('#combineNote').value];
      q.append = n.file;
      q.targetRev = n.rev;
    }
  }
  reviewing = true;
  const retry = a === 'redoDraft' || a === 'rebuildDraft';
  if (retry)
    modal('Gemini 正在整理', '<p id="waitingNote">可以关闭窗口继续阅读，完成后到待确认查看。</p>');
  try {
    const r = await bridge(
      retry
        ? 'draftRetry'
        : a === 'keepDraft'
          ? 'draftAccept'
          : a === 'holdDraft'
            ? 'draftEdit'
            : 'draftDiscard',
      q,
    );
    if (dialog.open && (!retry || $('#waitingNote'))) dialog.close();
    if (a === 'keepDraft') {
      await scanVault();
      if (q.sync) planSync();
      toast('已保存到 ' + r.file);
    } else
      toast(
        retry ? r.error || 'Gemini 已完成草稿' : a === 'holdDraft' ? '草稿已保存' : '已放弃草稿',
      );
  } finally {
    reviewing = false;
    await pollDrafts(true);
  }
}

let railHidden = false,
  peek = false,
  folded = new Set(),
  orderBy = 'recent',
  stack = [],
  future = [],
  restoring = false,
  taskDraft = '';
const screens = [
  ['home', '今天', 'Sun'],
  ['paper', '月光日报', 'Newspaper'],
  ['tasks', '待办事项', 'CircleCheck'],
  ['quick', '随笔', 'Feather'],
  ['journal', '日记', 'CalendarDays'],
  ['library', '全部笔记', 'NotebookText'],
];
function narrow() {
  return innerWidth < 915;
}
function visibleRail() {
  return !focusMode && (narrow() ? peek : !railHidden);
}
function here() {
  return { view, which, folder, pageIdx, dayPick, filter, scroll: $('.main')?.scrollTop || 0 };
}
function nameOfPage() {
  if (view === 'inbox') return '对话沉淀';
  if (view === 'edit') return notes[which]?.type || '笔记';
  if (view === 'library') return '文件管理';
  if (view === 'press') return '阅读';
  if (view === 'quick') return '随笔';
  if (view === 'tasks') return '清单';
  return screens.find((row) => row[0] === (view === 'press' ? 'paper' : view))?.[1] || '今天';
}
function updateToolbar() {
  const on = visibleRail();
  document.body.classList.toggle('hasRail', on);
  document.body.classList.toggle('overlay', on && narrow());
  document.body.classList.toggle('desktop', !!window.moonDesktop);
  const title = nameOfPage();
  if (window.moonDesktop)
    native
      .postMessage({
        action: 'chrome',
        title,
        rail: on && !narrow() ? '1' : '0',
        back: stack.length ? '1' : '0',
        forward: future.length ? '1' : '0',
        theme: style,
      })
      .catch(() => {});
  else if ($('.standin'))
    $('.standin').innerHTML =
      button('rail', '', 'PanelLeft', '', '切换侧栏') +
      button('back', '', 'ChevronLeft', '', '后退') +
      button('forward', '', 'ChevronRight', '', '前进') +
      '<b>' +
      esc(title) +
      '</b><i></i>' +
      button('search', '', 'Search', '', '搜索笔记') +
      button('compose', '', 'SquarePen', '', '写随笔') +
      button('new', '', 'Plus', '', '新建');
}
function toggleRail() {
  if (focusMode) {
    act('focus');
    return;
  }
  if (narrow()) peek = !peek;
  else {
    railHidden = !railHidden;
    save();
  }
  updateToolbar();
}
function sectionLink(a, title, icon) {
  const active =
    view === 'press'
      ? 'paper'
      : view === 'edit'
        ? Object.keys(fileTypes).find((k) => fileTypes[k] === notes[which]?.type)
        : view;
  const count =
    a === 'inbox' ? drafts.length : a === 'tasks' ? tasks.filter((t) => !t.done).length : 0;
  return button(
    a,
    '<span>' + title + '</span>' + (count ? '<em>' + count + '</em>' : ''),
    icon,
    active === a && !(a === 'library' && folder && view === 'library') ? 'current' : '',
    title,
  );
}
function folderTree() {
  const result = [];
  const walk = (node, d) => {
    const ix = dirs.indexOf(node),
      kids = dirs.filter((k) => dirName(k) === node && k.includes('/')),
      shut = folded.has(node);
    if (ix < 0 || d > 24) return;
    result.push(
      '<div style="--depth:' +
        Math.min(d, 5) +
        '" class="branch ' +
        (view === 'library' && folder === node ? 'current' : '') +
        '">' +
        (kids.length
          ? button(
              'fold:' + ix,
              '',
              shut ? 'ChevronRight' : 'ChevronDown',
              'fold',
              shut ? '展开' : '收起',
            )
          : '<i></i>') +
        button(
          'dir:' + ix,
          '<span>' + esc(baseName(node)) + '</span>',
          d ? 'Folder' : node === cloudRoot ? 'Cloud' : 'HardDrive',
          'directory',
          node,
        ) +
        '</div>',
    );
    if (!shut) kids.forEach((k) => walk(k, d + 1));
  };
  [cloudRoot, localRoot].forEach((k) => walk(k, 0));
  return result.join('');
}
function shortStatus(s) {
  return s.replace(/^(已同步) \d+\/\d+ /, '$1 ');
}
function railBody() {
  return (
    '<div class="railScroll"><div class="railLabel">工作区</div>' +
    screens
      .slice(0, 3)
      .map((r) => sectionLink(...r))
      .join('') +
    (vault ? sectionLink('inbox', '待确认', 'Inbox') : '') +
    '<div class="railLabel">写作</div>' +
    screens
      .slice(3)
      .map((r) => sectionLink(...r))
      .join('') +
    (vault
      ? '<div class="railLabel">文件夹' +
        button('mkdir', '', 'FolderPlus', '', '新建文件夹') +
        '</div><div class="branches">' +
        folderTree() +
        '</div>'
      : '') +
    '</div><div class="railFoot">' +
    (vault
      ? button(
          'sync',
          '<span class="syncHint">' + esc(shortStatus(syncHint)) + '</span>',
          'CloudCheck',
          'vaultHint',
          'GitHub 私有同步',
        )
      : '') +
    button(
      'theme',
      '',
      style === 'w' ? 'MoonStar' : 'Sun',
      '',
      '切换到' + (style === 'w' ? '终端' : '纸间'),
    ) +
    button('about', '', 'Settings', '', '设置 ⌘,') +
    '</div>'
  );
}
function redrawRail() {
  let r = $('#rail');
  if (!r) return;
  let h = $('.railScroll').scrollTop;
  r.innerHTML = railBody();
  $('.railScroll').scrollTop = h;
}
function remember() {
  if (restoring) return;
  stack.push(here());
  if (stack.length > 80) stack.shift();
  future = [];
}
async function revisit(back) {
  const src = back ? stack : future,
    dst = back ? future : stack;
  let rec = src.pop();
  while (rec && rec.view === 'edit' && notes[rec.which]?.removed) rec = src.pop();
  if (!rec) {
    updateToolbar();
    return;
  }
  dst.push(here());
  restoring = true;
  try {
    folder = rec.folder;
    pageIdx = rec.pageIdx;
    if (['press', 'home'].includes(rec.view) && dayPick !== rec.dayPick)
      await readIssue(rec.dayPick);
    move(rec.view, rec.which);
    if (rec.filter && $('#find')) {
      filter = rec.filter;
      $('#find').value = filter;
      $('#results').innerHTML = list();
    }
    $('.main').scrollTop = rec.scroll;
  } finally {
    restoring = false;
    updateToolbar();
  }
}
function banner() {
  const date = new Date(),
    mm = date.getMonth() + 1,
    dd = date.getDate(),
    w = date.toLocaleDateString('zh-CN', { weekday: 'long' });
  return (
    '<section class="land"><canvas id="scene" aria-hidden="true"></canvas><div class="landText"><div>' +
    date.getFullYear() +
    ' 年　·　' +
    w +
    '</div><h1>' +
    mm +
    '<span> 月 </span>' +
    dd +
    '<span> 日</span></h1></div></section>'
  );
}
function newPaper() {
  if (edition && !edition.sections.some((s) => s.body))
    return (
      '<section class="digest"><div class="head"><h2>月光日报</h2>' +
      button('recheck', '刷新', 'RefreshCw') +
      '</div><h3>今天的版面，留给你的阅读和思考。</h3><p>把日期命名的 Markdown 稿件放进「稿件」下的新闻、工作或技术目录。阅读原稿无需 AI。</p>' +
      button('root', '打开数据目录', 'FolderOpen') +
      recapButton() +
      recapInfo() +
      '</section>'
    );
  if (!edition)
    return (
      '<div class="head"><h2>月光日报</h2>' +
      button('recheck', '刷新', 'RefreshCw') +
      '</div><p class="sm">' +
      esc(issueError || '正在读取本机稿件…') +
      '</p>'
    );
  const [news, work, tech] = edition.sections,
    h = edition.ai || {};
  const teaser = (s, i, icon) =>
    button(
      'section:' + i,
      '<i>' +
        I(icon) +
        '</i><div><small>' +
        s.label +
        (s.date ? '　·　' + esc(s.date.slice(5).replace('-', ' 月 ')) + ' 日' : '') +
        '</small><strong>' +
        esc(s.title) +
        '</strong><p>' +
        esc(s.blurb || '等待本期稿件') +
        '</p></div>' +
        I('ChevronRight'),
      '',
      'story',
      s.title,
    );
  return (
    '<section class="digest"><div class="head"><h2>月光日报</h2><div class="row">' +
    button('paper', '阅读本期' + I('ArrowUpRight'), '', 'openPress', '阅读本期') +
    button('morePaper', '', 'Ellipsis', '', '日报操作') +
    '</div></div>' +
    button(
      'section:0',
      '<div><small>' +
        I('Zap') +
        ' 技术头条</small><strong>' +
        esc(h.headline || news.title) +
        '</strong><p>' +
        esc(h.tech || news.blurb || '等待新闻更新') +
        '</p></div>',
      '',
      'headline',
      h.headline || news.title,
    ) +
    teaser(work, 1, 'BriefcaseBusiness') +
    teaser(tech, 2, 'CodeXml') +
    '<div class="under">' +
    artButton() +
    (edition.picture ? button('picture', '整版图片', 'Image') : '') +
    (pressing ? '<span>正在编排…</span>' : '') +
    '</div>' +
    recapLine() +
    '<div class="sm danger">' +
    esc(
      edition.review?.error ||
        edition.review?.sync ||
        issueError ||
        edition.error ||
        edition.figureError ||
        '',
    ) +
    '</div></section>'
  );
}
function filesPage() {
  const actions =
    (folder
      ? button('reveal', '', 'FolderOpen', '', '在 Finder 打开') +
        (folder.includes('/')
          ? button('renameDir', '', 'Pencil', '', '重命名文件夹') +
            button('delDir', '', 'Trash2', '', '移除空目录')
          : '')
      : '') +
    button('refresh', '', 'RefreshCw', '', '重新读取') +
    button('mkdir', '', 'FolderPlus', '', '新建文件夹') +
    button('import', '', 'FilePlus2', '', '导入文件到仅本机') +
    button('folder', '', 'FolderInput', '', '导入文件夹到仅本机') +
    button('newfile', '新建笔记', 'Plus', 'primary');
  return (
    '<section class="mid files"><div class="head"><div class="crumbs">' +
    button('library', folder ? '笔记' : '全部笔记', 'Files') +
    (folder
      ? folder
          .split('/')
          .map(
            (s, i, a) =>
              I('ChevronRight') +
              button('dir:' + dirs.indexOf(a.slice(0, i + 1).join('/')), esc(s)),
          )
          .join('')
      : '') +
    '</div><div class="btns">' +
    actions +
    '</div></div><div class="searchrow"><div class="search">' +
    I('Search') +
    '<input id="find" value="' +
    esc(filter) +
    '" type="search" placeholder="在此处搜索…" aria-label="搜索文件"></div><label>' +
    I('ArrowDownUp') +
    '<select id="sort" aria-label="文件排序"><option value="recent">最近修改</option><option value="name" ' +
    (orderBy === 'name' ? 'selected' : '') +
    '>名称</option></select></label></div><div class="filelabels"><span>名称</span><span>文件夹</span><span>修改时间</span></div><div id="results">' +
    fileRows() +
    '</div><div class="storage">' +
    button('bin', '回收站', 'Trash2') +
    '<span>导入的文件默认保存在「仅本机」</span></div></section>'
  );
}
function fileRows() {
  const rows = notes
    .map((n, i) => ({ ...n, i }))
    .filter(
      (n) =>
        !n.removed &&
        !n.transient &&
        (!folder || n.file?.startsWith(folder + '/')) &&
        (n.name + ' ' + n.file + ' ' + textOf(n.body)).toLowerCase().includes(filter.toLowerCase()),
    )
    .sort((a, b) =>
      orderBy === 'name'
        ? baseName(a.file || a.name).localeCompare(baseName(b.file || b.name), 'zh-CN')
        : (b.mtime || 0) - (a.mtime || 0),
    );
  return (
    rows
      .map((n) => {
        const d = n.mtime ? new Date(n.mtime * 1000) : null;
        const stamp = d
          ? dateKey(d) === dateKey()
            ? '今天 ' + d.toTimeString().slice(0, 5)
            : d.toLocaleDateString('zh-CN')
          : n.date;
        return (
          '<div class="frow">' +
          button(
            'read:' + n.i,
            '<b>' +
              I(n.day ? 'CalendarDays' : n.type === '随笔' ? 'Feather' : 'FileText') +
              esc(baseName(n.file || n.name)) +
              '</b><span>' +
              esc(n.file ? dirName(n.file) : '写入中') +
              '</span><small>' +
              esc(stamp) +
              '</small>',
            '',
            'fn',
            baseName(n.file || n.name),
          ) +
          button('manage:' + n.i, '', 'Ellipsis', '', '文件操作') +
          '</div>'
        );
      })
      .join('') ||
    '<div class="empty sm">' +
      (filter ? '没有找到匹配的笔记' : '文件夹为空，点击「新建笔记」开始写作。') +
      '</div>'
  );
}
function deskSearch() {
  readEditor();
  modal(
    '搜索笔记',
    '<div class="search">' +
      I('Search') +
      '<input type="search" id="palette" placeholder="输入标题、内容或路径" autocomplete="off"></div><div id="hits"></div><footer>↑ ↓ 选择　　↩ 打开　　Esc 关闭</footer>',
  );
  const input = $('#palette');
  function find() {
    const query = input.value.toLowerCase().trim();
    $('#hits').innerHTML =
      notes
        .map((n, i) => ({ ...n, i }))
        .filter(
          (n) =>
            !n.removed &&
            !n.transient &&
            (!n.day || n.day <= dateKey()) &&
            (!query || [n.name, n.file, textOf(n.body)].join(' ').toLowerCase().includes(query)),
        )
        .sort((a, b) => (b.mtime || 0) - (a.mtime || 0))
        .slice(0, 50)
        .map((n, i) =>
          button(
            'read:' + n.i,
            '<div><b>' +
              esc(n.name) +
              '</b><small>' +
              esc(
                n.file && /\/(工作总结|每日技术点)\//.test(n.file)
                  ? baseName(n.file)
                  : n.file
                    ? dirName(n.file)
                    : n.type,
              ) +
              '</small></div>',
            n.day ? 'CalendarDays' : 'FileText',
            i ? 'hit' : 'hit lit',
            n.name,
          ),
        )
        .join('') || '<p class="sm empty">没有找到匹配的笔记</p>';
  }
  input.oninput = find;
  input.onkeydown = (e) => {
    if (e.isComposing) return;
    const rows = $$('#hits .hit'),
      i = rows.findIndex((x) => x.classList.contains('lit'));
    if (!rows.length) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      rows[i]?.click();
      return;
    }
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowUp' ? -1 : 1) + rows.length) % rows.length;
    rows[i].classList.remove('lit');
    rows[n].classList.add('lit');
    rows[n].scrollIntoView({ block: 'nearest' });
  };
  find();
  input.focus();
}
function deskAction(a, b) {
  if (
    [
      'cancelPrompt',
      'inbox',
      'checkDrafts',
      'review',
      'dropDraft',
      'discardDraft',
      'redoDraft',
      'rebuildDraft',
      'holdDraft',
      'keepDraft',
    ].includes(a)
  ) {
    handleDraft(a, b).catch(fail);
    return true;
  }
  if (a === 'mkdir' && view !== 'library') {
    if (peek) {
      peek = false;
      updateToolbar();
    }
    nameForm('mkdir');
    return true;
  }

  if (a === 'rail') {
    toggleRail();
    return true;
  }
  if (a === 'back' || a === 'forward') {
    revisit(a === 'back');
    return true;
  }
  if (a === 'compose') {
    act('create:随笔');
    return true;
  }
  if (a === 'tasks') {
    move('tasks');
    return true;
  }
  if (a === 'search') {
    deskSearch();
    return true;
  }
  if (a === 'fold') {
    let d = dirs[b];
    if (folded.has(d)) folded.delete(d);
    else folded.add(d);
    redrawRail();
    return true;
  }
  if (a === 'dir') {
    const d = b === 'all' ? '' : dirs[b];
    if (d == null) return true;
    remember();
    folder = d;
    folded.delete(d);
    restoring = true;
    move('library');
    restoring = false;
    return true;
  }
  if (a === 'library' && vault) {
    remember();
    folder = '';
    restoring = true;
    move('library');
    restoring = false;
    return true;
  }
  if (a === 'paper' && !edition) {
    toast('正在读取日报');
    readIssue();
    return true;
  }
  if (a === 'morePaper') {
    modal(
      '日报操作',
      recapLine() +
        '<div class="options">' +
        button('archive', '查看往期', 'History') +
        recapButton() +
        button('recheck', '刷新原稿', 'RefreshCw') +
        button(
          'publish',
          pressing ? '正在生成…' : edition.ai?.headline ? '重新编排' : '生成本期',
          'Sparkles',
        ) +
        '</div>',
    );
    return true;
  }
  if (a === 'new') {
    modal(
      '新建',
      '<div class="options">' +
        [
          ['compose', '随笔', 'Feather', '⇧⌘N'],
          ['journal', '今日日记', 'CalendarDays', '⌘J'],
          ['create:笔记', '笔记', 'NotebookText', ''],
          ['taskEdit:new', '待办事项', 'CircleCheck', '⌘T'],
        ]
          .map(([k, n, i, s]) => button(k, n + '<kbd>' + s + '</kbd>', i, '', n))
          .join('') +
        '</div>',
    );
    return true;
  }
  if (a === 'theme') {
    applyAppearance(true);
    return true;
  }
  if ((a === 'focus' && view !== 'edit') || (a === 'download' && view !== 'edit')) {
    toast('请先打开笔记');
    return true;
  }
  if (a === 'focus') {
    focusMode = !focusMode;
    document.body.classList.toggle('focus', focusMode);
    const t = $('[data-a=focus]');
    t.innerHTML = I(focusMode ? 'Minimize2' : 'Scan');
    updateToolbar();
    $('.editor').focus({ preventScroll: true });
    return true;
  }
  if ((a === 'publish' || a === 'recheck') && dialog.open) dialog.close();
  if (a === 'home' && view !== 'home') {
    remember();
    restoring = true;
    move('home');
    restoring = false;
    dayPick = '';
    readIssue();
    return true;
  }
  return false;
}
window.moonAction = (a) => {
  if (dialog.open) return;
  act(a);
};
window.addEventListener('resize', () => {
  if (!narrow()) peek = false;
  updateToolbar();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'sort') {
    orderBy = e.target.value;
    $('#results').innerHTML = fileRows();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.matches('#task input')) taskDraft = e.target.value;
});
document.addEventListener(
  'keydown',
  (e) => {
    if (dialog.open || e.isComposing) return;
    if (e.key === 'Escape' && peek) {
      toggleRail();
      return;
    }
    if (!e.metaKey && !e.ctrlKey) return;
    const cmd =
      e.code === 'KeyS' && e.altKey
        ? 'rail'
        : e.code === 'KeyN' && e.shiftKey
          ? 'compose'
          : e.code === 'KeyF' && e.shiftKey
            ? 'focus'
            : {
                '[': 'back',
                ']': 'forward',
                ',': 'about',
                1: 'home',
                2: 'paper',
                3: 'tasks',
                4: 'quick',
                5: 'journal',
                6: 'library',
              }[e.key];
    if (cmd) {
      e.preventDefault();
      e.stopImmediatePropagation();
      act(cmd);
    }
  },
  true,
);

document.addEventListener('contextmenu', (e) => {
  if (!vault) return;
  const el = e.target.closest('.files .fn, .managed .entry, #hits [data-a^="read:"]');
  if (!el) return;
  e.preventDefault();
  act('manage:' + (el.closest('[data-doc]')?.dataset.doc ?? el.dataset.a.split(':')[1]));
});

let todoBase = null,
  taskSignature = '',
  retryTasks = false;
function todoSnapshot() {
  for (const t of tasks)
    if (!t.id)
      t.id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('');
  return { tasks, groups };
}
function trackTasks() {
  const sig = JSON.stringify(todoSnapshot());
  if (taskSignature && taskSignature !== sig) planSync();
  taskSignature = sig;
}
function applyTodos(x, sent) {
  if (!x.todo) return;
  if (
    sent !== JSON.stringify(todoSnapshot()) ||
    (dialog.open && ($('#taskEdit') || $('#newgroup') || $('[data-a^="confirm:"]')))
  ) {
    retryTasks = true;
    return;
  }
  const sig = JSON.stringify(x.todo);
  todoBase = x.todo;
  tasks = x.todo.tasks.map((t) => ({ ...t }));
  groups = [...x.todo.groups];
  if (group && !groups.includes(group)) group = '';
  taskSignature = JSON.stringify({ tasks, groups });
  if (sig !== sent && ['home', 'tasks'].includes(view)) {
    const input = $('#task input'),
      focused = input?.matches(':focus'),
      pos = input?.selectionStart;
    render();
    if (focused && $('#task input')) {
      $('#task input').focus();
      $('#task input').setSelectionRange(pos, pos);
    }
  }
  if (x.taskConflict) toast('两台设备同时编辑了待办，已保留修改，请核对清单');
}

// A manual choice lasts until the next scheduled change, including across restarts.
const appearance = { auto: true, day: '07:00', night: '19:00', until: 0 };
const validClock = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function loadAppearance(d) {
  if (!d || !validClock(d.day) || !validClock(d.night) || d.day === d.night) return;
  Object.assign(appearance, {
    auto: d.auto === true,
    day: d.day,
    night: d.night,
    until: Number.isFinite(d.until) ? d.until : 0,
  });
}
function themeSchedule(now) {
  const transitions = [];
  for (const [clock, mode] of [
    [appearance.day, 'w'],
    [appearance.night, 't'],
  ]) {
    const [hour, minute] = clock.split(':').map(Number);
    for (const offset of [-1, 0, 1]) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute);
      transitions.push({ at: at.getTime(), mode });
    }
  }
  transitions.sort((a, b) => a.at - b.at);
  const i = transitions.findIndex((x) => x.at > now.getTime());
  return { mode: transitions[i - 1].mode, next: transitions[i].at };
}
let appearanceTimer;
function applyAppearance(manual = false, initial = false) {
  clearTimeout(appearanceTimer);
  const now = new Date();
  const { mode, next } = themeSchedule(now);
  if (manual) appearance.until = appearance.auto ? next : 0;
  else if (appearance.until <= now.getTime() || appearance.until > next) appearance.until = 0;
  const target = manual
    ? style === 'w'
      ? 't'
      : 'w'
    : appearance.auto && !appearance.until
      ? mode
      : style;
  if (appearance.auto) {
    const deadline = appearance.until || next;
    appearanceTimer = setTimeout(
      () => applyAppearance(),
      Math.min(60000, deadline - now.getTime() + 20),
    );
  }
  if (initial) {
    style = target;
    return;
  }
  if (target === style) return;
  style = target;
  document.body.dataset.s = style;
  if ($('#scene')) landscape($('#scene'));
  redrawRail();
  updateToolbar();
  save();
}
window.addEventListener('focus', () => applyAppearance());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) applyAppearance();
});
function appearanceFields() {
  return (
    '<section class="appearance"><label><input type="checkbox" id="autoTheme" ' +
    (appearance.auto ? 'checked' : '') +
    '> 按时间切换外观</label>' +
    '<div class="themeTimes"><label>纸间 · 亮色<input type="time" id="lightAt" value="' +
    appearance.day +
    '"></label>' +
    '<label>终端 · 暗色<input type="time" id="darkAt" value="' +
    appearance.night +
    '"></label></div>' +
    '<p id="themeHelp" role="status">按 Mac 本地时间切换。手动换肤会保持到下个切换点。</p></section>'
  );
}
function saveAppearance() {
  const auto = $('#autoTheme').checked,
    day = $('#lightAt').value,
    night = $('#darkAt').value;
  if (auto && (!validClock(day) || !validClock(night) || day === night)) {
    $('#themeHelp').textContent = '请设置两个不同的切换时间。';
    $('#themeHelp').classList.add('danger');
    return false;
  }
  if (auto !== appearance.auto || day !== appearance.day || night !== appearance.night) {
    if (validClock(day) && validClock(night) && day !== night)
      Object.assign(appearance, { day, night });
    appearance.auto = auto;
    appearance.until = 0;
    applyAppearance();
  }
  return true;
}

let loaded = true,
  serial = 0,
  chosen = [];
try {
  const stored = native ? window.moonState : localStorage.getItem(storeKey);
  if (stored) {
    const d = JSON.parse(stored);
    notes.splice(0, notes.length, ...d.notes);
    tasks = d.tasks;
    groups = d.groups;
    todoBase = d.todoBase || null;
    style = d.style;
    loadAppearance(d.appearance);
    railHidden = !!d.railHidden;
    font = d.font;
    show.splice(0, show.length, ...d.show);
    aiProvider = d.aiProvider;
    autoArt = d.autoArt === true;
    report = d.report;
    chosen = d.chosen || [];
  }
  if (!stored && native && !window.testing) {
    notes.length = 0;
    tasks = [];
    groups = ['未分类'];
  }
} catch (e) {
  loaded = false;
}
applyAppearance(false, true);
function save() {
  if (!loaded) {
    toast('无法读取本地数据，已暂停保存。请导出副本。');
    return;
  }
  if (vault) trackTasks();
  const id = ++serial;
  const indicator = (t) => {
    if (id === serial && $('#save'))
      $('#save').textContent = notes[which]?.transient ? '写下内容后自动保存' : t;
  };
  try {
    const saved = notes.filter((n) => !n.transient && !n.removed);
    const data = JSON.stringify({
      notes: saved,
      tasks,
      groups,
      todoBase,
      style,
      appearance,
      font,
      show,
      aiProvider,
      autoArt,
      report,
      chosen: chosen.map((i) => saved.indexOf(notes[i])).filter((i) => i >= 0),
      railHidden,
    });
    if (native) {
      indicator('保存中');
      native
        .postMessage({ action: 'save', data })
        .then(() => indicator('已存到本机'))
        .catch(() => {
          indicator('保存失败');
          toast('保存失败，请导出副本');
        });
    } else {
      localStorage.setItem(storeKey, data);
      indicator('已存在此浏览器');
    }
  } catch (e) {
    indicator('未保存');
    toast('存储空间不足或被禁用，请导出副本');
  }
}
const localRoot = '仅本机',
  cloudRoot = '个人同步',
  localBox = localRoot + '/笔记',
  cloudBox = cloudRoot + '/笔记';
if (native && !window.testing && loaded)
  for (const n of notes)
    if (!n.file && !n.target && !n.removed) {
      n.target =
        n.type === '日记'
          ? cloudRoot + '/日记'
          : n.type === '随笔'
            ? cloudRoot + '/随笔'
            : cloudBox + '/旧版笔记';
      n.pending = 1;
    }
let dirs = [cloudRoot, cloudBox, cloudRoot + '/日记', cloudRoot + '/随笔', localRoot, localBox],
  folder = '',
  syncing = false,
  lastSync = '',
  syncHint = '检查中',
  diskOK = false,
  syncTimer,
  writeTimer,
  writeChain = Promise.resolve(),
  dirtySeq = 0;
const vault = native && !window.testing;
async function bridge(op, p = {}) {
  if (!vault) throw Error('请在 Mac 应用使用此功能');
  const out = JSON.parse(
    await native.postMessage({ action: 'vault', data: JSON.stringify({ op, ...p }) }),
  );
  if (out.error) throw Error(out.error);
  return out.result;
}
const dirName = (s) => s.slice(0, s.lastIndexOf('/')),
  baseName = (s) => s.split('/').at(-1);
const goodName = (s) =>
  s
    .replace(/[\\/:\x00-\x1f]/g, '-')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 65) || '未命名';
function docMD(n) {
  if (n.raw != null && !n.markdownEdited) return n.raw;
  const box = document.createElement('div');
  box.innerHTML = n.body;
  const name = n.day || n.name;
  const source = n.raw || '';
  const match = source.match(/^# ([^\r\n]*)(?:\r?\n|$)/);
  const header = match && n.name === n.originalName ? match[1] : name;
  const prefix = !match && source && n.name === n.originalName ? '' : '# ' + header + '\n\n';
  return prefix + Markdown.stringify(box, source.slice(match?.[0].length || 0)) + '\n';
}
function parseFile(f) {
  let lines = f.text.split(/\r?\n/),
    name = baseName(f.file).slice(0, -3);
  if (lines[0]?.startsWith('# ')) name = lines.shift().slice(2);
  if (f.file.includes('/工作总结/') && name === '每日工作内容')
    name = baseName(f.file).slice(0, -3);
  const day = f.file.match(/\/日记\/(\d{4}-\d\d-\d\d)\.md$/)?.[1];
  const body = Markdown.html(lines.join('\n')) || '<p><br></p>';
  return {
    mdVersion: Markdown.version,
    markdownEdited: false,
    originalName: day ? dayName(day) : name,
    name: day ? dayName(day) : name,
    body,
    day,
    type: day ? '日记' : f.file.includes('/随笔/') ? '随笔' : '笔记',
    date: day || dateKey(new Date(f.time * 1000)),
    file: f.file,
    rev: f.rev,
    from: dirName(f.file),
    desc: lines.join(' ').trim().slice(0, 90),
    raw: f.text,
    mtime: f.time,
  };
}
function stage(n) {
  if (n.transient) {
    if (!textOf(n.body).trim() && !n.body.includes('<img')) return;
    delete n.transient;
  }
  if (!vault || !loaded || n.removed) return;
  n.pending = ++dirtySeq;
  n.mtime = Date.now() / 1000;
  if (!n.file && !n.target) n.target = cloudBox;
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => flushFiles(), 650);
}
function flushFiles() {
  if (!vault) return Promise.resolve();
  clearTimeout(writeTimer);
  writeChain = writeChain
    .then(async () => {
      if (!diskOK) return;
      for (let n of notes.filter((v) => v.pending && !v.removed)) {
        const id = n.pending,
          file = n.file || n.target + '/' + (n.day || goodName(n.name)) + '.md';
        const ret = await bridge('write', { file, text: docMD(n), rev: n.rev, new: !n.file });
        n.file = ret.file;
        n.rev = ret.rev;
        n.from = dirName(n.file);
        if (n.pending === id) delete n.pending;
        if (ret.conflict) toast('外部文件已更改，已保留两份，请检查「本地修订」');
        if (n.file.startsWith(cloudRoot + '/')) planSync();
        if (!dirs.includes(dirName(n.file))) dirs.push(dirName(n.file));
        if (view === 'library' && $('#results')) $('#results').innerHTML = fileRows();
        save();
      }
    })
    .catch((e) => {
      toast('Markdown 未写入 · ' + e.message);
      setSync('写入失败，请重试');
    });
  return writeChain;
}
function setSync(s) {
  syncHint = s;
  $$('.syncHint').forEach((x) => (x.textContent = x.closest('#rail') ? shortStatus(s) : s));
}
function planSync() {
  if (!repoName && syncHint === '本机模式') return;
  setSync('待上传');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(), 23000);
}
async function scanVault() {
  const info = await bridge('scan');
  dirs = [
    ...new Set([
      cloudRoot,
      cloudBox,
      cloudRoot + '/随笔',
      cloudRoot + '/日记',
      localRoot,
      localBox,
      ...info.dirs,
    ]),
  ].sort();
  const found = new Set();
  for (const f of info.items) {
    let n = notes.find((x) => x.file === f.file && !x.removed);
    found.add(f.file);
    if (!n) {
      const parsed = parseFile(f);
      const blank =
        parsed.day &&
        notes.find((x) => x.transient && x.day === parsed.day && x.target === parsed.from);
      if (blank) {
        Object.assign(blank, parsed);
        delete blank.transient;
        if (view === 'edit' && blank === notes[which]) render();
      } else notes.push(parsed);
      continue;
    }
    if ((n.rev === f.rev && n.mdVersion === Markdown.version) || n.pending) {
      if (!n.pending && f.time) n.mtime = f.time;
      continue;
    }
    if (view === 'edit' && n === notes[which]) {
      toast('当前文件在外部更新，继续编辑将另存副本');
      continue;
    }
    Object.assign(n, parseFile(f));
  }
  for (const n of notes)
    if (n.file && !found.has(n.file) && !n.pending && !(view === 'edit' && n === notes[which]))
      n.removed = true;
  if (info.skipped) toast('已略过 ' + info.skipped + ' 个过大或非 UTF-8 文件');
  if (['library', 'quick'].includes(view) && !dialog.open && !$('#find')?.matches(':focus'))
    render();
  else {
    redrawRail();
    save();
  }
}
async function syncNow() {
  if (syncing || !vault) return;
  syncing = true;
  clearTimeout(syncTimer);
  setSync('同步中…');
  try {
    await flushFiles();
    if (notes.some((n) => n.pending)) throw Error('有笔记尚未写入，请重试');
    const sent = JSON.stringify(todoSnapshot());
    const x = await bridge('sync', { todo: JSON.parse(sent), todoBase });
    repoName = x.repo || '';
    if (x.local) {
      await scanVault();
      setSync('本机模式');
      return;
    }
    lastSync = x.at;
    retryTasks = false;
    applyTodos(x, sent);
    await scanVault();
    setSync(x.dirty || retryTasks ? '仍有待上传文件' : '已同步 ' + x.at);
    if (
      x.dirty ||
      retryTasks ||
      (sent !== JSON.stringify(todoSnapshot()) && !x.todo) ||
      (JSON.stringify(todoBase) !== JSON.stringify(todoSnapshot()) && x.todo)
    )
      planSync();
  } catch (e) {
    setSync('同步失败 · 重试');
    syncProblem = e.message;
  } finally {
    syncing = false;
  }
}
let syncProblem = '';
async function startVault() {
  if (!vault || !loaded) return;
  try {
    const existing = notes.slice();
    await scanVault();
    for (const n of existing)
      if (!n.file && !n.removed && !n.pending && n.target) {
        stage(n);
      }
    diskOK = true;
    await flushFiles();
    await scanVault();
    syncNow();
    setInterval(() => syncNow(), 300000);
    window.addEventListener('focus', () => {
      if (!syncing && view === 'library') scanVault().catch(() => {});
    });
  } catch (e) {
    toast('本地文件加载失败 · ' + e.message);
    setSync('打开失败');
  }
}

function syncPanel() {
  modal(
    'GitHub 私有同步',
    '<p>' +
      esc(repoName || '尚未启用私有同步') +
      '</p><p class="syncHint">' +
      esc(syncHint) +
      '</p><p class="sm">' +
      (syncHint.includes('失败')
        ? esc(syncProblem)
        : !repoName
          ? '在应用数据目录的 config.json 中填写 privateRepo，再点立即同步。启用后，个人同步区和待办将上传到指定私有仓库。'
          : '打开时和每 5 分钟检查一次，修改后约 23 秒同步。日记、随笔、笔记、待办和分类会同步。日报归档需要单独开启。仅本机、待确认、日报版面与偏好设置不上传。') +
      '</p><div class="row">' +
      button('syncNow', '立即同步', 'RefreshCw', 'primary') +
      button('root', '打开数据目录', 'FolderOpen') +
      '</div>',
  );
}
async function manage(i) {
  const n = notes[i];
  if (!n || n.removed) return;
  readEditor();
  if (n.transient) return toast('空白日记尚未创建文件');
  await flushFiles();
  if (n.removed) return;
  if (!n.file || n.pending) return fail(Error('文件还未保存，请稍后重试'));
  modal(
    '文件管理',
    '<form id="manage"><label>文件名<input type="text" id="fname" maxlength="65" ' +
      (n.day ? 'readonly aria-label="日记按日期命名"' : '') +
      ' value="' +
      esc(baseName(n.file).slice(0, -3)) +
      '" required></label><label>移动到<select id="dest">' +
      opt(dirs, dirName(n.file)) +
      '</select></label><p class="sm">配置私有仓库后，移入个人同步会上传到 GitHub。移出后历史提交仍保留原文。</p><div class="row between">' +
      button('trash:' + i, '移到回收站', 'Trash2', 'danger') +
      button('show:' + i, 'Finder') +
      '<button class="primary">保存</button></div></form>',
  );
  $('#manage')
    .querySelectorAll('[data-a]')
    .forEach((btn) => (btn.type = 'button'));
  $('#manage').onsubmit = (e) => {
    e.preventDefault();
    const dest = $('#dest').value + '/' + goodName($('#fname').value) + '.md';
    if (n.file === dest) return dialog.close();
    if (n.day && baseName(dest) !== baseName(n.file))
      return fail(Error('日记按日期命名，请保留日期'));
    fileMove(n.file, dest).catch(fail);
  };
}
function fail(e) {
  if (dialog.open) {
    let p = $('#errDisk');
    if (!p) {
      p = document.createElement('p');
      p.id = 'errDisk';
      p.className = 'danger';
      dialog.append(p);
    }
    p.textContent = e.message;
  } else toast(e.message);
}
async function fileMove(file, dest) {
  await flushFiles();
  const moving = notes.filter(
    (n) => !n.removed && (n.file === file || n.file?.startsWith(file + '/')),
  );
  if (moving.some((n) => n.pending)) throw Error('文件未保存，暂时不能移动');
  await bridge('move', { file, dest });
  for (const n of moving) {
    n.file = dest + n.file.slice(file.length);
    Object.assign(n, parseFile({ file: n.file, text: docMD(n), rev: n.rev, time: n.mtime }));
  }
  if (folder === file) folder = dest;
  else if (dest.endsWith('.md')) folder = dirName(dest);
  dialog.close();
  save();
  await scanVault();
  render();
  planSync();
}
function nameForm(a) {
  const parent = a === 'renameDir' ? dirName(folder) : folder || cloudBox;
  modal(
    a === 'mkdir' ? '新建文件夹' : a === 'renameDir' ? '重命名文件夹' : '新建笔记',
    '<form id="nform"><label>位置<select id="place">' +
      opt(dirs, parent) +
      '</select></label><label>名称<input type="text" id="nameInput" maxlength="65" value="' +
      esc(a === 'renameDir' ? baseName(folder) : '') +
      '" autofocus required></label><button class="primary">确定</button></form>',
  );
  $('#nform').onsubmit = async (e) => {
    e.preventDefault();
    const nm = goodName($('#nameInput').value),
      at = $('#place').value;
    try {
      if (a === 'renameDir') {
        await fileMove(folder, at + '/' + nm);
        return;
      }
      if (a === 'mkdir') {
        await bridge('mkdir', { file: at + '/' + nm });
        dialog.close();
        remember();
        folder = at + '/' + nm;
        folded.delete(at);
        await scanVault();
        restoring = true;
        move('library');
        restoring = false;
        return;
      }
      let n = {
        name: nm,
        type: '笔记',
        target: at,
        body: '<p><br></p>',
        date: dateKey(),
        from: at,
        desc: '',
      };
      notes.push(n);
      stage(n);
      move('edit', notes.length - 1);
      focusText();
      await flushFiles();
    } catch (e) {
      fail(e);
    }
  };
}
let trashItems = [];
async function showTrash() {
  const rows = await bridge('trashList');
  trashItems = rows;
  const contents = rows
    .map(
      (r, i) =>
        '<div class="managed trashRow"><div><b>' +
        esc(baseName(r.file)) +
        '</b><small>' +
        esc(dirName(r.file)) +
        ' · ' +
        esc(r.time) +
        '</small></div>' +
        button('restore:' + i, '还原') +
        '</div>',
    )
    .join('');
  modal(
    '本机回收站',
    (contents || '<p class="sm">回收站是空的</p>') +
      '<p class="sm">还原到原文件夹。同名文件会保留，个人同步里的文件会重新上传。</p>' +
      button('openBin', '在 Finder 中打开', 'FolderOpen'),
  );
}
async function fileAction(a, b) {
  if (a === 'bin') await showTrash();
  if (a === 'openBin') await bridge('bin');
  if (a === 'restore') {
    const row = trashItems[b];
    await bridge('restore', { stamp: row.stamp, file: row.file });
    dialog.close();
    planSync();
    await scanVault();
    toast('已还原到 ' + dirName(row.file));
  }
  if (a === 'sync') syncPanel();
  if (a === 'syncNow') {
    await syncNow();
    if (dialog.open) syncPanel();
  }
  if (a === 'dir') {
    folder = b === 'all' ? '' : dirs[b];
    filter = '';
    render();
  }
  if (a === 'refresh') {
    await flushFiles();
    await scanVault();
    render();
  }
  if (['mkdir', 'newfile', 'renameDir'].includes(a)) nameForm(a);
  if (a === 'manage') await manage(+b);
  if (a === 'root') return bridge('openData');
  if (['show', 'reveal'].includes(a))
    await bridge('reveal', {
      file: a === 'show' ? notes[b].file : a === 'root' ? cloudRoot : folder,
    });
  if (a === 'trash' || a === 'delDir') {
    let key = a === 'trash' ? notes[b].file : folder;
    modal(
      '移到本机回收站？',
      '<p>' +
        esc(key) +
        '</p><p>同步区的删除会同步到其他设备。本机仍可在 MoonNotes 的回收站目录找回。</p><div class="row">' +
        button('close', '取消') +
        '<button id="doTrash" class="danger">确认移走</button></div>',
    );
    $('#doTrash').onclick = async (e) => {
      const confirm = e.currentTarget;
      confirm.disabled = true;
      try {
        await flushFiles();
        const n = a === 'trash' ? notes[b] : null;
        if (n && (n.removed || n.pending || n.file !== key)) throw Error('文件已变化，请重新选择');
        await bridge('trash', { file: key, rev: n?.rev });
        dialog.close();
        if (!n) folder = dirName(folder);
        else n.removed = true;
        planSync();
        if (n && view === 'edit' && n === notes[which])
          move(n.type === '随笔' ? 'quick' : n.day ? 'home' : 'library');
        else render();
        await scanVault();
        toast('已移到本机回收站');
      } catch (e) {
        confirm.disabled = false;
        fail(e);
      }
    };
  }
}
let edition = null,
  pageIdx = -1,
  dayPick = '',
  pressing = false,
  issueError = '',
  loading = 0;
const reviewPhases = {
  collect: '整理本机资料…',
  analysis: 'Codex 分析中…',
  writing: 'Gemini 写作中…',
  archive: '正在归档…',
};
let manualReview = '';
function recapButton() {
  if (!edition?.review) return '';
  const r = edition.review;
  const label =
    reviewPhases[r.phase] ||
    (manualReview ? '正在复盘…' : r.error ? '重试复盘' : r.available ? '更新复盘' : '生成复盘');
  return button('recap', label, 'NotebookText', '', '工作总结与每日技术点');
}
function recapLine() {
  const r = edition?.review;
  if (!r) return '';
  const trigger =
    r.trigger === 'scheduled' ? '定时复盘' : r.trigger === 'manual' ? '手动复盘' : '复盘';
  const phase = reviewPhases[r.phase];
  let status = '';
  if (phase) status = trigger + ' · ' + phase;
  else if (r.error) status = trigger + '失败';
  else if (r.reused && r.checkedAt)
    status = r.checkedAt + ' 已检查，材料无变化，沿用 ' + r.time + ' 的稿件';
  else if (r.available && r.time) status = trigger + ' · ' + r.time + ' 已成稿';
  const slot =
    r.scheduledAt && edition.day === dateKey() ? '工作日 ' + r.scheduledAt + ' 自动复盘' : '';
  const text = [status, slot].filter(Boolean).join('　·　');
  return text
    ? '<div class="sm recapState" role="status" title="' +
        esc(r.startedAt ? '开始时间 ' + r.startedAt : '') +
        '">' +
        esc(text) +
        '</div>'
    : '';
}
function recapInfo() {
  const r = edition?.review;
  if (!r) return '';
  if (r.error)
    return '<p class="sm danger">' + esc(r.error) + (r.available ? ' · 已保留上一版' : '') + '</p>';
  if (reviewPhases[r.phase])
    return '<p class="sm" role="status">' + esc(reviewPhases[r.phase]) + '</p>';
  if (!r.available) return '';
  const c = r.counts || {};
  return (
    (r.sync ? '<p class="sm danger">' + esc(r.sync) + '</p>' : '') +
    '<p class="sm" title="只统计筛选后的本机工作资料">月笺复盘　' +
    esc(r.time) +
    '　·　Codex ' +
    Number(c.Codex) +
    ' 条　/　Antigravity ' +
    Number(c.Antigravity) +
    ' 条　/　Git ' +
    Number(c.Git) +
    ' 次提交　·　Gemini 成稿</p>' +
    (r.reused ? recapLine() : '')
  );
}
async function recapAction() {
  if (!edition || manualReview || reviewPhases[edition.review?.phase])
    return toast('复盘进行中，稍后刷新');
  if (dialog.open) dialog.close();
  const day = edition.day;
  manualReview = day;
  edition.review = { ...edition.review, phase: 'collect', error: '' };
  paintPress();
  let polling = false;
  const poll = setInterval(async () => {
    if (polling || manualReview !== day || edition?.day !== day) return;
    polling = true;
    try {
      const r = await bridge('reviewStatus', { day });
      if (
        manualReview === day &&
        edition?.day === day &&
        reviewPhases[r.phase] &&
        r.phase !== edition.review?.phase
      ) {
        edition.review = r;
        paintPress();
      }
    } catch {
    } finally {
      polling = false;
    }
  }, 3000);
  try {
    await bridge('recap', { day });
    toast('工作总结和每日技术点已生成');
    await scanVault();
    await syncNow();
  } catch (e) {
    toast(e.message);
  } finally {
    clearInterval(poll);
    manualReview = '';
    if (day === edition?.day) await readIssue(dayPick);
  }
}

// Watch the scheduled run even when no one pressed the manual button.
let checkingRecap = false;
async function refreshRecap() {
  if (
    checkingRecap ||
    !vault ||
    !edition?.review ||
    manualReview ||
    pressing ||
    drawingNow ||
    dialog.open ||
    document.hidden ||
    !['home', 'press'].includes(view)
  )
    return;
  const day = edition.day;
  checkingRecap = true;
  try {
    const next = await bridge('reviewStatus', { day });
    if (day !== edition?.day || manualReview || pressing || drawingNow || dialog.open) return;
    const prev = edition.review || {};
    if (
      next.phase === prev.phase &&
      next.startedAt === prev.startedAt &&
      next.checkedAt === prev.checkedAt &&
      next.time === prev.time &&
      next.sync === prev.sync
    )
      return;
    if (next.phase === 'ready') {
      await readIssue(dayPick);
      await scanVault();
    } else {
      edition.review = next;
      paintPress();
    }
  } catch {
    // Keep the current edition. The regular issue refresh will retry.
  } finally {
    checkingRecap = false;
  }
}
window.addEventListener('focus', () => refreshRecap());
setInterval(() => {
  const when = edition?.review?.scheduledAt;
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const [h, m] = when ? when.split(':').map(Number) : [];
  const elapsed = minute - (h * 60 + m);
  if (reviewPhases[edition?.review?.phase] || (elapsed >= 0 && elapsed < 10)) refreshRecap();
}, 10000);

function paperEntries() {
  return newPaper();
}
let drawingNow = false;
function artService() {
  return aiProvider === 'agy' ? 'Gemini' : 'Codex';
}
function artButton() {
  if (drawingNow || edition.drawing) return '<small>绘图中…</small>';
  if (edition.figure) return button('diagram', '技术图解', 'Workflow');
  if (edition.figureText)
    return button('previewFig', edition.figureError ? '重试配图' : '生成图解', 'Workflow');
  return '';
}
function paperFoot() {
  return (
    '<div class="row pressfoot">' +
    recapButton() +
    button('recheck', '', 'RefreshCw', '', '刷新原稿') +
    button(
      'publish',
      pressing
        ? '正在生成…'
        : edition.error || issueError
          ? '重试'
          : edition.ai?.headline
            ? '重新编排'
            : '生成本期',
      'Sparkles',
    ) +
    artButton() +
    (edition.picture ? button('picture', '整版图片', 'Image') : '') +
    '<small>' +
    esc(edition.ai?.provider || '') +
    '</small></div><p class="sm danger">' +
    esc([issueError || edition.error, edition.figureError].filter(Boolean).join(' · ')) +
    '</p>'
  );
}
function previewFigure() {
  dialog.classList.remove('techZoom');
  modal(
    '查看发送内容',
    '<p>下方是交给模型的技术讲解。本机已按规则清理项目标识，跳过提交清单。生成可能消耗模型额度。</p><pre class="excerpt">' +
      esc(edition.figureText) +
      '</pre><div class="row">' +
      modelPicker() +
      button('drawNow', edition.figure ? '重新绘制' : '生成图解', 'Workflow', 'primary') +
      '</div>',
  );
}
function richReport(txt) {
  return Markdown.html(txt);
}
function figureBlock() {
  const f = edition.figure;
  if (!f)
    return (
      '<div class="sm">' +
      esc(edition.figureError || edition.figureHint || '') +
      ' ' +
      artButton() +
      '</div>'
    );
  return (
    '<figure class="techFig">' +
    button(
      'diagram',
      '<img alt="' +
        esc(f.title + ' ' + f.note) +
        '" src="data:image/svg+xml;base64,' +
        f.image +
        '">',
      '',
      '',
      '放大图解',
    ) +
    '<figcaption><span>' +
    esc(f.provider) +
    '　·　' +
    esc(f.title) +
    '</span><span>' +
    button('previewFig', '查看发送内容', 'FileText') +
    button('diagram', '放大', 'Maximize2') +
    '</span></figcaption></figure>'
  );
}
function techStory(s) {
  return Markdown.report(s.body, figureBlock(), edition.figure?.anchor);
}
function zoomDiagram() {
  const f = edition.figure;
  modal(
    '技术图解　·　' + esc(f.date) + '　/　' + esc(f.provider),
    '<img alt="' +
      esc(f.title + ' ' + f.note) +
      '" src="data:image/svg+xml;base64,' +
      f.image +
      '"><div class="row">' +
      button('figpath', '在 Finder 中显示', 'FolderOpen') +
      button('previewFig', '查看发送内容', 'FileText') +
      (drawingNow
        ? '<small>正在绘图…</small>'
        : button('redraw', '用 ' + artService() + ' 重绘', 'RefreshCw')) +
      '</div>',
  );
  dialog.classList.add('techZoom');
}
function leadFlow(h) {
  if (!h.flow) return '';
  const parts = h.flow.split('|');
  if (parts.length !== 3) return '';
  return (
    '<div class="leadFlow" role="group" aria-label="头条技术流程">' +
    parts
      .map((v, i) => '<div><b>0' + (i + 1) + '</b><span>' + esc(v) + '</span></div>')
      .join(I('ArrowRight')) +
    '</div>'
  );
}
function leadStory(o, h) {
  return (
    '<div class="lead"><small>技术头条</small><h1>' +
    esc(h.headline || o.sections[0].title) +
    '</h1><p>' +
    esc(h.tech || o.sections[0].blurb) +
    '</p>' +
    leadFlow(h) +
    '</div>'
  );
}
function paperView() {
  const o = edition,
    h = o.ai || {};
  return (
    '<div class="gazette mid"><div class="row between">' +
    button('home', '返回今天', 'ChevronLeft') +
    '<div class="row"><input type="date" id="issueDate" value="' +
    o.day +
    '" max="' +
    dateKey() +
    '">' +
    button('archive', '往期', 'History') +
    '</div></div><div class="mast"><span class="mono">MOONNOTES · 月笺　/　' +
    o.day +
    '</span><h1>月 光 日 报</h1><span class="mono">本 机 版　/　DAILY</span></div><div class="row between pressbar"><div class="tabs">' +
    ['本期', '新闻', '工作', '技术']
      .map((s, i) => button('section:' + (i - 1), s, '', pageIdx === i - 1 ? 'picked' : ''))
      .join('') +
    '</div>' +
    paperFoot() +
    '</div>' +
    recapInfo() +
    (pageIdx < 0
      ? leadStory(o, h) +
        '<div class="duo">' +
        (h.tech
          ? '<article><h3>互联网</h3>' +
            esc(h.net) +
            '</article><article><h3>体育新闻</h3>' +
            esc(h.sport) +
            '</article>'
          : '') +
        '</div>' +
        o.sections
          .map((s, i) =>
            i === 0
              ? '<div class="newsMore">' +
                button('section:0', '阅读新闻全文', 'ArrowUpRight') +
                '</div>'
              : '<article class="brief"><small>' +
                s.label +
                '　/　' +
                esc(s.source) +
                '　·　' +
                (s.date || '暂无稿件') +
                '</small><h2>' +
                esc(s.title) +
                '</h2><p>' +
                esc(s.blurb) +
                '</p>' +
                (i === 2 ? figureBlock() : '') +
                button('section:' + i, '阅读全文', 'ArrowUpRight') +
                '</article>',
          )
          .join('')
      : (() => {
          const s = o.sections[pageIdx];
          return (
            (pageIdx === 0 && h.headline ? leadStory(o, h) : '') +
            '<article class="full"><small>' +
            esc(s.source) +
            '　·　' +
            esc(s.date || '本日暂无原稿') +
            '</small>' +
            (pageIdx === 2 && s.body
              ? techStory(s)
              : richReport(s.body || '未找到本期稿件，请等待原任务完成后重新读取。')) +
            '</article>'
          );
        })()) +
    '<p class="sm">各版读取本地稿件。当天出稿前沿用最近一期，日期见各版。</p></div>'
  );
}
function paintPress() {
  if (dialog.open) return;
  if (view === 'home' && $('.paperSlot')) $('.paperSlot').innerHTML = paperEntries();
  if (
    view === 'press' &&
    !document.querySelector('#issueDate:focus') &&
    !getSelection()?.toString()
  )
    render();
}
async function readIssue(day = '', generate = false) {
  const n = ++loading;
  if (generate) {
    pressing = true;
    paintPress();
  }
  try {
    let obj = await bridge(generate ? 'generate' : 'issue', {
      day,
      provider: aiProvider,
      force: generate,
    });
    if (n === loading) {
      edition = obj;
      dayPick = day;
      issueError = '';
    }
  } catch (e) {
    issueError = e.message;
  } finally {
    if (generate) pressing = false;
    paintPress();
  }
}
async function pressAction(a, b) {
  if (a === 'archive') {
    modal(
      '往期日报',
      edition.dates.map((d) => button('past:' + d, esc(d), 'Newspaper', 'entry')).join(''),
    );
    return;
  }
  if (a === 'past') {
    dialog.close();
    if (view !== 'press') move('press');
    pageIdx = -1;
    return readIssue(b);
  }
  if (a === 'paper' || a === 'section') {
    if (view !== 'press' || pageIdx !== (a === 'paper' ? -1 : +b)) remember();
    pageIdx = a === 'paper' ? -1 : +b;
    restoring = true;
    move('press');
    restoring = false;
    return;
  }
  if (a === 'publish' && !pressing && !drawingNow) return readIssue(dayPick, true);
  if (a === 'recheck') return readIssue(dayPick);
  if (a === 'diagram' && edition.figure) return zoomDiagram();
  if (a === 'figpath') return bridge('figpath', { day: edition.day, date: edition.figure.date });
  if (a === 'previewFig' && edition.figureText && !drawingNow) return previewFigure();
  if ((a === 'redraw' || a === 'drawNow') && !drawingNow && !pressing) {
    const cur = edition,
      provider = a === 'drawNow' ? $('#provider').value : aiProvider;
    const day = cur.day;
    drawingNow = true;
    dialog.classList.remove('techZoom');
    modal(
      '正在绘制技术图解',
      '<p>' +
        (provider === 'agy' ? 'Gemini' : 'Codex') +
        ' 正在根据技术讲解生成 SVG。可以关闭此窗口继续阅读。</p><div id="artPending"></div>',
    );
    try {
      const next = await bridge('redraw', {
        day,
        provider,
        finger: cur.figureKey,
        date: cur.sections[2].date,
      });
      if (edition.day !== day) return;
      edition = next;
      drawingNow = false;
      if (dialog.open && $('#artPending')) {
        if (next.figureError)
          modal(
            '技术图解未更新',
            '<p>' +
              esc(next.figureError) +
              '</p><div class="row">' +
              button('previewFig', '重试配图', 'RefreshCw') +
              (next.figure ? button('diagram', '上次成功的图', 'Workflow') : '') +
              '</div>',
          );
        else if (next.figure) zoomDiagram();
        else dialog.close();
      }
      if (!next.figureError) toast('技术图解已更新');
    } catch (e) {
      if ($('#artPending')) dialog.close();
      throw e;
    } finally {
      drawingNow = false;
      paintPress();
    }
    return;
  }
  if (a === 'picture') {
    const pic = await bridge('picture', { day: edition.day });
    modal(
      '整版图片',
      button('picpath', '在 Finder 中显示', 'FolderOpen') +
        '<img alt="日报整版" style="width:100%;margin-top:12px" src="data:image/png;base64,' +
        pic +
        '">',
    );
    dialog.classList.add('poster');
  }
  if (a === 'picpath') await bridge('picture', { day: edition.day, reveal: true });
}
dialog.addEventListener('close', () => {
  dialog.classList.remove('poster', 'techZoom');
  if (!drawingNow && view === 'press') paintPress();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'issueDate' && e.target.value) {
    pageIdx = -1;
    readIssue(e.target.value);
  }
});

function entries() {
  if (vault) return '<div class="paperSlot">' + paperEntries() + '</div>';

  const order = [...feed.filter((n, i) => show[i]), ...chosen],
    ai = report
      ? '<div class="report"><small class="tone">' +
        esc(report.day) +
        ' · ' +
        esc(report.provider) +
        '</small><p>' +
        esc(report.text) +
        '</p></div>'
      : '';
  return (
    '<section class="feeds"><div class="head"><h2>我的日报</h2><div class="btns">' +
    button('generate', '生成', 'Sparkles', 'ai') +
    button('config', '', 'SlidersHorizontal', '', '定制日报') +
    '</div></div>' +
    ai +
    order
      .map((id, i) => {
        const n = notes[id];
        return button(
          'read:' + id,
          '<span class="num">0' +
            (i + 1) +
            '</span><div class="info"><div class="meta">' +
            (cats[feed.indexOf(id)] || n.type) +
            '　' +
            esc(n.date) +
            '</div><strong>' +
            esc(n.name) +
            '</strong><div class="desc">' +
            esc(n.desc) +
            '</div></div>',
          '',
          'entry',
          n.name,
        );
      })
      .join('') +
    (!order.length ? '<p class="sm">在「定制日报」里选取材料</p>' : '') +
    '</section>'
  );
}
const opt = (l, v) =>
  l
    .map(
      (a) =>
        '<option ' +
        (a === v ? 'selected' : '') +
        ' value="' +
        esc(a) +
        '">' +
        esc(a) +
        '</option>',
    )
    .join('');
function todos() {
  let all = tasks.map((t, i) => ({ ...t, i })).filter((t) => !group || t.group === group);
  const left = all.filter((t) => !t.done).length;
  let visible = all.filter(
    (t) =>
      status === 'all' ||
      (status === 'open' && !t.done) ||
      (status === 'done' && t.done) ||
      (status === 'today' && !t.done && t.due && t.due <= dateKey()),
  );
  visible.sort(
    (a, b) =>
      a.done - b.done || b.star - a.star || (a.due || '9999').localeCompare(b.due || '9999'),
  );
  const tabs = ['', ...groups]
    .map((g, i) =>
      button('choose:' + i, esc(g || '全部'), '', group === g ? 'picked' : '', g || '全部'),
    )
    .join('');
  return (
    '<section class="todo"><div class="head"><h2>待办事项 <small>' +
    left +
    '</small></h2><div class="btns">' +
    button('groups', '', 'Tags', '', '管理分类') +
    button('taskEdit:new', '', 'Plus', '', '新建详细待办') +
    '</div></div><div class="tabs">' +
    tabs +
    '</div><div class="row between filters"><select id="status" aria-label="筛选状态">' +
    [
      ['all', '所有状态'],
      ['today', '今日及逾期'],
      ['open', '未完成'],
      ['done', '已完成'],
    ]
      .map(
        ([k, v]) =>
          '<option value="' + k + '" ' + (status === k ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select><small>' +
    visible.length +
    ' 项</small></div>' +
    visible
      .map(
        (t) =>
          '<div class="item ' +
          (t.done ? 'done' : '') +
          '"><input type="checkbox" aria-label="完成 ' +
          esc(t.title) +
          '" data-tick="' +
          t.i +
          '" ' +
          (t.done ? 'checked' : '') +
          '>' +
          button(
            'taskEdit:' + t.i,
            '<span>' +
              esc(t.title) +
              '</span><small class="' +
              (t.due && t.due < dateKey() && !t.done ? 'late' : '') +
              '">' +
              '<i class="gdot c' +
              (groups.indexOf(t.group) % 5) +
              '"></i>' +
              esc(t.group) +
              (t.due
                ? '　·　' + (t.due === dateKey() ? '今天' : t.due.slice(5).replace('-', '/'))
                : '') +
              (t.note ? '　·　有备注' : '') +
              '</small>',
            '',
            'tasktitle',
            '编辑 ' + t.title,
          ) +
          button(
            'star:' + t.i,
            '',
            'Star',
            t.star ? 'star' : '',
            t.star ? '取消置顶' : '置顶待办',
          ) +
          '</div>',
      )
      .join('') +
    (!visible.length ? '<p class="sm empty">这里还没有待办</p>' : '') +
    '<form id="task" class="add">' +
    button('add', '', 'Plus', '', '快速添加') +
    '<input placeholder="添加到' +
    esc(group || '未分类') +
    '…" aria-label="快速添加" maxlength="160"><kbd>↵</kbd></form></section>'
  );
}
function home() {
  return (
    '<div class="mid today">' +
    banner() +
    '<div id="pending">' +
    draftHome() +
    '</div><div class="columns">' +
    entries() +
    todos() +
    '</div></div>'
  );
}
function addTask() {
  const el = $('#task input'),
    title = el.value.trim();
  if (!title) {
    el.focus();
    return;
  }
  taskDraft = '';
  tasks.unshift({
    title,
    done: false,
    star: false,
    group: group || groups[0],
    due: dateKey(),
    note: '',
  });
  status = 'all';
  render();
  $('#task input').focus();
}
function taskEdit(k) {
  const t = tasks[k] || { title: '', group: group || groups[0], note: '', due: dateKey() };
  modal(
    k === 'new' ? '新建待办' : '编辑待办',
    '<form id="taskEdit"><label>内容<input id="tt" type="text" required maxlength="160" value="' +
      esc(t.title) +
      '" autofocus></label><div class="pair"><label>分类<select id="tg">' +
      opt(groups, t.group) +
      '</select></label><label>截止日期<input type="date" id="td" value="' +
      esc(t.due) +
      '"></label></div><label>备注<textarea id="tn" rows="3">' +
      esc(t.note) +
      '</textarea></label><div class="row"><label><input id="ts" type="checkbox" ' +
      (t.star ? 'checked' : '') +
      '> 置顶</label><label><input id="tc" type="checkbox" ' +
      (t.done ? 'checked' : '') +
      '> 已完成</label></div><div class="row between">' +
      (tasks[k] ? button('del:' + k, '删除', 'Trash2', 'danger') : '<span></span>') +
      '<button type="submit" class="primary">保存待办</button></div></form>',
  );
  $('#taskEdit').onsubmit = (e) => {
    e.preventDefault();
    const title = $('#tt').value.trim();
    if (!title) return $('#tt').focus();
    const item = {
      title,
      group: $('#tg').value,
      note: $('#tn').value.trim(),
      due: $('#td').value,
      star: $('#ts').checked,
      done: $('#tc').checked,
    };
    if (k === 'new') tasks.unshift(item);
    else tasks[k] = { ...item, id: tasks[k].id };
    dialog.close();
    if (group) group = item.group;
    status = 'all';
    render();
  };
}
function groupEdit() {
  modal(
    '管理分类',
    '<p class="sm">删除分类后，其中的待办移入「未分类」。</p>' +
      groups
        .map(
          (g, i) =>
            '<div class="row group">' +
            (i
              ? '<input aria-label="分类名" type="text" id="group' +
                i +
                '" maxlength="15" value="' +
                esc(g) +
                '">' +
                button('rename:' + i, '保存') +
                button('remove:' + i, '', 'Trash2', 'danger', '删除分类')
              : '<small>未分类 · 默认分类</small>') +
            '</div>',
        )
        .join('') +
      '<form id="newgroup" class="row"><input type="text" maxlength="15" placeholder="新分类名称" required><button type="submit" class="primary">新增</button></form><div id="ge" role="alert" class="danger"></div>',
  );
  $('#newgroup').onsubmit = (e) => {
    e.preventDefault();
    renameGroup(-1);
  };
}
function renameGroup(i, del = false) {
  const prev = groups[i],
    name = del ? groups[0] : $(i === -1 ? '#newgroup input' : '#group' + i).value.trim();
  if (!del && (!name || groups.some((g, j) => j !== +i && g === name))) {
    $('#ge').textContent = '请输入不重复的分类名';
    return;
  }
  if (i === -1) groups.push(name);
  else {
    tasks.forEach((t) => {
      if (t.group === prev) t.group = name;
    });
    if (group === prev) group = name;
    if (del) groups.splice(i, 1);
    else groups[i] = name;
  }
  render();
  groupEdit();
}
function openDay(day = dateKey()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || shift(day, 0) !== day || day > dateKey()) {
    if ($('#cal')) $('#cal').value = notes[which].day;
    return toast('日记只能选择今天或更早的日期');
  }
  let i = notes.findIndex((n) => !n.removed && n.day === day);
  if (i < 0) {
    notes.push({
      name: dayName(day),
      body: '<p><br></p>',
      type: '日记',
      target: cloudRoot + '/日记',
      from: '日记',
      date: day.slice(5).replace('-', '.'),
      day,
      desc: '',
      transient: true,
    });
    i = notes.length - 1;
  }
  move('edit', i);
  focusText();
}
function focusText() {
  const ed = $('.editor');
  ed.focus({ preventScroll: true });
  const range = document.createRange();
  const last = ed.lastElementChild || ed;
  range.selectNodeContents(last);
  range.collapse(last.innerHTML === '<br>');
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(range);
}
function dates(day) {
  return (
    '<div class="datebar">' +
    button('day:-1', '', 'ChevronLeft', '', '前一天') +
    '<input id="cal" aria-label="选择日记日期" type="date" max="' +
    dateKey() +
    '" value="' +
    day +
    '">' +
    button('day:1', '', 'ChevronRight', '', '后一天').replace(
      '<button ',
      day >= dateKey() ? '<button disabled ' : '<button ',
    ) +
    (day !== dateKey() ? button('journal', '今天') : '') +
    button('history', '历史', 'History') +
    '</div>'
  );
}
function refreshDayLimit() {
  const cal = $('#cal');
  if (!cal || cal.max === dateKey()) return;
  cal.max = dateKey();
  $('.datebar [data-a="day:1"]').disabled = notes[which].day >= cal.max;
}
window.addEventListener('focus', refreshDayLimit);
setInterval(refreshDayLimit, 30000);
function editor() {
  const n = notes[which];
  const section = (n.file || n.target || '').split('/')[1] || n.type;
  const personal = n.day || section === '随笔' || section === '日记';
  return (
    '<div class="docspace" data-kind="' +
    (personal ? 'personal' : 'note') +
    '"><div class="docarea"><div class="dochead">' +
    (n.day
      ? dates(n.day)
      : '<span class="where">' + I('Folder') + esc(n.file ? dirName(n.file) : n.from) + '</span>') +
    '<div class="tools">' +
    [
      ['bold', 'Bold', '加粗'],
      ['italic', 'Italic', '斜体'],
      ['h2', 'Heading2', '小标题'],
      ['insertUnorderedList', 'List', '列表'],
      ['blockquote', 'Quote', '引用'],
      ['pre', 'CodeXml', '代码块'],
      ['p', 'Pilcrow', '正文'],
    ]
      .map(([a, b, c]) => button('format:' + a, '', b, '', c))
      .join('') +
    button('size', '', 'Type', '', '文字大小') +
    (vault ? button('manage:' + which, '', 'Ellipsis', '', '文件管理') : '') +
    button('download', '', 'Download', '', '导出副本') +
    button('assist', '', 'Sparkles', '', 'AI 整理') +
    button('focus', '', focusMode ? 'Minimize2' : 'Scan', '', '切换专注') +
    '</div></div>' +
    (n.day
      ? '<h1 class="dayTitle">' + esc(dayName(n.day)).replace(/(星期.)$/, '<em>$1</em>') + '</h1>'
      : '') +
    '<div class="editor" role="textbox" aria-label="笔记正文" contenteditable="true" spellcheck="false">' +
    (n.day ? '' : '<h1>' + esc(n.name) + '</h1>') +
    n.body +
    '</div><div class="row between sm"><span id="words"></span><span id="save"></span></div></div></div>'
  );
}

function textOf(html) {
  let tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent;
}
function readEditor() {
  const el = $('.editor');
  if (!el) return;
  const copy = el.cloneNode(true),
    title = copy.querySelector(':scope > h1:first-child'),
    n = notes[which];
  if (title && !n.day) {
    n.name = title.textContent.trim() || '未命名笔记';
    title.remove();
  }
  n.body = copy.innerHTML || '<p><br></p>';
  if (changed) {
    n.markdownEdited = true;
    n.mdVersion = Markdown.version;
    stage(n);
    n.desc = copy.textContent.slice(0, 65);
    changed = false;
  }
}
function updateDoc() {
  const ed = $('.editor');
  if (!ed) return;
  $('#words').textContent = ed.innerText.replace(/\s/g, '').length + ' 字';
  if ($('#toc'))
    $('#toc').innerHTML =
      $$('.editor h2')
        .map((v, i) => button('jump:' + i, esc(v.textContent)))
        .join('') || '<small>尚无小标题</small>';
}
function managedEntry(i, action, html, title) {
  const content = button(action, html, '', 'entry', title);
  if (!vault) return content;
  return (
    '<div class="managed" data-doc="' +
    i +
    '">' +
    content +
    button('manage:' + i, '', 'Ellipsis', 'docMenu', '文件管理') +
    '</div>'
  );
}
function list() {
  if (view === 'library' && vault) return fileRows();
  return (
    notes
      .map((n, i) => {
        if (n.removed || n.transient || (view !== 'search' && n.type !== fileTypes[view]))
          return '';
        if (
          ![n.name, n.file, textOf(n.body), n.from]
            .join(' ')
            .toLowerCase()
            .includes(filter.toLowerCase())
        )
          return '';
        const filename =
          n.file && baseName(n.file) !== n.name + '.md' ? ' / ' + esc(baseName(n.file)) : '';
        const info =
          '<div class="info"><div class="meta">' +
          esc(n.date) +
          '　' +
          esc(n.from) +
          filename +
          '</div><strong>' +
          esc(n.name) +
          '</strong><div class="desc">' +
          esc(n.desc) +
          '</div></div>';
        return managedEntry(i, 'read:' + i, info, n.name);
      })
      .join('') || '<p class="sm">没有匹配的笔记。</p>'
  );
}
function searchBox() {
  return (
    '<div class="search">' +
    I('Search') +
    '<input type="search" id="find" placeholder="搜索标题和正文…" aria-label="搜索标题和正文"></div><div id="results">' +
    list() +
    '</div>'
  );
}
function library() {
  if (view === 'library' && vault) return filesPage();
  return (
    '<div class="mid library"><div class="head"><h1>' +
    (view === 'quick'
      ? '全部随笔 · ' + notes.filter((n) => !n.removed && n.type === '随笔').length
      : fileTypes[view]) +
    '</h1><div class="btns">' +
    button('compose', '写随笔', 'SquarePen', 'primary') +
    button('import', '导入文件', 'FilePlus2') +
    button('folder', '导入文件夹', 'FolderOpen') +
    '</div></div>' +
    searchBox() +
    (vault ? '<div class="storage">' + button('bin', '回收站', 'Trash2') + '</div>' : '') +
    '</div>'
  );
}
function render() {
  document.body.dataset.s = style;
  document.body.classList.toggle('focus', focusMode);
  const oldScroll = $('.main')?.scrollTop || 0,
    railTop = $('.railScroll')?.scrollTop || 0;
  const content =
    view === 'inbox'
      ? inboxPage()
      : view === 'home'
        ? home()
        : view === 'press'
          ? paperView()
          : view === 'edit'
            ? editor()
            : view === 'tasks'
              ? '<div class="mid allTasks">' + todos() + '</div>'
              : library();
  app.innerHTML =
    (!window.moonDesktop ? '<div class="standin"></div>' : '') +
    '<div class="veil" data-a="rail"></div><aside id="rail">' +
    railBody() +
    '</aside><div class="surface"><main class="main" data-view="' +
    view +
    '">' +
    content +
    '</main></div>';
  updateToolbar();
  $('.main').scrollTop = oldScroll;
  $('.railScroll').scrollTop = railTop;
  if ($('#task input')) $('#task input').value = taskDraft;
  document.body.style.setProperty('--sz', font + 'px');
  save();
  if ($('#scene')) landscape($('#scene'));
  if (view === 'edit') {
    updateDoc();
    selectedRange = null;
    $('.editor').onfocus = () => {};
    $('.editor').onkeydown = autoFormat;
    $('.editor').oninput = () => {
      changed = true;
      readEditor();
      updateDoc();
      save();
    };
    $('.editor').onpaste = (e) => {
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    };
    $('.editor').ondrop = (e) => e.preventDefault();
  }
  if ($('#task'))
    $('#task').onsubmit = (e) => {
      e.preventDefault();
      addTask();
    };
  if ($('#find'))
    $('#find').oninput = (e) => {
      filter = e.target.value;
      $('#results').innerHTML = list();
    };
}

function move(v, i) {
  if (v === 'edit') {
    const n = notes[i ?? which];
    if (!n || n.removed) return toast('这篇文档已移走');
    if (n.day > dateKey()) return toast('还没到这一天');
  }
  if (view !== v || (i !== undefined && Number(i) !== which)) remember();
  peek = false;
  readEditor();
  if (vault) {
    for (const n of notes)
      if (!n.file && !n.target && !n.removed) {
        n.target =
          n.type === '日记'
            ? cloudRoot + '/日记'
            : n.type === '随笔'
              ? cloudRoot + '/随笔'
              : n.from === '本地导入'
                ? localRoot + '/导入'
                : cloudBox;
        stage(n);
      }
    flushFiles();
  }
  if (dialog.open) dialog.close();
  view = v;
  focusMode = false;
  filter = '';
  if (i !== undefined) which = Number(i);
  render();
  $('.main').scrollTop = 0;
}
function download() {
  readEditor();
  const data = docMD(notes[which]);
  if (native) {
    native
      .postMessage({ action: 'export', name: notes[which].name, data })
      .then((ok) => {
        if (ok) toast('已导出副本');
      })
      .catch(() => toast('导出失败'));
    return;
  }
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/markdown' }));
  a.download = notes[which].name.replace(/[/:]/g, '-') + '-副本.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function autoFormat(e) {
  if (e.isComposing || e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey) return;
  const sel = getSelection(),
    node = sel.anchorNode;
  if (
    !sel.isCollapsed ||
    !node ||
    node.nodeType !== 3 ||
    node.parentNode.closest('li,pre,blockquote,h1')
  )
    return;
  const part = node.nodeValue.slice(0, sel.anchorOffset);
  const fmt = new Map([
    ['##', 'h2'],
    ['###', 'h3'],
    ['>', 'blockquote'],
    ['1.', 'insertOrderedList'],
    ['-', 'insertUnorderedList'],
    ['*', 'insertUnorderedList'],
  ]).get(part);
  if (!fmt || node.previousSibling) return;
  e.preventDefault();
  sel.setBaseAndExtent(node, 0, node, part.length);
  document.execCommand('delete');
  selectedRange = null;
  editFormat(fmt);
}
function editFormat(cmd) {
  let ed = $('.editor');
  ed.focus();
  if (selectedRange && ed.contains(selectedRange.commonAncestorContainer)) {
    let s = getSelection();
    s.removeAllRanges();
    s.addRange(selectedRange);
  }
  if (['h2', 'h3', 'p', 'pre', 'blockquote'].includes(cmd))
    document.execCommand('formatBlock', false, cmd);
  else document.execCommand(cmd);
  changed = true;
  readEditor();
  updateDoc();
  save();
}
document.addEventListener('selectionchange', () => {
  let s = getSelection(),
    e = $('.editor');
  if (e && s.rangeCount && e.contains(s.anchorNode)) {
    selectedRange = s.getRangeAt(0).cloneRange();
    $$('[data-a^="format:"]').forEach((btn) => {
      const key = btn.dataset.a.split(':')[1];
      let on = ['h2', 'pre', 'p', 'blockquote'].includes(key)
        ? String(document.queryCommandValue('formatBlock')).toLowerCase() === key
        : document.queryCommandState(key);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }
});
function modelPicker() {
  return (
    '<select id="provider" aria-label="选择 AI 服务">' +
    [
      ['codex', 'Codex'],
      ['agy', 'Antigravity · Gemini'],
    ]
      .map(
        ([k, v]) =>
          '<option value="' +
          k +
          '" ' +
          (k === aiProvider ? 'selected' : '') +
          '>' +
          v +
          '</option>',
      )
      .join('') +
    '</select>'
  );
}
function settings() {
  modal(
    '偏好设置',
    appearanceFields() +
      '<label>默认 AI 服务' +
      modelPicker() +
      '</label><p>' +
      (native
        ? '通过本机命令行调用。使用已登录账号，所选文字会发送给对应的模型服务，可能消耗额度。'
        : '浏览器预览无法启动本机命令行。请打开 Moon Notes.app 使用 AI。') +
      '</p><label><input type="checkbox" id="autoArt" ' +
      (autoArt ? 'checked' : '') +
      '> 随日报自动生成技术图解</label><p>日报配图由这个服务直接生成 SVG。自动绘图只发送经过本机规则清理的技术讲解，跳过提交清单。可在技术版查看发送内容。修改保存在' +
      (native ? '本机应用数据目录' : '当前浏览器') +
      '，不会回写导入的原文件。</p><p>⌘J 今日日记　⌘K 搜索　⌘S 导出副本</p>' +
      button('prefs', '完成', '', 'primary'),
  );
}
let running = false;
function advisor(daily) {
  if (running) return toast('正在生成，请稍候');
  const src = daily
    ? [...feed.filter((_, i) => show[i]), ...chosen]
        .map(
          (i) =>
            notes[i].name +
            '\n' +
            textOf(notes[i].body.replace(/<\/(p|li|h2|blockquote)>/gi, '$& ')),
        )
        .join('\n\n')
    : getSelection()?.toString().trim() || $('.editor').innerText;
  const id = which;
  modal(
    daily ? '生成我的日报' : 'AI 整理',
    '<label>服务' +
      modelPicker() +
      '</label><label>要求<input id="request" maxlength="300" type="text" value="' +
      (daily
        ? '整理成三条简短摘要，保留时间与验证状态，并给出下一步。'
        : '提炼要点和下一步行动，保留原意。') +
      '"></label><label>将发送的内容，可直接删改（最多 12000 字）<textarea maxlength="12000" rows="7" id="material">' +
      esc(src.slice(0, 12000)) +
      '</textarea></label><p class="sm">' +
      (native
        ? '点击后通过本机客户端发送给所选模型服务，可能消耗额度。Gemini 通过本机进程参数接收文字，请勿输入敏感内容。'
        : '网页只预览输入内容。请在 Moon Notes.app 中运行。') +
      '</p><div class="row between">' +
      button('close', '取消') +
      '<button class="primary" id="sendAI" ' +
      (native ? '' : 'disabled') +
      '>发送并生成</button></div>',
  );
  $('#sendAI').onclick = async () => {
    let material = $('#material').value.trim(),
      request = $('#request').value.trim();
    if (!material || !request) {
      $('#material').focus();
      return;
    }
    aiProvider = $('#provider').value;
    save();
    let provider = aiProvider === 'codex' ? 'Codex' : 'Gemini';
    running = true;
    modal(provider + ' 正在整理', '<p>结果会自动打开。可以先关闭窗口继续写作。</p>');
    try {
      let text = await native.postMessage({
        action: 'ai',
        provider: aiProvider,
        request,
        material,
      });
      if (!text?.trim()) throw Error('没有收到正文');
      const dest = daily ? '更新日报' : '另存为笔记';
      modal(
        provider + ' · 草稿',
        '<div class="answer">' +
          esc(text) +
          '</div><div class="row between">' +
          button('close', '放弃') +
          '<button id="accept" class="primary">' +
          dest +
          '</button></div>',
      );
      $('#accept').onclick = () => {
        let day = dateKey();
        if (daily) {
          report = { text, day, provider };
          move('home');
        } else {
          notes.push({
            name: notes[id].name + ' · 摘要',
            from: provider,
            type: '笔记',
            body: '<p>' + esc(text).replaceAll('\n', '<br>') + '</p>',
            desc: text.slice(0, 68),
            date: day.slice(5),
          });
          move('edit', notes.length - 1);
        }
      };
    } catch (e) {
      modal(
        '未能生成',
        '<p>' + esc(e.message || e) + '</p>' + button('close', '返回', '', 'primary'),
      );
    } finally {
      running = false;
    }
  };
}
function special(a, b) {
  if (a === 'recap' && vault) {
    recapAction().catch(fail);
    return true;
  }
  if (deskAction(a, b)) return true;
  if (
    vault &&
    [
      'bin',
      'openBin',
      'restore',
      'dir',
      'refresh',
      'show',
      'root',
      'reveal',
      'sync',
      'syncNow',
      'manage',
      'trash',
      'mkdir',
      'newfile',
      'renameDir',
      'delDir',
    ].includes(a)
  ) {
    fileAction(a, b).catch(fail);
    return true;
  }
  if (
    vault &&
    [
      'paper',
      'section',
      'archive',
      'past',
      'picture',
      'picpath',
      'publish',
      'recheck',
      'diagram',
      'redraw',
      'figpath',
      'previewFig',
      'drawNow',
    ].includes(a)
  ) {
    pressAction(a, b).catch(fail);
    return true;
  }
  if (a === 'home' && vault) {
    peek = false;
    updateToolbar();
    pageIdx = -1;
    readIssue();
  }
  if (vault && a === 'create' && b === '笔记') {
    nameForm('newfile');
    return true;
  }
  if (a === 'journal' || (a === 'create' && b === '日记')) {
    openDay();
    return true;
  }

  if (a === 'history') {
    const rows = notes
      .map((n, i) => ({ ...n, i }))
      .filter((n) => n.day && n.day <= dateKey() && !n.removed && !n.transient)
      .sort((a, b) => b.day.localeCompare(a.day))
      .map((n) =>
        managedEntry(
          n.i,
          'read:' + n.i,
          '<span>' +
            esc(n.day) +
            '</span><span>' +
            esc(n.desc.slice(0, 20) || '空白日记') +
            '</span>',
          n.day,
        ),
      )
      .join('');
    modal(
      '日记历史',
      (rows || '<p class="sm">还没有日记，写下内容后会自动保存。</p>') +
        (vault ? button('bin', '回收站', 'Trash2') : ''),
    );
    return true;
  }
  if (a === 'goto') {
    openDay(b);
    return true;
  }
  if (a === 'day') {
    openDay(shift(notes[which].day, Number(b)));
    return true;
  }
  if (a === 'generate' || a === 'assist') {
    advisor(a === 'generate');
    return true;
  }
  if (a === 'prefs') {
    if (!saveAppearance()) return true;
    autoArt = $('#autoArt').checked;
    aiProvider = $('#provider').value;
    dialog.close();
    save();
    return true;
  }
  if (a === 'about') {
    settings();
    return true;
  }
  if (a === 'choose') {
    group = ['', ...groups][+b];
    render();
    return true;
  }
  if (a === 'taskEdit') {
    taskEdit(b);
    return true;
  }
  if (a === 'del') {
    modal(
      '删除这条待办？',
      '<p>' +
        esc(tasks[b].title) +
        '</p>' +
        button('taskEdit:' + b, '返回') +
        button('confirm:' + b, '确认删除', '', 'danger'),
    );
    return true;
  }
  if (a === 'confirm') {
    tasks.splice(+b, 1);
    dialog.close();
    render();
    return true;
  }
  if (a === 'star') {
    tasks[b].star = !tasks[b].star;
    render();
    return true;
  }
  if (a === 'groups') {
    groupEdit();
    return true;
  }
  if (a === 'rename' || a === 'remove') {
    renameGroup(+b, a === 'remove');
    return true;
  }
  return false;
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'status') {
    status = e.target.value;
    render();
  }
  if (e.target.id === 'cal') openDay(e.target.value);
});
document.addEventListener('keydown', (e) => {
  if (!dialog.open && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
    e.preventDefault();
    openDay();
  }
});

function act(action) {
  const [a, b] = action.split(':');
  if (special(a, b)) return;
  if (navitems.some((n) => n[0] === a)) move(a);
  if (a === 'read') {
    move('edit', b);
    if (notes[b]?.day && view === 'edit' && which === +b) focusText();
  }
  if (a === 'close') dialog.close();
  if (a === 'add') addTask();

  if (a === 'download') download();
  if (a === 'size') {
    font = font === 16 ? 18 : font === 18 ? 20 : font === 20 ? 14 : 16;
    document.body.style.setProperty('--sz', font + 'px');
    save();
    toast('正文字号　' + font);
  }
  if (a === 'format') editFormat(b);
  if (a === 'jump') $$('.editor h2')[b]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (a === 'import' || a === 'folder') $('#' + a).click();

  if (a === 'create') {
    notes.push({
      type: b,
      from: b,
      name: '未命名' + b,
      body: '<p><br></p>',
      desc: '',
      date: dateKey().slice(5),
    });
    move('edit', notes.length - 1);
    let ed = $('.editor');
    ed.focus();
    getSelection().selectAllChildren(ed.firstChild);
  }

  if (a === 'config')
    modal(
      '定制日报',
      '<p>选择日报的素材。手动生成时，可在发送之前再删改。</p>' +
        cats
          .map(
            (c, i) =>
              '<label><input type="checkbox" data-show="' +
              i +
              '" ' +
              (show[i] ? 'checked' : '') +
              '>　' +
              c +
              '</label>',
          )
          .join('') +
        '<hr><small>我的笔记与随笔</small>' +
        notes
          .map((n, i) =>
            n.type === '日记' || feed.includes(i)
              ? ''
              : '<label><input type="checkbox" data-source="' +
                i +
                '" ' +
                (chosen.includes(i) ? 'checked' : '') +
                '>　' +
                esc(n.name) +
                '</label>',
          )
          .join('') +
        button('apply', '应用', '', 'primary'),
    );
  if (a === 'apply') {
    chosen = $$('[data-source]:checked').map((el) => +el.dataset.source);
    $$('[data-show]').forEach((el) => (show[+el.dataset.show] = el.checked));
    dialog.close();
    render();
  }
}
document.addEventListener('mousedown', (e) => {
  if (e.target.closest('[data-a^="format:"]')) e.preventDefault();
});
document.addEventListener('click', (e) => {
  let t = e.target.closest('[data-a]');
  if (t) {
    e.preventDefault();
    act(t.dataset.a);
  }
  if (e.target === dialog) {
    let r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.tick !== undefined) {
    tasks[+e.target.dataset.tick].done = e.target.checked;
    render();
  }
});
document.addEventListener('keydown', (e) => {
  if (dialog.open) return;
  if (e.key === 'Escape' && focusMode) act('focus');
  if (e.metaKey || e.ctrlKey) {
    const a = { k: 'search', n: 'new', s: view === 'edit' ? 'download' : null }[
      e.key.toLowerCase()
    ];
    if (a) {
      e.preventDefault();
      act(a);
    }
  }
});
async function loadfiles(e) {
  let files = [...e.target.files]
    .filter(
      (f) =>
        /\.(md|markdown|txt)$/i.test(f.name) &&
        f.size <= 1048576 &&
        !f.webkitRelativePath.split('/').some((x) => x.startsWith('.')),
    )
    .slice(0, 50);
  e.target.value = '';
  if (!files.length) return toast('未找到适用的 Markdown 或文本文件');
  const nl = String.fromCharCode(10),
    star = String.fromCharCode(96);
  for (const f of files) {
    const t = await f.text(),
      lines = t.split(nl);
    let name = lines[0].startsWith('# ') ? lines.shift().slice(2) : f.name.replace(/\.[^.]+$/, '');
    const body = Markdown.html(lines.join(nl)) || '<p><br></p>';
    notes.push({
      mdVersion: Markdown.version,
      originalName: name,
      type: '笔记',
      name,
      raw: t,
      from: '本地导入',
      target:
        localRoot +
        '/导入' +
        (f.webkitRelativePath
          ? '/' + f.webkitRelativePath.split('/').slice(0, -1).map(goodName).join('/')
          : ''),
      date: new Date(f.lastModified).toISOString().slice(5, 10).replace('-', '.'),
      desc: lines.join(' ').slice(0, 80),
      body,
    });
  }
  for (const n of notes.slice(-files.length)) stage(n);
  folder = localRoot + '/导入';
  await flushFiles();
  if (files.length === 1) move('edit', notes.length - 1);
  else move('library');
  toast('已导入 ' + files.length + ' 份副本，原文件未修改');
}
$('#folder').onchange = $('#import').onchange = loadfiles;
render();
if (vault) {
  startVault();
  readIssue();
  setInterval(() => {
    if (!dialog.open && !pressing && !drawingNow && ['home', 'press'].includes(view))
      readIssue(dayPick);
  }, 90000);
}

if (vault) {
  pollDrafts();
  window.addEventListener('focus', () => pollDrafts());
  dialog.addEventListener('close', () => {
    if (view === 'inbox' && !reviewing) pollDrafts(true);
  });
  setInterval(() => {
    if (!document.hidden && !dialog.open && ['home', 'inbox'].includes(view) && document.hasFocus())
      pollDrafts();
  }, 15000);
}
