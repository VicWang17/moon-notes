// The report, editor, import and draft preview share a single offline parser.
const Markdown = (() => {
  const parser = window.markdownit({ html: false, linkify: true, typographer: false });
  const web = /^https?:\/\/[^/]/i;
  const local = /^file:\/\/(?:localhost)?\/(?!\/)/i;
  parser.validateLink = (href) => web.test(href) || local.test(href) || !/^[a-z][\w+.-]*:/i.test(href);
  const rules = parser.renderer.rules;
  // No remote images or embedded HTML in notes, including synced files.
  rules.image = (tokens, i) => {
    const t = tokens[i];
    return (
      '<span class="md-image" data-src="' +
      esc(t.attrGet('src')) +
      '" data-alt="' +
      esc(t.content) +
      '" title="' +
      esc(t.attrGet('title') || '') +
      '">' +
      esc(t.content || '图片') +
      '</span>'
    );
  };
  rules.link_open = (tokens, i, opts, env, self) => {
    const t = tokens[i],
      href = t.attrGet('href');
    if (!web.test(href)) {
      t.attrs = t.attrs.filter(([name]) => name !== 'href');
      t.attrSet('data-destination', href);
      if (local.test(href)) {
        t.attrSet('role', 'link');
        t.attrSet('tabindex', '0');
        t.attrSet('aria-description', '在 Finder 中显示');
      }
    } else t.attrSet('rel', 'noopener noreferrer');
    return self.renderToken(tokens, i, opts);
  };
  rules.table_open = () => '<div class="md-scroll" role="region" aria-label="表格"><table>';
  rules.table_close = () => '</table></div>\n';

  function html(text) {
    return parser.render(text || '').trim();
  }
  function report(s, figure = '', anchor = '') {
    if (!figure) return html(s);
    // Insert the illustration between blocks. Never break a table, list or code fence.
    const env = {},
      tokens = parser.parse(s, env);
    const heading = anchor
      ? tokens.findIndex(
          (t, i) =>
            t.level === 0 && t.type === 'heading_open' && tokens[i + 1]?.content.includes(anchor),
        )
      : -1;
    let pos = 0;
    if (heading >= 0) {
      pos = heading + 3;
      if (tokens[pos]?.type === 'paragraph_open') pos += 3;
    }
    const draw = (ts) => parser.renderer.render(ts, parser.options, env);
    return draw(tokens.slice(0, pos)) + figure + draw(tokens.slice(pos));
  }

  document.addEventListener('click', async (e) => {
    const link = e.target.closest('a[data-destination],a[href]');
    if (!link) return;
    const dest = link.dataset.destination || link.getAttribute('href');
    if (link.isContentEditable && !(e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      return;
    }
    if (web.test(dest)) return;
    e.preventDefault();
    if (!local.test(dest)) {
      toast('仅支持网页链接和本机 file 链接');
      return;
    }
    if (!window.moonDesktop) return;
    try {
      await native.postMessage({ action: 'revealLink', url: dest });
    } catch {
      toast('找不到此本地文件');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Enter' &&
      !e.target.isContentEditable &&
      e.target.matches('a[data-destination][role=link]')
    ) {
      e.preventDefault();
      e.target.click();
    }
  });

  const tick = String.fromCharCode(96);
  const delim = (text) =>
    tick.repeat(Math.max(0, ...(text.match(/\x60+/g) || []).map((x) => x.length)) + 1);
  const quoteTitle = (t) => (t ? ' "' + t.replace(/["\\]/g, '\\$&') + '"' : '');
  const destination = (url) => (/[()\s]/.test(url) ? '<' + url.replace(/>/g, '%3E') + '>' : url);
  function cellText(cell) {
    return children(cell)
      .trim()
      .replace(/[\r\n]+/g, ' ')
      .replace(/\|/g, '\\|');
  }
  function table(node) {
    const rows = Array.from(node.rows);
    if (!rows.length) return '';
    const row = (values) => '| ' + values.join(' | ') + ' |';
    const values = rows.map((r) => row(Array.from(r.cells, cellText)));
    values.splice(
      1,
      0,
      row(
        Array.from(
          rows[0].cells,
          (c) => ({ center: ':---:', left: ':---', right: '---:' })[c.style.textAlign] || '---',
        ),
      ),
    );
    return values.join('\n') + '\n\n';
  }
  function children(n) {
    return Array.from(n.childNodes, write).join('');
  }
  function write(n) {
    if (n.nodeType === 3) {
      if (/^\s*\n\s*$/.test(n.data) && !n.parentElement.closest('p,li,td,th,blockquote')) return '';
      return n.data.replace(/([\\\x60*\[\]~])/g, '\\$1').replace(/(^|\s)_(?=\S)/g, '$1\\_');
    }
    if (n.nodeType !== 1) return '';
    const tag = n.tagName;
    if (tag === 'TABLE') return table(n);
    if (tag === 'PRE') {
      const value = n.textContent.replace(/\n$/, '');
      const fence = delim(value).padEnd(3, tick);
      const lang = n.querySelector('code')?.className.match(/language-([^\s]+)/)?.[1] || '';
      return fence + lang + '\n' + value + '\n' + fence + '\n\n';
    }
    if (tag === 'CODE') {
      const text = n.textContent,
        mark = delim(text),
        pad = /^\x60|\x60$|^ .* $/.test(text) ? ' ' : '';
      return mark + pad + text + pad + mark;
    }
    if (tag === 'OL' || tag === 'UL') {
      const list = Array.from(n.children)
        .map((li, i) => {
          const prefix = tag === 'OL' ? n.start + i + '. ' : '- ';
          return (
            prefix +
            children(li)
              .trim()
              .replace(/\n/g, '\n' + ' '.repeat(prefix.length))
          );
        })
        .join('\n');
      return (n.parentElement?.tagName === 'LI' ? '\n' : '') + list + '\n\n';
    }
    if (tag === 'HR') return '---\n\n';
    if (tag === 'BR') return '  \n';
    if (tag === 'SPAN' && n.classList.contains('md-image'))
      return '![' + n.dataset.alt + '](' + destination(n.dataset.src) + quoteTitle(n.title) + ')';
    let body = children(n);
    if (/^H[1-6]$/.test(tag)) return '#'.repeat(+tag[1]) + ' ' + body + '\n\n';
    if (tag === 'A')
      return (
        '[' +
        body +
        '](' +
        destination(n.dataset.destination || n.getAttribute('href') || '') +
        quoteTitle(n.title) +
        ')'
      );
    if (tag === 'STRONG' || tag === 'B') return '**' + body + '**';
    if (tag === 'EM' || tag === 'I') return '*' + body + '*';
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') return '~~' + body + '~~';
    if (tag === 'BLOCKQUOTE')
      return (
        body
          .trim()
          .split('\n')
          .map((line) => '> ' + line)
          .join('\n') + '\n\n'
      );
    if (tag === 'SPAN' && n.style.fontWeight >= 600) body = '**' + body + '**';
    if (tag === 'SPAN' && n.style.fontStyle === 'italic') body = '*' + body + '*';
    return body + (['P', 'DIV'].includes(tag) ? '\n\n' : '');
  }
  // Reuse untouched source blocks so editing a paragraph preserves table spacing,
  // link escaping and the original Markdown of neighboring blocks.
  function stringify(box, source) {
    const original = new Map();
    if (source) {
      const lines = source.replace(/\r\n?/g, '\n').split('\n');
      const env = {},
        tokens = parser.parse(lines.join('\n'), env);
      const maps = tokens.filter((t) => t.level === 0 && t.map && t.nesting !== -1).map((t) => t.map);
      const prev = document.createElement('div');
      prev.innerHTML = parser.renderer.render(tokens, parser.options, env);
      if (prev.children.length === maps.length) {
        Array.from(prev.children).forEach((el, i) => {
          const [a, b] = maps[i];
          original.set(el.outerHTML, lines.slice(a, b).join('\n').replace(/\n+$/, ''));
        });
      }
    }
    return Array.from(box.childNodes, (n) => {
      const same = n.nodeType === 1 ? original.get(n.outerHTML) : undefined;
      return same !== undefined ? same + '\n\n' : write(n);
    })
      .join('')
      .trim();
  }
  return { html, report, stringify, version: 2 };
})();
