// Sites authenticates the visitor and supplies trusted identity headers.
// Never expose this entry point on a server that accepts client-supplied identity.
const MiB = 1024 ** 2,
  partSize = 8 * MiB;
const limits = { admin: 2048 * MiB, founder: 1024 * MiB, member: 256 * MiB };
const seats = ["Jaime", "Ander"];
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200) => Response.json(data, { status, headers });
function requireValue(value, message, status = 400) {
  if (!value) throw json({ error: message }, status);
}
async function digest(token) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
async function body(request, max) {
  const size = Number(request.headers.get("content-length"));
  requireValue(size > 0 && size <= max, "Tamaño no válido.", 413);
  const data = await request.arrayBuffer();
  requireValue(data.byteLength === size, "Archivo incompleto.");
  return data;
}
async function api(request, env, url) {
  const id = request.headers.get("oai-authenticated-user-id");
  const email = request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
  const path = url.pathname.slice(7),
    method = request.method;
  const profile = path === "me" && method === "GET";
  if (!id || !email)
    return profile ? json({ signedIn: false }) : json({ error: "Inicia sesión." }, 401);
  const query = (sql, ...args) => env.DB.prepare(sql).bind(...args);
  const now = Date.now();
  if (!profile) {
    requireValue(request.headers.get("X-Surco") === "1", "Solicitud no válida.", 403);
    if (method !== "GET")
      requireValue(request.headers.get("Origin") === url.origin, "Origen no válido.", 403);
  }
  const adminEmail = env.SURCO_ADMIN_EMAIL?.trim().toLowerCase();
  const isAdmin = email === adminEmail;
  let user = await query("SELECT * FROM accounts WHERE id=?", id).first();
  if (isAdmin && !user) {
    await query(
      "INSERT OR IGNORE INTO accounts(id,email,name,role,seat,created) VALUES(?,?,'Pablo','admin','admin',?)",
      id,
      email,
      now,
    ).run();
    user = await query("SELECT * FROM accounts WHERE id=?", id).first();
  }
  if (user?.role === "admin")
    requireValue(isAdmin, "La identidad de administración ha cambiado.", 403);
  if (profile) {
    if (!user) return json({ signedIn: true, email });
    const invites =
      user.role === "member"
        ? []
        : (
            await query(
              "SELECT id,seat,expires,claimed IS NOT NULL AS used FROM invitations WHERE issuer=? AND (claimed IS NOT NULL OR expires>?) ORDER BY expires DESC",
              id,
              now,
            ).all()
          ).results;
    const projects = (
      await query(
        "SELECT id,title,bytes,created,received FROM backups WHERE owner=? ORDER BY created DESC",
        id,
      ).all()
    ).results;
    return json({
      signedIn: true,
      email,
      role: user.role,
      name: user.name,
      limit: limits[user.role],
      projects,
      invites,
      partSize,
    });
  }
  const data = async () => {
    try {
      return JSON.parse(new TextDecoder().decode(await body(request, 4096))) || {};
    } catch {
      throw json({ error: "Datos no válidos." }, 400);
    }
  };
  if (path === "accept" && method === "POST") {
    requireValue(!user && !isAdmin, "Esta cuenta ya pertenece a Surco.", 409);
    const { token, name } = await data();
    requireValue(typeof token === "string" && /^[a-f0-9]{64}$/.test(token), "Enlace no válido.");
    const hash = await digest(token);
    const invite = await query(
      "SELECT seat FROM invitations WHERE digest=? AND claimed IS NULL AND expires>?",
      hash,
      now,
    ).first();
    requireValue(invite, "Invitación usada, cancelada o caducada.", 409);
    const display = invite.seat || (typeof name === "string" && name.trim().slice(0, 40));
    requireValue(display, "Escribe un nombre de perfil.");
    // Both statements commit together. The client never chooses the role.
    const results = await env.DB.batch([
      query(
        "INSERT INTO accounts(id,email,name,role,seat,created) SELECT ?,?,?,CASE WHEN seat IS NULL THEN 'member' ELSE 'founder' END,seat,? FROM invitations WHERE digest=? AND claimed IS NULL AND expires>?",
        id,
        email,
        display,
        now,
        hash,
        now,
      ),
      query(
        "UPDATE invitations SET claimed=? WHERE digest=? AND claimed IS NULL AND expires>?",
        id,
        hash,
        now,
      ),
    ]);
    requireValue(results[0].meta.changes === 1, "La invitación ya no está disponible.", 409);
    return json({ ok: true });
  }
  requireValue(user, "Necesitas una invitación de Surco.", 403);
  if (path === "invite" && method === "POST") {
    requireValue(user.role !== "member", "No puedes invitar.", 403);
    const { seat = null } = await data();
    requireValue(
      seat === null || (user.role === "admin" && seats.includes(seat)),
      "Perfil no autorizado.",
      403,
    );
    const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "");
    await query(
      "DELETE FROM invitations WHERE issuer=? AND claimed IS NULL AND expires<=?",
      id,
      now,
    ).run();
    const insert = await query(
      `INSERT OR IGNORE INTO invitations(id,digest,issuer,seat,expires)
 SELECT ?,?,?,?,? WHERE ?='admin' OR (SELECT COUNT(*) FROM invitations WHERE issuer=? AND (claimed IS NOT NULL OR expires>?))<5`,
      crypto.randomUUID(),
      await digest(token),
      id,
      seat,
      now + 7 * 86400000,
      user.role,
      id,
      now,
    ).run();
    requireValue(
      insert.meta.changes === 1,
      "No quedan invitaciones o el perfil ya está reservado.",
      409,
    );
    return json({ token });
  }
  if (path === "revoke" && method === "POST") {
    const payload = await data();
    const result = await query(
      "DELETE FROM invitations WHERE id=? AND issuer=? AND claimed IS NULL",
      String(payload.id),
      id,
    ).run();
    requireValue(result.meta.changes, "No puedes cancelar esta invitación.", 409);
    return json({ ok: true });
  }
  if (path === "start" && method === "POST") {
    const { title, bytes } = await data();
    requireValue(
      typeof title === "string" && title.trim() && Number.isSafeInteger(bytes) && bytes > 10,
      "Proyecto no válido.",
    );
    const key = crypto.randomUUID();
    const result = await query(
      `INSERT INTO backups(id,owner,title,bytes,created)
 SELECT ?,?,?,?,? WHERE (SELECT COALESCE(SUM(bytes),0) FROM backups WHERE owner=?)+?<=?`,
      key,
      id,
      title.trim().slice(0, 60),
      bytes,
      now,
      id,
      bytes,
      limits[user.role],
    ).run();
    requireValue(
      result.meta.changes === 1,
      "Espacio insuficiente. Borra una copia o conserva el proyecto en tu dispositivo.",
      409,
    );
    return json({ id: key });
  }
  const match = path.match(/^files\/([a-f0-9-]{36})(?:\/(\d{1,4}))?$/);
  requireValue(match, "Ruta desconocida.", 404);
  const file = await query("SELECT * FROM backups WHERE id=? AND owner=?", match[1], id).first();
  requireValue(file, "Copia no encontrada.", 404);
  const index = Number(match[2]),
    count = Math.ceil(file.bytes / partSize);
  const key = (n) => "sessions/" + file.id + "/" + n;
  if (method === "DELETE" && match[2] === undefined) {
    await env.BUCKET.delete(Array.from({ length: count }, (_, i) => key(i)));
    await query("DELETE FROM backups WHERE id=? AND owner=?", file.id, id).run();
    return json({ ok: true });
  }
  requireValue(index >= 0 && index < count, "Parte no válida.");
  if (method === "PUT") {
    const size = Math.min(partSize, file.bytes - index * partSize);
    requireValue(file.received === index * partSize, "Subida desordenada.", 409);
    const bytes = await body(request, size);
    requireValue(bytes.byteLength === size, "Parte incompleta.");
    if (index === 0)
      requireValue(new TextDecoder().decode(bytes.slice(0, 6)) === "SURCO1", "Formato incorrecto.");
    const put = await env.BUCKET.put(key(index), bytes, { onlyIf: { etagDoesNotMatch: "*" } });
    requireValue(put, "Parte ya recibida.", 409);
    const update = await query(
      "UPDATE backups SET received=received+? WHERE id=? AND owner=? AND received=?",
      size,
      file.id,
      id,
      file.received,
    ).run();
    if (!update.meta.changes) {
      await env.BUCKET.delete(key(index));
      throw json({ error: "Subida cancelada." }, 409);
    }
    return json({ ok: true });
  }
  requireValue(method === "GET" && file.received === file.bytes, "Copia incompleta.", 409);
  const object = await env.BUCKET.get(key(index));
  requireValue(object, "No se encontró el audio.", 404);
  return new Response(object.body, {
    headers: { ...headers, "Content-Type": "application/octet-stream" },
  });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/cloud/"))
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    try {
      return await api(request, env, url);
    } catch (e) {
      if (e instanceof Response) return e;
      return json(
        { error: "No se pudo completar la operación. Actualiza tu perfil e inténtalo de nuevo." },
        503,
      );
    }
  },
};
