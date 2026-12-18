// Keep only text still awaiting display or confirmation. The service appends confirmed
// text but can replace its whole draft, including words already on screen.
export class CaptionPacer {
  constructor(render, lowDelay = false) {
    this.render = render;
    this.confirmed = '';
    this.draft = '';
    this.preview = '';
    this.setLowDelay(lowDelay);
  }

  setLowDelay(enabled) {
    this.lowDelay = enabled;
    this.interval = enabled ? 95 : 220;
  }

  push({final, pending}) {
    if (this.closed || this.onDrain) return;
    this.confirmed += final;
    this.draft = pending;
    this.advance(!this.timer);
  }

  advance(reveal) {
    const text = this.confirmed + this.draft;
    // Attach whitespace and French punctuation to the appropriate word.
    const words = split(text);
    const seen = split(this.preview).length;
    const count = Math.min(words.length, seen + Number(reveal));
    const visible = words.slice(0, count).join('');
    const final = this.confirmed.slice(0, visible.length);
    const pending = visible.slice(final.length);
    if (final || pending !== this.preview) this.render({final, pending});
    this.confirmed = this.confirmed.slice(final.length);
    this.preview = pending;

    const left = words.length - count;
    if (!left && this.onDrain) return this.finish();
    // A new burst starts immediately. Keep a steady beat inside it, but
    // accelerate on long phrases so the reader stays near live speech.
    if (left) {
      const budget = this.lowDelay ? 650 : 2400;
      this.interval = Math.max(this.lowDelay ? 32 : 60, Math.min(this.interval, budget / left));
    }
    if (this.timer) return;
    if (!left && (this.lowDelay || count <= seen)) {
      this.interval = this.lowDelay ? 95 : 220;
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.advance(true);
    }, this.interval);
  }

  // The microphone is already off. Show any remaining confirmed words
  // before enabling Resume. Never carry timers into the next session.
  drain(done) {
    this.onDrain = done;
    this.draft = '';
    this.interval = Math.min(this.interval, 105);
    this.advance(false);
  }

  finish() {
    clearTimeout(this.timer);
    this.closed = true;
    const done = this.onDrain;
    this.onDrain = undefined;
    done?.();
  }
}

function split(text) {
  return text.match(/\s*\S+(?:\s+[!?:;».,…]+(?=\s|$))*/gu) || [];
}
