let preferredSimple = getPref("simpleMix", true) !== false;
let expandedJoin = null;
function chooseMix(simple) {
  preferredSimple = simple;
  putPref("simpleMix", simple);
  $("pickSimple").setAttribute("aria-pressed", simple);
  $("pickStudio").setAttribute("aria-pressed", !simple);
  if (!category)
    $("modeIntro").textContent = simple
      ? "Ordena tus canciones y escucha cómo se unen."
      : "Mezcla por pistas y controla cada detalle.";
}
$("pickSimple").onclick = () => chooseMix(true);
$("pickStudio").onclick = () => chooseMix(false);

function applyMixView(simple) {
  stop();
  expandedJoin = null;
  simpleMix = simple;
  panel(false);
  render();
  msg(simple ? "Mezcla simple · Cruces automáticos" : "Mezcla Studio · Ajusta cada pista");
}
$("mixView").onclick = () => {
  if (busy || saving) return;
  if (simpleMix || !tracks.length) return applyMixView(!simpleMix);
  const copy = tracks.map((t) => ({ ...t }));
  linkSongs(songs(copy));
  if (copy.every((t, i) => Math.abs(t.offset - tracks[i].offset) < 0.001))
    return applyMixView(true);
  modal(
    "Pasar a mezcla simple",
    '<p>Las canciones se colocarán una tras otra con transiciones. Se reemplazarán los tiempos de inicio que has ajustado en Studio. Las pistas separadas de cada canción seguirán juntas.</p><button id="sequenceNow" class="orange">Ordenar y pasar a simple</button><button class="line" id="keepStudio">Seguir en Studio</button>',
  );
  $("keepStudio").onclick = () => $("modal").close();
  $("sequenceNow").onclick = () => {
    $("modal").close();
    applyMixView(true);
  };
};
$("clearJoins").onclick = () => {
  stop();
  tracks.forEach((t) => {
    t.enter = t.exit = null;
    t.join = "cut";
  });
  render();
  msg("Fundidos desactivados. Se conservan las posiciones.");
};

function simpleButton(parent, symbol, label, action, text = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = symbol ? icon(symbol) : "";
  if (text) button.append(document.createTextNode(text));
  button.onclick = action;
  parent.append(button);
  return button;
}
function songOptions(group) {
  const first = group[0];
  const split = group.length > 1;
  modal(first.name, '<div id="songOptions"></div>');
  const box = $("songOptions");
  for (const t of group) {
    const row = document.createElement("div");
    const name = document.createElement("span");
    name.textContent = split ? t.name : "Volumen";
    row.append(name);
    const mute = simpleButton(
      row,
      t.mute ? "volume-x" : "volume-2",
      "Activar o silenciar " + t.name,
      () => {
        t.mute = !t.mute;
        updateLevel();
        mute.innerHTML = icon(t.mute ? "volume-x" : "volume-2");
        mute.setAttribute("aria-pressed", t.mute);
        icons();
      },
    );
    mute.setAttribute("aria-pressed", t.mute);
    const level = document.createElement("input");
    level.type = "range";
    level.max = 150;
    level.value = t.vol;
    level.setAttribute("aria-label", "Volumen " + t.name);
    function updateLevel() {
      const node = nodes[tracks.indexOf(t)];
      if (node) node.g.gain.value = t.mute ? 0 : t.vol / 100;
    }
    level.oninput = () => {
      t.vol = Number(level.value);
      updateLevel();
    };
    row.append(level);
    box.append(row);
  }
  if (!split) {
    const select = document.createElement("select");
    parts.forEach((name, i) => select.add(new Option(i ? name : "Toda la canción", i)));
    select.selectedIndex = first.part;
    select.onchange = () => {
      $("modal").close();
      run(async () => {
        stop();
        await separate(first, Number(select.value));
      });
    };
    const label = document.createElement("label");
    label.append("Qué escuchar", select);
    box.append(label);
    simpleButton(
      box,
      "split",
      "Separar en cuatro pistas",
      () => {
        $("modal").close();
        splitMenu(first);
      },
      "Separar en 4 pistas",
    );
  }
  simpleButton(
    box,
    "check",
    "Listo",
    () => {
      $("modal").close();
      render();
    },
    "Listo",
  ).className = "orange";
  simpleButton(
    box,
    "trash-2",
    "Quitar de la mezcla",
    () => {
      modal(
        "Quitar canción",
        '<p>Se quitará de la mezcla junto con sus pistas. El archivo original seguirá en tu dispositivo.</p><button id="removeSong" class="orange">Quitar canción</button>',
      );
      $("removeSong").onclick = () => {
        stop();
        tracks = tracks.filter((t) => !group.includes(t));
        $("modal").close();
        render();
      };
    },
    "Quitar de la mezcla",
  ).className = "discard";
  icons();
}

function transitionRow(groups, i) {
  const t = groups[i][0],
    next = groups[i + 1][0];
  const row = document.createElement("div");
  row.className = "joinRow";
  const label = simpleButton(row, "shuffle", "Editar transición", () => {
    if (previewEnd !== null) stop();
    expandedJoin = expandedJoin === t ? null : t;
    drawSimple(groups);
  });
  const preview = simpleButton(
    row,
    "headphones",
    "Escuchar el cambio",
    () => {
      if (previewEnd !== null && start !== null && preview.dataset.listening === "true") {
        stop();
        return;
      }
      stop();
      pos = Math.max(t.offset, next.offset - 3);
      previewEnd = Math.min(
        duration(),
        next.offset + next.audio.duration,
        t.offset + t.audio.duration + 3,
      );
      preview.dataset.listening = "true";
      play();
    },
    "Escuchar cambio",
  );
  preview.className = "hear";
  label.setAttribute("aria-expanded", expandedJoin === t);
  const summary = document.createElement("span");
  label.append(summary);
  label.insertAdjacentHTML("beforeend", icon("chevron-down"));
  const seconds = (value) => Number(value.toFixed(1)).toLocaleString("es") + " s";
  const diagram = document.createElement("figure");
  diagram.className = "blendDiagram";
  const refresh = () => {
    if (expandedJoin === t) {
      const seconds = t.exit.seconds;
      const half = (seconds / (seconds + 6)) * 50;
      const a = 50 - half,
        b = 50 + half;
      const path = (incoming) => {
        const line = [];
        for (let j = 0; j <= 32; j++) {
          const x = a + ((b - a) * j) / 32;
          const amount = incoming ? j / 32 : 1 - j / 32;
          const y = seconds && t.exit.style === "layer" ? 1 : fadeLevel(t.exit.style, amount);
          line.push("L" + x + " " + (34 - 29 * y));
        }
        return (
          (incoming ? "M0 34 " : "M0 5 ") + line.join(" ") + (incoming ? " L100 5" : " L100 34")
        );
      };
      diagram.style.setProperty("--outgoing", colors[i % colors.length]);
      diagram.style.setProperty("--incoming", colors[(i + 1) % colors.length]);
      diagram.innerHTML =
        '<figcaption><span></span><span></span></figcaption><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><rect x="' +
        a +
        '" width="' +
        (b - a) +
        '" height="40" fill="currentColor" opacity=".06"/><path d="' +
        path(false) +
        '"/><path d="' +
        path(true) +
        '"/></svg>';
      diagram.querySelector("span").textContent = "Sale · " + t.name;
      diagram.querySelector("span:last-child").textContent = "Entra · " + next.name;
    }
    summary.textContent =
      transitions[t.exit.style][0] + (t.exit.seconds ? " · " + seconds(t.exit.seconds) : "");
  };
  refresh();
  if (expandedJoin === t) {
    const editor = document.createElement("div");
    editor.className = "joinEdit";
    const choices = document.createElement("div");
    for (const [key, [name]] of Object.entries(transitions)) {
      const option = simpleButton(
        choices,
        "",
        name,
        () => {
          stop();
          t.join = key;
          if (!t.seconds) t.seconds = 6;
          render();
        },
        name,
      );
      option.setAttribute("aria-pressed", t.exit.style === key);
    }
    const help = document.createElement("p");
    help.textContent = transitions[t.exit.style][1];
    editor.append(choices, help, diagram);
    if (!["auto", "cut"].includes(t.exit.style)) {
      const length = document.createElement("label");
      const range = document.createElement("input");
      range.type = "range";
      range.min = 0;
      range.max = Math.min(30, t.audio.duration - (t.enter?.seconds || 0), next.audio.duration);
      range.step = "0.1";
      range.value = t.exit.seconds;
      paintFader(range);
      const reading = document.createElement("span");
      reading.textContent = seconds(t.exit.seconds);
      range.oninput = () => {
        if(start!==null)stop();
        t.seconds = Number(range.value);
        linkSongs(groups);
        refresh();
        reading.textContent = seconds(t.exit.seconds);
        document
          .querySelectorAll(".songTime")
          .forEach((el, j) => (el.textContent = fmt(groups[j][0].offset)));
        pos = Math.min(pos, duration());
      };
      range.onchange = () => {
        render();
        document.querySelector(".joinEdit input")?.focus({ preventScroll: true });
      };
      length.append("Duración", range, reading);
      editor.append(length);
    }
    simpleButton(
      editor,
      "check",
      "Cerrar transición",
      () => {
        if (previewEnd !== null) stop();
        expandedJoin = null;
        render();
      },
      "Listo",
    ).className = "doneJoin";
    row.append(editor);
  }
  return row;
}
// La envolvente de audio solo se calcula de nuevo si cambia el búfer.
const waveCache = new WeakMap();
function drawSongWave(canvas, t) {
  const cached = waveCache.get(t.audio);
  if (
    cached &&
    cached.color === canvas.parentElement.parentElement.style.getPropertyValue("--tone")
  ) {
    canvas.width = cached.image.width;
    canvas.height = cached.image.height;
    canvas.getContext("2d").drawImage(cached.image, 0, 0);
    return;
  }
  wave(canvas, t);
  const image = document.createElement("canvas");
  image.width = canvas.width;
  image.height = canvas.height;
  image.getContext("2d").drawImage(canvas, 0, 0);
  waveCache.set(t.audio, {
    image,
    color: canvas.parentElement.parentElement.style.getPropertyValue("--tone"),
  });
}
function drawSimple(groups) {
  const list = $("songQueue");
  delete $("simpleSeek").dataset.position;
  list.replaceChildren();
  $("addSongs").lastChild.textContent = demo ? "Usar mis canciones" : "Añadir canciones";
  $("simpleHint").textContent =
    groups.length > 1
      ? "Escucha cada cambio y pulsa su nombre para ajustarlo."
      : groups.length
        ? "Añade otra canción para crear el primer cambio."
        : "Elige dos o más canciones. Surco las unirá automáticamente.";
  $("queueCount").textContent =
    groups.length + " " + (groups.length === 1 ? "canción" : "canciones");
  groups.forEach((group, i) => {
    const t = group[0],
      row = document.createElement("div");
    row.className = "simpleSong";
    row.song = t;
    row.style.setProperty("--tone", colors[i % colors.length]);
    const playSong = simpleButton(
      row,
      "",
      "Escuchar " + t.name,
      () => {
        stop();
        pos = t.offset;
        play();
      },
      String(i + 1).padStart(2, "0"),
    );
    playSong.className = "songArt";
    const title = document.createElement("div");
    title.className = "songTitle";
    const name = document.createElement("span");
    name.textContent = t.name;
    const sub = document.createElement("small");
    sub.innerHTML =
      'Inicio <span class="songTime"></span> · ' +
      fmt(t.audio.duration) +
      " · " +
      (group.length > 1 ? "Pistas separadas" : parts[t.part]);
    sub.querySelector(".songTime").textContent = fmt(t.offset);
    title.append(name, sub);
    row.append(title);
    const canvas = document.createElement("canvas");
    const waveform = document.createElement("div");
    waveform.className = "songWave";
    waveform.append(canvas);
    row.append(waveform);
    canvas.onclick = (e) => seek(t.offset + (e.offsetX / canvas.clientWidth) * t.audio.duration);
    const move = (delta) => {
      stop();
      pos = 0;
      [groups[i], groups[i + delta]] = [groups[i + delta], groups[i]];
      tracks = groups.flat();
      expandedJoin = null;
      render();
    };
    const order = document.createElement("div");
    order.className = "songOrder";
    simpleButton(order, "arrow-up", "Subir " + t.name, () => move(-1)).disabled = !i;
    simpleButton(order, "arrow-down", "Bajar " + t.name, () => move(1)).disabled =
      i === groups.length - 1;
    row.append(order);
    simpleButton(
      row,
      "sliders-horizontal",
      "Ajustar " + t.name,
      () => songOptions(group),
      "Pistas",
    ).className = "songParts";
    list.append(row);
    drawSongWave(canvas, t);
    if (i < groups.length - 1) list.append(transitionRow(groups, i));
  });
  icons();
}
$("addSongs").onclick = () => choose(false);
$("simpleSeek").oninput = (e) => seek((duration() * Number(e.target.value)) / 1000);
function simpleTimeline() {
  if (!simpleMix || !sessionId) return;
  const seekBar = $("simpleSeek");
  if (seekBar.dataset.position === String(pos)) return;
  seekBar.dataset.position = String(pos);
  seekBar.value = Math.round((pos / duration()) * 1000);
  paintFader(seekBar);
  for (const row of $("songQueue").querySelectorAll(".simpleSong")) {
    const fraction = (pos - row.song.offset) / row.song.audio.duration;
    const active = fraction >= 0 && fraction < 1;
    row.classList.toggle("playing", active);
    if (active) row.style.setProperty("--at", fraction * 100 + "%");
  }
}
