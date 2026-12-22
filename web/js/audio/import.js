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
  demo = false;
  pos = 0;
}
function importFiles(files, v) {
  if (simpleMix && v) applyMixView(false);
  return run(async () => {
    stop();
    for (let f of files) {
      msg("Leyendo " + f.name);
      let a = await ctx.decodeAudioData(await f.arrayBuffer());
      if (demo && !v) {
        let voices = tracks.filter((t) => t.voice && !t.stem);
        reset();
        tracks = voices;
      }
      track(f.name, a, v);
      msg(
        v
          ? "Voz con filtro y compresor · Ajusta el tono en los tres puntos."
          : "Audio importado · " + tracks.length + " pistas",
      );
    }
  });
}
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (!document.body.classList.contains("editing") || document.body.classList.contains("landing"))
    return;
  importFiles([...e.dataTransfer.files], false);
};
