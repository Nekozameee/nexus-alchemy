import { renderIntuitiveMode } from "./intuitive.js";
import { renderChemMode } from "./chem.js";
import { renderLangMode } from "./lang.js";
import { initStarMap } from "./map3d.js";

const STORAGE_KEY = "nexus_alchemy_proto_v2";

function createInitialState() {
  return {
    discovered: ["fire", "water", "earth", "air"],
    chemFound: [],
    elementsUnlocked: [],
    translatedIds: [],
    jaRecognizedIds: [],
    zhTranslatedIds: [],
    rootsUnlocked: [],
    kanjiUnlocked: [],
    etymFound: [],
    etymFoundLangs: {},
    blueprints: [],
    disciplines: [],
    langCraftMode: "en", // "en" | "ja" | "zh"
    scienceUnlocked: false,
    kp: 0,
    mode: "intuitive"
  };
}

export const ctx = {
  data: {
    items: {},
    etymRoots: [],
    jaMorphemes: [],
    zhMorphemes: [],
    lexicon: {},
    morphIndex: { en: new Map(), ja: new Map(), zh: new Map() },
    intuitiveRecipes: [],
    decomposeRecipes: [],
    chemEquations: [],
    chemTokenLabels: {}
  },
  state: createInitialState(),
  intSlots: [null, null],
  langSlots: [],
  chemSlots: [null, null],
  lastMessage: {
    tone: "info",
    title: "まずは自然を混ぜてみよう",
    body: "<strong>火 ＋ 水</strong> や <strong>水 ＋ 土</strong> から始めてみよう。"
  },

  samePair(x, y, a, b) {
    return (x === a && y === b) || (x === b && y === a);
  },

  isRootUnlocked(root) {
    if (!root) return false;
    return (this.state.rootsUnlocked || []).includes(root.id);
  },

  makeMorphKey(parts) {
    return [...parts].sort().join("|");
  },

  buildMorphIndex(lexicon) {
    const index = { en: new Map(), ja: new Map(), zh: new Map() };
    Object.entries(lexicon || {}).forEach(([id, entry]) => {
      ["en", "ja", "zh"].forEach(lang => {
        const langData = entry[lang];
        if (!langData || !Array.isArray(langData.parts) || langData.parts.length < 2) return;
        const key = this.makeMorphKey(langData.parts);
        if (!index[lang].has(key)) index[lang].set(key, []);
        index[lang].get(key).push({ id, ...entry });
      });
    });
    return index;
  },

  lookupByMorphs(lang, selectedParts) {
    const parts = (selectedParts || []).filter(Boolean);
    if (parts.length < 2) return [];
    const key = this.makeMorphKey(parts);
    return this.data.morphIndex?.[lang]?.get(key) || [];
  },

  saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {}
  },

  loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.discovered)) {
        this.state = { ...createInitialState(), ...parsed };
      }
    } catch (e) {}
  },

  getKpRate() {
    let rate = 0;
    rate += this.state.discovered.length * 0.1;
    rate += this.state.chemFound.length * 0.4;
    if (this.state.scienceUnlocked) rate += 0.5;
    const seen = new Set();
    (this.state.etymFound || []).forEach(id => {
      if (seen.has(id)) return;
      seen.add(id);
      const entry = this.data.lexicon?.[id];
      if (entry && entry.kpBonus) rate += entry.kpBonus;
    });
    return Math.max(0, Number(rate.toFixed(1)));
  },

  toast(text, tone = "info") {
    const box = document.getElementById("toast-box");
    const el = document.createElement("div");
    const color =
      tone === "success" ? "bg-emerald-900/90 border-emerald-400/60 text-emerald-100" :
      tone === "warn"    ? "bg-amber-900/90 border-amber-400/60 text-amber-100" :
                           "bg-slate-900/90 border-slate-500/60 text-slate-100";
    el.className = `px-3.5 py-2 rounded-xl border text-xs font-bold shadow-xl pop-in ${color}`;
    el.textContent = text;
    box.appendChild(el);
    setTimeout(() => { el.remove(); }, 3200);
  },

  showDiscovery(item, options = {}) {
    if (!item) return;

    const old = document.getElementById("discovery-overlay");
    if (old) old.remove();

    const { note = "", byproducts = [] } = options;

    const bpHtml = byproducts.length > 0
      ? `<div class="mt-2.5 pt-2 border-t border-amber-300/25 text-xs text-emerald-300 font-bold">
           同時発見（副産物）: ${byproducts.map(bp => `${bp.emoji || "✨"} ${bp.ja || ""}`).join(" / ")}
         </div>`
      : "";

    const noteHtml = note
      ? `<div class="mt-2 text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">${note}</div>`
      : "";

    const el = document.createElement("div");
    el.id = "discovery-overlay";
    el.className = "fixed inset-0 z-50 flex items-center justify-center pointer-events-none px-4";

    el.innerHTML = `
      <div class="relative flex flex-col items-center justify-center discovery-pop">
        <div class="absolute w-32 h-32 rounded-full border-2 border-amber-300/80 discovery-ring"></div>
        <div class="absolute w-52 h-52 rounded-full bg-amber-400/15 blur-2xl"></div>
        <div class="relative px-7 py-6 rounded-2xl border border-amber-300/60 bg-slate-950/90 backdrop-blur-md shadow-[0_0_40px_rgba(251,191,36,0.25)] text-center max-w-sm">
          <div class="text-[10px] font-bold tracking-[0.25em] text-amber-300 mb-2">NEW DISCOVERY</div>
          <div class="text-6xl mb-2 drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]">${item.emoji || "✨"}</div>
          <div class="text-xl font-bold text-white tracking-wide">${item.ja || item.name || ""}</div>
          ${item.en ? `<div class="text-xs text-slate-400 mt-0.5">${item.en}</div>` : ""}
          ${noteHtml}
          ${bpHtml}
        </div>
      </div>
    `;

    document.body.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 2800);
  },

  openCelebrate(emoji, title, desc) {
    document.getElementById("cel-emoji").textContent = emoji;
    document.getElementById("cel-title").textContent = title;
    document.getElementById("cel-desc").innerHTML = desc;
    const m = document.getElementById("celebrate-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
  },

  updateChrome() {
    document.body.className = `mode-${this.state.mode} px-3 pt-3 sm:px-5 sm:pt-5`;

    const subtitle = document.getElementById("header-subtitle");
    if (!this.state.scienceUnlocked) {
      subtitle.textContent = "未整理の自然界 — 観察と記録を重ねて「科学」を生み出そう";
    } else if (this.state.mode === "intuitive") {
      subtitle.textContent = "🔥 直感モード — アトリエ（モノ・現象の自由な探索）";
    } else if (this.state.mode === "chem") {
      subtitle.textContent = "🧪 化学ラボ — 精密な設計図（原子と分子の合成）";
    } else {
      subtitle.textContent = "🔤 言語書斎 — 多言語辞書と語源パズル（仮説・学問の創出）";
    }

    const lexKeys = Object.keys(this.data.lexicon || {});
    const extraLexCount = lexKeys.filter(id => !this.data.items[id]).length;
    const totalCount = Object.keys(this.data.items).length + extraLexCount;
    const validEtym = (this.state.etymFound || []).filter(id => this.data.lexicon?.[id]);
    const currentFound = new Set([...this.state.discovered, ...this.state.chemFound, ...validEtym]).size;
    
    document.getElementById("progress-count").textContent = currentFound;
    document.getElementById("total-count").textContent = totalCount;
    document.getElementById("kp-value").textContent = Math.floor(this.state.kp);
    document.getElementById("kp-rate").textContent = this.getKpRate().toFixed(1);

    document.getElementById("dock-chem").classList.toggle("hidden", !this.state.scienceUnlocked);
    document.getElementById("dock-lang").classList.toggle("hidden", !this.state.scienceUnlocked);

    document.querySelectorAll(".dock-btn").forEach(btn => {
      const m = btn.dataset.mode;
      const active = m === this.state.mode;
      const isHidden = (m !== "intuitive" && !this.state.scienceUnlocked) ? "hidden " : "";
      btn.className = `dock-btn ${isHidden}px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition `;
      if (active && m === "intuitive") btn.className += "bg-amber-500/25 text-amber-200 border border-amber-400/60 shadow";
      else if (active && m === "chem") btn.className += "bg-sky-500/25 text-sky-200 border border-sky-400/60 shadow";
      else if (active && m === "lang") btn.className += "bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow";
      else btn.className += "text-slate-400 hover:text-white border border-transparent";
    });
  },

  renderMode() {
    const container = document.getElementById("mode-container");
    if (this.state.mode === "intuitive") renderIntuitiveMode(container, this);
    else if (this.state.mode === "chem") renderChemMode(container, this);
    else renderLangMode(container, this);
  },

  renderMapModal() {
    const s = this.state;
    const nodeBadge = (label, active, cls) =>
      `<span class="px-2.5 py-1 rounded-lg border text-[11px] font-bold ${active ? cls : "bg-slate-900/60 border-slate-700/60 text-slate-500"}">${label}</span>`;

    document.getElementById("map-content").innerHTML = `
      <div class="space-y-4">
        <div class="p-3.5 rounded-2xl border border-amber-500/30 bg-slate-950/60 space-y-2">
          <div class="text-xs font-extrabold text-amber-300 border-b border-amber-500/20 pb-1">1. 直感・経験則（すべての出発点）</div>
          <div class="flex flex-wrap gap-1.5">
            ${nodeBadge("火・水・土・空気", true, "bg-amber-600/30 border-amber-400/50 text-amber-100")}
            ${nodeBadge("観察", s.discovered.includes("observation"), "bg-amber-600/30 border-amber-400/50 text-amber-100")}
            ${nodeBadge("記録", s.discovered.includes("record"), "bg-amber-600/30 border-amber-400/50 text-amber-100")}
            ${nodeBadge("科学", s.scienceUnlocked, "bg-indigo-600/40 border-indigo-400/70 text-indigo-100")}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="p-3.5 rounded-2xl border border-sky-500/30 bg-slate-950/60 space-y-2">
            <div class="text-xs font-extrabold text-sky-300 border-b border-sky-500/20 pb-1">自然科学</div>
            <div class="flex flex-wrap gap-1.5">
              ${nodeBadge("化学ラボ", s.scienceUnlocked, "bg-sky-600/30 border-sky-400/50 text-sky-100")}
              ${nodeBadge("生物学 (bio+logy)", s.disciplines.includes("biology"), "bg-emerald-600/30 border-emerald-400/50 text-emerald-100")}
              ${nodeBadge("地質学 (geo+logy)", s.disciplines.includes("geology"), "bg-amber-600/30 border-amber-400/50 text-amber-100")}
            </div>
          </div>
          <div class="p-3.5 rounded-2xl border border-amber-500/30 bg-slate-950/60 space-y-2">
            <div class="text-xs font-extrabold text-amber-300 border-b border-amber-500/20 pb-1">社会科学</div>
            <div class="flex flex-wrap gap-1.5">
              ${nodeBadge("知識組織論（準備中）", false, "")}
              ${nodeBadge("科学史（準備中）", false, "")}
            </div>
          </div>
          <div class="p-3.5 rounded-2xl border border-purple-500/30 bg-slate-950/60 space-y-2">
            <div class="text-xs font-extrabold text-purple-300 border-b border-purple-500/20 pb-1">形式科学</div>
            <div class="flex flex-wrap gap-1.5">
              ${nodeBadge("論理学（準備中）", false, "")}
              ${nodeBadge("数学（準備中）", false, "")}
            </div>
          </div>
        </div>
      </div>
    `;
  }
};

async function init() {
  const [elements, roots, recipes] = await Promise.all([
    fetch("./data/elements.json").then(r => r.json()),
    fetch("./data/roots.json").then(r => r.json()),
    fetch("./data/recipes.json").then(r => r.json())
  ]);

  const lexicon = roots.lexicon || {};
  ctx.data = {
    items: elements,
    etymRoots: roots.etymRoots || [],
    jaMorphemes: roots.jaMorphemes || [],
    zhMorphemes: roots.zhMorphemes || [],
    lexicon,
    morphIndex: ctx.buildMorphIndex(lexicon),
    intuitiveRecipes: recipes.intuitive,
    decomposeRecipes: recipes.decompose,
    chemEquations: recipes.chemEquations,
    chemTokenLabels: recipes.chemTokenLabels
  };

  initStarMap(ctx);

  // 放置ループ（1秒ごとに自動加算）
  setInterval(() => {
    const rate = ctx.getKpRate();
    if (rate > 0) {
      ctx.state.kp = Number((ctx.state.kp + rate).toFixed(1));
      document.getElementById("kp-value").textContent = Math.floor(ctx.state.kp);
      document.getElementById("kp-rate").textContent = rate.toFixed(1);
      ctx.saveState();
    }
  }, 1000);

  document.querySelectorAll(".dock-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.mode;
      if (m !== "intuitive" && !ctx.state.scienceUnlocked) return;
      ctx.state.mode = m;
      ctx.saveState();
      ctx.updateChrome();
      ctx.renderMode();
    });
  });

  document.getElementById("open-map-btn").addEventListener("click", () => {
    ctx.renderMapModal();
    const m = document.getElementById("map-modal");
    m.classList.remove("hidden");
    m.classList.add("flex");
  });
  document.getElementById("close-map-btn").addEventListener("click", () => {
    const m = document.getElementById("map-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
  });

  document.getElementById("cel-close-btn").addEventListener("click", () => {
    const m = document.getElementById("celebrate-modal");
    m.classList.add("hidden");
    m.classList.remove("flex");
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    ctx.state = createInitialState();
    ctx.intSlots = [null, null];
    ctx.langSlots = [null, null];
    ctx.chemSlots = [null, null];
    ctx.lastMessage = {
      tone: "info",
      title: "リセット完了",
      body: "まずは <strong>火 ＋ 水</strong> や <strong>水 ＋ 土</strong> から始めてみよう。"
    };
    ctx.saveState();
    ctx.updateChrome();
    ctx.renderMode();
    ctx.toast("最初からやり直します。", "info");
  });

  ctx.loadState();
  ctx.updateChrome();
  ctx.renderMode();
}

init();

// 語源の組み合わせを比較用のキーに変換（ordered: false なら順不同で一致）
export function makeMorphKey(parts, ordered = false) {
  const arr = [...parts];
  if (!ordered) arr.sort();
  return arr.join("|");
}

// 起動時に roots.json から「語源の組み合わせ -> 単語リスト」の逆引き表を自動作成
export function buildMorphIndex(data, { ordered = false } = {}) {
  const index = { en: new Map(), ja: new Map(), zh: new Map() };

  const add = (lang, parts, entry) => {
    // 0〜1個の単一語（steam や 湯、氢・氧など）は合成照合から除外
    if (!Array.isArray(parts) || parts.length < 2) return;
    const key = makeMorphKey(parts, ordered);
    if (!index[lang].has(key)) index[lang].set(key, []);
    // 配列で持たせることで、同じ語源を持つ複数語にも対応できる
    index[lang].get(key).push(entry);
  };

  // 英語: wordDecomposeRules から自動登録
  Object.entries(data.wordDecomposeRules || {}).forEach(([id, rule]) => {
    add("en", rule.roots, { id, word: rule.word, note: rule.note || "" });
  });

  // 日本語・中国語: kanjiDecomposeRules から自動登録
  Object.entries(data.kanjiDecomposeRules || {}).forEach(([id, rule]) => {
    if (rule.ja) add("ja", rule.ja, { id, word: rule.ja.join(""), note: "" });
    if (rule.zh) add("zh", rule.zh, { id, word: rule.zh.join(""), note: "" });
  });

  return index;
}

// 選択した語源の配列で照合する（一致した単語を配列で返す）
export function lookupByMorphs(index, lang, selectedParts, { ordered = false } = {}) {
  if (!selectedParts || selectedParts.length < 2) return [];
  const key = makeMorphKey(selectedParts, ordered);
  return index[lang]?.get(key) || [];
}
