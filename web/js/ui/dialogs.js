async function run(fn) {
  if (busy || saving) return;
  busy = true;
  $("studio").inert = document.querySelector(".assistant").inert = true;
  try {
    await fn();
  } catch (e) {
    console.error(e);
    msg(e.message);
  } finally {
    busy = false;
    $("studio").inert = document.querySelector(".assistant").inert = false;
    render();
  }
}
function modal(title, html) {
  $("subject").textContent = title;
  $("body").innerHTML = html;
  $("modal").showModal();
}
$("help").onclick = () =>
  modal(
    "Guía de Surco",
    '<div class="guide"><p><strong>Mezcla simple</strong>Ordena las canciones con las flechas. Pulsa Escuchar cambio para probar la unión o toca el nombre del cambio para editarlo. En Pistas puedes aislar la voz o los instrumentos.</p><p><strong>Sesiones</strong>Al importar canciones se sustituye la demo. Añadir voz conserva la base. Los cambios se guardan automáticamente cada pocos segundos. Pulsa Guardar para hacerlo al instante. Recupera la sesión desde Mezcla o Creación.</p><p><strong>Pistas</strong>En Todo elige una parte para ejecutar Demucs. Otros agrupa melodías y acompañamiento. Puede tardar varios minutos. Usa los tres puntos para ajustar el inicio y el tono.</p><p><strong>Asistente</strong>Las reglas entienden órdenes como «sube pista 2» o «una tras otra». El secuenciador usa BPM, patrones y el tono de la primera pista activa.</p><p><strong>Motores</strong>' +
      (localServices
        ? "La IA opcional requiere Ollama o ACE-Step en el ordenador."
        : "Demucs descarga 181 MB al primer uso. Los motores externos y las descargas de YouTube requieren la versión local.") +
      "</p></div>",
  );
