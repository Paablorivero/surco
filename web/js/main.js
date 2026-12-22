window.onkeydown = (e) => {
  if (
    document.body.classList.contains("editing") &&
    !document.body.classList.contains("landing") &&
    e.code === "Space" &&
    document.activeElement === document.body &&
    !$("modal").open &&
    !busy
  ) {
    e.preventDefault();
    $("play").click();
  }
};
mode(false);
render();
playIcon();
tick();
$("store").onclick = () => persist();
$("split").onclick = () => splitMenu();
$("assistantToggle").onclick = () => panel(!page.classList.contains("ai-open"));
$("closeAI").onclick = () => panel(false);
$("clear").onclick = () => startSession(creating);
$("newSession").onclick = () => startSession(category);
$("demo").onclick = () => startSession(category, true);
$("libraryHelp").onclick = () => $("help").click();
$("modeName").onclick = () => library(creating);
for (const id of ["mix", "mixTab", "create", "createTab"])
  $(id).onclick = () => library(id.startsWith("create"));
$("hamburger").onclick = () => drawer(true);
$("fold").onclick = $("shade").onclick = () => drawer(false);
for (let [id, label] of Object.entries({
  fold: "Cerrar menú",
}))
  $(id).setAttribute("aria-label", label);
for (let [a, b] of Object.entries({
  vocals: "voice",
  analysis: "tips",
  bounce: "export",
  drop: "add",
  import: "add",
}))
  $(a).onclick = () => $(b).click();
for (let b of document.querySelectorAll("aside nav button"))
  b.addEventListener("click", () => drawer(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.target.closest("select,option")) {
    drawer(false);
    if (!$("modal").open) panel(false);
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && sessionId) {
    e.preventDefault();
    persist();
  }
});
function route() {
  const landing = location.hash !== "#estudio";
  drawer(false);
  $("modal").close();
  page.classList.toggle("landing", landing);
  if (landing) stop();
  else if (!sessionId) library(category);
  document.title = landing ? "Surco" : "Sesiones · Surco";
  window.scrollTo(0, 0);
}
window.onhashchange = route;
route();
