function graph(c, p) {
  let master = c.createGain(),
    lim = c.createDynamicsCompressor();
  master.gain.value = $("master").value / 100;
  lim.threshold.value = -6;
  lim.ratio.value = 12;
  lim.knee.value = 5;
  master.connect(lim).connect(c.destination);
  let list = [];
  const now = c.currentTime;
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
    transitionBus(c, g, t, p, now).connect(master);
    if (p - t.offset < t.audio.duration)
      s.start(now + Math.max(0, t.offset - p), Math.max(0, p - t.offset));
    list.push({ s, g });
  }
  return [list, master];
}
function stop() {
  previewEnd = null;
  document.querySelectorAll(".hear[data-listening]").forEach((b) => {
    delete b.dataset.listening;
    b.lastChild.textContent = "Escuchar cambio";
  });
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
  if (previewEnd !== null) {
    for (const node of nodes) {
      try {
        node.s.stop(start + previewEnd);
      } catch {}
    }
  }
  if (previewEnd !== null)
    document
      .querySelectorAll(".hear[data-listening]")
      .forEach((b) => (b.lastChild.textContent = "Detener"));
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
    if (previewEnd !== null && pos >= previewEnd) stop();
    else if (pos >= duration()) {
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
  simpleTimeline();
  requestAnimationFrame(tick);
}
