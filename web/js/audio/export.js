async function renderAudio() {
  let c = new OfflineAudioContext(2, Math.ceil(duration() * R), R);
  graph(c, 0);
  return c.startRendering();
}
const pcm = (x) => Math.round(clamp(x, -1, 1) * 32767);
function wav(a) {
  let b = new ArrayBuffer(44 + a.length * 4),
    d = new DataView(b),
    str = (p, s) => [...s].forEach((x, i) => d.setUint8(p + i, x.charCodeAt(0))),
    u = (i, v) => d.setUint32(i, v, true);
  str(0, "RIFF");
  u(4, b.byteLength - 8);
  str(8, "WAVEfmt ");
  u(16, 16);
  u(20, 131073);
  u(24, R);
  u(28, R * 4);
  u(32, 1048580);
  str(36, "data");
  u(40, b.byteLength - 44);
  for (let j = 0; j < 2; j++) {
    let v = a.getChannelData(Math.min(j, a.numberOfChannels - 1));
    for (let i = 0; i < v.length; i++) d.setInt16(44 + 4 * i + 2 * j, pcm(v[i]), true);
  }
  return new Blob([b], { type: "audio/wav" });
}
async function mp3(a, progress = msg) {
  let e = new lamejs.Mp3Encoder(2, R, 192),
    chunks = [];
  for (let i = 0; i < a.length; i += 1152) {
    let block = (j) =>
      Int16Array.from(
        a.getChannelData(Math.min(j, a.numberOfChannels - 1)).subarray(i, i + 1152),
        pcm,
      );
    chunks.push(e.encodeBuffer(block(0), block(1)));
    if (i % 230400 === 0) {
      progress("Comprimiendo · " + Math.floor((100 * i) / a.length) + " %");
      await new Promise((ok) => setTimeout(ok, 1));
    }
  }
  chunks.push(e.flush());
  return new Blob(chunks, { type: "audio/mpeg" });
}
$("export").onclick = () => {
  if (!tracks.length || busy) return msg("Necesitas pistas disponibles.");
  modal(
    "Exportar mezcla",
    "Estéreo · 44,1 kHz · " +
      fmt(duration()) +
      '<button class="dark" id="mp3">MP3 · 192 kbps</button><button class="line" id="wav">WAV · 16 bits</button>',
  );
  for (let ext of ["mp3", "wav"])
    $(ext).onclick = () =>
      run(async () => {
        $("modal").close();
        msg("Procesando audio…");
        const a = await renderAudio();
        const blob = ext === "wav" ? wav(a) : await mp3(a);
        const name = $("title").textContent.replace(/[\\/:*?"<>|]/g, "-") + "." + ext;
        if (await offerIOSExport(blob, name)) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        msg("Archivo preparado · " + link.download);
      });
};
