const nativeIOS = window.Capacitor?.getPlatform?.() === "ios";
const appleTouch =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

if (nativeIOS || navigator.standalone) {
  document.body.classList.add("installed");
  if (!location.hash) location.replace("#estudio");
}

// El panel de compartir de Safari necesita un gesto nuevo tras codificar el audio.
async function offerIOSExport(blob, name) {
  if (!nativeIOS && !appleTouch) return false;
  const file = new File([blob], name, { type: blob.type });
  if (!nativeIOS && !navigator.canShare?.({ files: [file] })) return false;
  modal(
    name.endsWith(".surco") ? "Proyecto listo" : "Mezcla lista",
    '<p id="fileName"></p><button class="orange full" id="shareAudio">Guardar o compartir</button>',
  );
  $("fileName").textContent = name;
  const button = $("shareAudio");
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (nativeIOS) await shareNativeAudio(file);
      else await navigator.share({ files: [file] });
      $("modal").close();
    } catch (error) {
      if (error.name !== "AbortError")
        $("fileName").textContent = "No se pudo compartir el archivo. Vuelve a intentarlo.";
    } finally {
      button.disabled = false;
    }
  };
  msg("Mezcla preparada · " + name);
  return true;
}

async function shareNativeAudio(file) {
  const { Filesystem, Share } = window.Capacitor.Plugins;
  const target = { directory: "CACHE", path: "surco-" + Date.now() + "/" + file.name };
  const chunkSize = 768 * 1024;
  try {
    let uri;
    for (let i = 0; i < file.size; i += chunkSize) {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file.slice(i, i + chunkSize));
      });
      if (!i) ({ uri } = await Filesystem.writeFile({ ...target, data, recursive: true }));
      else await Filesystem.appendFile({ ...target, data });
    }
    await Share.share({ files: [uri], title: file.name });
  } finally {
    await Filesystem.rmdir({
      directory: target.directory,
      path: target.path.split("/")[0],
      recursive: true,
    }).catch(() => {});
  }
}
