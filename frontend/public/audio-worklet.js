const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SAMPLES = 800; // 50 ms of 16 kHz mono PCM16 audio for low-latency recognition

class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._chunk = new Int16Array(CHUNK_SAMPLES);
    this._chunkOffset = 0;
    this._phase = 0;
  }

  _pushSample(floatSample) {
    const clamped = Math.max(-1, Math.min(1, floatSample));
    this._chunk[this._chunkOffset++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;

    if (this._chunkOffset >= CHUNK_SAMPLES) {
      const out = this._chunk;
      this._chunk = new Int16Array(CHUNK_SAMPLES);
      this._chunkOffset = 0;
      this.port.postMessage(out.buffer, [out.buffer]);
    }
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel || channel.length === 0) return true;

    // `sampleRate` is a global provided by AudioWorkletGlobalScope.
    if (sampleRate === TARGET_SAMPLE_RATE) {
      for (let i = 0; i < channel.length; i += 1) {
        this._pushSample(channel[i]);
      }
      return true;
    }

    // Downsample from actual hardware/context rate (e.g. 48000 or 44100 Hz) to 16000 Hz.
    const ratio = sampleRate / TARGET_SAMPLE_RATE;
    let pos = this._phase;
    while (pos < channel.length) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = channel[idx];
      const s1 = idx + 1 < channel.length ? channel[idx + 1] : s0;
      this._pushSample(s0 + (s1 - s0) * frac);
      pos += ratio;
    }
    this._phase = pos - channel.length;
    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
