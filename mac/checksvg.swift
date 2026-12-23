import Cocoa
import WebKit

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let svg = FileHandle.standardInput.readDataToEndOfFile()
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1120, height: 656), configuration: config)
func finish(_ message: String) -> Never {
  print(message)
  exit(message == "ok" ? 0 : 1)
}
class Check: NSObject, WKNavigationDelegate {
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    let js = """
      (()=>{
      const raw=new TextDecoder().decode(Uint8Array.from(atob('\(svg.base64EncodedString())'),x=>x.charCodeAt(0)))
      const doc=new DOMParser().parseFromString(raw,'image/svg+xml')
      if(doc.querySelector('parsererror'))return 'SVG 解析失败'
      const g=document.body.appendChild(document.importNode(doc.documentElement,true))
      const items=[]
      for(const t of g.querySelectorAll('text')){
        if(t.closest('defs,marker')||!t.textContent.trim())continue
        let a=t.getBoundingClientRect()
        if(!a.width||!a.height) continue
        if(a.left < -1 || a.right>1121 || a.top< -1 ||a.bottom>657)return '有文字超出画布，请缩短标签并加大页边距'
        for(let b of items){
          let dx=Math.min(a.right,b.right)-Math.max(a.left,b.left)
          let dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
          if(dx>7 && dy>Math.min(a.height,b.height)*.38)return '文字互相遮挡，请简化文字并增加行距'
        }
        items.push(a)
      }
      if(items.length<2)return '图中缺少可读文字'
      const shapes=[...g.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline')].filter(el=>!el.closest('defs,marker')&&el.getTotalLength()>1)
      return shapes.length<3?'图形内容不完整':'ok'
      })()
      """
    webView.evaluateJavaScript(js) { result, error in
      finish(result as? String ?? "无法验证图形")
    }
  }
}
let controller = Check()
web.navigationDelegate = controller
web.loadHTMLString(
  "<!doctype html><html><head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\"></head><body style='margin:0'></body></html>",
  baseURL: nil)
DispatchQueue.main.asyncAfter(deadline: .now() + 12) { finish("本机渲染检查超时") }
app.run()
