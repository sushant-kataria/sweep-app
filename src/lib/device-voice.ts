// Each recording owns its microphone stream. The model stays warm for follow-ups.
export class DeviceVoice {
  private context?: AudioContext;
  private recorder?: MediaStream;
  private processor?: AudioWorkletNode;
  private transcriber?: Worker;
  private speaker?: Worker;
  private playback?: AudioBufferSourceNode;
  private loaded = false;
  private worklet?: Promise<void>;
  private generation = 0;
  private deadline?: number;

  unlock() {
    if (!this.context) this.context = new AudioContext();
    void this.context.resume().catch(() => {});
  }
  private releaseMic() {
    this.recorder?.getTracks().forEach((t) => t.stop());
    this.recorder = undefined;
    this.processor?.disconnect();
    if (this.processor) this.processor.port.onmessage = null;
    this.processor = undefined;
  }
  cancel() {
    this.generation++;
    window.clearTimeout(this.deadline);
    this.releaseMic();
    if (this.playback) {
      this.playback.onended = null;
      this.playback.stop();
      this.playback = undefined;
    }
    if (!this.loaded) {
      this.transcriber?.terminate();
      this.transcriber = undefined;
    }
    this.speaker?.terminate();
    this.speaker = undefined;
  }
  dispose() {
    this.cancel();
    this.transcriber?.terminate();
    this.transcriber = undefined;
    this.loaded = false;
    void this.context?.close();
    this.context = undefined;
    this.worklet = undefined;
  }
  async record(
    lang: string,
    phase: (name: 'Listening' | 'Loading' | 'Transcribing') => void,
    done: (text: string) => void,
    fail: (message: string) => void,
  ) {
    const id = this.generation;
    const active = () => this.generation === id;
    const timeout = (ms: number, message: string) => {
      window.clearTimeout(this.deadline);
      this.deadline = window.setTimeout(() => {
        if (active()) fail(message);
      }, ms);
    };
    try {
      this.unlock();
      const ctx = this.context!;
      phase('Loading');
      if (!this.loaded) {
        const worker = (this.transcriber = new Worker('/sweep-transcribe.js', {
          type: 'module',
        }));
        timeout(
          150000,
          'Voice download timed out. Check your connection and retry.',
        );
        await new Promise<void>((resolve, reject) => {
          worker.onmessage = (e) => (e.data.ready ? resolve() : reject());
          worker.onerror = reject;
        });
        if (!active()) return;
        this.loaded = true;
      }
      window.clearTimeout(this.deadline);
      this.worklet ??= ctx.audioWorklet.addModule('/sweep-capture.js');
      await this.worklet;
      if (!active()) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!active()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.recorder = stream;
      await ctx.resume();
      if (!active()) return;
      phase('Listening');
      const source = ctx.createMediaStreamSource(stream);
      const processor = (this.processor = new AudioWorkletNode(
        ctx,
        'sweep-capture',
      ));
      const frames: Float32Array[] = [];
      let voiced = 0,
        quiet = 0;
      timeout(25000, 'No audio detected. Check your microphone and try again.');
      processor.port.onmessage = ({ data: frame }: { data: Float32Array }) => {
        if (!active() || processor !== this.processor) return;
        frames.push(frame);
        const rms = Math.sqrt(
          frame.reduce((sum, v) => sum + v * v, 0) / frame.length,
        );
        if (rms > 0.012) {
          voiced++;
          quiet = 0;
        } else quiet++;
        if (voiced < 4) {
          if (frames.length > 300)
            fail('No speech detected. Tap Resume when ready.');
          return;
        }
        if (quiet < 19 && frames.length < 500) return;
        this.releaseMic();
        phase('Transcribing');
        timeout(60000, 'Transcription timed out. Try a shorter question.');
        const worker = this.transcriber!;
        worker.onerror = () => {
          if (active()) {
            this.loaded = false;
            fail('Voice engine stopped. Tap Resume to reload.');
          }
        };
        worker.onmessage = (e) => {
          if (!active()) return;
          window.clearTimeout(this.deadline);
          if (!e.data.text) {
            fail('Could not understand that. Please repeat.');
            return;
          }
          done(e.data.text);
        };
        const samples = new Float32Array(frames.length * 640);
        for (let i = 0; i < samples.length; i++) {
          const input = frames[Math.floor(i / 640)];
          samples[i] = input[Math.floor(((i % 640) * input.length) / 640)];
        }
        worker.postMessage({ samples, lang }, [samples.buffer]);
      };
      source.connect(processor).connect(ctx.destination);
    } catch (error) {
      if (!active()) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError')
        fail('Allow microphone access in your site settings, then tap Resume.');
      else
        fail(
          this.loaded
            ? 'Cannot start the microphone. Check device access and tap Resume.'
            : 'Could not load the voice model. Check your connection, then retry.',
        );
    }
  }
  play(text: string, done: () => void, failed: () => void) {
    const id = this.generation;
    const fail = () => {
      if (id === this.generation) failed();
    };
    try {
      this.unlock();
      const ctx = this.context!;
      const worker = (this.speaker = new Worker('/sweep-speak.js', {
        type: 'module',
      }));
      this.deadline = window.setTimeout(fail, 75000);
      worker.onerror = fail;
      worker.onmessage = async (e) => {
        if (id !== this.generation) return;
        try {
          if (!e.data) throw Error();
          const audio = await ctx.decodeAudioData(e.data);
          if (id !== this.generation) return;
          if (ctx.state !== 'running') throw Error();
          window.clearTimeout(this.deadline);
          const source = (this.playback = ctx.createBufferSource());
          source.buffer = audio;
          source.connect(ctx.destination);
          source.onended = () => {
            if (id === this.generation) done();
          };
          source.start();
        } catch {
          fail();
        }
      };
      worker.postMessage(text);
    } catch {
      fail();
    }
  }
}
