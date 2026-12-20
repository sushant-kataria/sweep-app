// Batch mono PCM into roughly 40ms frames for end-of-speech detection.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Float32Array(Math.round(sampleRate * 0.04));
    this.offset = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (channel)
      for (const value of channel) {
        this.frame[this.offset++] = value;
        if (this.offset === this.frame.length) {
          this.port.postMessage(this.frame);
          this.offset = 0;
        }
      }
    return true;
  }
}
registerProcessor('sweep-capture', Capture);
