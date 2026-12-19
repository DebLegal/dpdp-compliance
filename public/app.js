let changed = false;
document.addEventListener("input", () => (changed = true));
window.onbeforeunload = (e) => {
  if (changed) {
    e.preventDefault();
    e.returnValue = true;
  }
};
document.addEventListener("submit", (e) => {
  if (e.target.dataset.confirm && !confirm("Confirm this change?"))
    e.preventDefault();
  else changed = false;
});
document.addEventListener("click", (e) => {
  if (e.target.id === "menu") document.body.classList.toggle("toggle");
  if (e.target.dataset.copy)
    navigator.clipboard
      .writeText(e.target.dataset.copy)
      .then(() => (e.target.textContent = "Copied"));
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches("td a") && ["ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    const row = e.target.closest("tr");
    row[e.key === "ArrowUp" ? "previousElementSibling" : "nextElementSibling"]
      ?.querySelector("a")
      ?.focus();
  }
});
if (location.search.includes("failed"))
  document.querySelector("h1").after("Check your login and password.");
document.addEventListener("click", (e) => {
  const ref = e.target.dataset.ref;
  if (!ref) return;
  const f = e.target.form;
  if (!f.support.value) {
    f.support.value = ref;
    return;
  }
  const sep = f.mode.value === "Mandatory" ? "," : "|";
  f.extra.value += sep + ref;
  f.querySelector("output").textContent +=
    (sep === "," ? " AND " : " OR ") + e.target.innerText;
});
