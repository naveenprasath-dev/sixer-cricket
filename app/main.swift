import Cocoa
import WebKit
import AVFoundation

// Native window around the game. Everything loads from inside the app bundle; no network is used.
final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var window: NSWindow!
    var web: WKWebView!
    let name = "Sixer Cricket"
    let speaker = AVSpeechSynthesizer()
    // Best installed English voice: higher quality first, then Indian and British accents.
    lazy var voice: AVSpeechSynthesisVoice? = {
        let accents = ["en-IN", "en-GB", "en-AU", "en-US"], known = ["Rishi", "Daniel", "Karen", "Samantha"]
        func score(_ v: AVSpeechSynthesisVoice) -> Int {
            v.quality.rawValue * 100 + (known.contains { v.name.hasPrefix($0) } ? 50 : 0) + (4 - (accents.firstIndex(of: v.language) ?? 4))
        }
        return AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("en") }.max { score($0) < score($1) }
    }()

    // Commentary lines sent by the game (game/audio.js).
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if body["stop"] != nil { speaker.stopSpeaking(at: .immediate); return }
        guard let text = body["text"] as? String else { return }
        let urgent = body["urgent"] as? Bool ?? false
        if speaker.isSpeaking { if !urgent { return }; speaker.stopSpeaking(at: .immediate) }
        let line = AVSpeechUtterance(string: text)
        line.voice = voice
        line.rate = AVSpeechUtteranceDefaultSpeechRate * (urgent ? 1.1 : 1.02)
        line.pitchMultiplier = urgent ? 1.12 : 1
        speaker.speak(line)
    }

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "speak")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 720), configuration: config)
        web.navigationDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = name
        window.minSize = NSSize(width: 960, height: 568)
        window.contentAspectRatio = NSSize(width: 16, height: 9)
        window.backgroundColor = .black
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("Main")
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        let dir = Bundle.main.resourceURL!.appendingPathComponent("game")
        web.loadFileURL(dir.appendingPathComponent("index.html"), allowingReadAccessTo: dir)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }

    func webView(_ view: WKWebView, didFinish nav: WKNavigation!) {
        window.makeFirstResponder(web)
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "--selftest"), i + 1 < args.count { selfTest(args[i + 1]) }
    }

    // Plays a few seconds in the real app, reports frame rate and audio state, saves a picture, then quits.
    func selfTest(_ path: String) {
        let js = """
        const started = performance.now(); await Sound.init(); const audio = Math.round(performance.now() - started);
        Game.toss = {teams: [0, 1], overs: 2, level: 0}; Game.startMatch(0);
        let frames = 0, slow = 0, last = 0; const t0 = performance.now();
        const count = t => { frames++; if (last && t - last > 25) slow++; last = t; requestAnimationFrame(count); }; requestAnimationFrame(count);
        await new Promise(r => setTimeout(r, 8000));
        const tap = Sound.tap(), wave = new Float32Array(4096), loud = [];
        const level = async (name, e, ms = 700) => { Sound.play(e, {line: 'Sound check.'}); let pk = 0; const end = performance.now() + ms; while (performance.now() < end) { tap.getFloatTimeDomainData(wave); for (const v of wave) pk = Math.max(pk, Math.abs(v)); await new Promise(r => setTimeout(r, 40)); } loud.push(name + ' ' + pk.toFixed(2)); };
        await level('crowd only', {type: 'none'});
        for (const how of ['middle', 'edge', 'block']) await level('bat ' + how, {type: 'bat', power: how === 'block' ? .15 : .9, how});
        for (const type of ['runup', 'release', 'bounce', 'swing', 'gloves', 'field', 'thud', 'throw', 'pad', 'stumps', 'appeal', 'drop', 'call', 'noball', 'wide', 'runs', 'catch', 'milestone', 'over', 'innings', 'toss', 'click', 'move', 'miss']) await level(type, {type}, 250);
        await level('four', {type: 'four', user: true}, 1500); await level('six', {type: 'six', user: true}, 2500);
        for (const how of ['bowled', 'lbw', 'caught', 'run out']) await level(how, {type: 'wicket', how, user: true});
        await level('win', {type: 'result', won: true}, 2500);
        const bufs = Object.entries(Sound.buf).map(([k, b]) => { const d = b.getChannelData(0); let e = 0; for (const v of d) e += v * v; return k + ' ' + b.duration.toFixed(1) + 's rms ' + Math.sqrt(e / d.length).toFixed(3); });
        return `mode ${Game.mode}, phase ${Game.m.phase}, balls ${Game.m.inn.balls}, fps ${(frames / (performance.now() - t0) * 1000).toFixed(1)}, slow frames ${slow}, sound ready ${Sound.ready} in ${audio} ms, buffers: ${bufs.join(', ')}; peak levels: ${loud.join(', ')}`;
        """
        web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
            print(result, "commentary voice:", self.voice?.name ?? "none", self.voice?.language ?? "")
            self.web.takeSnapshot(with: nil) { image, _ in
                if let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: path))
                }
                NSApp.terminate(nil)
            }
        }
    }

    func buildMenu() {
        let bar = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) {
            let holder = NSMenuItem(), menu = NSMenu(title: title)
            items.forEach(menu.addItem); holder.submenu = menu; bar.addItem(holder)
        }
        let full = NSMenuItem(title: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.command, .control]
        add(name, [
            NSMenuItem(title: "About \(name)", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: ""),
            .separator(),
            NSMenuItem(title: "Hide \(name)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"),
            NSMenuItem(title: "Quit \(name)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")])
        add("Window", [full,
            NSMenuItem(title: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m"),
            NSMenuItem(title: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")])
        NSApp.mainMenu = bar
    }
}
let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
