function theme(dark) {
  page.classList.toggle("night", dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#111110" : "#f4f1e9";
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
theme(getPref("dark", true));
function drawer(show) {
  $("hamburger").setAttribute("aria-expanded", show);
  page.classList.toggle("drawer", show);
  $("menu").setAttribute("aria-expanded", show);
}
