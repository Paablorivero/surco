// The cloud is opt-in. Local projects stay in IndexedDB until explicitly copied.
const surcoCloud = (() => {
  const enabled =
    (location.protocol === "https:" && !window.Capacitor?.isNativePlatform?.()) ||
    location.hostname === "localhost";
  const returnPath = encodeURIComponent("/?cuenta=1#estudio");
  const roles = { admin: "Administrador", founder: "Fundador", member: "Cuenta normal" };
  const mb = (bytes) =>
    (bytes / 1048576).toLocaleString("es", { maximumFractionDigits: 1 }) + " MiB";
  const inputToken = location.hash.match(/^#invitacion=([0-9a-f]{64})$/);
  const resume = new URLSearchParams(location.search).has("cuenta");
  if (inputToken) sessionStorage.setItem("surcoInvitation", inputToken[1]);
  if (inputToken || resume) history.replaceState(null, "", "/#estudio");
  const button = $("accountButton");
  button.hidden = !enabled;
  function node(tag, parent, text, cls) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }
  async function request(path, method = "GET", data) {
    const res = await fetch("/cloud/" + path, {
      method,
      headers: { "X-Surco": "1" },
      cache: "no-store",
      redirect: "error",
      body: data instanceof Blob ? data : data ? JSON.stringify(data) : undefined,
    });
    if (!res.ok)
      throw Error((await res.json().catch(() => ({}))).error || "La nube no está disponible.");
    return res.headers.get("content-type")?.includes("application/json") ? res.json() : res.blob();
  }
  function screen(title) {
    modal(
      title,
      '<section id="cloudPanel"><p id="cloudStatus" role="status">Conectando…</p><div id="cloudContent"></div></section>',
    );
    const box = $("cloudContent"),
      status = $("cloudStatus");
    const say = (text) => {
      status.textContent = text;
    };
    const action = (parent, text, fn, primary = false) => {
      const b = node("button", parent, text, primary ? "orange" : "line");
      b.onclick = async () => {
        if (box.inert) return;
        box.inert = true;
        try {
          await fn(b);
        } catch (e) {
          say(e.message);
          status.scrollIntoView({ block: "nearest" });
        } finally {
          box.inert = false;
        }
      };
      return b;
    };
    return { box, say, action };
  }
  async function account() {
    const { box, say, action } = screen("Mi cuenta");
    try {
      const me = await request("me");
      if (!box.isConnected) return;
      const token = sessionStorage.getItem("surcoInvitation");
      if (!me.signedIn) {
        say(
          token
            ? "Tienes una invitación. Inicia sesión con tu propia cuenta para aceptarla."
            : "Acceso por invitación. Puedes seguir usando Surco en este dispositivo sin cuenta.",
        );
        const login = node("a", box, "Entrar con ChatGPT", "cloudLogin");
        login.href = "/signin-with-chatgpt?return_to=" + returnPath;
        login.target = "_top";
        return;
      }
      say(me.email);
      const out = node("a", box, "Cerrar sesión", "cloudLogout");
      out.href = "/signout-with-chatgpt?return_to=" + encodeURIComponent("/#estudio");
      out.target = "_top";
      if (!me.role) {
        if (token) {
          node("h3", box, "Activar perfil");
          const name = node("input", box);
          name.placeholder = "Nombre";
          name.maxLength = 40;
          name.setAttribute("aria-label", "Nombre de perfil");
          node(
            "p",
            box,
            "Este enlace solo se puede usar una vez. Comprueba el correo antes de continuar. Los perfiles fundadores ya tienen nombre.",
          );
          action(
            box,
            "Aceptar invitación",
            async () => {
              await request("accept", "POST", { token, name: name.value });
              sessionStorage.removeItem("surcoInvitation");
              await account();
            },
            true,
          );
        } else
          node(
            "p",
            box,
            "Necesitas un enlace de invitación para crear tu perfil. Ábrelo en este navegador.",
          );
        return;
      }
      if (token) {
        sessionStorage.removeItem("surcoInvitation");
        node("p", box, "Ya tienes perfil. No se ha utilizado el enlace.");
      }
      node("h3", box, me.name + " · " + roles[me.role]);
      const used = me.projects.reduce((a, f) => a + f.bytes, 0);
      const meter = node("progress", box);
      meter.max = me.limit;
      meter.value = used;
      meter.setAttribute("aria-label", "Espacio utilizado");
      node("p", box, mb(used) + " de " + mb(me.limit) + " · Almacenamiento privado");
      node("h3", box, "Mis copias");
      node(
        "p",
        box,
        "Para subir, abre Organizar en una sesión local y pulsa Guardar en nube. Recuperar crea otra sesión en este navegador.",
      );
      for (const f of me.projects) {
        const row = node("div", box, null, "cloudRow");
        const label = node("div", row, f.title);
        node(
          "small",
          label,
          (f.received === f.bytes ? new Date(f.created).toLocaleDateString("es") : "Incompleta") +
            " · " +
            mb(f.bytes),
        );
        if (f.received === f.bytes)
          action(row, "Recuperar", async () => {
            const parts = [];
            for (let i = 0; i * me.partSize < f.bytes; i++) {
              const blob = await request("files/" + f.id + "/" + i);
              if (!box.isConnected || !$("modal").open) return;
              parts.push(blob);
              say(
                "Recuperando · " +
                  Math.min(100, Math.round(((i + 1) * me.partSize * 100) / f.bytes)) +
                  " %",
              );
            }
            $("modal").close();
            await importProject(new Blob(parts));
          });
        action(row, "Borrar", async (b) => {
          if (b.textContent === "Borrar") {
            b.textContent = "Confirmar borrado";
            return;
          }
          await request("files/" + f.id, "DELETE");
          await account();
        });
      }
      if (me.role === "member") return;
      node(
        "h3",
        box,
        "Invitaciones · " + (me.role === "admin" ? "Sin límite" : me.invites.length + " de 5"),
      );
      node(
        "p",
        box,
        "Cada enlace vale 7 días y se usa una sola vez. Compártelo en privado. Solo podrás copiarlo al crearlo.",
      );
      async function invite(seat) {
        const { token } = await request("invite", "POST", { seat });
        const link = location.origin + "/#invitacion=" + token;
        const page = screen(seat ? "Invitación · " + seat : "Invitación normal");
        page.say(
          "Envía este enlace únicamente a la persona elegida. No se ha enviado ningún mensaje.",
        );
        const field = node("input", page.box);
        field.readOnly = true;
        field.value = link;
        field.setAttribute("aria-label", "Enlace de invitación");
        page.action(
          page.box,
          "Copiar enlace",
          async (b) => {
            field.select();
            await navigator.clipboard.writeText(link);
            b.textContent = "Copiado";
          },
          true,
        );
        page.action(page.box, "Volver al perfil", account);
      }
      if (me.role === "admin")
        for (const seat of ["Jaime", "Ander"]) {
          if (!me.invites.some((i) => i.seat === seat))
            action(box, "Activar perfil de " + seat, () => invite(seat));
        }
      if (me.role === "admin" || me.invites.length < 5)
        action(box, "Invitar a una cuenta normal", () => invite(null), true);
      for (const i of me.invites) {
        const row = node("div", box, null, "cloudRow");
        const label = node("div", row, i.seat || "Cuenta normal");
        node(
          "small",
          label,
          i.used ? "Aceptada" : "Pendiente · hasta " + new Date(i.expires).toLocaleDateString("es"),
        );
        if (!i.used)
          action(row, "Cancelar", async () => {
            await request("revoke", "POST", { id: i.id });
            await account();
          });
      }
    } catch (e) {
      say(e.message);
    }
  }
  async function upload(record) {
    const { box, say, action } = screen("Guardar en nube");
    try {
      const me = await request("me");
      if (!box.isConnected) return;
      if (!me.role) {
        say("Necesitas una cuenta activa para guardar en la nube.");
        action(box, "Mi cuenta", account, true);
        return;
      }
      const file = await exportProject(record);
      const remaining = me.limit - me.projects.reduce((a, f) => a + f.bytes, 0);
      say(record.title + " · " + mb(file.size) + " · " + mb(remaining) + " disponibles");
      if (file.size > remaining) {
        node("p", box, "No hay espacio suficiente. Tu sesión local está a salvo.");
        action(box, "Gestionar copias", account);
        return;
      }
      node(
        "p",
        box,
        "Se subirá una copia privada con audio, ajustes e historial del asistente a la cuenta " +
          me.email +
          ". Los cambios posteriores quedarán en este dispositivo.",
      );
      action(
        box,
        "Subir copia",
        async () => {
          const { id } = await request("start", "POST", { bytes: file.size, title: record.title });
          try {
            for (let offset = 0; offset < file.size; offset += me.partSize) {
              if (!box.isConnected || !$("modal").open) throw Error("Subida cancelada.");
              say("Subiendo · " + Math.round((offset * 100) / file.size) + " %");
              await request(
                "files/" + id + "/" + offset / me.partSize,
                "PUT",
                file.slice(offset, offset + me.partSize),
              );
            }
          } catch (e) {
            await request("files/" + id, "DELETE").catch(() => {});
            throw e;
          }
          say("Copia guardada en tu cuenta.");
          box.replaceChildren();
          action(box, "Ver mis copias", account);
        },
        true,
      );
    } catch (e) {
      say(e.message);
    }
  }
  button.onclick = account;
  if (enabled && (inputToken || resume)) window.addEventListener("load", account, { once: true });
  return { enabled, upload };
})();
