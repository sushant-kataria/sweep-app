import {
  WASI,
  File,
  OpenFile,
  PreopenDirectory,
} from './voice-runtime/wasi/index.js';
const engine = WebAssembly.compileStreaming(fetch('/voice-runtime/flite.wasm'));
self.onmessage = async ({ data }) => {
  try {
    const out = new File([]);
    const blank = () => new OpenFile(new File([]));
    const wasi = new WASI(
      ['flite', '-voice', 'slt', '-t', data, '-o', 'out.wav'],
      [],
      [
        blank(),
        blank(),
        blank(),
        new PreopenDirectory('.', [['out.wav', out]]),
      ],
    );
    const instance = await WebAssembly.instantiate(await engine, {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    if (wasi.start(instance) !== 0 || out.data.length <= 44)
      throw Error('Speech synthesis failed');
    const buffer = out.data.slice().buffer;
    postMessage(buffer, [buffer]);
  } catch {
    postMessage(null);
  }
};
