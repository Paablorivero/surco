const fs = require("node:fs/promises");
const path = require("node:path");

const origin = "http://127.0.0.1:4267";
const ace = "http://127.0.0.1:8001";
const routes = new Set(["/release_task", "/query_result", "/v1/audio", "/plan"]);

async function readBody(req, limit) {
  if (Number(req.headers["content-length"]) > limit) return null;
  let length = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

function inside(root, file) {
  const relative = path.relative(root, file);
  return (
    relative &&
    relative !== ".." &&
    !relative.startsWith(".." + path.sep) &&
    !path.isAbsolute(relative)
  );
}

async function outputFile(params) {
  const root = process.env.SURCO_ACE_OUTPUT_DIR;
  const file = params.get("path");
  if (!root || !path.isAbsolute(root) || params.size !== 1 || !file) return null;
  // No se admiten rutas de red, dispositivos, flujos alternativos ni una segunda decodificación.
  if (
    /^[\\/]{2}|[\x00-\x1f%]|(?:^|[\\/])\.\.(?:[\\/]|$)/.test(file) ||
    file.slice(process.platform === "win32" && /^[a-z]:[\\/]/i.test(file) ? 2 : 0).includes(":")
  )
    return null;
  const candidate = path.resolve(root, file);
  if (!inside(root, candidate)) return null;
  const [base, target] = await Promise.all([fs.realpath(root), fs.realpath(candidate)]);
  if (
    base === path.parse(base).root ||
    !inside(base, target) ||
    !/\.(wav|mp3|flac|ogg|m4a)$/i.test(target)
  )
    return null;
  const stat = await fs.stat(target);
  return stat.isFile() && stat.size <= 80 * 1024 * 1024 ? target : null;
}

module.exports = async function handleAI(req, res, u) {
  if (
    !process.argv.includes("--ia") ||
    process.argv.includes("--red") ||
    req.method !== "POST" ||
    req.headers["x-surco"] !== "1" ||
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.socket.localPort !== 4267 ||
    req.headers.host !== "127.0.0.1:4267" ||
    req.headers.origin !== origin
  )
    return res.writeHead(403).end();

  const route = u.pathname.slice(3);
  if (!routes.has(route)) return res.writeHead(404).end();
  if (route !== "/v1/audio" && u.search) return res.writeHead(400).end();
  if (route === "/release_task" && !path.isAbsolute(process.env.SURCO_ACE_OUTPUT_DIR || ""))
    return res.writeHead(503).end("Configura SURCO_ACE_OUTPUT_DIR antes de iniciar ACE-Step.");
  const upload = route === "/release_task";
  const type = req.headers["content-type"] || "";
  if (!(upload ? /^multipart\/form-data;\s*boundary=/i : /^application\/json(?:;|$)/i).test(type))
    return res.writeHead(415).end();
  const body = await readBody(req, upload ? 80 * 1024 * 1024 : 64 * 1024);
  if (!body) {
    req.resume();
    return res.writeHead(413, { Connection: "close" }).end();
  }
  const audio = route === "/v1/audio";
  const url = new URL(route === "/plan" ? "http://127.0.0.1:11434/api/generate" : ace + route);
  if (audio) {
    const file = await outputFile(u.searchParams).catch(() => null);
    if (!file) return res.writeHead(403).end();
    url.searchParams.set("path", file);
  }
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(180000),
    ...(audio ? {} : { method: "POST", headers: { "Content-Type": type }, body }),
  });
  return res
    .writeHead(r.status, { "Cache-Control": "no-store" })
    .end(Buffer.from(await r.arrayBuffer()));
};
