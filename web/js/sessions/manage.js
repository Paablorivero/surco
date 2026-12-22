// Session operations use the same transaction for metadata and audio.
let inTrash = false;
const recordQuery = () => simplify($("sessionSearch").value.trim());
function matchRecord(record) {
  const query = recordQuery();
  return (
    !query ||
    simplify(
      [
        record.title,
        record.genre,
        record.folder,
        record.bpm,
        serialLabel(record.number),
        record.createdMode ? "creación" : record.simpleMix ? "simple" : "studio",
      ].join(" "),
    ).includes(query)
  );
}
function setTrash(active) {
  inTrash = active;
  selectedFolder = null;
  view = "all";
  $("sessionSearch").value = "";
  drawLibrary();
}
$("sessionSearch").oninput = drawLibrary;
$("trashView").onclick = () => setTrash(!inTrash);
$("clearQuery").onclick = () => {
  $("sessionSearch").value = "";
  drawLibrary();
  $("sessionSearch").focus();
};
function updateTools(total, visible) {
  $("trashView").setAttribute("aria-pressed", inTrash);
  $("trashView").querySelector("span").textContent = inTrash
    ? "Volver"
    : "Papelera" + (total ? " (" + total + ")" : "");
  $("collection").textContent = inTrash ? "Papelera" : "Sesiones";
  $("catalogue").querySelector(".folderBar").hidden = inTrash;
  $("catalogue").querySelector(".projectActions").hidden = inTrash;
  $("clearQuery").hidden = !recordQuery();
  $("noResults").hidden = !!visible || (!recordQuery() && !inTrash);
  $("noResults").textContent = recordQuery()
    ? "No hay coincidencias. Prueba otro título o borra la búsqueda."
    : "La papelera está vacía.";
}
async function duplicateRecord(record, assets) {
  const id = uid(),
    serial = record.createdMode ? "catalog/serial/create" : "catalog/serial/mix";
  const number = ((await readRequest(assets.get(serial))) || 0) + 1;
  const mapping = new Map(),
    keys = [];
  for (const track of record.tracks) {
    for (const desc of [track.original, track.base]) {
      if (!desc) continue;
      const old = desc.id;
      if (!mapping.has(old)) {
        const next = id + "/" + uid();
        mapping.set(old, next);
        for (let c = 0; c < desc.channels; c++) {
          const blob = await readRequest(assets.get(old + "/" + c));
          if (!(blob instanceof Blob)) throw Error("Falta audio. No se creó la copia.");
          const key = next + "/" + c;
          assets.put(blob, key);
          keys.push(key);
        }
      }
      desc.id = mapping.get(old);
    }
  }
  assets.put(number, serial);
  return {
    ...record,
    id,
    number,
    keys,
    time: Date.now(),
    revision: uid(),
    title: record.title.slice(0, 39) + " · Copia " + serialLabel(number),
  };
}
async function changeRecord(record, action) {
  if (busy || saving) return;
  busy = true;
  const body = $("body");
  body.inert = true;
  let tx;
  try {
    tx = (await database).transaction(["sessions", "audio"], "readwrite");
    const sessions = tx.objectStore("sessions"),
      assets = tx.objectStore("audio");
    const current = await readRequest(sessions.get(record.id));
    if (!current || revisionOf(current) !== revisionOf(record))
      throw Error("La sesión ha cambiado en otra pestaña. Vuelve a abrir sus opciones.");
    if (action === "copy") {
      const copy = await duplicateRecord(current, assets);
      sessions.add(copy, copy.id);
    } else if (action === "purge" && current.deletedAt) {
      for (const key of current.keys || [])
        if (key.startsWith(current.id + "/")) assets.delete(key);
      sessions.delete(current.id);
    } else if (action === "trash" || action === "restore") {
      current.deletedAt = action === "trash" ? Date.now() : null;
      current.revision = uid();
      sessions.put(current, current.id);
    } else throw Error("Acción no disponible.");
    await finished(tx);
    $("modal").close();
    $("sessionSearch").value = "";
    if (action === "restore") inTrash = false;
    selectedFolder = null;
    await loadLibrary(category);
  } catch (e) {
    try {
      tx?.abort();
    } catch {}
    $("modal").close();
    await loadLibrary(category).catch(() => {});
    $("catalogNote").textContent =
      e.name === "Error"
        ? e.message
        : "No se pudo completar la operación. Revisa el almacenamiento.";
  } finally {
    body.inert = false;
    busy = false;
  }
}
function recordOptions(record) {
  if (record.deletedAt) {
    modal(
      "Sesión en papelera",
      '<p id="deletedTitle"></p><button class="full orange" id="recoverRecord">Restaurar sesión</button><button class="full line" id="removeRecord">Eliminar definitivamente</button>',
    );
    $("deletedTitle").textContent = record.title;
    $("recoverRecord").onclick = () => changeRecord(record, "restore");
    $("removeRecord").onclick = () => {
      modal(
        "¿Eliminar definitivamente?",
        '<p id="purgeTitle"></p><p>Se borrarán la sesión y su audio de este navegador. Las copias en tu ordenador se conservarán.</p><button class="full orange" id="cancelPurge">Cancelar</button><button class="full line" id="confirmPurge">Sí, eliminar definitivamente</button>',
      );
      $("purgeTitle").textContent = record.title;
      $("cancelPurge").onclick = () => $("modal").close();
      $("cancelPurge").focus();
      $("confirmPurge").onclick = () => changeRecord(record, "purge");
    };
    return;
  }
  organizer(record);
  const actions = document.createElement("div");
  actions.id = "recordTools";
  actions.innerHTML =
    '<button id="backupProject">Descargar .surco</button><button id="copyRecord">Duplicar sesión</button><button id="trashRecord">Mover a papelera</button>';
  if (surcoCloud.enabled) {
    const cloud = document.createElement("button");
    cloud.id = "uploadProject";
    cloud.textContent = "Guardar en nube";
    cloud.onclick = () => surcoCloud.upload(record);
    actions.prepend(cloud);
  }
  $("body").append(actions);
  $("backupProject").onclick = () => downloadProject(record);
  $("copyRecord").onclick = () => changeRecord(record, "copy");
  $("trashRecord").onclick = () => changeRecord(record, "trash");
}
$("protectStorage").onclick = async () => {
  const note = $("catalogNote");
  try {
    const granted = await navigator.storage.persist();
    note.textContent = granted
      ? "Almacenamiento persistente activado. Borrar los datos del navegador también elimina las sesiones."
      : "El navegador no ha concedido almacenamiento persistente. Las sesiones siguen guardadas localmente.";
  } catch {
    note.textContent = "Este navegador no permite solicitar almacenamiento persistente.";
  }
};
$("protectStorage").hidden = !navigator.storage?.persist;
