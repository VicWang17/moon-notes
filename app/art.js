// Original pen-and-ink landscape and a pixel night version. Render once per appearance.
const panoramas = {};
function landscape(c) {
  const dark = style === 't',
    scale = dark ? 0.5 : 2,
    W = 1200,
    H = 204,
    water = 149;
  c.width = W * scale;
  c.height = H * scale;
  const ctx = c.getContext('2d');
  if (panoramas[style]) {
    ctx.putImageData(panoramas[style], 0, 0);
    return;
  }
  let seed = 91811;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const Q = (v) => (dark ? Math.round(v / 3) * 3 : v);
  ctx.scale(scale, scale);
  function paint(x, y, w, h, f) {
    ctx.fillStyle = f;
    ctx.fillRect(Q(x), Q(y), Math.max(1, Q(w)), Math.max(1, Q(h)));
  }
  function path(p, f, s, l = 1) {
    ctx.beginPath();
    for (const [x, y] of p) ctx.lineTo(Q(x), Q(y));
    if (f) {
      ctx.fillStyle = f;
      ctx.fill();
    }
    if (s) {
      ctx.strokeStyle = s;
      ctx.lineWidth = l;
      ctx.stroke();
    }
  }
  function disc(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  let sky = ctx.createLinearGradient(0, 0, 0, H);
  (dark
    ? ['#132634', '#415573', '#c08680', '#36495b']
    : ['#e8eae2', '#f7efdc', '#f4eedf', '#d1ded4']
  ).forEach((x, i) => sky.addColorStop([0, 0.53, 0.72, 1][i], x));
  paint(0, 0, W, H, sky);
  if (dark)
    for (let i = 0; i < 140; i++) {
      const x = rand() * W,
        y = rand() * 102;
      paint(x, y, 2, 2, rand() < 0.8 ? '#b7d3e688' : '#fffef3');
    }
  disc(834, 71, 35, dark ? '#fff3c9' : '#df7045');
  if (dark) disc(847, 61, 30, '#263c53');
  if (!dark)
    for (let j = 0; j < 80; j++)
      paint(rand() * 1150, rand() * 115, rand() * 134, 0.3 + rand(), j % 3 ? '#fffff936' : '#c8c5a526');
  function tree(x, y, h, f) {
    paint(x, y - h, dark ? 2 : 0.6, h + 1, f);
    for (let k = 1; k < 16; k++) {
      let b = y - h + (h * k) / 19,
        w = h * (0.035 + rand() * 0.14) * Math.pow(k / 16, 0.69);
      path(
        [
          [x, b - h * 0.14],
          [x - w, b],
          [x, b - 1],
          [x + w * (rand() * 0.9 + 0.5), b + h * 0.02],
        ],
        f,
      );
    }
  }
  function mountain(points, amp, f, ink, edge, trees = 0) {
    let p = [],
      n = 0;
    for (let x = 0; x <= W; x += dark ? 3 : 1) {
      if (n < points.length - 2 && x > points[n + 1][0]) n++;
      let [u, a] = points[n],
        [v, b] = points[n + 1],
        y = a + ((b - a) * (x - u)) / (v - u);
      y +=
        amp *
        (0.44 * Math.sin(x * 0.085 + n * 0.2) +
          0.17 * Math.cos(x * 0.181) +
          0.12 * Math.sin(x * 0.419) +
          rand() * 0.24);
      p.push([x, y]);
    }
    let g = ctx.createLinearGradient(0, 53, 0, edge);
    g.addColorStop(0, f);
    g.addColorStop(1, ink);
    path([...p, [W, edge], [0, edge]], g);
    for (let [x, y] of p) {
      if (y >= edge) continue;
      if (!dark && rand() < 0.65) {
        let h = (edge - y) * rand() * 0.58;
        path(
          [
            [x, y],
            [x - h * 0.45, y + h],
          ],
          null,
          rand() < 0.45 ? '#f9f4e934' : '#163e360f',
          rand() + 0.2,
        );
      }
      if (trees && rand() < 0.42) tree(x, y + 2, 3 + rand() * trees, f);
    }
  }
  const colors = dark
    ? [
        ['#48577b', '#7b7890'],
        ['#354b68', '#536986'],
        ['#213e51', '#446475'],
        ['#142d39', '#1e4453'],
        ['#101e29', '#112732'],
      ]
    : [
        ['#b5c6bd', '#eae9dc'],
        ['#8ca9a3', '#dce1d6'],
        ['#618884', '#b1c9bf'],
        ['#386460', '#658e80'],
        ['#1e4746', '#2f5650'],
      ];
  mountain(
    [
      [0, 130],
      [400, 85],
      [466, 91],
      [501, 69],
      [565, 89],
      [639, 56],
      [701, 85],
      [756, 69],
      [838, 100],
      [930, 45],
      [972, 73],
      [1051, 27],
      [1098, 67],
      [1150, 44],
      [1200, 52],
    ],
    8,
    ...colors[0],
    144,
  );
  mountain(
    [
      [0, 163],
      [310, 121],
      [489, 69],
      [559, 96],
      [592, 92],
      [677, 117],
      [750, 91],
      [845, 119],
      [944, 83],
      [1013, 95],
      [1120, 56],
      [1200, 95],
    ],
    6,
    ...colors[1],
    water,
  );
  mountain(
    [
      [0, 160],
      [366, 136],
      [429, 106],
      [480, 113],
      [558, 84],
      [617, 112],
      [710, 141],
      [788, 144],
      [866, 132],
      [923, 113],
      [1008, 97],
      [1083, 69],
      [1200, 106],
    ],
    5,
    ...colors[2],
    water,
    3,
  );
  mountain(
    [
      [0, 160],
      [430, 148],
      [517, 118],
      [619, 141],
      [686, 151],
      [800, 158],
      [915, 140],
      [1040, 108],
      [1160, 111],
      [1200, 71],
    ],
    3,
    ...colors[3],
    water + 3,
    9,
  );
  for (let j = 0; j < 560; j++) {
    let x = rand() * W,
      y = water + 4 + rand() * 50;
    paint(x, y, 3 + rand() * 60, dark ? '2' : rand() * 0.85, rand() < 0.56 ? '#fffad540' : '#294e470d');
  }
  for (let j = 0; j < 36; j++)
    paint(832 - rand() * 65, 153 + rand() * 50, rand() * 58, 0.8, dark ? '#f0d7bf64' : '#f3b78391');
  const boat = dark ? '#161b2a' : '#534734';
  path(
    [
      [763, 168],
      [807, 167],
      [798, 172],
      [772, 172],
    ],
    boat,
  );
  paint(783, 133, 1, 36, boat);
  path(
    [
      [781, 134],
      [780, 163],
      [765, 164],
      [774, 153],
    ],
    dark ? '#eda583' : '#b95634',
  );
  path(
    [
      [785, 141],
      [799, 163],
      [786, 163],
    ],
    dark ? '#ffefd2' : '#fbf1d7',
    boat,
    0.5,
  );
  for (let i = 0; i < 7; i++)
    paint(765 + rand() * 17, 174 + rand() * 8, 8 + rand() * 19, 0.5, '#79543769');
  mountain(
    [
      [0, 242],
      [220, 188],
      [377, 164],
      [445, 144],
      [570, 177],
      [630, 229],
      [895, 224],
      [960, 190],
      [1060, 168],
      [1110, 143],
      [1200, 122],
    ],
    3,
    ...colors[4],
    H + 3,
    18,
  );
  for (let i = 0; i < 32; i++) {
    let x = 1025 + rand() * 185;
    tree(x, 188 - (x - 1025) * 0.29, 18 + rand() * 60, colors[4][0]);
  }
  for (let [x, y, r] of [
    [681, 61, 6],
    [696, 49, 4],
    [713, 57, 3],
    [746, 32, 4],
    [735, 39, 3],
  ])
    path(
      [
        [x - r, y - 2],
        [x - 2, y - 1],
        [x, y + 1.6],
        [x + 2, y - 1],
        [x + r, y - 3],
      ],
      null,
      dark ? '#e4c790' : '#435753',
      1.3,
    );
  let fade = ctx.createLinearGradient(0, 0, W * 0.59, 0),
    base = dark ? '#16272d' : '#f5f1e7';
  fade.addColorStop(0, base);
  fade.addColorStop(0.32, base + 'fa');
  fade.addColorStop(0.61, base + 'cd');
  fade.addColorStop(1, base + '00');
  paint(0, 0, W, H, fade);
  let pic = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < pic.data.length; i += 4) {
    if (dark) {
      for (let k = 0; k < 3; k++) pic.data[i + k] = Math.round(pic.data[i + k] / 6) * 6;
    } else {
      const g = (rand() - 0.51) * 13;
      for (let j = 0; j < 3; j++) pic.data[i + j] += g;
    }
  }
  ctx.putImageData(pic, 0, 0);
  panoramas[style] = pic;
}
