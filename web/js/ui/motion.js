// El desplazamiento marca el tiempo. No se interceptan los gestos ni la rueda.
(() => {
  const tour = $("tour");
  const stage = tour.querySelector(".tourStage");
  const scenes = [...tour.querySelectorAll(".scene")];
  const steps = [...tour.querySelectorAll("button")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cover = $("cover");
  const channels = tour.querySelector(".channels");
  const mixer = tour.querySelector(".consoleDemo");
  const pads = tour.querySelector(".pads");
  const labels = ["Voz", "Bajo", "Batería", "Otros"];

  // Formas de onda ilustrativas. No se inicia el motor de audio.
  labels.forEach((name, i) => {
    const track = document.createElement("div");
    track.style.setProperty("--tone", colors[i]);
    const bars = Array.from({ length: 112 }, (_, n) => {
      const pulse =
        i === 2
          ? Math.exp(-(n % 14) / 3)
          : Math.abs(Math.sin(n / (5 + i) + i) * Math.cos(n / 12 + i));
      const h = Math.round(2 + 21 * pulse * (0.54 + 0.46 * Math.abs(Math.sin(n * 43 + i))));
      return '<path d="M' + n * 4 + " " + (24 - h) + "v" + 2 * h + '"/>';
    });
    track.innerHTML =
      "<span>" +
      name +
      '</span><svg viewBox="0 0 448 48" preserveAspectRatio="none" stroke="currentColor" stroke-width="2.6">' +
      bars.join("") +
      "</svg>";
    channels.append(track);
    const strip = document.createElement("div");
    strip.style.setProperty("--tone", colors[i]);
    strip.innerHTML = "<div><i></i></div><span>" + name + "</span>";
    mixer.append(strip);
  });
  const sequence = ["1010001000101000", "0000100000001000", "0010001000100010", "1000100010001000"];
  sequence.forEach((line, i) =>
    [...line].forEach((value) => {
      const pad = document.createElement("i");
      if (value === "1") pad.style.background = colors[i];
      pads.append(pad);
    }),
  );

  let active = -1,
    frame = 0;
  const setScene = (index) => {
    if (index === active) return;
    active = index;
    scenes.forEach((scene, i) => {
      scene.inert = index !== -1 && index !== i;
      scene.classList.toggle("current", index === i);
      if (index === i) steps[i].setAttribute("aria-current", "step");
      else steps[i].removeAttribute("aria-current");
    });
  };
  function draw() {
    frame = 0;
    if (!page.classList.contains("landing")) return;
    if (reduced.matches || getComputedStyle(stage).position !== "sticky") {
      if (active !== -1)
        channels.querySelectorAll("div").forEach((el) => el.style.removeProperty("transform"));
      setScene(-1);
      return;
    }
    const rect = tour.getBoundingClientRect();
    const h = stage.offsetHeight;
    const progress = clamp(-rect.top / Math.max(1, rect.height - h), 0, 1);
    const position = progress * scenes.length;
    const index = Math.min(scenes.length - 1, Math.floor(position));
    const part = position - index;
    const intro = clamp(1 - rect.top / h, 0, 1);
    cover.style.setProperty("--spin", intro * 130 + "deg");
    cover.style.setProperty("--lift", intro * -10 + "vh");
    setScene(index);
    const scene = scenes[index];
    scene.style.setProperty("--turn", (part - 0.5) * 8 + "deg");
    steps.forEach((step, i) => step.style.setProperty("--fill", clamp(position - i, 0, 1)));
    if (index === 0) {
      [...channels.children].forEach((el, i) => {
        el.style.transform =
          "translateY(" + (1.5 - i) * Math.max(0, 1 - intro * 0.92 - part * 1.6) * 100 + "%)";
      });
      channels.style.setProperty("--head", 10 + part * 85 + "%");
    } else if (index === 1) {
      pads.style.setProperty("--step", Math.min(15, Math.floor(part * 16)));
    } else if (index === 2) {
      [...mixer.children].forEach((el, i) => {
        el.style.setProperty("--gain", 25 + 12 * i + [58, 16, -10, 5][i] * part + "%");
      });
    } else {
      scene.style.setProperty("--out", 18 + part * 53 + "%");
      scene.style.setProperty("--spin", part * 220 + "deg");
    }
  }
  function update() {
    if (!frame && page.classList.contains("landing")) frame = requestAnimationFrame(draw);
  }
  function jump(index) {
    const rect = tour.getBoundingClientRect();
    const distance = rect.height - stage.offsetHeight;
    const top = scrollY + rect.top - (parseFloat(getComputedStyle(stage).top) || 0);
    const sticky = getComputedStyle(stage).position === "sticky";
    window.scrollTo({
      top: sticky
        ? top + (distance * (index + (index === 3 ? 0.88 : 0.18))) / scenes.length
        : scrollY + rect.top,
      behavior: reduced.matches ? "instant" : "smooth",
    });
  }
  $("discover").onclick = () => jump(0);
  steps.forEach((step, i) => (step.onclick = () => jump(i)));
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("hashchange", update);
  reduced.addEventListener("change", update);
  new ResizeObserver(update).observe(cover);
  draw();
})();
