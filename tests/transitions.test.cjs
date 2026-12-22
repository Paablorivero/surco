const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const path = require("node:path");
const fs = require("node:fs");
const code = fs.readFileSync(path.resolve(__dirname, "../web/js/audio/transitions.js"), "utf8");
const { songs, linkSongs, fadeLevel } = vm.runInNewContext(
  code + "\n;({songs,linkSongs,fadeLevel})",
);
const song = (duration, join = "auto", seconds = 6) => ({ audio: { duration }, join, seconds });

test("Al cambiar el orden se recalculan los tiempos y no se solapan tres canciones", () => {
  const a = song(180, "soft", 12),
    b = song(15, "filter", 9),
    c = song(240);
  linkSongs(songs([a, b, c]));
  assert.equal(b.offset, 168);
  assert.equal(c.offset, 180);
  assert.equal(c.enter.seconds, 3);
  linkSongs(songs([c, b, a]));
  assert.equal(c.offset, 0);
  assert.equal(c.enter, null);
  assert.equal(b.offset, 237);
  assert.equal(a.offset, 243);
  assert.equal(a.exit, null);
});
test("Las pistas de una canción comparten posición y transición", () => {
  const tracks = [
    song(10),
    ...Array.from({ length: 5 }, () => ({ ...song(20, "cut"), songId: "same" })),
    song(40),
  ];
  const groups = songs(tracks);
  assert.equal(groups.length, 3);
  linkSongs(groups);
  for (const part of groups[1]) {
    assert.equal(part.offset, 8);
    assert.equal(part.enter.seconds, 2);
    assert.equal(part.exit.seconds, 0);
  }
  assert.equal(tracks.at(-1).offset, 28);
});
test("Cruces manuales, curva lineal y potencia constante", () => {
  const a = song(100, "layer", 30),
    b = song(80);
  linkSongs(songs([a, b]));
  assert.equal(b.offset, 70);
  assert.equal(fadeLevel("soft", 0.5), 0.5);
  for (let i = 0; i <= 10; i++)
    assert.ok(
      Math.abs(fadeLevel("auto", i / 10) ** 2 + fadeLevel("auto", 1 - i / 10) ** 2 - 1) < 1e-10,
    );
});
