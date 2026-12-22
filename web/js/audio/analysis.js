function stats(a) {
  let d = a.getChannelData(0),
    sum = 0,
    peak = 0;
  for (let i = 0; i < d.length; i += 4) {
    sum += d[i] * d[i];
    peak = Math.max(peak, Math.abs(d[i]));
  }
  return { rms: Math.sqrt((sum * 4) / d.length), peak };
}
$("tips").onclick = () =>
  run(async () => {
    if (!tracks.length) return msg("Añade audio primero.");
    let a = await renderAudio(),
      { rms, peak } = stats(a),
      db = (v) => (20 * Math.log10(v || 0.000001)).toFixed(1);
    modal(
      "Análisis de la mezcla",
      '<p>Canal izquierdo</p><dl class="levels"><div><dt>Pico estimado</dt><dd>' +
        db(peak) +
        " dBFS</dd></div><div><dt>Nivel RMS</dt><dd>" +
        db(rms) +
        " dBFS</dd></div></dl><p>" +
        (peak > 0.94
          ? "Baja el volumen general para dejar margen."
          : rms < 0.06
            ? "Se oye bajo. Revisa los silencios y sube el nivel gradualmente."
            : "Hay margen en el pico. Compara los niveles con auriculares.") +
        "</p>" +
        (tracks.filter((t) => !t.mute).length > 3
          ? "Silencia las pistas una a una para detectar sonidos que se tapan."
          : ""),
    );
  });
