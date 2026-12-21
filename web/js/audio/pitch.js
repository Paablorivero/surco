function keyOf(a) {
  let scores = Array(12).fill(0),
    d = a.getChannelData(0);
  for (let k = 0; k < 36; k++) {
    let c = 2 * Math.cos((2 * Math.PI * 55 * 2 ** (k / 12)) / R);
    for (let j = 0; j < 12; j++) {
      let x = 0,
        y = 0,
        i = Math.floor((j * d.length) / 12);
      for (let l = 0; l < 8192 && i < d.length; l++, i++) {
        let z = d[i] + c * x - y;
        y = x;
        x = z;
      }
      scores[k % 12] += Math.sqrt(Math.abs(x * x + y * y - c * x * y));
    }
  }
  return scores.indexOf(Math.max(...scores));
}
function shifted(a, n) {
  if (!n) return a;
  let b = ctx.createBuffer(a.numberOfChannels, a.length, R),
    ratio = 2 ** (n / 12);
  for (let c = 0; c < a.numberOfChannels; c++) {
    let d = a.getChannelData(c),
      o = b.getChannelData(c);
    for (let i = 0; i < o.length; i += 1024)
      for (let j = 0; j < 2048 && i + j < o.length; j++) {
        let p = i + j * ratio,
          k = Math.floor(p);
        if (k + 1 < d.length)
          o[i + j] +=
            (d[k] + (d[k + 1] - d[k]) * (p - k)) * (0.5 - 0.5 * Math.cos((Math.PI * j) / 1024));
      }
  }
  return b;
}
