import AppKit
import CoreText

func bundledFace(_ file: String) -> CTFontDescriptor? {
  let url = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent()
    .appendingPathComponent(file)
  let faces = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor]
  return faces?.first
}
let titleFace = bundledFace("LXGWNeoZhiSong.ttf")
let bodyFace = bundledFace("ZhuqueFangsong-Regular.ttf")

let input =
  try JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile())
  as! [String: Any]
let items = input["sections"] as! [[String: Any]]
let ai = input["ai"] as! [String: String]
let day = input["day"] as! String
let bitmap = NSBitmapImageRep(
  bitmapDataPlanes: nil, pixelsWide: 1500, pixelsHigh: 2030, bitsPerSample: 8, samplesPerPixel: 4,
  hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
let ctx = NSGraphicsContext(bitmapImageRep: bitmap)!
NSGraphicsContext.current = ctx
func rgb(_ n: Int) -> NSColor {
  NSColor(
    srgbRed: CGFloat(n >> 16) / 255, green: CGFloat(n >> 8 & 255) / 255,
    blue: CGFloat(n & 255) / 255, alpha: 1)
}
let paper = rgb(0xf8f4e8)
let ink = rgb(0x242920)
let rust = rgb(0xb44726)
let muted = rgb(0x676359)
func rect(_ x: Int, _ y: Int, _ w: Int, _ h: Int, _ color: NSColor = ink) {
  color.setFill()
  NSBezierPath(rect: NSRect(x: x, y: 2030 - y - h, width: w, height: h)).fill()
}
func text(
  _ s: String, _ x: Int, _ y: Int, _ w: Int, _ h: Int, _ size: CGFloat, _ color: NSColor = ink,
  _ bold: Bool = false, _ displayFace: Bool = false
) {
  let p = NSMutableParagraphStyle()
  p.lineSpacing = size * 0.28
  p.lineBreakMode = .byWordWrapping
  let face = displayFace ? (bold ? titleFace : bodyFace) : nil
  let font = face.map { CTFontCreateWithFontDescriptor($0, size, nil) as NSFont }
    ?? NSFont.systemFont(ofSize: size, weight: bold ? .semibold : .regular)
  (s as NSString).draw(
    with: NSRect(x: x, y: 2030 - y - h, width: w, height: h),
    options: [.usesLineFragmentOrigin, .usesFontLeading, .truncatesLastVisibleLine],
    attributes: [.font: font, .foregroundColor: color, .paragraphStyle: p])
}
rect(0, 0, 1500, 2030, paper)
text("MOONNOTES · 月笺     /     DAILY   EDITION", 78, 58, 860, 45, 24, muted, true)
text(day.replacingOccurrences(of: "-", with: "  .  "), 1110, 52, 370, 55, 29, ink, true)
rect(76, 117, 1348, 3)
text("月  光  日  报", 70, 136, 1120, 205, 118, ink, true, true)
text("新闻　 /　工作　 /　技术", 1030, 247, 430, 54, 28, rust, true)
rect(76, 344, 1348, 10)
rect(76, 361, 1348, 2)
text("01    /    技术头条", 78, 414, 680, 55, 30, rust, true)
text(ai["headline"]!, 70, 490, 820, 238, 68, ink, true, true)
text(ai["tech"]!, 78, 747, 838, 255, 32, ink, false, true)
let steps = (ai["flow"] ?? "").components(separatedBy: "|")
if steps.count == 3 {
  let jade = rgb(0x135d51)
  for j in 0..<3 {
    let y = 458 + j * 178
    rect(944, y, 480, 114, rgb(0xe4eade))
    rect(944, y, 6, 114, jade)
    text("0" + String(j + 1), 969, y + 37, 55, 50, 25, jade, true)
    text(steps[j], 1026, y + 33, 392, 66, 31, ink, true)
    if j < 2 {
      rect(1182, y + 124, 3, 37, jade)
      let arrow = NSBezierPath()
      arrow.move(to: NSPoint(x: 1172, y: 2030 - y - 150))
      arrow.line(to: NSPoint(x: 1183, y: 2030 - y - 162))
      arrow.line(to: NSPoint(x: 1194, y: 2030 - y - 150))
      arrow.lineWidth = 3
      jade.setStroke()
      arrow.stroke()
    }
  }
} else {
  rust.setFill()
  NSBezierPath(ovalIn: NSRect(x: 1040, y: 1240, width: 308, height: 308)).fill()
  for k in 0..<39 {
    let p = NSBezierPath()
    for j in 0...482 {
      let u = Double(j)
      let v = Double(k)
      let y =
        Double(1245) - v * 4.6 + sin(u / 60 + v * 0.05) * 45 + cos(u / 39 + v * 0.03) * 24 + u / 5
      let pt = NSPoint(x: 942 + u, y: y)
      if j == 0 { p.move(to: pt) } else { p.line(to: pt) }
    }
    ink.setStroke()
    p.lineWidth = 1.4
    p.stroke()
  }
}
rect(76, 1010, 1348, 2)
for (j, key) in ["net", "sport"].enumerated() {
  let x = 78 + j * 698
  text(j == 0 ? "互联网" : "体育新闻", x, 1048, 610, 68, 41, ink, true, true)
  text(ai[key]!, x, 1130, 630, 240, 27, muted, false, true)
}
rect(76, 1395, 1348, 3)
rect(748, 1050, 1, 306, muted)
rect(748, 1440, 1, 410, muted)
for j in 0..<2 {
  let x = 78 + j * 698
  let part = items[j + 1]
  let date = part["date"] as! String
  text(
    (j == 0 ? "02   工作" : "03   技术") + "    /    " + (date.isEmpty ? "待出稿" : date), x, 1440, 650,
    58, 27, rust, true)
  text(part["title"] as! String, x, 1512, 630, 120, 39, ink, true, true)
  text(part["blurb"] as! String, x, 1640, 640, 215, 25, muted, false, true)
}
rect(76, 1900, 1348, 2)
text(
  "本机版     /     " + ai["provider"]! + " 编排    ·    新闻见原稿，技术版缺稿时按本地 Git 补录", 78, 1935, 1330, 64, 24,
  muted)
ctx.flushGraphics()
try bitmap.representation(using: .png, properties: [:])!.write(
  to: URL(fileURLWithPath: CommandLine.arguments[1]), options: .atomic)
