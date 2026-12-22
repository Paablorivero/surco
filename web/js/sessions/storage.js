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
async function persist() {
  if (saving || busy || !sessionId) return false;
  saving = true;
  $("store").disabled = true;
  msg("Guardando sesión…");
  try {
    const db = await database,
      old = await loadRecord("sessions", sessionId);
    const record = {
      ...projectInfo,
      id: sessionId,
      createdMode: creating,
      simpleMix,
      peaks: sessionPeaks(tracks),
      title: $("title").textContent.trim() || "Sin título",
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
      storage = [],
      used = [];
    function encode(a) {
      if (buffers.has(a)) return buffers.get(a);
      const id = storedBuffers.get(a) || sessionId + "/" + uid();
      const descriptor = { id, length: a.length, channels: a.numberOfChannels };
      buffers.set(a, descriptor);
      for (let c = 0; c < a.numberOfChannels; c++) {
        const key = id + "/" + c;
        used.push(key);
        if (!old?.keys.includes(key)) storage.push([key, new Blob([a.getChannelData(c)])]);
      }
      return descriptor;
    }
    for (let { audio, original, base, stems, ...props } of tracks)
      record.tracks.push({
        ...props,
        original: encode(original),
        base: base && base !== original ? encode(base) : null,
      });
    record.keys = used;
    const tx = db.transaction(["sessions", "audio"], "readwrite");
    const done = new Promise((ok, no) => {
      tx.oncomplete = ok;
      tx.onabort = () => no(tx.error);
    });
    const assets = tx.objectStore("audio");
    for (let key of old?.keys || []) if (!record.keys.includes(key)) assets.delete(key);
    for (let [key, data] of storage) assets.put(data, key);
    tx.objectStore("sessions").put(record, sessionId);
    await done;
    for (const [a, descriptor] of buffers) storedBuffers.set(a, descriptor.id);
    msg(
      "Guardada en este navegador · " +
        new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }),
    );
    return true;
  } catch (e) {
    console.error(e);
    msg("No se pudo guardar. Comprueba el espacio disponible.");
    return false;
  } finally {
    saving = false;
    $("store").disabled = false;
  }
}
async function decode(desc) {
  const a = ctx.createBuffer(desc.channels, desc.length, R);
  for (let i = 0; i < desc.channels; i++) {
    const blob = await loadRecord("audio", desc.id + "/" + i);
    a.copyToChannel(new Float32Array(await blob.arrayBuffer()), i);
  }
  storedBuffers.set(a, desc.id);
  return a;
}
