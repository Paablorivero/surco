// Sample a fixed number of frames per column, regardless of song duration.
function sessionPeaks(items) {
  const audible = items.filter((t) => !t.mute && t.vol > 0 && t.audio);
  const end = Math.max(0, ...audible.map((t) => t.offset + t.audio.duration));
  if (!end) return [];
  const peaks = Array(48).fill(0);
  for (const t of audible) {
    const samples = t.audio.getChannelData(0);
    for (let i = 0; i < peaks.length; i++) {
      const frame = (k) => Math.floor(((k * end) / peaks.length - t.offset) * t.audio.sampleRate);
      const from = Math.max(0, frame(i)),
        to = Math.min(samples.length, frame(i + 1));
      let peak = 0;
      for (let j = from; j < to; j += Math.max(1, Math.ceil((to - from) / 40)))
        peak = Math.max(peak, Math.abs(samples[j]));
      peaks[i] += peak * t.vol;
    }
  }
  const max = Math.max(1, ...peaks);
  return peaks.map((x) => Math.round((x * 100) / max));
}
function drawPreview(cell, values) {
  const bars = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  bars.setAttribute("viewBox", "0 0 96 32");
  bars.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(bars.namespaceURI, "path");
  path.setAttribute(
    "d",
    values
      .slice(0, 48)
      .map((v, i) => {
        const h = Math.max(0.5, Math.min(15, Number(v) * 0.15 || 0));
        return "M" + (2 * i + 1) + " " + (16 - h) + "v" + 2 * h;
      })
      .join(" "),
  );
  bars.append(path);
  cell.replaceChildren(bars);
}
// Older sessions have no summary. Read a short excerpt only when visible.
const previewObserver = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries)
    if (isIntersecting) {
      previewObserver.unobserve(target);
      loadRecord("audio", target.dataset.source + "/0")
        .then(async (blob) => {
          if (!blob || !target.isConnected) return;
          const samples = new Float32Array(await blob.slice(0, 262144).arrayBuffer());
          drawPreview(
            target,
            sessionPeaks([
              {
                audio: { getChannelData: () => samples, sampleRate: 1, duration: samples.length },
                offset: 0,
                vol: 100,
              },
            ]),
          );
        })
        .catch(() => {});
    }
});
function drawRecords(list, visible) {
  previewObserver.disconnect();
  $("recordTable").hidden = !visible.length;
  const serial = records.reduce((n, r) => Math.max(n, Number(r.number) || 0), 0);
  $("edition").textContent = "SURCO · " + serialLabel(serial) + (category ? " / CREA" : " / MIX");
  const last = getPref(category ? "lastCreation" : "lastMix", null);
  const date = new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "2-digit" });
  for (const r of visible) {
    const row = list.insertRow(),
      count = r.tracks.length;
    row.className = "sessionRow";
    row.dataset.cover = String((r.number || 0) % 6);
    row.classList.toggle("isEmpty", !count);
    if (!r.deletedAt && last === r.id && count) row.dataset.current = "";
    row.innerHTML =
      '<td class="issue"></td><td><button class="openRecord"><i class="sleeve" aria-hidden="true"></i><span></span></button></td><td class="waveCell"></td><td class="kind"><span></span></td><td class="tempo"></td><td class="trackCount"></td><td class="stamp"></td><td class="recordAction"><button class="fileRecord">' +
      icon("folder-cog") +
      "</button></td>";
    const [issue, name, wave, mode, bpm, total, stamp, action] = row.cells;
    issue.textContent = r.number ? serialLabel(r.number) : "—";
    name.querySelector("span").textContent = r.title;
    const open = name.firstChild;
    open.title = [r.title, r.genre, r.folder].filter(Boolean).join(" · ");
    open.onclick = () => (r.deletedAt ? recordOptions(r) : restore(r));
    if (row.hasAttribute("data-current")) {
      const badge = document.createElement("small");
      badge.textContent = "Última abierta";
      badge.className = "lastOpened";
      name.querySelector("span").append(badge);
    }
    if (row.hasAttribute("data-current"))
      open.setAttribute("aria-label", r.title + " · Última sesión abierta");
    if (count && Array.isArray(r.peaks)) drawPreview(wave, r.peaks);
    else if (count) {
      const source = r.tracks.find((t) => !t.mute && t.original?.id);
      if (source) {
        wave.dataset.source = source.original.id;
        previewObserver.observe(wave);
      }
    }
    mode.firstChild.textContent = category ? "Creación" : r.simpleMix ? "Simple" : "Studio";
    bpm.textContent = r.bpm || "—";
    total.textContent = count || "Vacía";
    if (count) total.dataset.unit = count === 1 ? " pista" : " pistas";
    const stampTime = r.deletedAt || r.time;
    stamp.textContent = Number.isFinite(stampTime) ? date.format(stampTime) : "—";
    action.firstChild.setAttribute(
      "aria-label",
      (r.deletedAt ? "Recuperar " : "Organizar ") + r.title,
    );
    action.firstChild.title = (r.deletedAt ? "Recuperar " : "Organizar ") + r.title;
    action.firstChild.onclick = () => recordOptions(r);
    row.onclick = (e) => {
      if (!e.target.closest("button")) open.click();
    };
  }
}
