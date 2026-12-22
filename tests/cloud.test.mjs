import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../cloud/worker.mjs";
const db = new DatabaseSync(":memory:");
const migrations = new URL("../drizzle/", import.meta.url);
for (const file of readdirSync(migrations).sort())
  db.exec(readFileSync(new URL(file, migrations), "utf8"));
const objects = new Map();
const env = {
  SURCO_ADMIN_EMAIL: "owner@example.org",
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
            run: () => ({ meta: stmt.run(...args) }),
          };
        },
      };
    },
    batch(queries) {
      db.exec("BEGIN");
      try {
        const results = queries.map((q) => q.run());
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  },
  BUCKET: {
    put(key, blob) {
      if (objects.has(key)) return null;
      objects.set(key, blob);
      return {};
    },
    get(key) {
      return { body: objects.get(key) };
    },
    delete(keys) {
      for (const k of [keys].flat()) objects.delete(k);
    },
  },
};
async function call(
  who,
  path,
  body,
  status = 200,
  method = body ? "POST" : "GET",
  origin = "https://test.example",
) {
  const headers = { "X-Surco": "1", Origin: origin };
  if (who)
    Object.assign(headers, {
      "oai-authenticated-user-id": who,
      "oai-authenticated-user-email": who + "@example.org",
    });
  const data = body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined;
  if (data) headers["Content-Length"] = String(data.length);
  const response = await worker.fetch(
    new Request("https://test.example/cloud/" + path, { method, headers, body: data }),
    env,
  );
  const result = response.headers.get("content-type").includes("json")
    ? await response.json()
    : await response.arrayBuffer();
  assert.equal(response.status, status, who + " " + path + " " + JSON.stringify(result));
  return result;
}
test("Identidad verificada, plazas de fundadores y límites independientes", async () => {
  assert.equal((await call(null, "me")).signedIn, false);
  await call(null, "invite", {}, 401);
  await call("other", "invite", {}, 403);
  assert.equal((await call("owner", "me")).role, "admin");
  await call("owner", "invite", {}, 403, "POST", "https://unrelated.example");
  for (const founder of ["Jaime", "Ander"]) {
    const { token } = await call("owner", "invite", { seat: founder });
    await call("owner", "invite", { seat: founder }, 409);
    await call(founder, "accept", { token });
    await call("other", "accept", { token }, 409);
    assert.equal((await call(founder, "me")).role, "founder");
    await call(founder, "invite", { seat: "Jaime" }, 403);
    const invitation = await call(founder, "invite", {});
    const member = "user" + founder;
    await call(member, "accept", { ...invitation, name: "Test", role: "admin" });
    assert.equal((await call(member, "me")).role, "member");
    await call(member, "invite", {}, 403);
    for (let i = 0; i < 4; i++) await call(founder, "invite", {});
    await call(founder, "invite", {}, 409);
    const { invites } = await call(founder, "me");
    await call(founder, "revoke", { id: invites.find((i) => i.used).id }, 409);
    await call(founder, "revoke", { id: invites.find((i) => !i.used).id });
    await call(founder, "invite", {});
  }
  for (let i = 0; i < 7; i++) await call("owner", "invite", {});
});
test("Copias privadas, espacio reservado antes de escribir y borrado aislado", async () => {
  const who = "userAnder",
    bytes = new TextEncoder().encode("SURCO1contenido");
  await call(who, "start", { title: "T", bytes: 257 * 1024 ** 2 }, 409);
  const { id } = await call(who, "start", { title: "T", bytes: bytes.length });
  const path = "files/" + id;
  await call("owner", path + "/0", undefined, 404);
  await call(who, path + "/0", undefined, 409);
  await call(who, path + "/0", bytes, 200, "PUT");
  assert.deepEqual(new Uint8Array(await call(who, path + "/0")), bytes);
  await call("userJaime", path, undefined, 404, "DELETE");
  await call(who, path, undefined, 200, "DELETE");
  assert.equal(objects.size, 0);
});
