/**
 * Where EmbeddingGemma ranking runs.
 * - 'server' (default): no model download in the browser; results return in seconds.
 * - 'device': opt-in; downloads the model into a Web Worker and ranks locally.
 */
export type InferenceMode = 'server' | 'device';

const STORAGE_KEY = 'kuro_inference';

function createInferenceStore() {
  let mode = $state<InferenceMode>('server');

  return {
    get mode() {
      return mode;
    },
    get onDevice() {
      return mode === 'device';
    },
    init() {
      try {
        if (localStorage.getItem(STORAGE_KEY) === 'device') mode = 'device';
      } catch {
        // localStorage unavailable: keep server default
      }
    },
    setMode(next: InferenceMode) {
      mode = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore persistence failures
      }
    },
  };
}

export const inferenceStore = createInferenceStore();
