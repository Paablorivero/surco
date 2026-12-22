// Las canciones que Demucs divide mantienen el mismo lugar en la secuencia.
const transitions = {
  auto: ["Automática", "Surco elige la duración según la longitud de ambas canciones."],
  soft: ["Suave", "Una canción baja mientras la otra entra poco a poco."],
  filter: ["Filtro", "La primera pierde brillo y los graves de la siguiente entran al final."],
  layer: ["Superponer", "Las dos suenan a su volumen normal durante el cruce."],
  cut: ["Corte", "La segunda empieza justo cuando acaba la primera."],
};
let simpleMix = false,
  previewEnd = null;
const validStyle = (value) =>
  typeof value === "string" && Object.hasOwn(transitions, value) ? value : "auto";

function restoreMix(item) {
  function edge(value) {
    return { style: validStyle(value?.style), seconds: sessionNumber(value?.seconds, 0, 30, 0) };
  }
  return {
    songId: typeof item.songId === "string" ? item.songId : null,
    stem: Number.isInteger(item.stem) ? item.stem : 0,
    join: validStyle(item.join),
    seconds: sessionNumber(item.seconds, 0, 30, 6),
    enter: edge(item.enter),
    exit: edge(item.exit),
  };
}

function songs(source = tracks) {
  const groups = [];
  for (const t of source) {
    const last = groups.at(-1);
    if (last && t.songId && last[0].songId === t.songId) last.push(t);
    else groups.push([t]);
  }
  return groups;
}
const songLength = (group) => Math.max(...group.map((t) => t.audio.duration));
function linkSongs(groups) {
  let offset = 0,
    enter = null;
  groups.forEach((group, i) => {
    const length = songLength(group),
      next = groups[i + 1],
      t = group[0];
    const style = validStyle(t.join);
    const shorter = next ? Math.min(length, songLength(next)) : 0;
    const requested =
      style === "cut" ? 0 : style === "auto" ? Math.min(8, shorter * 0.2) : (t.seconds ?? 6);
    // Reserva espacio para la siguiente transición en las canciones cortas.
    const seconds = Math.max(0, Math.min(requested, shorter, length - (enter?.seconds || 0)));
    const exit = next ? { style, seconds } : null;
    for (const part of group) Object.assign(part, { offset, enter, exit });
    offset += length - seconds;
    enter = exit;
  });
}

// El mismo grafo se utiliza para la escucha, la vista previa y el archivo final.
const fadeLevel = (style, x) => (style === "soft" ? x : Math.sin((x * Math.PI) / 2));
function transitionBus(c, source, t, p, now) {
  const length = t.audio.duration;
  const elapsed = Math.max(0, p - t.offset),
    when = now + Math.max(0, t.offset - p);
  let tail = source;
  for (const [edge, incoming] of [
    [t.enter, true],
    [t.exit, false],
  ]) {
    if (!edge?.seconds || ["layer", "cut"].includes(edge.style)) continue;
    const span = Math.min(edge.seconds, length);
    const from = incoming ? 0 : length - span;
    const amount = clamp((elapsed - from) / span, 0, 1);
    if (incoming && amount >= 1) continue;
    const at = when + Math.max(0, from - elapsed);
    const end = at + span * (1 - amount);
    const gain = c.createGain();
    const level = (x) => fadeLevel(edge.style, x);
    gain.gain.setValueAtTime(level(incoming ? amount : 1 - amount), at);
    for (let i = 1; i <= 16; i++) {
      const progress = amount + ((1 - amount) * i) / 16;
      gain.gain.linearRampToValueAtTime(
        level(incoming ? progress : 1 - progress),
        at + ((end - at) * i) / 16,
      );
    }
    if (edge.style === "filter") {
      const filter = c.createBiquadFilter();
      filter.type = incoming ? "highpass" : "lowpass";
      const startHz = incoming ? 1500 : 20000,
        endHz = incoming ? 20 : 450;
      filter.frequency.value = startHz;
      filter.frequency.setValueAtTime(startHz * Math.pow(endHz / startHz, amount), at);
      filter.frequency.exponentialRampToValueAtTime(endHz, end);
      tail.connect(filter);
      tail = filter;
    }
    tail.connect(gain);
    tail = gain;
  }
  return tail;
}

function demoSongs() {
  for (const [title, beat] of [
    ["Andén 04", "sesion 96 bpm"],
    ["Luces bajas", "house 96 bpm"],
    ["Último tren", "lo-fi 96 bpm"],
  ]) {
    const first = tracks.length;
    compose(beat);
    const layers = tracks.splice(first);
    const mix = ctx.createBuffer(1, layers[0].audio.length, R),
      samples = mix.getChannelData(0);
    for (const layer of layers) {
      const input = layer.audio.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] += input[i] * 0.56;
    }
    track(title, mix);
  }
  tracks[1].join = "filter";
  tracks[1].seconds = 5;
}
