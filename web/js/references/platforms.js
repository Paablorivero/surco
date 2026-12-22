function parseLink(raw) {
  let u;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(u.protocol) || u.username || u.password || u.port) return null;
  let h = u.hostname.replace(/^(www|m|music)\./, ""),
    p = u.pathname.split("/").filter(Boolean);
  if (["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(h)) {
    const id =
      h === "youtu.be"
        ? p[0]
        : p[0] === "watch"
          ? u.searchParams.get("v")
          : ["shorts", "live", "embed"].includes(p[0])
            ? p[1]
            : "";
    if (/^[\w-]{11}$/.test(id))
      return {
        name: "YouTube",
        url: "https://www.youtube.com/watch?v=" + id,
        src: "https://www.youtube-nocookie.com/embed/" + id,
      };
  }
  if (h === "open.spotify.com") {
    if (/^intl-/.test(p[0])) p.shift();
    if (p[0] === "embed") p.shift();
    if (
      ["track", "album", "playlist", "artist", "episode", "show"].includes(p[0]) &&
      /^[a-zA-Z0-9]{22}$/.test(p[1])
    ) {
      const path = p[0] + "/" + p[1];
      return {
        name: "Spotify",
        url: "https://open.spotify.com/" + path,
        src: "https://open.spotify.com/embed/" + path,
      };
    }
  }
  if (h === "soundcloud.com" && p.length >= 2) {
    let url = "https://soundcloud.com/" + p.join("/");
    return {
      name: "SoundCloud",
      url,
      src:
        "https://w.soundcloud.com/player/?color=%23ff582c&auto_play=false&url=" +
        encodeURIComponent(url),
    };
  }
  if (["on.soundcloud.com", "spotify.link", "spotify.app.link"].includes(h) && p.length)
    return { name: h.includes("spotify") ? "Spotify" : "SoundCloud", url: u.href };
  return null;
}
function watchYouTube(frame, row, r) {
  const caption = document.createElement("p"),
    external = document.createElement("a");
  external.href = r.url;
  external.target = "_blank";
  external.rel = "noopener";
  external.textContent = "Abrir en YouTube ↗";
  const hint = document.createElement("span");
  caption.append(hint, external);
  row.append(caption);
  const host = new URL(r.src).origin;
  let ready = false,
    attempts = 0;
  const receive = (e) => {
    if (e.origin !== host || e.source !== frame.contentWindow) return;
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.event === "onReady" || m.event === "initialDelivery") {
      ready = true;
      hint.textContent = "Si no empieza, pulsa ▶ en el vídeo. ";
      for (let event of ["onError", "onStateChange"])
        frame.contentWindow.postMessage(
          JSON.stringify({ event: "command", func: "addEventListener", args: [event] }),
          host,
        );
    }
    if (m.event === "onStateChange" && m.info === 1) hint.textContent = "";
    if (m.event === "onError")
      hint.textContent = "YouTube no permite reproducir aquí este vídeo (" + m.info + "). ";
  };
  window.addEventListener("message", receive);
  const timer = setInterval(() => {
    if (!frame.isConnected) {
      clearInterval(timer);
      window.removeEventListener("message", receive);
      caption.remove();
      return;
    }
    if (!ready && ++attempts <= 24)
      frame.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), host);
    if (!ready && attempts === 24) hint.textContent = "El reproductor tarda en responder. ";
  }, 450);
}
function downloadYoutube(r, library) {
  const id = new URL(r.url).searchParams.get("v");
  stop();
  modal(
    "Descargar audio",
    '<p>Usa vídeos propios o con permiso de descarga. Solo vídeos públicos de hasta 30 minutos y 80 MB de audio de origen.</p><label>Formato<select id="codec"><option value="mp3">MP3 · 192 kbps</option><option value="wav">WAV · 16 bits</option></select></label><p id="result" role="status"></p><button class="full orange" id="convert">Descargar e importar</button><button id="back" class="full line">Volver</button>',
  );
  const convert = $("convert"),
    back = $("back"),
    result = $("result"),
    format = $("codec");
  back.onclick = () => importMenu(library);
  convert.onclick = async () => {
    if (busy) return;
    const abort = new AbortController(),
      ext = format.value;
    const cancel = () => abort.abort();
    $("modal").addEventListener("close", cancel, { once: true });
    busy = true;
    convert.disabled = format.disabled = true;
    back.textContent = "Cancelar";
    back.onclick = () => $("modal").close();
    const progress = (s) => {
      abort.signal.throwIfAborted();
      result.textContent = s;
    };
    try {
      progress("Obteniendo el audio de YouTube…");
      const response = await fetch("/youtube/" + id, {
        method: "POST",
        headers: { "X-Surco": "1" },
        signal: abort.signal,
      });
      if (!response.ok)
        throw Error(
          (await response.json().catch(() => ({}))).error ||
            "Actualiza el servidor de Surco e inténtalo de nuevo.",
        );
      progress("Decodificando audio…");
      let audio = await ctx.decodeAudioData(await response.arrayBuffer());
      progress("Convirtiendo…");
      const blob = ext === "wav" ? wav(audio) : await mp3(audio, progress);
      progress("Preparando archivo…");
      let link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download =
        (r.title
          ? "Surco - " +
            r.title
              .replace(/[^\p{L}\p{N} ()_-]/gu, " ")
              .trim()
              .slice(0, 100)
          : "Surco-" + id) +
        "." +
        ext;
      setTimeout(() => URL.revokeObjectURL(link.href), 300000);
      link.textContent = "Guardar otra vez · " + link.download;
      link.className = "saveAgain";
      result.replaceChildren("Pista importada. Si no empezó la descarga, usa este enlace. ", link);
      link.click();
      if (demo) {
        const voices = tracks.filter((t) => t.voice && !t.stem);
        reset();
        tracks = voices;
      }
      track(r.title || "YouTube · " + id, audio);
      render();
      msg("Audio importado · " + link.download);
      convert.remove();
      back.textContent = "Volver al estudio";
      back.onclick = () => $("modal").close();
    } catch (err) {
      result.textContent =
        err.name === "EncodingError" ? "No se pudo leer el audio. Prueba otro vídeo." : err.message;
      back.textContent = "Volver";
      back.onclick = () => importMenu(library);
    } finally {
      busy = false;
      convert.disabled = format.disabled = false;
      $("modal").removeEventListener("close", cancel);
    }
  };
}
