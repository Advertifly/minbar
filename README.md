# Minbar

A personal, silent Arabic-to-English khutba caption reader. [Open Minbar](https://advertifly.github.io/minbar/).

## iPhone setup

1. Open the link in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if offered. Launch from the new icon before entering your key.
2. Choose **Try a sample** for a scripted preview that uses no microphone, API key or credit.
3. Create a dedicated API key in the [Soniox console](https://console.soniox.com/) with real-time speech recognition enabled. Check credit and [pricing](https://soniox.com/pricing). Keep the key private.
4. Tap **Start listening**, enter your key, and optionally choose **Remember on this device** on a personal device. Allow the microphone. Try it with clear Arabic speech from another device before going to the mosque.
5. Keep the app open and the screen unlocked. An internet connection is required for translation. Use only where you have permission to stream audio. Follow local mosque rules.

**Stop listening** releases the microphone. Wait briefly for the final words. Tap **Resume** to continue or **Done** to clear the text. Scroll back freely and tap **Jump to latest** to catch up. Settings changes the caption size. The moon switches to a darker display.

## Privacy and limitations

Audio streams over a secure WebSocket directly from the browser to [Soniox](https://soniox.com/) for processing. Review the provider's terms and privacy information before use. Minbar does not record audio or persist the transcript. GitHub Pages serves static files and receives normal page requests. The service worker caches only app assets. There is no app backend, analytics or shared API key.

By default the key stays in memory for the page session. If remembered, it is encrypted using a non-exportable Web Crypto key in IndexedDB on this browser origin. This does not protect against scripts running on the same origin, including other projects hosted on the same GitHub Pages domain. Trust the host before entering a key. Use **Settings → Forget key** to clear it. Revoke it in Soniox if needed. Never put a key in source code, URLs, screenshots or an issue.

Captions are automated translations, not verified quotations. Tentative words may change. Distance, overlapping voices, reverberation and recitation affect accuracy. Verify important wording and religious references separately. Locking the phone, leaving the app or losing the connection may interrupt capture. Resume after interruption. Missed audio cannot be recovered.

## Development

The site is plain HTML, CSS and JavaScript served from `docs/`. Run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and open localhost on the same computer. A phone requires HTTPS. Increment the cache version in `docs/sw.js` when changing assets and close old tabs to activate an update.

Run `npm ci`, `npx playwright install chromium webkit`, `npm test` and `npm run check`. Browser tests simulate speech responses and use generated audio where Web Audio is available. They never contact the paid API. See the [Soniox streaming protocol](https://docs.soniox.com/stt/api-reference/websocket-api).

DM Sans and Newsreader are bundled with their respective SIL Open Font Licenses in `docs/assets/`. The background illustrations were generated for Minbar.
