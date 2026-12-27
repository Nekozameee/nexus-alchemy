import { renderIntuitive } from "./intuitive.js";
import { renderChem } from "./chem.js";
import { renderLang } from "./lang.js";

const STORAGE_KEY = "nexus_alchemy_save_v1";

export const ctx = {
  data: { elements: {}, roots: {}, recipes: {} },
  state: {
    discovered: [],
    chemTokens: [],
    translated: {},   // { elementId: { ja: bool, en: bool, zh: bool } }
    decomposed: {},   // { elementId: { ja: bool, en: bool, zh: bool } }
    rootsUnlocked: []
  },
  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  },
  toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this._timer);
    this._timer = setTimeout(() => el.classList.add("hidden"), 2600);
  },
  unlockElement(id) {
    if (!this.state.discovered.includes(id)) {
      this.state.discovered.push(id);
      this.save();
      return true;
    }
    return false;
  },
  renderAll() {
    renderIntuitive(this);
    renderChem(this);
    renderLang(this);
  }
};

async function init() {
  const [elements, roots, recipes] = await Promise.all([
    fetch("./data/elements.json").then(r => r.json()),
    fetch("./data/roots.json").then(r => r.json()),
    fetch("./data/recipes.json").then(r => r.json())
  ]);
  ctx.data = { elements, roots, recipes };

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    ctx.state = JSON.parse(saved);
  } else {
    ctx.state.discovered = Object.values(elements)
      .filter(e => e.initial)
      .map(e => e.id);
    ctx.save();
  }

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
      ctx.renderAll();
    });
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  ctx.renderAll();
}

init();
