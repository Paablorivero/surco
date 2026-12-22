function compose(text, ref) {
  const bpm = clamp(
      +(
        text.match(/(\d+)\s*bpm/i)?.[1] ||
        (/house|techno/.test(text) ? 124 : /lofi|lo-fi/.test(text) ? 78 : 96)
      ),
      55,
      180,
    ),
    beat = 60 / bpm,
    N = Math.round(R * beat * 32);
  if (!projectInfo.bpm || !tracks.some((t) => !t.voice)) projectInfo.bpm = String(bpm);
  let seed = Array.from(text).reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 9),
    rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const buffers = Array.from({ length: 3 }, () => ctx.createBuffer(1, N, R)),
    [drums, chords, bass] = buffers.map((b) => b.getChannelData(0)),
    S = Math.sin,
    T = Math.PI * 2;
  const note = (a, time, len, f, type, v) => {
    let k = Math.round(time * beat * R);
    for (let i = 0; i < len * R && k + i < N; i++) {
      let t = i / R,
        x = T * f * t;
      a[k + i] +=
        v *
        Math.min(1, (len - t) * 60, t * 500) *
        (type === 0
          ? S(x + 24 * (1 - Math.exp(-36 * t))) * Math.exp(-10 * t)
          : type === 1
            ? (rand() - 0.5) * Math.exp(-30 * t)
            : type === 2
              ? (S(x) + 0.23 * S(2 * x)) * Math.exp(-2 * t)
              : (S(x + 0.6 * S(x * 2)) + 0.28 * S(x * 1.003)) * Math.exp(-3 * t));
    }
  };
  let root = ref ? keyOf(ref) : Math.floor(rand() * 7),
    house = /house|techno/.test(text);
  for (let j = 0; j < 32; j++) {
    if (house || [0, 2].includes(j % 4)) note(drums, j, 0.38, 48, 0, 0.8);
    if (j % 2) note(drums, j, 0.2, 0, 1, 0.77);
    for (let h of [0.0, 0.5, 0.75]) note(drums, j + h, 0.07, 0, 1, h === 0.5 ? 0.28 : 0.12);
    let c = Math.floor(j / 4) % 4,
      f = 55 * 2 ** ((root + [0, -4, 3, -2][c]) / 12);
    if (j % 4 !== 3) note(bass, j + (house ? 0.5 : 0), beat * 0.84, f, 2, 0.42);
    if (j % 4 === 3) note(bass, j + 0.5, beat * 0.48, f * 1.5, 2, 0.35);
    let notes = [0, c === 0 ? 3 : 4, 7, 10];
    if (j % 2 === 0)
      for (let n of notes) note(chords, j, beat * 1.99, 4 * f * 2 ** (n / 12), 3, 0.095);
    if (rand() > 0.26)
      note(chords, j + 0.5, 0.5, 8 * f * 2 ** (notes[Math.floor(rand() * 4)] / 12), 3, 0.15);
  }
  ["Ritmo", "Teclas", "Bajo"].forEach((n, i) => {
    if (!((i === 2 && /sin bajo/.test(text)) || (!i && /sin bateria/.test(text))))
      track(n + " · " + bpm, buffers[i]);
  });
}
