// Inspect 10 ms of 16 kHz mono PCM at a time. Look for a drop relative
// to the recent speaker level so the phone can be near or far from the PA.
export class PauseDetector {
  peak = 0;
  elapsed = 0;
  voiced = 0;
  silent = 0;
  first = true;
  lastRequest = -Infinity;
  lastTranslation = -Infinity;

  translated(now) {
    this.first = false;
    this.lastTranslation = now;
  }

  inspect(buffer, now) {
    const samples = new Int16Array(buffer);
    for (let i = 0; i + 160 <= samples.length; i += 160) {
      let energy = 0;
      for (let j = i; j < i + 160; j++) energy += samples[j] ** 2;
      const level = Math.sqrt(energy / 160);
      this.peak = Math.max(level, this.peak * 0.994);
      if (level > Math.max(90, this.peak * 0.10)) {
        this.voiced += 10;
        this.silent = 0;
      } else {
        this.silent += 10;
        // A stray noise long before the next utterance is not part of it.
        if (this.silent >= 800) this.voiced = this.elapsed = 0;
      }
      if (this.voiced) this.elapsed += 10;
    }

    // Accept a shorter break for the first caption or after sustained
    // speech. Never force a split based on a timer alone.
    const gap = this.first ? 100 : 180;
    if (this.silent < gap || this.elapsed < 1100 || this.voiced < 650) return false;
    this.voiced = this.silent = this.elapsed = 0;
    // Rate-limit in wall time too. Buffered audio may arrive all at once.
    if (now - this.lastRequest < 2000 || now - this.lastTranslation < 950) return false;
    this.lastRequest = now;
    this.first = false;
    return true;
  }
}
