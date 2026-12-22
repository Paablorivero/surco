// Store each channel separately, outside the session catalogue.
const database = new Promise((resolve, reject) => {
  const req = indexedDB.open("surco-studio", 1);
  req.onupgradeneeded = () => {
    for (const key of ["sessions", "audio"]) req.result.createObjectStore(key);
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const readRequest = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const loadRecord = async (store, id) => {
  let db = await database;
  return readRequest(db.transaction(store).objectStore(store).get(id));
};
let sessionId = null,
  category = false,
  historyLines = [],
  saving = false;
const uid = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const storedBuffers = new WeakMap();

// Compare editable state without reading or serializing PCM samples.
let savedState = null,
  savedRevision = null,
  autoFailed = false;
const bufferIds = new WeakMap();
function bufferId(a) {
  if (!a) return null;
  if (!bufferIds.has(a)) bufferIds.set(a, uid());
  return bufferIds.get(a);
}
function sessionState() {
  return JSON.stringify([
    sessionId,
    projectInfo,
    creating,
    simpleMix,
    demo,
    loop,
    historyLines,
    $("title").textContent.trim(),
    $("master").value,
    $("prompt").value,
    $("engine").selectedIndex,
    tracks.map(({ audio, original, base, stems, ...props }) => [
      props,
      bufferId(original),
      bufferId(base),
    ]),
  ]);
}
function changed() {
  return sessionId && sessionState() !== savedState;
}
function revisionOf(record) {
  return record ? (record.revision ?? record.time) : null;
}
async function persist(automatic = false) {
  if (saving || busy || !sessionId) return false;
  const snapshot = sessionState();
  if (snapshot === savedState) {
    if (automatic !== true) msg("Sesión al día");
    return true;
  }
  saving = true;
  $("store").disabled = true;
  if (automatic !== true) msg("Guardando sesión…");
  let tx;
  try {
    const db = await database;
    // The revision check and both stores share a single write transaction.
    tx = db.transaction(["sessions", "audio"], "readwrite");
    const sessions = tx.objectStore("sessions"),
      assets = tx.objectStore("audio");
    const old = await readRequest(sessions.get(sessionId));
    const fork = revisionOf(old) !== savedRevision;
    const id = fork ? uid() : sessionId;
    let number = projectInfo.number;
    if (fork) {
      const key = creating ? "catalog/serial/create" : "catalog/serial/mix";
      number = ((await readRequest(assets.get(key))) || 0) + 1;
      assets.put(number, key);
    }
    const title = $("title").textContent.trim() || "Sin título";
    const captured = sessionState();
    const record = {
      ...projectInfo,
      number,
      id,
      revision: uid(),
      createdMode: creating,
      simpleMix,
      peaks: sessionPeaks(tracks),
      title: fork ? title.slice(0, 39) + " · Copia " + serialLabel(number) : title,
      time: Date.now(),
      master: $("master").value,
      loop,
      historyLines,
      prompt: $("prompt").value,
      engine: $("engine").selectedIndex,
      tracks: [],
      demo,
    };
    const buffers = new Map(),
      used = new Set();
    const prior = new Set(fork ? [] : old?.keys);
    function encode(a) {
      if (buffers.has(a)) return buffers.get(a);
      const ref = (!fork && storedBuffers.get(a)) || id + "/" + uid();
      const descriptor = { id: ref, length: a.length, channels: a.numberOfChannels };
      buffers.set(a, descriptor);
      for (let c = 0; c < a.numberOfChannels; c++) {
        const key = ref + "/" + c;
        used.add(key);
        if (!prior.has(key)) assets.put(new Blob([a.getChannelData(c)]), key);
      }
      return descriptor;
    }
    for (let { audio, original, base, stems, ...props } of tracks)
      record.tracks.push({
        ...props,
        original: encode(original),
        base: base && base !== original ? encode(base) : null,
      });
    record.keys = [...used];
    for (const key of prior) if (!used.has(key)) assets.delete(key);
    sessions.put(record, id);
    await finished(tx);
    for (const [a, descriptor] of buffers) storedBuffers.set(a, descriptor.id);
    const stable = captured === sessionState();
    savedRevision = record.revision;
    autoFailed = false;
    if (fork) {
      sessionId = id;
      projectInfo.number = number;
      if (stable) $("title").textContent = record.title;
      putPref(creating ? "lastCreation" : "lastMix", id);
      msg("Otra pestaña modificó la sesión. Guardada como " + record.title);
    } else if (automatic !== true)
      msg(
        "Guardada en este navegador · " +
          new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }),
      );
    savedState = stable ? sessionState() : null;
    return stable;
  } catch (e) {
    try {
      tx?.abort();
    } catch {}
    autoFailed = true;
    console.error(e);
    msg("No se pudo guardar. Comprueba el espacio disponible y pulsa Guardar.");
    return false;
  } finally {
    saving = false;
    $("store").disabled = false;
  }
}
function autosave() {
  if (!busy && !saving && !autoFailed && changed()) void persist(true);
}
setInterval(autosave, 3000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) autosave();
});
window.addEventListener("beforeunload", (e) => {
  if (sessionId && (busy || saving || changed())) {
    e.preventDefault();
    e.returnValue = true;
  }
});
async function decode(desc) {
  const a = ctx.createBuffer(desc.channels, desc.length, R);
  for (let i = 0; i < desc.channels; i++) {
    const blob = await loadRecord("audio", desc.id + "/" + i);
    a.copyToChannel(new Float32Array(await blob.arrayBuffer()), i);
  }
  storedBuffers.set(a, desc.id);
  return a;
}
