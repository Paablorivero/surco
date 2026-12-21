const $ = (id) => document.getElementById(id),
  R = 44100,
  ctx = new AudioContext({ sampleRate: R }),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons(),
  msg = (s) => ($("status").textContent = s);
const colors = ["#ff815e", "#74d9bd", "#baa0ff", "#ffc467", "#82c7ff"],
  parts = ["Todo", "Instrumental", "Voces", "Bajo", "Batería", "Otros"],
  keys = ["", "", "vocals", "bass", "drums", "other"];
let tracks = [],
  demo = true,
  creating = false,
  pos = 0,
  start = null,
  nodes = [],
  bus,
  loop = false,
  busy = false;
const clamp = (x, a, b) => Math.max(a, Math.min(x, b)),
  duration = () => Math.max(0.01, ...tracks.map((t) => t.offset + t.audio.duration)),
  fmt = (x) =>
    [Math.floor(x / 60), Math.floor(x % 60)].map((n) => String(n).padStart(2, "0")).join(":");
function track(name, a, voice = false) {
  tracks.push({
    name,
    original: a,
    audio: a,
    vol: 80,
    mute: false,
    voice,
    offset: 0,
    pitch: 0,
    part: 0,
    fx: voice,
  });
}
const simplify = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const page = document.body;
function getPref(key, def) {
  try {
    return JSON.parse(localStorage.getItem("surco-" + key)) ?? def;
  } catch {
    return def;
  }
}
function putPref(key, value) {
  try {
    localStorage.setItem("surco-" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
