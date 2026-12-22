const { spawn } = require("node:child_process");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const binary = path.join(__dirname, "..", "tools", "yt-dlp.exe");
const sha256 = "4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6";
async function verified() {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(binary)) hash.update(chunk);
  return hash.digest("hex") === sha256;
}
let running = false;
module.exports = async function audio(req, res, id) {
  function fail(code, error) {
    if (res.destroyed || res.writableEnded) return;
    res
      .writeHead(code, { "Content-Type": "application/json; charset=utf-8" })
      .end(JSON.stringify({ error }));
  }
  if (
    req.method !== "POST" ||
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.host !== "127.0.0.1:" + req.socket.localPort ||
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["x-surco"] !== "1" ||
    !/^[-\w]{11}$/.test(id)
  )
    return fail(403, "Abre Surco en el ordenador desde 127.0.0.1 para descargar.");
  if (running) return fail(409, "Hay una descarga en curso.");
  running = true;
  if (!(await verified().catch(() => false)) || res.destroyed) {
    running = false;
    return fail(
      503,
      "Falta tools/yt-dlp.exe o su SHA-256 no coincide con la versión admitida. Consulta el README.",
    );
  }
  const proc = spawn(
    binary,
    [
      "--ignore-config",
      "--no-cache-dir",
      "--no-playlist",
      "--no-progress",
      "--no-part",
      "--js-runtimes",
      "node:" + process.execPath,
      "--socket-timeout",
      "20",
      "--retries",
      "1",
      "--match-filters",
      "!is_live & duration <= 1800",
      "--max-filesize",
      "80M",
      "-f",
      "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio",
      "-o",
      "-",
      "--",
      "https://www.youtube.com/watch?v=" + id,
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  let chunks = [],
    size = 0,
    detail = "",
    problem = "";
  const cancel = (why) => {
    problem = why;
    proc.kill();
  };
  const timeout = setTimeout(() => cancel("Se agotó el tiempo de descarga."), 180000);
  res.on("close", () => {
    if (!res.writableEnded) cancel("Cancelado");
  });
  proc.stdout.on("data", (d) => {
    size += d.length;
    if (size > 80 * 1024 * 1024) cancel("El audio supera 80 MB.");
    else chunks.push(d);
  });
  proc.stderr.on("data", (d) => {
    detail = (detail + d).slice(-4096);
  });
  proc.on("error", () => {
    problem = "No se pudo iniciar yt-dlp. Comprueba la carpeta tools.";
  });
  proc.on("close", (code) => {
    running = false;
    clearTimeout(timeout);
    if (res.destroyed) return;
    if (problem) return fail(502, problem);
    if (code !== 0 || !size) {
      let error = "YouTube no ha facilitado el audio. Puedes importar el archivo local.";
      if (/sign in|private|members.only/i.test(detail))
        error = "YouTube exige identificación o restringe el vídeo. Usa un archivo autorizado.";
      else if (!code || /larger than|max-filesize/i.test(detail))
        error = "Elige un vídeo grabado de hasta 30 minutos y 80 MB de audio.";
      else if (/timed out|resolve|network/i.test(detail))
        error = "Error de conexión con YouTube. Vuelve a intentarlo.";
      return fail(422, error);
    }
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": size,
      "Cache-Control": "no-store",
    });
    res.end(Buffer.concat(chunks));
  });
};
