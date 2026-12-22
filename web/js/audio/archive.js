// The browser owns the directory grant. Never substitute a download when it expires.
const archiveKey = "settings/audioDirectory";
let archiveRoot = null;
const archiveReady = loadRecord("audio", archiveKey)
  .then((handle) => {
    archiveRoot = handle || null;
  })
  .catch(() => {});
async function archiveControls(hub) {
  const bar = document.createElement("div");
  bar.className = "archiveBar";
  const hint = document.createElement("span");
  hint.setAttribute("role", "status");
  bar.append(hint);
  hub.querySelector(".refAdd").after(bar);
  const direct = "Importación directa · Sin pasar por Descargas";
  hint.textContent = direct;
  if (!window.showDirectoryPicker) return;
  await archiveReady;
  const pick = document.createElement("button"),
    off = document.createElement("button");
  off.textContent = "Desactivar copias";
  bar.append(pick, off);
  const draw = () => {
    hint.textContent = archiveRoot
      ? "Copias en " + archiveRoot.name + "/Surco · Por sesión y fuente"
      : direct;
    pick.textContent = archiveRoot ? "Cambiar carpeta" : "Guardar copia en carpeta";
    off.hidden = !archiveRoot;
  };
  draw();
  async function update(handle) {
    archiveRoot = handle;
    draw();
    try {
      const tx = (await database).transaction("audio", "readwrite");
      const store = tx.objectStore("audio");
      if (handle) store.put(handle, archiveKey);
      else store.delete(archiveKey);
      await finished(tx);
    } catch {
      hint.textContent += " · Preferencia temporal";
    }
  }
  pick.onclick = async () => {
    try {
      const handle = await window.showDirectoryPicker({
        id: "surco-audio",
        mode: "readwrite",
        startIn: "music",
      });
      await update(handle);
    } catch (e) {
      if (e.name !== "AbortError")
        hint.textContent = "Sin acceso a esa carpeta. Prueba otra ubicación.";
    }
  };
  off.onclick = () => update(null);
  if (
    archiveRoot &&
    (await archiveRoot.queryPermission({ mode: "readwrite" }).catch(() => "denied")) !== "granted"
  ) {
    hint.textContent = "Copias pausadas. Vuelve a elegir la carpeta para dar acceso.";
    pick.textContent = "Autorizar carpeta";
  }
}
async function audioExtension(blob) {
  const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const magic = String.fromCharCode(...b);
  if (magic.startsWith("RIFF")) return "wav";
  if (magic.startsWith("fLaC")) return "flac";
  if (magic.startsWith("OggS")) return "ogg";
  if (magic.startsWith("FORM")) return "aiff";
  if (magic.slice(4, 8) === "ftyp") return "m4a";
  if (b[0] === 26 && b[1] === 69) return "webm";
  if (b[0] === 255 && (b[1] & 246) === 240) return "aac";
  if (magic.startsWith("ID3") || (b[0] === 255 && (b[1] & 224) === 224)) return "mp3";
  return "audio";
}
async function archiveAudio(blob, title, source) {
  await archiveReady;
  if (!archiveRoot) return "";
  try {
    let dir = archiveRoot;
    if ((await dir.queryPermission({ mode: "readwrite" })) !== "granted") throw Error();
    const group = (creating ? "Creación " : "Mezcla ") + serialLabel(projectInfo.number);
    for (const name of ["Surco", group, source])
      dir = await dir.getDirectoryHandle(name, { create: true });
    const base =
      title
        .replace(/\.[a-z0-9]{2,5}$/i, "")
        .replace(/[^\p{L}\p{N} ()_-]/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80) || "Audio";
    const name =
      base + " - " + crypto.randomUUID().slice(0, 12) + "." + (await audioExtension(blob));
    const file = await dir.getFileHandle(name, { create: true });
    const writer = await file.createWritable();
    try {
      await writer.write(blob);
      await writer.close();
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
    return "Copia en Surco / " + group + " / " + source;
  } catch {
    return "Sin copia en disco. Revisa la carpeta en Importar.";
  }
}
