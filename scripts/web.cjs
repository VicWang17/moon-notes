const fs = require('fs'),
  l = require('lucide'),
  read = (f) => fs.readFileSync(f, 'utf8');
fs.mkdirSync('build', { recursive: true });
const symbols = [
  'Inbox',
  'Check',
  'Settings',
  'Zap',
  'BriefcaseBusiness',
  'CloudCheck',
  'ChevronDown',
  'ArrowDownUp',
  'CircleCheck',
  'ArrowRight',
  'Workflow',
  'Cloud',
  'RefreshCw',
  'Folder',
  'FolderInput',
  'Files',
  'FolderPlus',
  'Ellipsis',
  'Image',
  'Pencil',
  'Settings2',
  'Tags',
  'SquarePen',
  'Trash2',
  'Star',
  'History',
  'ChevronRight',
  'ChevronLeft',
  'Sparkles',
  'FileText',
  'PanelLeft',
  'Circle',
  'ArrowUpRight',
  'Asterisk',
  'Terminal',
  'SquareTerminal',
  'HardDrive',
  'BookOpen',
  'MoonStar',
  'Sun',
  'Feather',
  'CalendarDays',
  'NotebookText',
  'Search',
  'Plus',
  'SlidersHorizontal',
  'Newspaper',
  'ListChecks',
  'FolderOpen',
  'FilePlus2',
  'Maximize2',
  'Minimize2',
  'Bold',
  'Italic',
  'Heading2',
  'List',
  'Quote',
  'CodeXml',
  'Pilcrow',
  'Type',
  'Scan',
  'Info',
  'Download',
  'X',
];
const icons = Object.fromEntries(
  symbols.map((k) => [
    k,
    '<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75">' +
      l[k]
        .map(
          ([tag, attrs]) =>
            '<' +
            tag +
            ' ' +
            Object.entries(attrs)
              .map(([a, v]) => a + '="' + v + '"')
              .join(' ') +
            '/>',
        )
        .join('') +
      '</svg>',
  ]),
);
const license = read(require.resolve('lucide').split('/dist/')[0] + '/LICENSE');
const mdBundle = read('node_modules/markdown-it/dist/browser/markdown-it.umd.min.js').replace(
  /\/\/# sourceMappingURL=.*$/m,
  '',
);
const html =
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; script-src &apos;unsafe-inline&apos;; img-src data:; font-src &apos;self&apos; file:; base-uri &apos;none&apos;; form-action &apos;none&apos;"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MoonNotes · 月笺</title><style>' +
  read('app/base.css') +
  read('app/v2.css') +
  read('app/v3.css') +
  read('app/desk.css') +
  read('app/inbox.css') +
  read('app/markdown.css') +
  '</style><body data-s="w"><div id="app" class="window"></div><dialog></dialog><input id="import" type="file" multiple accept=".md,.markdown,.txt" hidden><input id="folder" type="file" multiple webkitdirectory hidden><div class="tip" id="tip" hidden role="status"></div><script>' +
  mdBundle +
  '\n</script><script>const icons=' +
  JSON.stringify(icons) +
  ';' +
  read('app/markdown.js') +
  '\n;' +
  read('app/art.js') +
  ';' +
  read('app/app.js') +
  '</script><!--' +
  license +
  '--></body></html>';
fs.writeFileSync('build/index.html', html);
