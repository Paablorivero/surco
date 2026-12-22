// SURCO1: signature, little-endian JSON length, UTF-8 session, then Float32
// channels in first-use order. Never use file IDs as IndexedDB keys.
const signature = "SURCO1",
  manifestLimit = 4 * 1024 * 1024;
function portableBuffers(record) {
  const seen = new Map();
  if (!Array.isArray(record.tracks) || record.tracks.length > 512) throw Error();
  for (const t of record.tracks) {
    for (const d of [t.original, ...(t.base ? [t.base] : [])]) {
      if (
        !d ||
        typeof d.id !== "string" ||
        !d.id ||
        !Number.isInteger(d.channels) ||
        d.channels < 1 ||
        d.channels > 32 ||
        !Number.isInteger(d.length) ||
        d.length < 1 ||
        d.length > R * 86400
      )
        throw Error();
      const previous = seen.get(d.id);
      if (previous && (previous.length !== d.length || previous.channels !== d.channels))
        throw Error();
      seen.set(d.id, d);
    }
  }
  return [...seen.values()];
}
async function exportProject(record) {
  const header = new TextEncoder().encode(JSON.stringify(record));
  if (header.length > manifestLimit) throw Error();
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, header.length, true);
  const parts = [signature, length, header];
  const db = await database,
    store = db.transaction("audio").objectStore("audio");
  for (const d of portableBuffers(record)) {
    for (let i = 0; i < d.channels; i++) {
      const channel = await readRequest(store.get(d.id + "/" + i));
      if (!channel || channel.size !== 4 * d.length) throw Error();
      parts.push(channel);
    }
  }
  return new Blob(parts, { type: "application/octet-stream" });
}
async function downloadProject(record) {
  const button = $("backupProject");
  button.disabled = true;
  try {
    const file = await exportProject(record);
    const name = record.title.replace(/[^\p{L}\p{N} ()_-]/gu, "_").slice(0, 80) + ".surco";
    if (await offerIOSExport(file, name)) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    button.textContent = "Volver a descargar .surco";
  } catch {
    button.textContent = "No se pudo copiar · Reintentar";
  } finally {
    button.disabled = false;
  }
}
async function unpackProject(file) {
  if ((await file.slice(0, 6).text()) !== signature) throw Error();
  const length = new DataView(await file.slice(6, 10).arrayBuffer()).getUint32(0, true);
  let at = 10 + length;
  if (length > manifestLimit || at > file.size) throw Error();
  const data = JSON.parse(await file.slice(10, at).text());
  if (typeof data.createdMode !== "boolean" || typeof data.title !== "string") throw Error();
  const id = uid(),
    refs = new Map(),
    assets = new Map();
  for (const d of portableBuffers(data)) {
    const key = id + "/" + uid();
    refs.set(d.id, { id: key, channels: d.channels, length: d.length });
    for (let c = 0; c < d.channels; c++) {
      const end = at + 4 * d.length;
      if (end > file.size) throw Error();
      assets.set(key + "/" + c, file.slice(at, end));
      at = end;
    }
  }
  if (at !== file.size) throw Error();
  const text = (s, n) => (typeof s === "string" ? s.slice(0, n) : "");
  const record = {
    id,
    revision: uid(),
    time: Date.now(),
    createdMode: data.createdMode,
    title: text(data.title, 55) || "Proyecto importado",
    genre: text(data.genre, 48),
    folder: text(data.folder, 48),
    bpm: typeof data.bpm === "string" && /^\d{1,3}(?:\.\d{1,2})?$/.test(data.bpm) ? data.bpm : "",
    simpleMix: !data.createdMode && data.simpleMix === true,
    master: sessionNumber(data.master, 0, 100, 85),
    demo: data.demo === true,
    loop: data.loop === true,
    engine: data.engine === 1 && localServices ? 1 : 0,
    historyLines: Array.isArray(data.historyLines)
      ? data.historyLines.filter((s) => typeof s === "string")
      : [],
    prompt: text(data.prompt, 65536),
    keys: [...assets.keys()],
    tracks: data.tracks.map((t) => ({
      ...restoreMix(t),
      original: refs.get(t.original.id),
      base: t.base ? refs.get(t.base.id) : null,
      name: text(t.name, 512),
      vol: sessionNumber(t.vol, 0, 150, 80),
      offset: sessionNumber(t.offset, 0, 86400, 0),
      pitch: sessionNumber(t.pitch, -12, 12, 0),
      part: Number.isInteger(t.part) && parts[t.part] ? t.part : 0,
      voice: t.voice === true,
      mute: t.mute === true,
      fx: t.fx === true,
    })),
  };
  if (Array.isArray(data.peaks))
    record.peaks = data.peaks.slice(0, 48).map((n) => sessionNumber(n, 0, 100, 0));
  return { record, assets };
}
async function importProject(file) {
  if (!file || sessionId || busy || saving) return;
  busy = true;
  $("catalogue").inert = true;
  const note = $("catalogNote");
  note.textContent = "Comprobando proyecto…";
  let tx, created;
  try {
    const { record, assets } = await unpackProject(file);
    tx = (await database).transaction(["sessions", "audio"], "readwrite");
    const store = tx.objectStore("audio"),
      key = record.createdMode ? "catalog/serial/create" : "catalog/serial/mix";
    record.number = ((await readRequest(store.get(key))) || 0) + 1;
    store.put(record.number, key);
    if (record.folder) {
      const fk = folderKey(record.createdMode),
        folders = (await readRequest(store.get(fk))) || [];
      if (!folders.includes(record.folder)) store.put([...folders, record.folder], fk);
    }
    for (const [name, blob] of assets) store.add(blob, name);
    tx.objectStore("sessions").add(record, record.id);
    await finished(tx);
    created = record;
  } catch {
    try {
      tx?.abort();
    } catch {}
    note.textContent = tx
      ? "No se pudo guardar la copia. Revisa el espacio disponible."
      : "Archivo .surco incompleto o incompatible.";
  } finally {
    busy = false;
    $("catalogue").inert = false;
  }
  if (created) {
    view = "all";
    selectedFolder = null;
    inTrash = false;
    $("sessionSearch").value = "";
    await library(created.createdMode);
    note.textContent =
      "Proyecto importado · " + created.title + " · ID " + serialLabel(created.number);
  }
}
$("openProject").onclick = () => $("projectFile").click();
$("projectFile").onchange = (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  importProject(file);
};
