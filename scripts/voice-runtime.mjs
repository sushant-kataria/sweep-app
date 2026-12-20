import { mkdir, copyFile } from 'node:fs/promises';
const dest = 'public/voice-runtime';
await mkdir(dest, { recursive: true });
for (const file of [
  'transformers.min.js',
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm',
]) {
  await copyFile(
    'node_modules/@huggingface/transformers/dist/' + file,
    dest + '/' + file,
  );
}
import { cp } from 'node:fs/promises';
await copyFile(
  'node_modules/@huggingface/transformers/LICENSE',
  dest + '/transformers-LICENSE.txt',
);
await cp('node_modules/@bjorn3/browser_wasi_shim/dist', dest + '/wasi', {
  recursive: true,
});
await copyFile(
  'node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT',
  dest + '/wasi-LICENSE.txt',
);
await copyFile(
  'node_modules/@echogarden/flite-wasi/flite.wasm',
  dest + '/flite.wasm',
);
await copyFile(
  'node_modules/@echogarden/flite-wasi/COPYING',
  dest + '/flite-LICENSE.txt',
);

// Cache verified Whisper weights with the app to avoid mobile cross-origin download failures.
// If a build has no network, Transformers.js can still fetch missing assets from Hugging Face.
import { createHash } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
const weights = {
  'generation_config.json':
    '68ac791fcb4999461a313472125042934656240ba1cba7d1c2627fcbb19ac24c',
  'preprocessor_config.json':
    'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'tokenizer_config.json':
    '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce',
  'config.json':
    '2b2e4e519084e0ea028b19b153f95202735a971870d6844aa26e559edd292e94',
  'tokenizer.json':
    '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
  'onnx/encoder_model_quantized.onnx':
    'fd9d995b9dcb0520f0dbf6cf68651af639fc385f594d9d876e69ca2802dc438e',
  'onnx/decoder_model_merged_quantized.onnx':
    '6c0c125986b007d2e3734bec84c18bda0152071b90b87fadac6d7764499927a0',
};
const model = 'Xenova/whisper-tiny';
await mkdir(dest + '/' + model + '/onnx', { recursive: true });
await Promise.all(
  Object.entries(weights).map(async ([name, digest]) => {
    const path = dest + '/' + model + '/' + name;
    const valid = (data) =>
      createHash('sha256').update(data).digest('hex') === digest;
    if (await readFile(path).then(valid, () => false)) return;
    await rm(path, { force: true });
    try {
      const response = await fetch(
        'https://huggingface.co/' + model + '/resolve/main/' + name,
        { signal: AbortSignal.timeout(45000) },
      );
      if (!response.ok) throw Error('Download failure');
      const data = Buffer.from(await response.arrayBuffer());
      if (!valid(data)) throw Error('Unexpected model version');
      await writeFile(path, data);
    } catch {
      console.warn('Voice model asset unavailable at build time:', name);
    }
  }),
);
