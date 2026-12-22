function mode(v) {
  creating = v;
  $("mix").classList.toggle("active", !v);
  $("create").classList.toggle("active", v);
  $("label").textContent = v ? "Crear instrumental" : "Mezcla automática";
  const engines = v ? ["Secuenciador", "ACE-Step · IA"] : ["Reglas locales", "Ollama · IA"];
  $("engine").replaceChildren(
    ...engines.slice(0, localServices ? 2 : 1).map((label) => new Option(label, label)),
  );
  $("prompt").value = "";
  $("prompt").placeholder = v
    ? "Ej. House a 120 BPM sin bajo…"
    : "Ej. Sube el bajo y suaviza la batería…";
  $("apply").innerHTML = (v ? "Crear base" : "Mezclar") + icon("arrow-up-right");
  $("chips").replaceChildren();
  for (let text of v
    ? ["Lo-fi a 80 BPM", "House a 124 BPM", "Sin batería a 95 BPM"]
    : ["Equilibrar niveles", "Resaltar voz", "Más graves", "Una tras otra"]) {
    let b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => {
      $("prompt").value = text;
      $("prompt").focus();
    };
    $("chips").append(b);
  }
  icons();
}
$("apply").onclick = async () => {
  if (busy || saving) return;
  const input = $("prompt").value.trim();
  conversation(input || "Equilibrar niveles");
  await run(async () => {
    stop();
    let text = simplify($("prompt").value),
      ai = $("engine").selectedIndex;
    if (creating) {
      if (!text) return msg("Describe una instrumental.");
      msg("Creando instrumental…");
      let a = ai ? await generate(text) : null,
        ref = !demo && tracks.find((t) => !t.mute && !t.voice);
      if (demo) {
        let voices = tracks.filter((t) => t.voice);
        reset();
        tracks = voices;
      }
      if (a) track("ACE-Step", a);
      else compose(text, ref?.audio);
      pos = 0;
      return msg(
        a
          ? "Instrumental generada con ACE-Step."
          : "Base de 8 compases · Secuenciador" + (ref ? " · Tono estimado de " + ref.name : ""),
      );
    }
    if (!tracks.length) return msg("Importa una canción primero.");
    if (ai) {
      msg("Consultando a Ollama…");
      let r = await request("plan", {
        model: "qwen2.5:3b",
        stream: false,
        format: "json",
        prompt:
          'Devuelve solo JSON {"pistas":[{"nivel":80,"inicio":0,"parte":0}]} para cada pista en orden. Nivel 0 a 150, inicio en segundos, parte índice desde 0 de ' +
          parts.join(", ") +
          ". Conserva lo no solicitado. " +
          JSON.stringify(tracks.map((t) => [t.name, t.vol, t.offset, t.part, t.audio.duration])) +
          " Pedido: " +
          text,
      });
      let plan = JSON.parse((await r.json()).response).pistas;
      if (!Array.isArray(plan) || plan.length !== tracks.length)
        throw Error("Plan inválido. Prueba otra instrucción.");
      for (let [i, t] of tracks.entries()) {
        let p = plan[i];
        if (Number.isInteger(p.parte) && parts[p.parte] && p.parte !== t.part)
          await separate(t, p.parte);
        if (Number.isFinite(p.nivel)) t.vol = clamp(p.nivel, 0, 150);
        if (Number.isFinite(p.inicio)) t.offset = clamp(p.inicio, 0, 600);
      }
    } else {
      let end = 0,
        hit = false;
      for (let [i, t] of tracks.entries()) {
        let id = simplify(t.name + " " + parts[t.part] + (t.voice ? " voz" : "")),
          v = t.vol;
        if (!text || /equilibr|normaliz/.test(text)) {
          v = clamp(Math.round(9 / (stats(t.audio).rms || 1) / Math.sqrt(tracks.length)), 5, 150);
          hit = true;
        }
        if (/una tras otra|en cadena/.test(text)) {
          t.offset = end;
          end += t.audio.duration;
          hit = true;
        }
        if (/superpon/.test(text)) {
          t.offset = 0;
          hit = true;
        }
        for (let s of text.split(/ y |,|\n/)) {
          if (
            s.includes("pista " + (i + 1)) ||
            [/bajo|grave/, /voz|voces/, /bateria|ritmo/, /tecla|melodia|otros/].some(
              (re) => re.test(s) && re.test(id),
            )
          ) {
            hit = true;
            v = /silencia|quita/.test(s)
              ? 0
              : /suaviza|reduce|menos|bajar? (la|el|pista)/.test(s)
                ? v - 20
                : v + 20;
          }
        }
        t.vol = clamp(v, 0, 150);
      }
      if (!hit)
        return msg(
          "No encontré esa pista o instrucción. Prueba «sube pista 1» o selecciona una parte.",
        );
    }
    pos = 0;
    msg("Mezcla aplicada · " + $("engine").value);
  });
  conversation("Surco / " + $("status").textContent);
};
