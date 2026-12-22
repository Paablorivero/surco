// A single inference window per request. The editor owns the overlap and final buffers.
importScripts("../vendor/onnx/ort.wasm.min.js");
const expectedHash = "e5e425c17683f163a472462eb5f5a4ffcd11c31858d57fbd0833b012d8b88077";
async function verifiedModel() {
  if (!self.crypto?.subtle) throw Error("La verificación de Demucs requiere HTTPS o 127.0.0.1.");
  const url = "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx";
  let model = location.protocol === "http:" ? await fetch("../model.onnx").catch(() => null) : null;
  let cache,
    downloaded = false;
  if (!model?.ok || model.headers.get("content-type")?.includes("text/html")) {
    cache = await self.caches?.open("surco-demucs-1").catch(() => null);
    model = await cache?.match(url);
    if (!model) {
      downloaded = true;
      model = await fetch(url, { credentials: "omit", cache: "no-store" });
      if (!model.ok) throw Error("No se pudo descargar Demucs. Revisa la conexión.");
    }
  }
  const buffer = await model.arrayBuffer();
  const validSize = buffer.byteLength === 180534758;
  const digest = validSize && (await self.crypto.subtle.digest("SHA-256", buffer));
  if (
    !digest ||
    Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("") !==
      expectedHash
  ) {
    if (!downloaded) await cache?.delete(url).catch(() => {});
    throw Error(
      "El modelo no supera la verificación SHA-256. Revisa el archivo o vuelve a descargarlo.",
    );
  }
  if (downloaded && cache) await cache.put(url, new Response(buffer)).catch(() => {});
  return buffer;
}
let processor;
self.onmessage = async ({ data }) => {
  try {
    if (!processor) {
      ort.env.wasm.numThreads = self.crossOriginIsolated
        ? Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))
        : 1;
      ort.env.wasm.wasmPaths = new URL("../vendor/onnx/", self.location.href).href;
      const { DemucsProcessor } = await import("../vendor/demucs/index.js");
      processor = new DemucsProcessor({ ort, sessionOptions: { executionProviders: ["wasm"] } });

      await processor.loadModel(await verifiedModel());
      self.postMessage({ ready: true });
      return;
    }
    const { left, right, targets, mono } = data;
    const out = await processor.separate(left, right);
    const result = targets.map((key) => {
      const channels = out[key];
      if (!mono) return [channels.left, channels.right];
      for (let i = 0; i < channels.left.length; i++)
        channels.left[i] = (channels.left[i] + channels.right[i]) * 0.5;
      return [channels.left];
    });
    self.postMessage(
      { result },
      result.flat().map((x) => x.buffer),
    );
  } catch (err) {
    processor = null;
    self.postMessage({ error: err.message });
  }
};
