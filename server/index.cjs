const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const webRoot = path.resolve(__dirname, "../web");
// La página estática y el servidor comparten la misma política.
const documentPolicy = fs
  .readFileSync(path.join(webRoot, "index.html"), "utf8")
  .match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i)[1];
const workerPolicy =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co";
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://localhost");
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        u.pathname === "/workers/audio-link.js"
          ? "default-src 'none'; connect-src https:"
          : u.pathname === "/workers/demucs.js" || u.pathname.startsWith("/vendor/onnx/")
            ? workerPolicy
            : documentPolicy + "; frame-ancestors 'none'",
      );
      if (process.argv.includes("--red") && /^\/(ai|youtube)\//.test(u.pathname))
        return res.writeHead(403).end();
      if (u.pathname.startsWith("/youtube/"))
        return await require("./youtube.cjs")(req, res, u.pathname.slice(9), u.searchParams);
      if (u.pathname.startsWith("/ai/")) return await require("./ai.cjs")(req, res, u);
      const asset = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
      const model = asset === "model.onnx";
      const file = model
        ? path.resolve(__dirname, "../models/model.onnx")
        : path.resolve(webRoot, asset);
      const mime = model ? "application/octet-stream" : contentTypes[path.extname(file)];
      if (
        !mime ||
        (!model && !file.startsWith(webRoot + path.sep)) ||
        !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
      )
        return res.writeHead(404).end();
      res.writeHead(200, { "Content-Length": fs.statSync(file).size, "Content-Type": mime });
      fs.createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
    } catch {
      res.writeHead(502).end();
    }
  })
  .listen(
    process.argv.includes("--red") ? 4268 : 4267,
    process.argv.includes("--red") ? "0.0.0.0" : "127.0.0.1",
    () => {
      if (process.argv.includes("--red"))
        console.warn(
          "AVISO: acceso sin autenticación para toda la red. Usa solo wifi privada de confianza. IA y YouTube desactivados.",
        );
      console.log("Surco http://127.0.0.1:" + (process.argv.includes("--red") ? 4268 : 4267));
      if (process.argv.includes("--red"))
        for (let a of Object.values(require("node:os").networkInterfaces()).flat())
          if (!a.internal && a.family === "IPv4")
            console.log("Movil http://" + a.address + ":4268");
    },
  );
