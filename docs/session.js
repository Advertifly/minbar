import { endpoint, config, captions, serviceError } from './speech.js';
import { PauseDetector } from './pauses.js';

const offline = 'Connection lost. Check your internet and resume. Some words may be missing.';
const interrupted = 'Microphone interrupted. Keep Minbar open and tap Resume.';

export class Session {
  pauses = new PauseDetector();

  constructor(ui) { this.ui = ui; }

  async start(key, target) {
    if (!navigator.onLine) return this.finish(offline);
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      return this.finish('Open the secure app in an updated version of Safari to use the microphone.');
    }
    try {
      // Resume from the tap gesture, before waiting for permission on iOS.
      this.ctx = new AudioContext();
      this.ctx.resume().catch(() => this.finish(interrupted));
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {channelCount:1, echoCancellation:false, autoGainControl:true, noiseSuppression:true}
      });
      if (this.closed) return stream.getTracks().forEach(t => t.stop());
      this.stream = stream;
      const [track] = stream.getAudioTracks();
      track.onended = () => this.finish(interrupted);
      track.onmute = () => {
        clearTimeout(this.muteTimer);
        this.muteTimer = setTimeout(() => { if (track.muted) this.finish(interrupted); }, 3000);
      };
      if (document.hidden) return this.finish(interrupted);
      this.ui.status('Connecting…');
      this.timeout = setTimeout(() => this.finish(offline), 15000);
      await this.ctx.audioWorklet.addModule('./microphone.js');
      if (this.closed) return;
      this.mic = new AudioWorkletNode(this.ctx, 'microphone', {channelCount:1, channelCountMode:'explicit'});
      this.mic.onprocessorerror = () => this.finish(interrupted);
      this.source = this.ctx.createMediaStreamSource(stream);
      const ws = this.ws = new WebSocket(endpoint, ['soniox-api-key', key]);
      // Keep up to four seconds of 40 ms frames in memory during the handshake.
      // Otherwise a slow connection cuts off words spoken right after the tap.
      this.opening = [];
      const sendFrame = data => {
        ws.send(data);
        this.lastAudio = Date.now();
        if (!this.stopping && this.ui.lowDelay() && this.pauses.inspect(data, performance.now())) {
          ws.send(JSON.stringify({type:'finalize'}));
        }
      };
      this.mic.port.onmessage = ({data}) => {
        if (this.closed || this.flushed) return;
        if (data === null) return this.flush();
        if (ws.readyState === 0) {
          if (this.opening.length === 100) this.opening.shift();
          this.opening.push(data);
          return;
        }
        if (ws.readyState !== 1) return;
        if (ws.bufferedAmount > 160000) return this.finish(offline);
        sendFrame(data);
      };
      this.source.connect(this.mic).connect(this.ctx.destination);
      ws.onopen = () => {
        if (this.closed) return;
        ws.send(JSON.stringify(config(target)));
        for (const frame of this.opening) sendFrame(frame);
        this.opening.length = 0;
        this.lastAudio = this.lastPacket = Date.now();
        this.watchdog = setInterval(() => {
          if (Date.now() - this.lastAudio > 5000) this.finish(interrupted);
          else if (Date.now() - this.lastPacket > 18000) this.finish(offline);
        }, 1000);
      };
      ws.onmessage = ({data}) => {
        if (this.closed) return;
        let msg;
        try { msg = JSON.parse(data); } catch { return this.finish(offline); }
        if (msg.error_code) return this.finish(serviceError(msg.error_code));
        this.lastPacket = Date.now();
        if (!this.connected && !this.stopping) {
          clearTimeout(this.timeout);
          this.connected = true;
          this.ui.ready();
        }
        if (msg.tokens?.length) {
          const packet = captions(msg.tokens, target);
          if (packet.final) this.pauses.translated(performance.now());
          this.ui.write(packet);
        }
        if (msg.finished) this.finish(this.stopping ? '' : 'Session ended. Tap Resume to keep listening.');
      };
      ws.onerror = ws.onclose = () => this.finish(offline);
    } catch (error) {
      if (error.name === 'NotAllowedError') this.finish('Microphone access is off. Allow it for Minbar in iPhone Settings or Safari, then try again.');
      else if (error.name === 'SyntaxError') this.finish(serviceError(401));
      else this.finish('Could not start the microphone. Close other audio apps and try again.');
    }
  }

  stop() {
    if (this.stopping || this.closed) return;
    if (this.ws?.readyState !== 1) return this.finish();
    this.stopping = true;
    this.ui.status('Finishing…');
    clearInterval(this.watchdog);
    clearTimeout(this.timeout);
    this.mic.port.postMessage('stop');
    this.stream.getTracks().forEach(track => track.stop());
    this.flushTimer = setTimeout(() => this.flush(), 250);
    this.timeout = setTimeout(() => this.finish('The final words may be incomplete.'), 6000);
  }

  flush() {
    if (this.closed || this.flushed || this.ws?.readyState !== 1) return;
    this.flushed = true;
    this.ws.send('');
  }

  finish(reason = '') {
    if (this.closed) return;
    this.closed = true;
    this.opening = undefined;
    clearTimeout(this.timeout);
    clearTimeout(this.flushTimer);
    clearTimeout(this.muteTimer);
    clearInterval(this.watchdog);
    this.ws?.close();
    this.stream?.getTracks().forEach(t => t.stop());
    this.source?.disconnect();
    this.mic?.disconnect();
    this.ctx?.close().catch(() => {});
    this.ui.end(reason);
  }
}
