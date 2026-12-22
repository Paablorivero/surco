// The first version stored only URLs. Keep their order and revalidate every source.
const refs = getPref("refs", [])
  .map((item) => {
    const raw = typeof item === "string" ? { url: item } : item;
    const source = parseLink(raw?.url || "");
    return (
      source && {
        ...source,
        title: raw.title || "",
        channel: raw.channel || "",
        folder: raw.folder || "",
        note: raw.note || "",
        favorite: !!raw.favorite,
        custom: !!raw.custom,
      }
    );
  })
  .filter(Boolean);
let refFolders = getPref("ref-folders", []),
  refFilter = "all",
  refSort = "recent",
  refQuery = "",
  refSource = "",
  isLibrary = true;
const refPending = new Set(),
  refFailed = new Set();
function countRefs() {
  $("total").textContent = refs.length;
}
countRefs();
function saveRefs() {
  countRefs();
  const ok =
    putPref(
      "refs",
      refs.map(({ src, ...r }) => r),
    ) && putPref("ref-folders", refFolders);
  if (!ok && $("error"))
    $("error").textContent = "No hay espacio para guardar los cambios en este navegador.";
  return ok;
}
function videoID(r) {
  return new URL(r.url).searchParams.get("v");
}
function refTitle(r) {
  if (r.title) return r.title;
  if (r.name !== "YouTube") return new URL(r.url).pathname.slice(1).replaceAll("/", " / ");
  return refFailed.has(r) ? "YouTube · " + videoID(r) : "Buscando título…";
}
async function loadTitle(r) {
  if (r.name !== "YouTube" || refPending.has(r) || r.custom || r.title) return;
  refPending.add(r);
  refFailed.delete(r);
  try {
    const response = await fetch(
      "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(r.url),
      { credentials: "omit", signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!data.title) throw Error();
    if (!r.custom) r.title = data.title;
    r.channel = data.author_name || "";
    if (refs.includes(r)) saveRefs();
  } catch {
    refFailed.add(r);
  } finally {
    refPending.delete(r);
    if ($("referenceHub")) showLinks();
  }
}
async function refreshTitles() {
  const queue = refs.filter((r) => r.name === "YouTube" && !r.title);
  async function next() {
    while (queue.length && $("referenceHub")) await loadTitle(queue.shift());
  }
  await Promise.all([next(), next(), next()]);
}
function refButton(symbol, label, action, show = false) {
  let b = document.createElement("button");
  b.type = "button";
  b.title = label;
  b.setAttribute("aria-label", label);
  b.innerHTML = icon(symbol);
  if (show) b.append(document.createTextNode(label));
  b.onclick = action;
  return b;
}
function refEditor(r = null, rename = false) {
  const editor = document.createElement("dialog");
  editor.id = "refEditor";
  editor.innerHTML =
    '<form method="dialog"><button aria-label="Cerrar">' +
    icon("x") +
    '</button></form><h2></h2><section></section><p role="status"></p><button class="orange full">Guardar</button>';
  const fields = editor.querySelector("section"),
    save = editor.querySelector(".orange"),
    error = editor.querySelector("p");
  const name = rename ? refFilter.slice(2) : "";
  editor.querySelector("h2").textContent = r
    ? "Organizar referencia"
    : rename
      ? "Editar carpeta"
      : "Nueva carpeta";
  if (r) {
    fields.innerHTML =
      '<label>Título<input maxlength="200" id="refName"></label><label>Carpeta<select id="refDest"></select></label><input id="newDest" hidden class="url" placeholder="Nombre de carpeta" maxlength="48" aria-label="Nombre de carpeta"><label>Notas<textarea rows="3" maxlength="600" placeholder="Ej. Bajo en 0:42" id="refNote"></textarea></label>';
    fields.querySelector("input").value = r.title;
    fields.querySelector("textarea").value = r.note;
    const select = fields.querySelector("select");
    select.add(new Option("Sin carpeta", ""));
    for (let f of refFolders) select.add(new Option(f, f));
    select.add(new Option("＋ Nueva carpeta", ""));
    select.selectedIndex = refFolders.indexOf(r.folder) + 1;
    select.onchange = () => {
      $("newDest").hidden = select.selectedIndex !== select.length - 1;
      if (!$("newDest").hidden) $("newDest").focus();
    };
    if (r.name === "YouTube")
      fields.append(
        refButton(
          "refresh-cw",
          "Recuperar título de YouTube",
          async () => {
            const target = { ...r, title: "", custom: false };
            await loadTitle(target);
            if (!target.title) {
              error.textContent = "No se ha podido obtener el título.";
              return;
            }
            fields.querySelector("input").value = target.title;
            error.textContent = "";
          },
          true,
        ),
      );
  } else {
    fields.innerHTML =
      '<input class="url" maxlength="48" aria-label="Nombre de carpeta" placeholder="Nombre de carpeta">';
    fields.querySelector("input").value = name;
    if (rename)
      fields.append(
        refButton(
          "folder-minus",
          "Quitar carpeta y conservar enlaces",
          () => {
            refFolders = refFolders.filter((f) => f !== name);
            for (let item of refs) if (item.folder === name) item.folder = "";
            refFilter = "all";
            done();
          },
          true,
        ),
      );
  }
  function done() {
    saveRefs();
    editor.close();
    drawRefFolders();
    showLinks();
  }
  save.onclick = () => {
    const folder = clean(
      r
        ? $("newDest").hidden
          ? $("refDest").value
          : $("newDest").value
        : fields.querySelector("input").value,
    );
    if (!folder && (!r || !$("newDest").hidden)) {
      error.textContent = "Escribe un nombre de carpeta.";
      return;
    }
    const existing = refFolders.find((f) => simplify(f) === simplify(folder));
    if (r) {
      const title = $("refName").value.trim();
      if (title !== r.title) {
        r.title = title;
        r.custom = !!title;
      }
      r.note = $("refNote").value.trim();
      r.folder = existing || folder;
      if (folder && !existing) refFolders.push(folder);
      if (!r.title) loadTitle(r);
      if (refFilter.startsWith("f:") || refFilter === "loose")
        refFilter = r.folder ? "f:" + r.folder : "loose";
    } else {
      if (existing && existing !== name) {
        error.textContent = "Esa carpeta ya existe.";
        return;
      }
      if (rename) {
        refFolders[refFolders.indexOf(name)] = folder;
        for (let item of refs) if (item.folder === name) item.folder = folder;
      } else refFolders.push(folder);
      refFilter = "f:" + folder;
      clearRefSearch();
    }
    done();
  };
  editor.onkeydown = (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      save.click();
    }
  };
  editor.onclose = () => editor.remove();
  document.body.append(editor);
  icons();
  editor.showModal();
  fields.querySelector("input").focus();
}
function clearRefSearch() {
  refSource = refQuery = "";
  $("refSearch").value = $("refSource").value = "";
}
function inFolder(r, key) {
  return (
    key === "all" ||
    (key === "stars" && r.favorite) ||
    (key === "loose" && !r.folder) ||
    key === "f:" + r.folder
  );
}
function drawRefFolders() {
  const rail = $("refRail");
  rail.replaceChildren();
  function item(key, symbol, label) {
    const button = refButton(
      symbol,
      label,
      () => {
        refFilter = key;
        drawRefFolders();
        showLinks();
      },
      true,
    );
    const number = document.createElement("small");
    number.textContent = refs.filter((r) => inFolder(r, key)).length;
    button.append(number);
    button.setAttribute("aria-pressed", refFilter === key);
    rail.append(button);
  }
  item("all", "library", "Todas");
  item("stars", "star", "Favoritas");
  item("loose", "inbox", "Sin carpeta");
  rail.append(refButton("folder-plus", "Nueva carpeta", () => refEditor(), true));
  for (let folder of refFolders) item("f:" + folder, "folder", folder);
  icons();
}
function importMenu(library = false) {
  if (busy) return;
  isLibrary = library;
  if (!library) {
    refFilter = "all";
    refSource = refQuery = "";
  }
  modal(
    library ? "Referencias" : "Importar audio",
    '<section id="referenceHub"><div class="refAdd">' +
      (library
        ? ""
        : '<button id="local" class="dark">' + icon("folder-open") + " Archivos</button>") +
      '<input id="url" type="url" aria-label="Enlace musical" placeholder="Enlace de YouTube, Spotify o SoundCloud"><button id="saveRef" class="orange">' +
      icon("plus") +
      ' Guardar enlace</button></div><div id="error" role="status"></div>' +
      '<div class="refColumns"><div id="refRail"></div><div class="refContent"><div class="refTools"><input id="refSearch" type="search" aria-label="Buscar referencias" placeholder="Buscar título, canal o nota"><select id="refSource" aria-label="Plataforma"><option value="">Plataformas</option><option>YouTube</option><option>Spotify</option><option>SoundCloud</option></select><select id="refSort" aria-label="Ordenar por"><option value="recent">Recientes</option><option value="title">Título A–Z</option><option value="channel">Canal A–Z</option></select></div><div id="refScope"></div><div id="refPlayer" hidden></div><div id="list"></div></div></div></section>',
  );
  if (!library)
    $("local").onclick = () => {
      $("modal").close();
      choose(false);
    };
  $("refSearch").value = refQuery;
  $("refSource").value = refSource;
  $("refSort").value = refSort;
  $("refSearch").oninput = (e) => {
    refQuery = e.target.value;
    showLinks();
  };
  $("refSource").onchange = (e) => {
    refSource = e.target.value;
    showLinks();
  };
  $("refSort").onchange = (e) => {
    refSort = e.target.value;
    showLinks();
  };
  $("url").onkeydown = (e) => {
    if (e.key === "Enter") $("saveRef").click();
  };
  $("saveRef").onclick = () => {
    const source = parseLink($("url").value);
    if (!source)
      return ($("error").textContent =
        "Pega un enlace válido a un vídeo, canción o lista compatible.");
    const duplicate = refs.find((r) => r.url === source.url);
    if (duplicate) {
      $("error").textContent = "Ya está guardada. Puedes cambiarla de carpeta.";
      return refEditor(duplicate);
    }
    const r = {
      ...source,
      folder: refFilter.startsWith("f:") ? refFilter.slice(2) : "",
      favorite: refFilter === "stars",
      title: "",
      note: "",
      channel: "",
    };
    refs.unshift(r);
    clearRefSearch();
    refSort = $("refSort").value = "recent";
    if (saveRefs()) $("error").textContent = "Guardada en " + (r.folder || "tu biblioteca") + ".";
    $("url").value = "";
    drawRefFolders();
    showLinks();
    loadTitle(r);
  };
  drawRefFolders();
  showLinks();
  refreshTitles();
}
function playRef(r) {
  if (!r.src || (crossOriginIsolated && !("credentialless" in HTMLIFrameElement.prototype)))
    return window.open(r.url, "_blank", "noopener");
  stop();
  const player = $("refPlayer"),
    frame = document.createElement("iframe");
  player.replaceChildren();
  player.hidden = false;
  player.dataset.url = r.url;
  player.append(
    refButton(
      "x",
      "Cerrar reproductor",
      () => {
        player.replaceChildren();
        player.hidden = true;
      },
      true,
    ),
  );
  frame.credentialless = crossOriginIsolated;
  frame.title = refTitle(r);
  frame.src =
    r.name === "YouTube"
      ? r.src +
        "?playsinline=1&autoplay=1&enablejsapi=1&origin=" +
        encodeURIComponent(location.origin)
      : r.src;
  frame.height = r.name === "YouTube" ? 300 : 166;
  frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  player.append(frame);
  player.scrollIntoView({ block: "nearest" });
  if (r.name === "YouTube") watchYouTube(frame, player, r);
}
function showLinks() {
  const list = $("list");
  const query = simplify(refQuery.trim());
  const found = refs.filter(
    (r) =>
      inFolder(r, refFilter) &&
      (!refSource || refSource === r.name) &&
      simplify([r.title, r.channel, r.note, r.folder, r.url].join(" ")).includes(query),
  );
  if (refSort !== "recent")
    found.sort((a, b) =>
      (a[refSort] || refTitle(a)).localeCompare(b[refSort] || refTitle(b), "es", { numeric: true }),
    );
  $("refScope").textContent =
    (refFilter.startsWith("f:") ? refFilter.slice(2) + " / " : "") +
    found.length +
    (found.length === 1 ? " referencia" : " referencias");
  if (refFilter.startsWith("f:"))
    $("refScope").append(refButton("pencil", "Editar carpeta", () => refEditor(null, true)));
  list.replaceChildren();
  if (!found.length) {
    const empty = document.createElement("div");
    empty.className = "refEmpty";
    const searching = refQuery || refSource;
    const favorite = refFilter === "stars";
    const title = searching ? "Sin coincidencias" : favorite ? "Sin favoritas" : "Tu colección";
    const hint = searching
      ? "Prueba con otro título o cambia la plataforma."
      : favorite
        ? "Marca una referencia con la estrella para verla aquí."
        : "Pega un enlace arriba para guardar una canción y organizarla por carpetas.";
    empty.innerHTML =
      icon(searching ? "search" : favorite ? "star" : "disc-3") +
      "<strong>" +
      title +
      "</strong><p>" +
      hint +
      "</p>";
    list.append(empty);
  }
  for (const r of found) {
    const row = document.createElement("article");
    row.className = "ref";
    row.innerHTML =
      '<div class="refDetails"><a target="_blank" rel="noopener noreferrer"></a><p></p><div class="refNote"></div></div><div class="refActions"></div>';
    const link = row.querySelector("a");
    link.textContent = refTitle(r);
    link.href = r.url;
    row.querySelector("p").textContent = [
      r.name,
      r.channel,
      r.folder,
      refFailed.has(r) && !r.title ? "Título no disponible" : "",
    ]
      .filter(Boolean)
      .join("  /  ");
    row.querySelector(".refNote").textContent = r.note;
    const cover = refButton("play", "Escuchar", () => playRef(r));
    cover.className = "refCover";
    if (r.name === "YouTube") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.loading = "lazy";
      img.alt = "";
      img.onerror = () => img.remove();
      img.src = "https://i.ytimg.com/vi/" + videoID(r) + "/mqdefault.jpg";
      cover.prepend(img);
    }
    row.prepend(cover);
    const actions = row.querySelector(".refActions");
    const favorite = refButton(
      "star",
      r.favorite ? "Quitar de favoritas" : "Añadir a favoritas",
      () => {
        r.favorite = !r.favorite;
        saveRefs();
        drawRefFolders();
        showLinks();
      },
    );
    favorite.setAttribute("aria-pressed", !!r.favorite);
    actions.append(
      favorite,
      refButton("folder-cog", "Organizar referencia", () => refEditor(r)),
    );
    if (sessionId && r.name === "YouTube" && localServices) {
      const download = refButton(
        "download",
        "Descargar",
        () => downloadYoutube(r, isLibrary),
        true,
      );
      download.className = "dark";
      actions.append(download);
    }
    if (sessionId)
      actions.append(
        refButton("folder-open", "Usar archivo", () => {
          $("modal").close();
          choose(false);
        }),
      );
    actions.append(
      refButton("trash-2", "Quitar referencia", () => {
        const index = refs.indexOf(r);
        refs.splice(index, 1);
        saveRefs();
        if ($("refPlayer").dataset.url === r.url) {
          $("refPlayer").replaceChildren();
          $("refPlayer").hidden = true;
        }
        $("error").textContent = "Referencia eliminada. ";
        $("error").append(
          refButton(
            "undo-2",
            "Deshacer",
            () => {
              if (!refs.some((x) => x.url === r.url)) refs.splice(index, 0, r);
              saveRefs();
              $("error").replaceChildren();
              drawRefFolders();
              showLinks();
            },
            true,
          ),
        );
        drawRefFolders();
        showLinks();
      }),
    );
    list.append(row);
  }
  icons();
}
$("modal").addEventListener("close", () => {
  $("body")
    .querySelectorAll("iframe")
    .forEach((f) => f.remove());
});
$("add").onclick = () => importMenu();
$("links").onclick = $("refShortcut").onclick = () => importMenu(true);
