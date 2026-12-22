// Only explicit public HTTPS audio links, without cookies, redirects or a server proxy.
self.onmessage = async ({ data }) => {
  try {
    const u = new URL(data);
    if (
      u.protocol !== "https:" ||
      u.port ||
      u.username ||
      u.password ||
      !u.hostname.includes(".") ||
      /^[\d.]+$|\.(local|localhost|internal)$/i.test(u.hostname) ||
      !/\.(mp3|wav|ogg|opus|flac|m4a|aac|aiff?|webm)$/i.test(u.pathname)
    )
      throw Error();
    const res = await fetch(u, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
    if (!res.ok) throw Error();
    const reader = res.body.getReader(),
      chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 80 * 1024 * 1024) {
        await reader.cancel();
        self.postMessage({ error: "El audio supera 80 MB." });
        return;
      }
      chunks.push(value);
    }
    self.postMessage({ blob: new Blob(chunks) });
  } catch {
    self.postMessage({
      error:
        "El servidor no permite leer este enlace. Usa un archivo HTTPS directo con acceso público y CORS.",
    });
  }
};
