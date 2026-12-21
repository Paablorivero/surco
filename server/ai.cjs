const ace = "http://127.0.0.1:8001";
module.exports = async function handleAI(req, res, u) {
  if (
    !process.argv.includes("--ia") ||
    req.method !== "POST" ||
    req.headers["x-surco"] !== "1" ||
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.host !== "127.0.0.1:4267"
  )
    return res.writeHead(403).end();
  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  const route = u.pathname.slice(3);
  if (!["/release_task", "/query_result", "/v1/audio", "/plan"].includes(route))
    return res.writeHead(404).end();
  const audio = route === "/v1/audio";
  const r = await fetch(
    route === "/plan"
      ? "http://127.0.0.1:11434/api/generate"
      : ace + route + (audio ? u.search : ""),
    audio
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": req.headers["content-type"] },
          body: Buffer.concat(parts),
        },
  );
  return res.writeHead(r.status).end(Buffer.from(await r.arrayBuffer()));
};
