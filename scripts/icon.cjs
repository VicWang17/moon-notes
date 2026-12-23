const fs = require('fs'),
  sharp = require('sharp');
const svg = fs.readFileSync('assets/Moon.svg');
fs.mkdirSync('build/Moon.iconset', { recursive: true });
for (let s of [16, 32, 128, 256, 512])
  for (let ratio of [1, 2])
    sharp(Buffer.from(svg))
      .resize(s * ratio)
      .png()
      .toFile('build/Moon.iconset/icon_' + s + 'x' + s + (ratio === 2 ? '@2x' : '') + '.png');
