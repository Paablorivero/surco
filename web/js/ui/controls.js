function paintFader(input) {
  const min = Number(input.min || 0),
    max = Number(input.max || 100);
  input.style.setProperty("--level", (100 * (Number(input.value) - min)) / (max - min) + "%");
  input.title = input.value + " %";
  input.setAttribute("aria-valuetext", input.title);
}
document.addEventListener("input", (event) => {
  if (event.target.type === "range") paintFader(event.target);
});
document.addEventListener("DOMContentLoaded", () => {
  paintFader(document.getElementById("master"));
  for (const button of document.querySelectorAll("button[aria-label]")) {
    if (!button.title) button.title = button.getAttribute("aria-label");
  }
  const loopButton = document.getElementById("loop");
  const sync = () =>
    loopButton.setAttribute("aria-pressed", String(loopButton.classList.contains("on")));
  new MutationObserver(sync).observe(loopButton, { attributes: true, attributeFilter: ["class"] });
  sync();
});
