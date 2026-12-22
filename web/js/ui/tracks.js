function wave(c, t) {
  let w = (c.width = 1600),
    h = (c.height = 160),
    g = c.getContext("2d"),
    d = t.audio.getChannelData(0),
    scale = d.length / w,
    peaks = [],
    max = 0.001;
  for (let x = 0; x < w; x += 4) {
    let v = 0;
    for (
      let i = Math.floor(x * scale);
      i < (x + 4) * scale;
      i += Math.max(1, Math.floor(scale / 80))
    )
      v = Math.max(v, Math.abs(d[i] || 0));
    peaks.push(v);
    max = Math.max(max, v);
  }
  g.fillStyle = getComputedStyle(c).getPropertyValue("--tone");
  peaks.forEach((v, i) => {
    let y = 1 + 74 * (v / max) ** 0.68;
    g.fillRect(i * 4, 80 - y, 3, 2 * y);
  });
}
function render() {
  const mixing = sessionId && !creating;
  $("mixTools").hidden = !mixing;
  $("simpleDesk").hidden = !simpleMix;
  $("studio").classList.toggle("simple", simpleMix);
  $("mixView").innerHTML =
    icon(simpleMix ? "sliders-horizontal" : "list-music") +
    (simpleMix ? "Abrir Studio" : "Pasar a simple");
  $("clearJoins").hidden = simpleMix || !tracks.some((t) => t.enter?.seconds || t.exit?.seconds);
  if (simpleMix) {
    const groups = songs();
    linkSongs(groups);
    pos = Math.min(pos, duration());
    $("empty").hidden = $("tracks").hidden = true;
    $("tracks").replaceChildren();

    drawSimple(groups);
    return;
  }
  $("songQueue").replaceChildren();
  $("empty").hidden = !!tracks.length;
  $("tracks").hidden = !tracks.length;
  let el = $("tracks"),
    D = duration();
  pos = Math.min(pos, D);
  el.innerHTML =
    '<div class="row"><div class="count">' +
    tracks.length +
    (tracks.length === 1 ? " PISTA" : " PISTAS") +
    '</div><div class="ruler">' +
    Array.from({ length: 9 }, (_, i) => "<span>" + fmt((i * D) / 8) + "</span>").join("") +
    '</div></div><div id="cursor"></div>';
  tracks.forEach((t, i) => {
    let r = document.createElement("div");
    r.className = "row";
    r.style.setProperty("--tone", colors[i % colors.length]);
    r.innerHTML =
      '<div class="info"><div class="name"><div class="dot"></div><span></span><button aria-label="Editar pista">' +
      icon("ellipsis") +
      '</button></div><div class="tools"><select aria-label="Separar con Demucs">' +
      parts.map((x) => "<option>" + x + "</option>").join("") +
      '</select><button aria-label="Silenciar">' +
      icon(t.mute ? "volume-x" : "volume-2") +
      '</button><input aria-label="Nivel de pista" type="range" max="150"></div></div><div class="wave"><canvas></canvas></div>';
    el.append(r);
    let q = (s) => r.querySelector(s);
    q(".dot").textContent = String(i + 1).padStart(2, "0");
    q("span").textContent = t.name;
    q("span").title = t.name;
    q(".name button").setAttribute("aria-label", "Editar pista " + t.name);
    q("input").setAttribute("aria-label", "Volumen de " + t.name);
    q(".tools button").setAttribute("aria-pressed", String(t.mute));
    q(".tools button").setAttribute("aria-label", t.mute ? "Activar sonido" : "Silenciar");
    q("select").title = "Parte de la pista · " + t.name;
    q("select").selectedIndex = t.part;
    q("select").onchange = (e) =>
      run(async () => {
        stop();
        await separate(t, e.target.selectedIndex);
      });
    q("input").value = t.vol;
    paintFader(q("input"));
    q("input").oninput = (e) => {
      t.vol = +e.target.value;
      if (nodes[i] && !t.mute) nodes[i].g.gain.value = t.vol / 100;
    };
    q(".tools button").onclick = () => {
      t.mute = !t.mute;
      if (nodes[i]) nodes[i].g.gain.value = t.mute ? 0 : t.vol / 100;
      render();
    };
    q(".name button").onclick = () => editTrack(t);
    let c = q("canvas");
    c.style.width = (t.audio.duration / D) * 100 + "%";
    c.style.left = (t.offset / D) * 100 + "%";
    c.style.opacity = t.mute ? 0.25 : 1;
    wave(c, t);
  });
  el.querySelectorAll(".wave,.ruler").forEach(
    (r) =>
      (r.onclick = (e) => seek((D * (e.clientX - r.getBoundingClientRect().left)) / r.offsetWidth)),
  );
  icons();
}
function editTrack(t) {
  modal(
    t.name,
    '<label>Inicio en segundos<input id="offset" type="number" min="0" max="86400" step=".1"></label><label>Semitonos<input type="number" min="-12" max="12" id="pitch"></label><label>Filtro y compresión vocal<input type="checkbox" id="fx" ' +
      (t.fx ? "checked" : "") +
      '></label><button id="match" class="line">' +
      icon("music") +
      'Estimar tono con otra pista</button><button id="save" class="dark">Aplicar cambios</button><button id="remove">Eliminar pista</button>',
  );
  $("offset").value = t.offset;
  $("pitch").value = t.pitch;
  $("body").insertAdjacentHTML(
    "beforeend",
    '<button class="line" id="splitThis">' + icon("split") + "Separar en pistas</button>",
  );
  icons();
  $("splitThis").onclick = () => splitMenu(t);
  $("match").onclick = () => {
    let ref = tracks.find((x) => x !== t && !x.mute && !/ritmo/i.test(x.name));
    if (!ref) return ($("match").textContent = "Falta una referencia activa");
    $("pitch").value = ((keyOf(ref.audio) - keyOf(t.base || t.original) + 18) % 12) - 6;
    $("match").textContent = "Referencia · " + ref.name;
  };
  $("save").onclick = () => {
    stop();
    t.offset = clamp(+$("offset").value, 0, 86400);
    t.pitch = clamp(+$("pitch").value, -12, 12);
    t.fx = $("fx").checked;
    t.audio = shifted(t.base || t.original, t.pitch);
    $("modal").close();
    render();
  };
  $("remove").onclick = () => {
    stop();
    tracks.splice(tracks.indexOf(t), 1);
    $("modal").close();
    render();
  };
}
