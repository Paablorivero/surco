const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const webRoot = path.resolve(__dirname, "../web");
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest":"application/manifest+json",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://localhost");
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
      if (u.pathname.startsWith("/youtube/"))
        return require("./youtube.cjs")(req, res, u.pathname.slice(9));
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
      console.log("Surco http://127.0.0.1:" + (process.argv.includes("--red") ? 4268 : 4267));
      if (process.argv.includes("--red"))
        for (let a of Object.values(require("node:os").networkInterfaces()).flat())
          if (!a.internal && a.family === "IPv4")
            console.log("Movil http://" + a.address + ":4268");
    },
  );
