// Turns microphone sound into small 8 kHz packets for players who can only be reached through the game server.
class Packer extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Float32Array(320); this.n = 0; this.at = 0; this.sum = 0; this.k = 0; }
  process([input]) {
    const x = input[0]; if (!x) return true; const step = sampleRate / 8000;
    for (const v of x) { this.sum += v; this.k++; if (++this.at >= step) { this.at -= step; this.out[this.n++] = this.sum / this.k; this.sum = this.k = 0; if (this.n === 320) { this.port.postMessage(this.out.slice()); this.n = 0; } } } // averaging keeps high notes from whistling
    return true;
  }
}
registerProcessor('packer', Packer);
