const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm"),
  fs = require("node:fs"),
  path = require("node:path");
const js = (name) => fs.readFileSync(path.resolve(__dirname, "../web/js/" + name + ".js"), "utf8");
const store = new Map([["old/0", new Blob([new Float32Array([0.25, -0.5])])]]);
const { exportProject, unpackProject } = vm.runInNewContext(
  js("audio/transitions") + "\n" + js("sessions/portable") + "\n;({exportProject,unpackProject})",
  {
    Blob,
    TextEncoder,
    localServices: false,
    R: 44100,
    parts: ["Todo"],
    $: () => ({}),
    uid: () => "new",
    sessionNumber: (v, min, max, fallback) =>
      Number.isFinite(v) ? Math.max(min, Math.min(v, max)) : fallback,
    database: Promise.resolve({ transaction: () => ({ objectStore: () => store }) }),
    readRequest: async (value) => value,
  },
);
const original = { id: "old", length: 2, channels: 1 };
const session = {
  title: "Prueba",
  createdMode: false,
  simpleMix: true,
  historyLines: ["Nota"],
  tracks: [
    { original, name: "Uno", vol: 31, join: "soft", seconds: 3 },
    { original, name: "Dos", mute: true, offset: 2 },
  ],
};
test("Proyecto editable conserva ajustes, audio compartido y pistas con claves nuevas", async () => {
  const file = await exportProject(session);
  const { record, assets } = await unpackProject(file);
  assert.equal(record.simpleMix, true);
  assert.equal(record.historyLines[0], "Nota");
  assert.equal(record.tracks[0].vol, 31);
  assert.equal(record.tracks[0].join, "soft");
  assert.equal(record.tracks[1].offset, 2);
  assert.equal(record.tracks[1].mute, true);
  assert.equal(record.tracks[1].original.id, record.tracks[0].original.id);
  assert.notEqual(record.tracks[0].original.id, "old");
  assert.equal(assets.size, 1);
  assert.deepEqual(
    [...new Float32Array(await assets.get(record.keys[0]).arrayBuffer())],
    [0.25, -0.5],
  );
});
test("Rechaza archivos truncados, con datos sobrantes o sin firma", async () => {
  const file = await exportProject(session);
  for (const input of [file.slice(0, -1), new Blob([file, "?"]), new Blob(["inválido"])])
    await assert.rejects(unpackProject(input));
});
test("No exporta copias si falta el audio o hay descriptores contradictorios", async () => {
  for (const descriptor of [
    { ...original, id: "missing" },
    { ...original, length: 3 },
  ]) {
    await assert.rejects(
      exportProject({ ...session, tracks: [...session.tracks, { original: descriptor }] }),
    );
  }
});
