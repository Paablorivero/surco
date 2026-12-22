function conversation(line) {
  if (line) historyLines.push(line);
  const box = $("conversation");
  box.replaceChildren();
  for (let item of historyLines) {
    let p = document.createElement("p");
    p.textContent = item;
    box.append(p);
  }
  box.scrollTop = box.scrollHeight;
}
function panel(show) {
  page.classList.toggle("ai-open", show);
  $("assistantToggle").setAttribute("aria-expanded", show);
}
function openEditor() {
  paintFader(document.getElementById("master"));
  page.classList.add("editing");
  putPref(creating ? "lastCreation" : "lastMix", sessionId);
  drawer(false);
  panel(creating && innerWidth > 1050);
  $("modal").close();
  $("modeName").textContent = creating ? "Creación" : "Mezcla";
  $("loop").classList.toggle("on", loop);
  render();
  window.scrollTo(0, 0);
}
function sessionNumber(value, min, max, fallback) {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return Number.isFinite(n) ? clamp(n, min, max) : fallback;
}
async function restore(record) {
  if (busy || saving) return;
  busy = true;
  $("catalogue").inert = true;
  try {
    const next = [],
      decoded = new Map();
    const readAudio = async (desc) => {
      if (!decoded.has(desc.id)) decoded.set(desc.id, await decode(desc));
      return decoded.get(desc.id);
    };
    for (const item of record.tracks) {
      let original = await readAudio(item.original),
        base = item.base ? await readAudio(item.base) : original;
      const pitch = sessionNumber(item.pitch, -12, 12, 0);
      next.push({
        ...restoreMix(item),
        original,
        base,
        pitch,
        audio: shifted(base, pitch),
        name: typeof item.name === "string" ? item.name : "Pista",
        vol: sessionNumber(item.vol, 0, 150, 80),
        offset: sessionNumber(item.offset, 0, 86400, 0),
        part: Number.isInteger(item.part) && parts[item.part] ? item.part : 0,
        mute: item.mute === true,
        voice: item.voice === true,
        fx: item.fx === true,
      });
    }
    reset();
    projectInfo = infoFor(record);
    simpleMix = !record.createdMode && record.simpleMix === true;
    tracks = next;
    sessionId = record.id;
    demo = record.demo;
    mode(record.createdMode);
    $("title").textContent = record.title;
    $("master").value = sessionNumber(record.master, 0, 100, 85);
    loop = record.loop;
    historyLines = record.historyLines;
    conversation();
    $("prompt").value = record.prompt;
    $("engine").selectedIndex = record.engine;
    openEditor();
    savedRevision = revisionOf(record);
    savedState = sessionState();
    autoFailed = false;
    msg("Sesión recuperada");
  } catch (e) {
    $("catalogNote").textContent = "No se pudo recuperar el audio de esta sesión.";
  } finally {
    busy = false;
    $("catalogue").inert = false;
  }
}
async function library(v) {
  if (busy || saving) return;
  if (sessionId && !(await persist())) return;
  stop();
  drawer(false);
  panel(false);
  page.classList.remove("editing");
  if (category !== v || inTrash) {
    selectedFolder = null;
    inTrash = false;
    $("sessionSearch").value = "";
  }
  category = v;
  sessionId = null;
  simpleMix = false;
  expandedJoin = null;
  reset();
  render();
  $("mix").classList.toggle("active", !v);
  $("create").classList.toggle("active", v);
  $("mixTab").classList.toggle("active", !v);
  $("createTab").classList.toggle("active", v);
  $("catalogue").dataset.mode = v ? "create" : "mix";
  $("mixTab").setAttribute("aria-pressed", !v);
  $("createTab").setAttribute("aria-pressed", v);
  $("quickStart").hidden = true;
  $("edition").textContent = "SURCO";
  $("catalogNote").textContent = "Las sesiones se guardan en este navegador.";
  $("recordTable").hidden = true;
  const list = $("recordRows");
  list.replaceChildren();
  try {
    let db = await database;
    await loadLibrary(v);
  } catch {
    $("catalogNote").textContent = "Almacenamiento no disponible en este navegador.";
  }
}
function startSession(v, sample = false, files = []) {
  if (busy || saving) return;
  if (v) return newProject(true, sample);
  modal(
    sample ? "¿Qué demo quieres probar?" : "¿Cómo quieres mezclar?",
    '<div id="mixChoice"><button id="pickSimple">' +
      icon("list-music") +
      "<span>Mezcla simple<small>Ordena canciones y ajusta los cambios entre ellas.</small></span>" +
      icon("arrow-up-right") +
      '</button><button id="pickStudio">' +
      icon("sliders-horizontal") +
      "<span>Mezcla Studio<small>Superpón pistas y controla tiempos, tono y volumen.</small></span>" +
      icon("arrow-up-right") +
      "</button></div>",
  );
  icons();
  const select = async (simple) => {
    $("modal").close();
    if (!files.length) return newProject(false, sample, "", simple);
    if (busy || saving) return;
    busy = true;
    let first = null,
      skipped = 0;
    try {
      for (const f of files) {
        $("catalogNote").textContent = "Leyendo " + f.name;
        try {
          first = await readImport(f);
          break;
        } catch {
          skipped++;
        }
      }
    } finally {
      busy = false;
    }
    if (!first) {
      $("catalogNote").textContent = "No se pudo leer el audio. No se creó ninguna sesión.";
      return;
    }
    if (!(await newProject(false, false, "", simple))) return;
    await importFiles(files.slice(skipped), false, first, skipped);
    if (tracks.length) await persist(true);
  };
  $("pickSimple").onclick = () => select(true);
  $("pickStudio").onclick = () => select(false);
  $("pickSimple").focus();
}
async function newProject(v, sample = false, beat = "", simple = false) {
  if (busy || saving) return;
  if (sessionId && !(await persist())) return;
  busy = true;
  let number;
  try {
    number = await nextSerial(v);
  } catch {
    const message = "No se pudo crear la sesión. Comprueba el almacenamiento del navegador.";
    if (sessionId) msg(message);
    else $("catalogNote").textContent = message;
    return false;
  } finally {
    busy = false;
  }
  reset();
  projectInfo = { number, genre: "", bpm: "", folder: "" };
  if (selectedFolder && view !== "all") projectInfo[view] = selectedFolder;
  if (sample) projectInfo.bpm = "96";
  simpleMix = !v && simple;
  expandedJoin = null;
  sessionId = uid();
  savedRevision = null;
  savedState = null;
  autoFailed = false;
  mode(v);
  category = v;
  loop = false;
  $("master").value = 85;
  historyLines = [];
  conversation();
  $("title").textContent = (v ? "Creación" : "Mezcla") + " " + serialLabel(number);
  if (beat) {
    compose(beat);
    historyLines = [beat, "Surco / Base de 8 compases"];
    conversation();
  } else if (sample) {
    if (simpleMix) demoSongs();
    else compose("sesion 96 bpm");
    demo = true;
  }
  render();
  if (!(await persist())) {
    sessionId = null;
    await library(v);
    $("catalogNote").textContent =
      "No se pudo guardar la nueva sesión. Comprueba el espacio disponible.";
    return false;
  }
  openEditor();
  return true;
}

$("edit").onclick = () => {
  $("title").focus();
  getSelection().selectAllChildren($("title"));
};
$("title").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    e.target.blur();
  }
};
$("title").onblur = (e) =>
  (e.target.textContent = e.target.textContent.trim().slice(0, 55) || "Mi sesión");
