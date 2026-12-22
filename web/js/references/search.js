function directAudioLink(text) {
  try {
    const u = new URL(text);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      !/\.(mp3|wav|ogg|opus|flac|m4a|aac|aiff?|webm)$/i.test(u.pathname)
    )
      return null;
    return {
      name: "Enlace",
      title: decodeURIComponent(u.pathname.split("/").pop()),
      channel: u.hostname,
      file: u.href,
      url: u.href,
      direct: true,
    };
  } catch {
    return null;
  }
}
function linkedAudio(url, signal) {
  return new Promise((resolve, reject) => {
    const worker = new Worker("workers/audio-link.js");
    const finish = (error, blob) => {
      clearTimeout(timer);
      worker.terminate();
      signal.removeEventListener("abort", cancel);
      if (error) reject(new Error(error));
      else resolve(new Response(blob));
    };
    const cancel = () => finish("Importación cancelada.");
    const timer = setTimeout(() => finish("La fuente ha tardado demasiado."), 90000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = ({ data }) => finish(data.error, data.blob);
    worker.onerror = () => finish("No se pudo leer el enlace.");
    worker.postMessage(url);
  });
}
// Las plataformas se abren en sus reproductores. Solo los archivos decodificables se añaden al proyecto.
function editableSource(r) {
  if (r.file) return true;
  if (!localServices) return false;
  return (
    r.name === "YouTube" ||
    (r.name === "SoundCloud" && /^https:\/\/soundcloud\.com\/[\w-]+\/[\w-]+$/.test(r.url))
  );
}

async function fetchCatalog(url, signal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "X-Surco": "1" },
    signal,
    cache: "no-store",
  });
  if (!res.ok)
    throw Error((await res.json().catch(() => ({}))).error || "La fuente no ha respondido.");
  return res;
}
async function commonsSearch(term, signal) {
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: term + " filetype:audio",
    gsrnamespace: "6",
    gsrlimit: "14",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiextmetadatafilter: "LicenseShortName",
    format: "json",
    origin: "*",
  });
  const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params, {
    signal,
    credentials: "omit",
  });
  if (!response.ok) throw Error("El catálogo abierto no responde. Inténtalo más tarde.");
  const data = await response.json();
  if (data.error) throw Error("No se pudo consultar la biblioteca abierta.");
  return Object.values(data.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .flatMap((page) => {
      const f = page.imageinfo?.[0];
      if (
        !f?.url?.startsWith("https://upload.wikimedia.org/") ||
        !f.descriptionurl?.startsWith("https://commons.wikimedia.org/") ||
        !f.duration ||
        f.duration > 1800 ||
        f.size > 80 * 1024 * 1024
      )
        return [];
      return [
        {
          name: "Wikimedia Commons",
          title: page.title.replace(/^File:/, "").replace(/\.[^.]+$/, ""),
          channel: f.extmetadata?.LicenseShortName?.value || "Consultar licencia",
          url: f.descriptionurl,
          file: f.url,
          duration: f.duration,
        },
      ];
    });
}
async function importOnline(r) {
  if (!sessionId || busy || saving || !editableSource(r)) return;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const session = sessionId;
  const status = $("error");
  const hub = $("referenceHub");
  const panel = $("modal");
  $("refPlayer").querySelector("audio")?.pause();
  panel.addEventListener("close", cancel, { once: true });
  busy = true;
  stop();
  $("refPlayer").replaceChildren();
  $("refPlayer").hidden = true;
  hub.inert = true;
  status.textContent = "Preparando la canción… Cierra para cancelar.";
  status.scrollIntoView({ block: "nearest" });
  try {
    const signal = controller.signal;
    let response;
    if (r.direct) {
      response = await linkedAudio(r.file, signal);
    } else if (r.file) {
      if (new URL(r.file).origin !== "https://upload.wikimedia.org")
        throw Error("Fuente no disponible.");
      response = await fetch(r.file, {
        credentials: "omit",
        signal,
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw Error("No se pudo abrir el archivo de la biblioteca.");
    } else {
      const path =
        r.name === "YouTube"
          ? videoID(r)
          : "soundcloud?track=" + encodeURIComponent(new URL(r.url).pathname.slice(1));
      response = await fetchCatalog("/youtube/" + path, signal);
    }
    const reader = response.body.getReader(),
      chunks = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 80 * 1024 * 1024) {
        await reader.cancel();
        throw Error("La canción supera 80 MB.");
      }
      chunks.push(value);
    }
    status.textContent = "Leyendo el audio…";
    const blob = new Blob(chunks);
    chunks.length = 0;
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (signal.aborted || sessionId !== session || !panel.open) return;
    if (audio.duration > 1800) throw Error("Selecciona audio de hasta 30 minutos.");
    if (demo) {
      const voices = tracks.filter((t) => t.voice && !t.stem);
      reset();
      tracks = voices;
    }
    const title = r.title || (r.name === "YouTube" ? "YouTube · " + videoID(r) : refTitle(r));
    track(title, audio);
    if (r.file && !r.direct)
      conversation("Fuente · " + r.title + " · " + r.channel + " · " + r.url);
    render();
    panel.removeEventListener("close", cancel);
    panel.close();
    const copy = await archiveAudio(blob, title, r.name);
    msg(["Añadida · " + title, copy].filter(Boolean).join(" · "));
  } catch (error) {
    if (!controller.signal.aborted)
      status.textContent =
        error.name === "EncodingError"
          ? "Tu navegador no puede leer este formato. Prueba otra canción."
          : error.message;
  } finally {
    busy = false;
    hub.inert = false;
    panel.removeEventListener("close", cancel);
    if (!controller.signal.aborted && !panel.open && sessionId === session) autosave();
  }
}

function setupMusicSearch(library) {
  const hub = $("referenceHub"),
    input = $("url"),
    status = $("error");
  const results = document.createElement("section");
  results.id = "onlineResults";
  results.hidden = true;
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "Buscar en");
  picker.id = "musicSource";
  const services = {
    youtube: "YouTube",
    soundcloud: "SoundCloud",
    spotify: "Spotify",
    commons: "Audio abierto",
  };
  for (const [key, name] of Object.entries(services)) picker.add(new Option(name, key));
  picker.value = localServices ? "youtube" : library ? "youtube" : "commons";
  if (library) picker.querySelector('option[value="commons"]').remove();
  const action = $("saveRef");
  input.type = "search";
  input.maxLength = 1024;
  input.placeholder = "Canción, artista o enlace de audio";
  if (sessionId) archiveControls(hub);
  input.setAttribute("aria-label", input.placeholder);
  const links = hub.querySelector(".refColumns");
  const player = $("refPlayer");
  hub.querySelector(".refAdd").insertBefore(picker, input);
  const note = document.createElement("p");
  note.className = "searchHint";
  hub.insertBefore(note, status);
  hub.insertBefore(results, links);
  hub.insertBefore(player, results);
  let request = null;
  function resetResults() {
    request?.abort();
    request = null;
    results.replaceChildren();
    results.hidden = true;
    links.hidden = false;
    status.textContent = "";
    player.replaceChildren();
    player.hidden = true;
    action.disabled = false;
  }
  function change() {
    resetResults();
    const direct = parseLink(input.value) || (sessionId && directAudioLink(input.value));
    const instant = direct && (!library || direct.direct) && sessionId && editableSource(direct);
    const external =
      !direct && (picker.value === "spotify" || (!localServices && picker.value !== "commons"));
    action.innerHTML =
      icon(external ? "arrow-up-right" : direct ? "link" : "search") +
      (instant ? "Importar audio" : external ? "Buscar fuera" : direct ? "Ver enlace" : "Buscar");
    note.textContent = direct
      ? !editableSource(direct)
        ? "Este enlace permite escuchar y guardar una referencia."
        : "Usa solo audio propio o con permiso de importación."
      : picker.value === "commons"
        ? "Busca en Wikimedia Commons. Revisa la licencia de cada audio antes de usarlo."
        : external
          ? "La búsqueda se abre en " +
            services[picker.value] +
            ". Pega aquí el enlace para escucharlo y guardarlo como referencia." +
            (picker.value !== "spotify"
              ? " Para editar audio autorizado, abre Surco con Abrir.cmd en Windows."
              : "")
          : "Busca o pega un enlace a contenido propio o autorizado. Máximo 30 min y 80 MB.";
    icons();
  }
  input.oninput = change;
  picker.onchange = change;
  input.onkeydown = (e) => {
    if (e.key === "Enter") action.click();
  };
  function storeLink(r, button) {
    const duplicate = refs.find((item) => item.url === r.url);
    if (!duplicate) {
      const entry = {
        ...r,
        folder: refFilter.startsWith("f:") ? refFilter.slice(2) : "",
        favorite: refFilter === "stars",
        note: "",
        title: r.title || "",
        channel: r.channel || "",
      };
      refs.unshift(entry);
      if (!saveRefs()) {
        refs.shift();
        return;
      }
      drawRefFolders();
      showLinks();
      loadTitle(entry);
    }
    button.textContent = "Guardada";
    button.disabled = true;
  }
  function showResults(items) {
    links.hidden = true;
    results.hidden = false;
    const back = refButton(
      "arrow-left",
      "Mis referencias",
      () => {
        input.value = "";
        change();
      },
      true,
    );
    results.append(back);
    if (!items.length) status.textContent = "Sin resultados. Prueba con otro título.";
    for (const r of items) {
      const row = document.createElement("article");
      const text = document.createElement("div");
      const link = document.createElement("a");
      link.href = r.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent =
        r.title || (r.name === "YouTube" ? "YouTube · " + videoID(r) : refTitle(r));
      const meta = document.createElement("small");
      meta.textContent = [r.name, r.channel, r.duration ? fmt(r.duration) : ""]
        .filter(Boolean)
        .join(" · ");
      text.append(link, meta);
      row.append(text);
      if (r.file) {
        row.append(
          refButton("play", "Escuchar", () => {
            stop();
            const audio = document.createElement("audio");
            audio.controls = true;
            audio.crossOrigin = "anonymous";
            audio.src = r.file;
            audio.autoplay = true;
            audio.onerror = () => {
              status.textContent = "El navegador no puede reproducir este archivo.";
            };
            player.replaceChildren(
              audio,
              refButton("x", "Cerrar reproductor", () => {
                audio.pause();
                player.replaceChildren();
                player.hidden = true;
              }),
            );
            player.hidden = false;
            player.scrollIntoView({ block: "nearest" });
          }),
        );
      } else {
        row.append(refButton("play", "Escuchar", () => playRef(r)));
        const save = refButton(
          "bookmark-plus",
          "Guardar referencia",
          () => storeLink(r, save),
          true,
        );
        row.append(save);
      }
      if (r.duration > 1800) meta.append(" · Solo referencia (más de 30 min)");
      if (sessionId && editableSource(r) && !(r.duration > 1800)) {
        const add = refButton("plus", "Añadir a la mezcla", () => importOnline(r), true);
        add.className = "orange";
        if (creating) add.lastChild.textContent = "Añadir a la sesión";
        row.append(add);
      }
      results.append(row);
    }
    icons();
  }
  action.onclick = async () => {
    resetResults();
    const term = input.value.trim(),
      source = picker.value;
    if (!term) return (status.textContent = "Escribe un título o pega un enlace.");
    const direct = parseLink(term) || (sessionId && directAudioLink(term));
    if (direct) {
      const item = refs.find((r) => r.url === direct.url) || direct;
      if ((!library || item.direct) && sessionId && editableSource(item)) {
        if (item.name === "YouTube" && !item.title) void loadTitle(item);
        return importOnline(item);
      }
      showResults([item]);
      if (item.name === "YouTube" && !item.title) {
        const link = results.querySelector("article a");
        await loadTitle(item);
        if (item.title) link.textContent = item.title;
      }
      return;
    }
    if (/^https?:/i.test(term))
      return (status.textContent =
        "Pega un enlace musical o una URL HTTPS que termine en MP3, WAV, FLAC, M4A, OGG o WebM.");
    if (term.length > 120) return (status.textContent = "Acorta la búsqueda a 120 caracteres.");
    if (source === "spotify" || (!localServices && source !== "commons")) {
      const roots = {
        spotify: "https://open.spotify.com/search/",
        youtube: "https://www.youtube.com/results?search_query=",
        soundcloud: "https://soundcloud.com/search/sounds?q=",
      };
      window.open(roots[source] + encodeURIComponent(term), "_blank", "noopener,noreferrer");
      return;
    }
    const controller = (request = new AbortController());
    const signal = controller.signal;
    status.textContent = "Buscando en " + services[source] + "…";
    action.disabled = true;
    try {
      const items =
        source === "commons"
          ? await commonsSearch(term, signal)
          : (
              await (
                await fetchCatalog(
                  "/youtube/search?" + new URLSearchParams({ source, q: term }),
                  signal,
                )
              ).json()
            ).flatMap((item) => {
              const parsed = parseLink(item.url);
              return parsed ? [{ ...item, ...parsed }] : [];
            });
      if (signal.aborted) return;
      status.textContent = "";
      showResults(items);
    } catch (error) {
      if (!signal.aborted) status.textContent = error.message;
    } finally {
      if (request === controller) action.disabled = false;
    }
  };
  $("modal").addEventListener("close", () => request?.abort(), { once: true });
  change();
}
