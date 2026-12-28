// 元素周期表のレイアウト（行・列・元素記号・原子番号・日本語名）
const PERIODIC_LAYOUT = [
  { sym: "H",  num: 1,  row: 1, col: 1,  ja: "水素" },
  { sym: "He", num: 2,  row: 1, col: 18, ja: "ヘリウム" },
  { sym: "Li", num: 3,  row: 2, col: 1,  ja: "リチウム" },
  { sym: "Be", num: 4,  row: 2, col: 2,  ja: "ベリリウム" },
  { sym: "B",  num: 5,  row: 2, col: 13, ja: "ホウ素" },
  { sym: "C",  num: 6,  row: 2, col: 14, ja: "炭素" },
  { sym: "N",  num: 7,  row: 2, col: 15, ja: "窒素" },
  { sym: "O",  num: 8,  row: 2, col: 16, ja: "酸素" },
  { sym: "F",  num: 9,  row: 2, col: 17, ja: "フッ素" },
  { sym: "Ne", num: 10, row: 2, col: 18, ja: "ネオン" },
  { sym: "Na", num: 11, row: 3, col: 1,  ja: "ナトリウム" },
  { sym: "Mg", num: 12, row: 3, col: 2,  ja: "マグネシウム" },
  { sym: "Al", num: 13, row: 3, col: 13, ja: "アルミニウム" },
  { sym: "Si", num: 14, row: 3, col: 14, ja: "ケイ素" },
  { sym: "P",  num: 15, row: 3, col: 15, ja: "リン" },
  { sym: "S",  num: 16, row: 3, col: 16, ja: "硫黄" },
  { sym: "Cl", num: 17, row: 3, col: 17, ja: "塩素" },
  { sym: "Ar", num: 18, row: 3, col: 18, ja: "アルゴン" },
  { sym: "Fe", num: 26, row: 4, col: 8,  ja: "鉄" },
  { sym: "Cu", num: 29, row: 4, col: 11, ja: "銅" }
];

function renderPeriodicTableHTML(state) {
  const unlockedTable = (state.discovered || []).includes("periodic_table");
  if (!unlockedTable) return "";

  const unlockedSet = new Set(state.elementsUnlocked || []);
  const foundCount = PERIODIC_LAYOUT.filter(el => unlockedSet.has(el.sym)).length;

  const cells = PERIODIC_LAYOUT.map(el => {
    const isFound = unlockedSet.has(el.sym);
    return `
      <div
        style="grid-row: ${el.row}; grid-column: ${el.col};"
        title="${isFound ? `${el.num} ${el.ja} (${el.sym})` : `未発見 (#${el.num})`}"
        class="h-11 rounded border flex flex-col items-center justify-center transition ${
          isFound
            ? "bg-sky-900/70 border-sky-400 text-sky-100 shadow-[0_0_10px_rgba(56,189,248,0.25)]"
            : "bg-slate-950/40 border-dashed border-slate-700/80 text-slate-600"
        }">
        <span class="text-[8px] leading-none opacity-75">${el.num}</span>
        <span class="text-xs font-bold leading-tight">${isFound ? el.sym : "?"}</span>
      </div>`;
  }).join("");

  return `
    <section class="panel-chem p-5 space-y-3 mt-4 pop-in">
      <div class="border-b border-sky-400/25 pb-2 flex items-center justify-between">
        <h2 class="text-sm font-bold text-sky-300 tracking-wider">[ PERIODIC TABLE ] 元素周期表</h2>
        <span class="text-[11px] text-slate-400">${foundCount} / ${PERIODIC_LAYOUT.length}</span>
      </div>
      <div class="overflow-x-auto pb-1">
        <div class="grid gap-1 min-w-[680px]" style="grid-template-columns: repeat(18, minmax(32px, 1fr));">
          ${cells}
        </div>
      </div>
    </section>
  `;
}

export function renderChemMode(container, ctx) {
  const { items, decomposeRecipes, chemEquations, chemTokenLabels } = ctx.data;
  const { state, chemSlots } = ctx;

  const availableSpecies = [];
  ["H", "O", "Fe", "Cu"].forEach(el => {
    if ((state.elementsUnlocked || []).includes(el)) availableSpecies.push(el);
  });
  if (state.chemFound.includes("chem_h2")) availableSpecies.push("H2");
  if (state.chemFound.includes("chem_o2")) availableSpecies.push("O2");

  const eqMatch = (chemSlots[0] && chemSlots[1])
    ? chemEquations.find(r => ctx.samePair(r.a, r.b, chemSlots[0], chemSlots[1]))
    : null;

  const slotLabel = (idx) => {
    const s = chemSlots[idx];
    return s
      ? `<span class="text-lg font-bold text-white">${chemTokenLabels[s] || s}</span>`
      : `<span class="text-[11px] text-sky-300/50">物質 ${idx + 1}</span>`;
  };

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pop-in">
      <!-- 左：分解機 ＋ 化学反応式チャンバー -->
      <section class="lg:col-span-7 panel-chem p-5 space-y-5">
        <div class="space-y-2.5">
          <div class="border-b border-sky-400/25 pb-2">
            <h2 class="text-sm font-bold text-sky-300 tracking-wider">[ DECOMPOSER ] 元素分解機</h2>
            <p class="text-[11px] text-slate-400 mt-0.5">直感モードで見つけた純粋な物質を分解して、元素（H, O, Fe, Cu）を取り出そう。</p>
          </div>
          <div class="flex flex-wrap gap-2">
            ${decomposeRecipes.map(d => {
              const hasSource = state.discovered.includes(d.source);
              const it = items[d.source];
              const done = d.out.every(el => (state.elementsUnlocked || []).includes(el));
              return `
                <button type="button" data-decompose="${d.source}" ${hasSource ? "" : "disabled"}
                  class="px-3 py-2 rounded border text-xs font-bold flex items-center gap-1.5 transition ${
                    !hasSource
                      ? "border-slate-800 bg-slate-950/60 text-slate-600 cursor-not-allowed"
                      : done
                        ? "border-emerald-500/50 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-950/50"
                        : "border-sky-400/60 bg-sky-950/50 text-sky-100 hover:bg-sky-900/60"
                  }">
                  <span>${it.emoji}</span>
                  <span>${hasSource ? d.label : `${it.ja}（未発見）`}</span>
                  ${done ? `<span class="text-[9px] text-emerald-300">✓</span>` : ""}
                </button>`;
            }).join("")}
          </div>
        </div>

        <div class="space-y-3 pt-2 border-t border-sky-400/20">
          <div>
            <h2 class="text-sm font-bold text-sky-300 tracking-wider">[ REACTOR ] 化学反応式チャンバー</h2>
            <p class="text-[11px] text-slate-400 mt-0.5">まず H+H→H₂、O+O→O₂ で分子を作ってから、反応式で水や酸化物を合成しよう。</p>
          </div>

          <div class="flex flex-wrap gap-2 min-h-[38px]">
            ${availableSpecies.length > 0 ? availableSpecies.map(s => `
              <button type="button" data-chem-pick="${s}"
                class="px-3.5 py-2 rounded border border-sky-400/50 bg-slate-950/80 hover:bg-sky-900/50 text-sky-100 text-sm font-bold transition">
                ${chemTokenLabels[s] || s}
              </button>`).join("") : `
              <div class="text-xs text-slate-500 py-1">※ 上の分解機で『水』などを分解すると元素が使えます。</div>
            `}
          </div>

          <div class="p-4 rounded border border-sky-400/35 bg-slate-950/80 flex flex-wrap items-center justify-center gap-3">
            <button type="button" data-chem-slot="0" class="w-20 h-14 rounded border-2 border-dashed border-sky-400/50 hover:border-sky-300 bg-slate-900/80 flex items-center justify-center transition">${slotLabel(0)}</button>
            <span class="text-sky-400 font-bold text-lg">＋</span>
            <button type="button" data-chem-slot="1" class="w-20 h-14 rounded border-2 border-dashed border-sky-400/50 hover:border-sky-300 bg-slate-900/80 flex items-center justify-center transition">${slotLabel(1)}</button>
            <span class="text-sky-400 font-bold text-lg">→</span>
            <div class="min-w-[140px] h-14 px-3 rounded border border-sky-500/30 bg-sky-950/30 flex items-center justify-center text-xs font-bold ${eqMatch ? "text-emerald-300" : "text-slate-500"}">
              ${eqMatch ? eqMatch.eq : "???"}
            </div>
          </div>

          <div class="flex gap-2">
            <button id="chem-synth-btn" type="button" class="flex-1 py-2.5 rounded border border-sky-400 bg-sky-500/25 hover:bg-sky-500/35 text-sky-100 font-bold text-xs tracking-wider transition">
              REACT (反応を実行)
            </button>
            <button id="chem-reset-btn" type="button" class="px-4 py-2.5 rounded border border-slate-600 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold transition">
              CLEAR
            </button>
          </div>
        </div>
      </section>

      <!-- 右：反応式ログ・合成済み物質 -->
      <section class="lg:col-span-5 panel-chem p-5 space-y-3">
        <div class="border-b border-sky-400/25 pb-2 flex items-center justify-between">
          <h2 class="text-sm font-bold text-sky-300 tracking-wider">[ REGISTRY ] 化学反応式</h2>
          <span class="text-[11px] text-slate-400">${chemEquations.filter(r => state.chemFound.includes(r.id)).length} / ${chemEquations.length}</span>
        </div>

        <div class="space-y-2">
          ${chemEquations.map(r => {
            const ok = state.chemFound.includes(r.id);
            return `
              <div class="p-3 rounded border ${ok ? "border-sky-400/60 bg-sky-950/35 text-sky-100" : "border-slate-800 bg-slate-950/60 text-slate-500"} flex items-center justify-between gap-2 text-xs">
                <div>
                  <div class="font-bold font-mono">${ok ? r.eq : "??? (未発見)"}</div>
                  <div class="text-[10px] opacity-80 mt-0.5">${ok ? `${r.label} — ${r.note}` : `ヒント: ${chemTokenLabels[r.a]} ＋ ${chemTokenLabels[r.b]}`}</div>
                </div>
                <span class="text-[10px] px-2 py-0.5 rounded border shrink-0 ${ok ? "border-emerald-400/50 text-emerald-300" : "border-slate-700"}">${ok ? "VERIFIED" : "LOCKED"}</span>
              </div>`;
          }).join("")}
        </div>
      </section>
    </div>

    ${renderPeriodicTableHTML(state)}
  `;

  container.querySelectorAll("[data-decompose]").forEach(b => {
    b.addEventListener("click", () => {
      const src = b.dataset.decompose;
      const rec = decomposeRecipes.find(d => d.source === src);
      if (!rec) return;
      if (!Array.isArray(state.elementsUnlocked)) state.elementsUnlocked = [];
      const newly = [];
      rec.out.forEach(el => {
        if (!state.elementsUnlocked.includes(el)) {
          state.elementsUnlocked.push(el);
          newly.push(el);
        }
      });
      if (newly.length > 0) {
        ctx.toast(`分解成功！ 元素 ${newly.join(", ")} を獲得`, "success");
        ctx.saveState();
      } else {
        ctx.toast(`${rec.out.join(", ")} はすでに解放済みです。`, "info");
      }
      ctx.renderMode();
    });
  });

  container.querySelectorAll("[data-chem-pick]").forEach(b => {
    b.addEventListener("click", () => {
      const s = b.dataset.chemPick;
      if (!ctx.chemSlots[0]) ctx.chemSlots[0] = s;
      else if (!ctx.chemSlots[1]) ctx.chemSlots[1] = s;
      else ctx.chemSlots[1] = s;
      ctx.renderMode();
    });
  });

  container.querySelectorAll("[data-chem-slot]").forEach(b => {
    b.addEventListener("click", () => {
      ctx.chemSlots[Number(b.dataset.chemSlot)] = null;
      ctx.renderMode();
    });
  });

  document.getElementById("chem-reset-btn").addEventListener("click", () => {
    ctx.chemSlots = [null, null];
    ctx.renderMode();
  });

  document.getElementById("chem-synth-btn").addEventListener("click", () => {
    if (!ctx.chemSlots[0] || !ctx.chemSlots[1]) {
      ctx.toast("反応スロットに物質を2つ入れてください。", "warn");
      return;
    }
    const match = chemEquations.find(r => ctx.samePair(r.a, r.b, ctx.chemSlots[0], ctx.chemSlots[1]));
    if (!match) {
      ctx.toast("その組み合わせでは安定した反応が起きません。", "warn");
      return;
    }
    if (!state.chemFound.includes(match.id)) {
      state.chemFound.push(match.id);
      ctx.toast(`反応成功: ${match.eq} (+0.4 KP/秒)`, "success");
      ctx.saveState();
      ctx.updateChrome();
    } else {
      ctx.toast(`${match.eq} は既に記録済みです。`, "info");
    }
    ctx.chemSlots = [null, null];
    ctx.renderMode();
  });
}
