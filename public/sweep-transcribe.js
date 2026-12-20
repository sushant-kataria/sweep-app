// Only model files are fetched. Microphone samples remain in this worker.
import { pipeline, env } from './voice-runtime/transformers.min.js';
env.allowLocalModels = true;
env.localModelPath = new URL('./voice-runtime/', self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL(
  './voice-runtime/',
  self.location.href,
).href;
const model = pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
  dtype: 'q8',
  device: 'wasm',
});
model
  .then(() => postMessage({ ready: true }))
  .catch((error) => {
    console.warn('Voice model unavailable', error.message);
    postMessage({ error: true });
  });
self.onmessage = async ({ data }) => {
  try {
    const transcribe = await model;
    const result = await transcribe(data.samples, {
      language: data.lang === 'hi-IN' ? 'hindi' : 'english',
      task: 'transcribe',
      max_new_tokens: 100,
    });
    postMessage({ text: result.text.trim() });
  } catch (error) {
    console.warn('Voice transcription unavailable', error.message);
    postMessage({ error: true });
  }
};
