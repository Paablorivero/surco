// Demucs uses 7.8 s windows with 25% overlap. Crossfade only the shared samples.
async function isolate(input, targets) {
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
      $("cancelJob").onclick = () => fail("Separación cancelada. Se conserva la pista original.");
      worker.onerror = () =>
        fail("Demucs se detuvo. Cierra otras pestañas o prueba con un fragmento más corto.");
      worker.onmessage = ({ data }) => {
        try {
          if (data.error) return fail("Demucs · " + data.error);
          if (data.ready) outputs = targets.map(() => ctx.createBuffer(2, input.length, R));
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
          stage = "Separando · bloque " + (i + 1) + " de " + count;
          paint();
          const at = i * step,
            end = Math.min(input.length, at + size);
          const left = input.getChannelData(0).slice(at, end),
            right = input.getChannelData(input.numberOfChannels - 1).slice(at, end);
          worker.postMessage({ left, right, targets }, [left.buffer, right.buffer]);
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
  if (busy) return;
  if (!tracks.length) return $("add").click();
  modal(
    "Separar en pistas",
    '<p>Demucs creará cuatro pistas independientes de voz, bajo, batería y otros instrumentos. La original quedará silenciada. Puedes cancelar durante el proceso.</p><select class="url" aria-label="Canción para separar" id="source"></select><p id="estimate"></p><button id="splitNow" class="orange full">Separar en 4 pistas</button>',
  );
  const select = $("source");
  tracks.forEach((t, i) => select.add(new Option(t.name, i)));
  select.selectedIndex = Math.max(0, tracks.indexOf(selected));
  select.onchange = () => {
    $("estimate").textContent =
      "Duración " +
      fmt(tracks[select.selectedIndex].audio.duration) +
      " · El proceso puede tardar varios minutos.";
  };
  select.onchange();
  $("splitNow").onclick = () => {
    const t = tracks[select.selectedIndex];
    $("modal").close();
    run(async () => {
      stop();
      const results = await isolate(t.audio, keys.slice(2));
      t.songId ||= uid();
      const added = results.map((audio, i) => ({
        name: parts[i + 2] + " / " + t.name,
        original: audio,
        audio,
        vol: t.vol,
        mute: false,
        voice: i === 0,
        offset: t.offset,
        pitch: 0,
        part: 0,
        fx: t.fx,
        stem: i + 2,
        songId: t.songId,
        enter: t.enter,
        exit: t.exit,
        join: t.join,
        seconds: t.seconds,
      }));
      t.mute = true;
      tracks.splice(tracks.indexOf(t) + 1, 0, ...added);
      msg("4 pistas listas · Original silenciada");
    });
  };
}
