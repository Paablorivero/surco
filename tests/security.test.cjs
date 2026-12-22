const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const fs = require("node:fs");
const path = require("node:path");
const handle = require("../server/ai.cjs");

const origin = "http://127.0.0.1:4267";
async function request(route, headers = {}, chunks = [Buffer.from("{}")]) {
  const req = Readable.from(chunks);
  req.method = "POST";
  req.headers = {
    host: "127.0.0.1:4267",
    origin,
    "x-surco": "1",
    "content-type": "application/json",
    ...headers,
  };
  req.socket = { remoteAddress: "127.0.0.1", localPort: 4267 };
  const res = {
    writeHead(status) {
      this.status = status;
      return this;
    },
    end() {
      return this.status;
    },
  };
  return handle(req, res, new URL("/ai/" + route, origin));
}

test("Proxy de IA con servicios simulados", async (t) => {
  const before = process.argv,
    root = process.env.SURCO_ACE_OUTPUT_DIR;
  process.argv = [...before, "--ia"];
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "surco-test-"));
  const file = path.join(dir, "tema.wav");
  fs.writeFileSync(file, "test");
  t.after(() => {
    process.argv = before;
    if (root === undefined) delete process.env.SURCO_ACE_OUTPUT_DIR;
    else process.env.SURCO_ACE_OUTPUT_DIR = root;
    fs.unlinkSync(file);
    fs.rmdirSync(dir);
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return new Response("ok");
  });
  delete process.env.SURCO_ACE_OUTPUT_DIR;
  assert.equal(await request("v1/audio?path=tema.wav"), 403);
  process.env.SURCO_ACE_OUTPUT_DIR = dir;
  assert.equal(await request("plan", { origin: undefined }), 403);
  assert.equal(await request("plan", { origin: "https://example.org" }), 403);
  assert.equal(await request("plan", { "content-length": "65537" }), 413);
  assert.equal(await request("plan", {}, [Buffer.alloc(65536), Buffer.alloc(1)]), 413);
  assert.equal(
    await request("release_task", {
      "content-type": "multipart/form-data; boundary=example",
      "content-length": String(81 * 1024 * 1024),
    }),
    413,
  );
  assert.equal(await request("v1/audio?path=tema.wav&extra=1"), 403);
  assert.equal(await request("v1/audio?path=tema.wav&path=otro.wav"), 403);
  assert.equal(
    await request("v1/audio?path=" + encodeURIComponent(path.join(path.dirname(dir), "otro.wav"))),
    403,
  );
  assert.equal(calls.length, 0);
  assert.equal(await request("v1/audio?path=tema.wav"), 200);
  assert.equal(calls[0].url.searchParams.get("path"), await fs.promises.realpath(file));
  assert.equal(calls[0].options.redirect, "error");
  assert.equal(await request("plan"), 200);
  process.argv.push("--red");
  assert.equal(await request("plan"), 403);
});
test("Release iOS no hereda la configuración Debug", () => {
  const project = fs.readFileSync(
    path.resolve(__dirname, "../mobile/ios/App/App.xcodeproj/project.pbxproj"),
    "utf8",
  );
  const configs = project.match(/\/\* Release \*\/ = \{[^]*?name = Release;/g);
  assert.equal(configs.length, 2);
  assert.doesNotMatch(configs.join(""), /debug\.xcconfig|CAPACITOR_DEBUG = true/);
  assert.match(configs.join(""), /CAPACITOR_DEBUG = false/);
});
