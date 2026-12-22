let vocal = false;
function choose(v) {
  if (busy) return;
  vocal = v;
  $("files").click();
}
$("add").onclick = () => choose(false);
$("voice").onclick = () => choose(true);
$("files").onchange = (e) => {
  let files = [...e.target.files];
  e.target.value = "";
  importFiles(files, vocal);
};
function reset() {
  stop();
  tracks = [];
  if (demo) projectInfo.bpm = "";
  demo = false;
  pos = 0;
}
async function readImport(file) {
  const audio = await ctx.decodeAudioData(await file.arrayBuffer());
  if (!audio.length) throw Error();
  return audio;
}
function importFiles(files, v, first = null, skipped = 0) {
  return run(async () => {
    stop();
    let added = 0,
      copy = "";
    for (let f of files) {
      msg("Leyendo " + f.name);
      let a;
      try {
        a = first || (await readImport(f));
      } catch {
        skipped++;
        continue;
      }
      first = null;
      if (simpleMix && v) applyMixView(false);
      if (demo && !v) {
        let voices = tracks.filter((t) => t.voice && !t.stem);
        reset();
        tracks = voices;
      }
      track(f.name, a, v);
      added++;
      copy = await archiveAudio(f, f.name, v ? "Voces" : "Archivos");
    }
    msg(
      [added + " importados", skipped ? skipped + " archivos no válidos" : "", copy]
        .filter(Boolean)
        .join(" · "),
    );
  });
}
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (!document.body.classList.contains("editing") || document.body.classList.contains("landing"))
    return;
  importFiles([...e.dataTransfer.files], false);
};
