let projectInfo = {},
  view = "all",
  selectedFolder = null,
  records = [],
  customFolders = [];
const serialLabel = (n) => String(n).padStart(3, "0");
const infoFor = (r) => ({
  number: r.number,
  genre: r.genre || "",
  bpm: r.bpm || "",
  folder: r.folder || "",
});
const clean = (s) => s.trim().replace(/\s+/g, " ").slice(0, 48);
function finished(tx) {
  return new Promise((ok, no) => {
    tx.oncomplete = ok;
    tx.onabort = () => no(tx.error);
  });
}
async function nextSerial(v) {
  const db = await database,
    tx = db.transaction("audio", "readwrite"),
    store = tx.objectStore("audio");
  const key = v ? "catalog/serial/create" : "catalog/serial/mix";
  const value = ((await readRequest(store.get(key))) || 0) + 1;
  store.put(value, key);
  await finished(tx);
  return value;
}
const folderKey = (v) => (v ? "catalog/folders/create" : "catalog/folders/mix");
async function addFolder(name, v) {
  const db = await database,
    tx = db.transaction("audio", "readwrite"),
    store = tx.objectStore("audio");
  let values = (await readRequest(store.get(folderKey(v)))) || [];
  const found = values.find((f) => simplify(f) === simplify(name));
  if (!found) {
    values.push(name);
    store.put(values, folderKey(v));
  }
  await finished(tx);
  customFolders = values;
  return found || name;
}
async function loadLibrary(v) {
  const db = await database;
  const [all, folders] = await Promise.all([
    readRequest(db.transaction("sessions").objectStore("sessions").getAll()),
    loadRecord("audio", folderKey(v)),
  ]);
  if (category !== v) return;
  records = all.filter((r) => r.createdMode === v).sort((a, b) => b.time - a.time);
  customFolders = folders || [];
  drawLibrary();
}
const labels = { genre: "Sin género", bpm: "Sin BPM", folder: "Sin carpeta" };
function folderTitle(value) {
  return value ? (view === "bpm" ? value + " BPM" : value) : labels[view];
}
function drawLibrary() {
  for (let button of $("views").children)
    button.setAttribute("aria-pressed", button.dataset.view === view);
  const area = $("folders"),
    list = $("sessions");
  area.replaceChildren();
  list.replaceChildren();
  if (view !== "all") {
    const groups = new Map((view === "folder" ? customFolders : []).map((x) => [x, 0]));
    for (const row of records) {
      const key = row[view] || "";
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    if (!groups.size) groups.set("", 0);
    for (let [key, count] of [...groups].sort(([a], [b]) =>
      !a ? 1 : !b ? -1 : a.localeCompare(b, "es", { numeric: true }),
    )) {
      const btn = document.createElement("button");
      btn.innerHTML = '<i class="folderShape"></i><span></span><small></small>';
      btn.querySelector("span").textContent = folderTitle(key);
      btn.querySelector("small").textContent = String(count).padStart(2, "0");
      btn.setAttribute("aria-pressed", selectedFolder === key);
      btn.onclick = () => {
        selectedFolder = selectedFolder === key ? null : key;
        drawLibrary();
      };
      area.append(btn);
    }
  }
  let visible = records.filter(
    (r) => selectedFolder === null || (r[view] || "") === selectedFolder,
  );
  $("scope").firstElementChild.textContent =
    (selectedFolder !== null ? folderTitle(selectedFolder) + " / " : "") +
    visible.length +
    (visible.length === 1 ? " sesión" : " sesiones");
  $("unfilter").hidden = selectedFolder === null;
  for (let record of visible) {
    const row = document.createElement("div");
    row.className = "sessionRow";
    const open = document.createElement("button");
    open.className = "openRecord";
    open.innerHTML =
      '<span class="trackTitle"></span><span class="metadata"></span><small></small>' +
      icon("arrow-up-right");
    open.querySelector(".trackTitle").textContent = record.title;
    open.querySelector(".metadata").textContent =
      [
        !record.createdMode && (record.simpleMix ? "Simple" : "Studio"),
        record.genre,
        record.bpm && record.bpm + " BPM",
        record.folder,
      ]
        .filter(Boolean)
        .join(" / ") || "Sin clasificar";
    open.querySelector("small").textContent =
      record.tracks.length +
      " pistas · " +
      new Date(record.time).toLocaleDateString("es", { day: "numeric", month: "short" });
    open.onclick = () => restore(record);
    const edit = document.createElement("button");
    edit.className = "fileRecord";
    edit.title = "Organizar " + record.title;
    edit.setAttribute("aria-label", edit.title);
    edit.innerHTML = icon("folder-cog");
    edit.onclick = () => organizer(record);
    const sleeve = document.createElement("div");
    sleeve.className = "sleeve";
    sleeve.setAttribute("aria-hidden", "true");
    sleeve.style.setProperty("--press", ((record.number || 1) % 4) * 70 + "deg");
    row.append(sleeve, open, edit);
    list.append(row);
  }
  drawQuickStart(visible.length === 0);
  icons();
}
for (let button of $("views").children)
  button.onclick = () => {
    view = button.dataset.view;
    selectedFolder = null;
    drawLibrary();
  };
$("unfilter").onclick = () => {
  selectedFolder = null;
  drawLibrary();
};
$("makeFolder").onclick = () => {
  modal(
    "Nueva carpeta",
    '<input class="url" aria-label="Nombre de carpeta" placeholder="Nombre de carpeta" maxlength="48" id="folderName"><p id="folderError" role="status"></p><button class="full orange" id="createFolder">Crear carpeta</button>',
  );
  $("folderName").focus();
  $("folderName").onkeydown = (e) => {
    if (e.key === "Enter") $("createFolder").click();
  };
  $("createFolder").onclick = async () => {
    const name = clean($("folderName").value);
    if (!name) return ($("folderError").textContent = "Escribe un nombre.");
    if (customFolders.some((f) => simplify(f) === simplify(name)))
      return ($("folderError").textContent = "Ya existe una carpeta con este nombre.");
    try {
      selectedFolder = await addFolder(name, category);
      view = "folder";
      drawLibrary();
      $("modal").close();
    } catch {
      $("folderError").textContent = "No se pudo guardar la carpeta.";
    }
  };
};
$("organize").onclick = () => organizer();
function organizer(record) {
  if (busy || saving) return;
  const data = record || projectInfo;
  modal(
    "Organizar sesión",
    '<p id="recordName"></p><label>Género<select id="genreMenu"><option value="">Sin género</option></select></label><input id="genreField" class="url" aria-label="Género personalizado" maxlength="48" placeholder="Escribe el género" hidden><label>BPM<input id="bpmField" type="number" min="1" max="999" step="0.01" placeholder="Ej. 124"></label><label>Carpeta<select id="folderField"></select></label><input hidden id="extraFolder" class="url" maxlength="48" aria-label="Nombre de carpeta" placeholder="Nueva carpeta"><p id="folderError" role="status"></p><button id="classify" class="full orange">Guardar cambios</button>',
  );
  $("recordName").textContent =
    (record?.title || $("title").textContent) +
    (data.number ? " · ID " + serialLabel(data.number) : "");
  for (let name of new Set([
    ...records.map((r) => r.genre).filter(Boolean),
    ...(data.genre ? [data.genre] : []),
    "House",
    "Techno",
    "Trap",
    "Hip hop",
    "Pop",
    "Reguetón",
    "Rock",
    "Lo-fi",
  ]))
    $("genreMenu").add(new Option(name, name));
  const genreMenu = $("genreMenu");
  genreMenu.add(new Option("＋ Otro género", ""));
  genreMenu.selectedIndex = Array.from(genreMenu.options).findIndex(
    (o) => o.value === (data.genre || ""),
  );
  genreMenu.onchange = () => {
    const custom = genreMenu.selectedIndex === genreMenu.length - 1;
    $("genreField").hidden = !custom;
    if (custom) $("genreField").focus();
  };
  $("bpmField").value = data.bpm || "";
  const field = $("folderField");
  field.add(new Option("Sin carpeta", ""));
  for (let name of customFolders) field.add(new Option(name, name));
  field.add(new Option("＋ Crear carpeta", ""));
  field.selectedIndex = Math.max(0, customFolders.indexOf(data.folder) + 1);
  field.onchange = () => ($("extraFolder").hidden = field.selectedIndex !== field.length - 1);
  $("classify").onclick = async () => {
    const bpm = $("bpmField");
    if (!bpm.reportValidity()) return;
    let folder = field.value;
    const extra = clean($("extraFolder").value);
    if (!$("extraFolder").hidden && !extra)
      return ($("folderError").textContent = "Indica un nombre de carpeta.");
    try {
      if (!$("extraFolder").hidden) folder = await addFolder(extra, category);
      let genre = $("genreField").hidden ? genreMenu.value : clean($("genreField").value);
      if (!$("genreField").hidden && !genre) {
        $("folderError").textContent = "Escribe el género o elige Sin género.";
        return;
      }
      genre = records.find((r) => r.genre && simplify(r.genre) === simplify(genre))?.genre || genre;
      const values = { genre, bpm: bpm.value ? String(+bpm.value) : "", folder };
      if (record) {
        const db = await database,
          tx = db.transaction("sessions", "readwrite"),
          store = tx.objectStore("sessions");
        const current = await readRequest(store.get(record.id));
        store.put({ ...current, ...values }, record.id);
        await finished(tx);
        selectedFolder = null;
        await loadLibrary(category);
      } else {
        Object.assign(projectInfo, values);
        if (!(await persist())) throw Error();
      }
      $("modal").close();
    } catch {
      $("folderError").textContent = "No se han podido guardar los cambios.";
    }
  };
}

function drawQuickStart(empty) {
  const panel = $("quickStart");
  panel.hidden = !empty;
  panel.replaceChildren();
  if (!empty) return;
  if (!category) {
    const drop = document.createElement("button");
    drop.className = "dropStart";
    drop.innerHTML =
      icon("audio-lines") +
      "<span>Importar audio</span><small>Arrastra una canción aquí o selecciona archivos</small>";
    drop.onclick = () => $("startFiles").click();
    drop.ondragover = (event) => {
      event.preventDefault();
      drop.classList.add("dragging");
    };
    drop.ondragleave = () => drop.classList.remove("dragging");
    drop.ondrop = (event) => {
      event.preventDefault();
      event.stopPropagation();
      drop.classList.remove("dragging");
      startWithFiles([...event.dataTransfer.files]);
    };
    panel.append(drop);
    return;
  }
  const heading = document.createElement("h2");
  heading.textContent = "Empieza con una base";
  panel.append(heading);
  const beats = [
    ["Lo-fi", 80],
    ["Hip hop", 96],
    ["House", 124],
  ];
  for (const [style, tempo] of beats) {
    const bpm = selectedFolder && view === "bpm" ? selectedFolder : tempo;
    const button = document.createElement("button");
    button.className = "beatStart";
    button.innerHTML = '<i aria-hidden="true"></i><span></span><small></small>' + icon("plus");
    button.querySelector("span").textContent = style;
    button.querySelector("small").textContent = bpm + " BPM";
    button.onclick = () => newProject(true, false, style.toLowerCase() + " a " + bpm + " bpm");
    panel.append(button);
  }
}

async function startWithFiles(files) {
  if (busy || saving || !files.length || sessionId) return;
  const audio = files.filter(
    (f) => f.type.startsWith("audio/") || /\.(wav|mp3|flac|m4a|ogg|aac|aif|aiff)$/i.test(f.name),
  );
  if (!audio.length) {
    $("catalogNote").textContent = "Elige un archivo de audio compatible.";
    return;
  }
  await newProject(false);
  await importFiles(audio, false);
  if (tracks.length) await persist();
}
$("startFiles").onchange = (event) => {
  const files = [...event.target.files];
  event.target.value = "";
  startWithFiles(files);
};
