# Minbar

A personal, silent khutba caption reader. [Open Minbar](https://advertifly.github.io/minbar/). Arabic speech is translated into French by default. Tap **Français** to switch to English before listening. The app remembers your selection.

## iPhone setup

1. Open the link in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if offered. Launch from the new icon before entering your key.
2. Choose **Try a sample** for a scripted preview that uses no microphone, API key or credit.
3. Create a dedicated API key in the [Soniox console](https://console.soniox.com/) with real-time speech recognition enabled. Check credit and [pricing](https://soniox.com/pricing). Keep the key private.
4. Tap **Start listening**. If you have a private Minbar setup code, use **Scan setup QR**. It fills in your key and selects **Remember on this device**. You can also enter the key manually. Save only on a personal device. Allow the microphone and try clear Arabic speech from another device.
5. Keep the app open and the screen unlocked. An internet connection is required for translation. Use only where you have permission to stream audio. Follow local mosque rules.

**Low delay** is on by default. Minbar listens for short pauses in the audio and requests an earlier translation. The first word appears as soon as a phrase arrives on an idle screen, and the rest follow quickly, one at a time. Uninterrupted speech, echoes or a slow connection can still cause a delay of several seconds.

Shorter phrases can lose context. If a translation sounds fragmented, open **Settings** and turn off **Low delay** for the original timing. You can switch while listening without restarting or entering your key again.

**Stop listening** releases the microphone. Wait briefly for the final words. Tap **Resume** to continue or **Done** to clear the text. Scroll back freely and tap **Jump to latest** to catch up. Settings changes the caption size. The moon switches to a darker display.

## Privacy and limitations

Treat a private setup QR like a password. Anyone who scans it can use the key. Keep it off shared screens and close it after setup. Camera frames are decoded locally with the bundled jsQR library (Apache 2.0, license in `docs/assets/scanner-license.txt`).

Audio streams over a secure WebSocket directly from the browser to [Soniox](https://soniox.com/) for processing. While connecting, Minbar holds up to four seconds of microphone audio in memory and releases it on send or cancellation. Minbar saves no recording or transcript. Review the provider's terms and privacy information before use. GitHub Pages serves static files and receives normal page requests. The service worker caches only app assets. There is no app backend, analytics or shared API key.

By default the key stays in memory for the page session. If remembered, it is encrypted using a non-exportable Web Crypto key in IndexedDB on this browser origin. This does not protect against scripts running on the same origin, including other projects hosted on the same GitHub Pages domain. Trust the host before entering a key. Use **Settings → Forget key** to clear it. Revoke it in Soniox if needed. Never put a key in source code, URLs, screenshots or an issue.

Captions are automated translations, not verified quotations. Tentative words may change. Distance, overlapping voices, reverberation and recitation affect accuracy. Verify important wording and religious references separately. Locking the phone, leaving the app or losing the connection may interrupt capture. Resume after interruption. Missed audio cannot be recovered.

## Development

The site is plain HTML, CSS and JavaScript served from `docs/`. Run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and open localhost on the same computer. A phone requires HTTPS. Increment the cache version in `docs/sw.js` when changing assets and close old tabs to activate an update.

Run `npm ci`, `npx playwright install chromium webkit`, `npm test` and `npm run check`. Browser tests simulate speech responses and use generated audio where Web Audio is available. They never contact the paid API. See the [Soniox streaming protocol](https://docs.soniox.com/stt/api-reference/websocket-api).

DM Sans and Newsreader are bundled with their respective SIL Open Font Licenses in `docs/assets/`. The background illustrations were generated for Minbar.
