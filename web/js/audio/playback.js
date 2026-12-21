function graph(c, p) {
  let master = c.createGain(),
    lim = c.createDynamicsCompressor();
  master.gain.value = $("master").value / 100;
  lim.threshold.value = -6;
  lim.ratio.value = 12;
  lim.knee.value = 5;
  master.connect(lim).connect(c.destination);
  let list = [];
  for (let t of tracks) {
    let s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = t.audio;
    g.gain.value = t.mute ? 0 : t.vol / 100;
    if (t.fx) {
      let hp = c.createBiquadFilter(),
        comp = c.createDynamicsCompressor();
      hp.type = "highpass";
      hp.frequency.value = 95;
      comp.threshold.value = -20;
      comp.ratio.value = 3;
      s.connect(hp).connect(comp).connect(g);
    } else s.connect(g);
    g.connect(master);
    if (p - t.offset < t.audio.duration)
      s.start(c.currentTime + Math.max(0, t.offset - p), Math.max(0, p - t.offset));
    list.push({ s, g });
  }
  return [list, master];
}
function stop() {
  if (start !== null) {
    pos = clamp(ctx.currentTime - start, 0, duration());
    nodes.forEach((n) => {
      try {
        n.s.stop();
      } catch {}
    });
    nodes = [];
    start = null;
  }
  playIcon();
}
function play() {
  if (!tracks.length) return msg("Importa una pista para empezar.");
  ctx.resume();
  if (pos >= duration()) pos = 0;
  start = ctx.currentTime - pos;
  [nodes, bus] = graph(ctx, pos);
  playIcon();
}
function playIcon() {
  $("play").innerHTML = icon(start === null ? "play" : "pause");
  icons();
}
function seek(x) {
  let run = start !== null;
  stop();
  pos = x;
  if (run) play();
}
$("play").onclick = () => (start === null ? play() : stop());
$("home").onclick = () => seek(0);
$("loop").onclick = () => $("loop").classList.toggle("on", (loop = !loop));
$("master").oninput = (e) => {
  if (bus) bus.gain.value = e.target.value / 100;
};
let lastTime = "";
function tick() {
  if (start !== null) {
    pos = ctx.currentTime - start;
    if (pos >= duration()) {
      stop();
      pos = 0;
      if (loop) play();
    }
  }
  const current = fmt(pos) + " <span>/ " + fmt(duration()) + "</span>";
  if (current !== lastTime) {
    lastTime = current;
    $("time").innerHTML = current;
  }
  let r = document.querySelector(".ruler");
  if (r) $("cursor").style.left = r.offsetLeft + (r.offsetWidth * pos) / duration() + "px";
  requestAnimationFrame(tick);
}
