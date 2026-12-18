// The phone may use 44.1 or 48 kHz. Average samples into 16 kHz mono
// with a fractional clock, emitting 100 ms packets and no speaker signal.
class Microphone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.phase = this.sum = this.count = this.index = 0;
    this.buffer = new Int16Array(1600);
    this.port.onmessage = () => {
      this.stopped = true;
      if (this.index) this.port.postMessage(this.buffer.slice(0, this.index).buffer);
      this.port.postMessage(null);
    };
  }
  process(inputs) {
    if (this.stopped) return false;
    const samples = inputs[0]?.[0];
    if (!samples) return true;
    for (let i = 0; i < samples.length; i++) {
      this.sum += samples[i];
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.buffer[this.index++] = Math.round(Math.max(-1, Math.min(1, this.sum / this.count)) * 32767);
      this.sum = this.count = 0;
      if (this.index === this.buffer.length) {
        this.port.postMessage(this.buffer.buffer, [this.buffer.buffer]);
        this.buffer = new Int16Array(1600);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('microphone', Microphone);
