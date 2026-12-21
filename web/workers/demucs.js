// A single inference window per request. The editor owns the overlap and final buffers.
importScripts("../vendor/onnx/ort.wasm.min.js");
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

      const local = location.protocol === "http:";
      let model = local ? await fetch("../model.onnx").catch(() => null) : null;
      if (!model?.ok || model.headers.get("content-type")?.includes("text/html")) {
        const url =
          "https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx";
        const cache = await self.caches?.open("surco-demucs-1").catch(() => null);
        model = await cache?.match(url);
        if (!model) {
          model = await fetch(url, { credentials: "omit" });
          if (!model.ok) throw Error("No se pudo descargar Demucs. Revisa la conexión.");
          await cache?.put(url, model.clone()).catch(() => {});
        }
      }
      const buffer = await model.arrayBuffer();
      if (buffer.byteLength !== 180534758) throw Error("El modelo de audio está incompleto.");
      await processor.loadModel(buffer);
      self.postMessage({ ready: true });
      return;
    }
    const { left, right, targets } = data;
    const out = await processor.separate(left, right);
    const result = targets.map((key) => [out[key].left, out[key].right]);
    self.postMessage(
      { result },
      result.flat().map((x) => x.buffer),
    );
  } catch (err) {
    self.postMessage({ error: err.message });
  }
};
