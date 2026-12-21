function theme(dark) {
  page.classList.toggle("night", dark);
  document.querySelectorAll(".theme").forEach((el, i) => {
    const text = dark ? "Modo claro" : "Modo oscuro";
    el.innerHTML = icon(dark ? "sun" : "moon") + (i ? text : "");
    el.title = text;
    el.setAttribute("aria-label", text);
    el.onclick = () => {
      putPref("dark", !dark);
      theme(!dark);
    };
  });
  icons();
}
theme(getPref("dark", false));
function drawer(show) {
  $("hamburger").setAttribute("aria-expanded", show);
  page.classList.toggle("drawer", show);
  $("menu").setAttribute("aria-expanded", show);
}
