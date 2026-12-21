async function request(path, data) {
  let form = data instanceof FormData,
    r = await fetch("/ai/" + path, {
      method: "POST",
      headers: { "X-Surco": "1", ...(form ? {} : { "Content-Type": "application/json" }) },
      body: form ? data : JSON.stringify(data),
    });
  if (!r.ok) throw Error("Motor no disponible. Revisa la guía y el servidor local de IA.");
  return r;
}
async function generate(text) {
  let ref = !demo && tracks.find((t) => !t.mute && !t.voice),
    data = new FormData();
  for (let [k, v] of Object.entries({
    prompt: text,
    instrumental: true,
    audio_duration: 30,
    thinking: false,
    audio_format: "wav",
  }))
    data.append(k, v);
  if (ref) data.append("reference_audio", wav(ref.audio), "ref.wav");
  let job = (await (await request("release_task", data)).json()).data?.task_id;
  if (!job) throw Error("ACE-Step no aceptó la solicitud.");
  for (let i = 0; i < 300; i++) {
    await new Promise((ok) => setTimeout(ok, 3000));
    let item = (await (await request("query_result", { task_id_list: [job] })).json()).data?.[0];
    if (item?.status === 2) break;
    if (item?.status === 1) {
      let file = JSON.parse(item.result)[0].file,
        url = new URL(file, location.href);
      let r = await request("v1/audio" + (url.search || "?path=" + encodeURIComponent(file)), {});
      return ctx.decodeAudioData(await r.arrayBuffer());
    }
  }
  throw Error("ACE-Step no devolvió audio.");
}
