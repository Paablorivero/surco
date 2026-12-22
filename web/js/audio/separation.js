// Demucs uses 7.8 s windows with 25% overlap. Crossfade only the shared samples.
async function isolate(input, targets, mono = false) {
  const size = 343980,
    step = Math.floor(size * 0.75),
    overlap = size - step;
  const count = Math.max(1, 1 + Math.ceil((input.length - size) / step));
  if (innerWidth <= 1050) panel(false);
  const worker = new Worker("workers/demucs.js");
  const job = $("job"),
    meter = $("meter"),
    text = $("progressText");
  job.hidden = false;
  job.scrollIntoView({ block: "nearest" });
  meter.value = 0;
  const started = Date.now();
  let watchdog;
  let stage = localServices ? "Cargando Demucs" : "Cargando Demucs · 181 MB",
    timer;
  const paint = () => (text.textContent = stage + " · " + fmt((Date.now() - started) / 1000));
  paint();
  timer = setInterval(paint, 1000);
  try {
    return await new Promise((resolve, reject) => {
      let i = 0,
        outputs = [];
      const fail = (reason) => reject(new Error(reason));
      const arm = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(
          () => fail("Demucs lleva demasiado tiempo sin responder. Se conserva la pista original."),
          240000,
        );
      };
      arm();
      $("cancelJob").onclick = () => fail("Separación cancelada. Se conserva la pista original.");
      worker.onerror = () =>
        fail("Demucs se detuvo. Cierra otras pestañas o prueba con un fragmento más corto.");
      worker.onmessage = ({ data }) => {
        try {
          if (data.error) return fail("Demucs · " + data.error);
          if (data.ready)
            outputs = targets.map(() => ctx.createBuffer(mono ? 1 : 2, input.length, R));
          else {
            const at = i * step;
            data.result.forEach((channels, k) =>
              channels.forEach((d, c) => {
                let dst = outputs[k].getChannelData(c);
                if (i)
                  for (let j = 0; j < Math.min(overlap, d.length); j++)
                    d[j] = dst[at + j] + ((d[j] - dst[at + j]) * j) / overlap;
                dst.set(d, at);
              }),
            );
            meter.value = ++i / count;
            if (i === count) return resolve(outputs);
          }
          arm();
          stage = "Separando · bloque " + (i + 1) + " de " + count;
          paint();
          const at = i * step,
            end = Math.min(input.length, at + size);
          const left = input.getChannelData(0).slice(at, end),
            right = input.getChannelData(input.numberOfChannels - 1).slice(at, end);
          worker.postMessage({ left, right, targets, mono }, [left.buffer, right.buffer]);
        } catch (e) {
          reject(e);
        }
      };
      worker.postMessage({});
    });
  } finally {
    $("cancelJob").onclick = null;
    worker.terminate();
    clearInterval(timer);
    clearTimeout(watchdog);
    job.hidden = true;
  }
}
async function separate(t, k) {
  if (k === t.part) return;
  let a = t.original;
  if (k) {
    const [out] = await isolate(a, [k === 1 ? "vocals" : keys[k]]);
    if (k === 1)
      for (let c = 0; c < 2; c++) {
        const d = out.getChannelData(c),
          raw = a.getChannelData(Math.min(c, a.numberOfChannels - 1));
        for (let i = 0; i < d.length; i++) d[i] = raw[i] - d[i];
      }
    a = out;
  }
  t.part = k;
  t.base = a;
  t.audio = shifted(a, t.pitch);
  msg(parts[k] + " · " + t.name);
}
function splitMenu(selected) {
  if (busy || saving) return;
  if (!tracks.length) return $("add").click();
  modal(
    "Separar en pistas",

    '<p>Elige las pistas que quieres conservar. La original se silenciará solo al terminar.</p><select class="url" aria-label="Canción para separar" id="source"></select><fieldset id="stemChoices"><legend>Pistas</legend>' +
      parts
        .slice(2)
        .map(
          (part, i) =>
            '<label><input type="checkbox" checked value="' + (i + 2) + '">' + part + "</label>",
        )
        .join("") +
      '</fieldset><label id="monoOption"><input type="checkbox" id="monoStems">Mono · La mitad de memoria para las pistas</label><p id="estimate" role="status"></p><button id="splitNow" class="orange full">Separar</button>',
  );
  const select = $("source"),
    go = $("splitNow"),
    info = $("estimate"),
    mono = $("monoStems");
  tracks.forEach((t, i) => select.add(new Option(t.name, i)));
  select.selectedIndex = Math.max(0, tracks.indexOf(selected));
  const chosen = () =>
    Array.from($("stemChoices").querySelectorAll("input:checked"), (el) => +el.value);
  function estimate() {
    const n = chosen().length,
      a = tracks[select.selectedIndex].audio;
    const mb = Math.ceil((a.length * n * (mono.checked ? 4 : 8)) / 1048576);
    info.textContent = n
      ? fmt(a.duration) +
        " · " +
        mb +
        " MiB de audio nuevo, más la memoria del modelo." +
        (mb > 160 ? " En equipos con poca memoria, elige menos pistas o activa mono." : "")
      : "Selecciona al menos una pista.";
    go.disabled = !n;
    go.textContent = "Separar " + n + (n === 1 ? " pista" : " pistas");
  }
  select.onchange = mono.onchange = $("stemChoices").onchange = estimate;
  estimate();
  go.onclick = async () => {
    if (busy || saving) return;
    const t = tracks[select.selectedIndex],
      indices = chosen(),
      useMono = mono.checked;
    if (!indices.length) return;
    go.disabled = true;
    if (changed() && !(await persist())) {
      info.textContent = "No se pudo guardar antes de separar. Revisa el espacio disponible.";
      go.disabled = false;
      return;
    }
    if (!$("modal").open || !go.isConnected) return;
    $("modal").close();
    await run(async () => {
      stop();
      const results = await isolate(
        t.audio,
        indices.map((index) => keys[index]),
        useMono,
      );
      t.songId ||= uid();
      const added = results.map((audio, i) => ({
        name: parts[indices[i]] + " / " + t.name,
        original: audio,
        audio,
        vol: t.vol,
        mute: false,
        voice: indices[i] === 2,
        offset: t.offset,
        pitch: 0,
        part: 0,
        fx: t.fx,
        stem: indices[i],
        songId: t.songId,
        enter: t.enter,
        exit: t.exit,
        join: t.join,
        seconds: t.seconds,
      }));
      t.mute = true;
      tracks.splice(tracks.indexOf(t) + 1, 0, ...added);
      msg(
        (added.length === 1 ? "1 pista lista" : added.length + " pistas listas") +
          " · Original silenciada",
      );
    });
    autosave();
  };
}
