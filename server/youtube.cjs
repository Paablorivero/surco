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
module.exports = async function audio(req, res, id, params) {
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
    req.socket.localPort !== 4267 ||
    process.argv.includes("--red")
  )
    return fail(403, "Abre Surco en el ordenador desde 127.0.0.1 para descargar.");
  const search = id === "search";
  const sc = id === "soundcloud";
  const source = params.get("source");
  const term = params.get("q")?.trim();
  const slug = params.get("track");
  const soundPath = /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/;
  let input;
  if (search) {
    if (
      !["youtube", "soundcloud"].includes(source) ||
      !term ||
      term.length > 120 ||
      /[\x00-\x1f]/.test(term)
    )
      return fail(400, "Escribe un título o artista válido.");
    input = (source === "youtube" ? "ytsearch20:" : "scsearch8:") + term;
  } else if (sc) {
    if (!slug || slug.length > 300 || !soundPath.test(slug))
      return fail(400, "Usa el enlace público de una canción de SoundCloud.");
    input = "https://soundcloud.com/" + slug;
  } else {
    if (!/^[-\w]{11}$/.test(id)) return fail(400, "Enlace de YouTube inválido.");
    input = "https://www.youtube.com/watch?v=" + id;
  }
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
      ...(search
        ? ["--flat-playlist", "--skip-download", "--dump-json", "--encoding", "utf-8"]
        : [
            "--match-filters",
            "!is_live & duration <= 1800",
            "--max-filesize",
            "80M",
            "-f",
            sc
              ? "bestaudio[ext=mp3][protocol^=http]/bestaudio[ext=m4a][protocol^=http]/bestaudio"
              : "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio",
            "-o",
            "-",
          ]),
      "--",
      input,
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
  const timeout = setTimeout(
    () => cancel("Se agotó el tiempo de descarga."),
    search ? 35000 : 180000,
  );
  res.on("close", () => {
    if (!res.writableEnded) cancel("Cancelado");
  });
  proc.stdout.on("data", (d) => {
    size += d.length;
    if (size > (search ? 4 : 80) * 1024 * 1024) cancel("El audio supera 80 MB.");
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
    if (search) {
      if (code !== 0 && !size)
        return fail(502, "La plataforma no ha respondido. Prueba otra búsqueda o pega el enlace.");
      const results = [];
      for (const line of Buffer.concat(chunks).toString("utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          const data = JSON.parse(line);
          if (data.is_live || data.live_status === "is_live") continue;
          let url;
          if (source === "youtube" && /^[-\w]{11}$/.test(data.id))
            url = "https://www.youtube.com/watch?v=" + data.id;
          if (
            source === "soundcloud" &&
            data.webpage_url?.startsWith("https://soundcloud.com/") &&
            soundPath.test(data.webpage_url.slice(23))
          )
            url = data.webpage_url;
          if (url)
            results.push({
              url,
              title: String(data.title || "").slice(0, 240),
              channel: String(data.uploader || data.channel || "").slice(0, 120),
              duration: Number(data.duration) || 0,
            });
        } catch {}
      }
      return res
        .writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        .end(
          JSON.stringify(
            results
              .sort((a, b) => Number(a.duration > 1800) - Number(b.duration > 1800))
              .slice(0, 8),
          ),
        );
    }
    if (sc && (code !== 0 || !size))
      return fail(422, "SoundCloud no ofrece un archivo de audio compatible para esta canción.");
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
