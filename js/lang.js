import { openStarMap } from "./map3d.js";

export function renderLangMode(container, ctx) {
  const { items, etymRoots, wordDecomposeRules, kanjiDecomposeRules, etymRecipes } = ctx.data;
  const { state, langSlots } = ctx;

  const slotEl = (idx) => {
    const id = langSlots[idx];
    const root = etymRoots.find(r => r.id === id);
    return `
      <button type="button" data-lang-slot="${idx}"
        class="px-4 py-3 min-w-[110px] rounded-xl border-2 text-center transition ${root ? "border-emerald-400/70 bg-emerald-950/60 text-white" : "border-dashed border-emerald-700/60 bg-slate-950/40 text-emerald-300/60"}">
        ${root ? `<div class="text-base font-bold">${root.id}</div><div class="text-[10px] text-emerald-300">${root.meaning}</div>` : `<div class="text-xs">語根 ${idx + 1}</div>`}
      </button>`;
  };

  const allDictIds = [...new Set([...state.discovered, ...state.chemFound])];
  const translatedIds = state.translatedIds || [];
  const jaRecognizedIds = state.jaRecognizedIds || [];
  const zhTranslatedIds = state.zhTranslatedIds || [];
  const rootsUnlocked = state.rootsUnlocked || [];
  const kanjiUnlocked = state.kanjiUnlocked || [];

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pop-in">
      <!-- 左：語源パズル（仮説・学問の創出） -->
      <section class="lg:col-span-5 panel-lang p-5 space-y-4">
        <div class="border-b border-emerald-400/20 pb-2 flex items-start justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-emerald-200">語源パズル（仮説・学問の創出）</h2>
            <p class="text-[11px] text-slate-300/80 mt-0.5 leading-relaxed">
              右の書斎で存在を<strong>各言語の語に変換</strong>し、単語を<strong>分解</strong>して集めた語源パーツだけで仮説や学問を組み立てます。
            </p>
          </div>
          <button id="open-starmap-btn" type="button" class="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/50 text-indigo-200 text-xs font-bold transition flex items-center gap-1 shadow">
            <span>🌌</span><span>3D星図</span>
          </button>
        </div>

        <div class="flex items-center justify-center gap-2 py-1">
          ${slotEl(0)}
          <span class="text-emerald-400 text-lg">＋</span>
          ${slotEl(1)}
        </div>

        <div class="flex gap-2">
          <button id="lang-craft-btn" type="button" class="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs shadow transition">
            概念・仮説を組み立てる
          </button>
          <button id="lang-clear-btn" type="button" class="px-3 py-2.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-emerald-800 text-xs text-slate-200 transition">
            クリア
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          ${etymRoots.map(r => {
            const unlocked = ctx.isRootUnlocked(r);
            return unlocked ? `
            <button type="button" data-root-pick="${r.id}"
              class="p-2 rounded-lg bg-slate-950/60 hover:bg-emerald-900/50 border border-emerald-700/50 text-center transition">
              <div class="text-xs font-bold text-emerald-100">${r.id}</div>
              <div class="text-[10px] text-emerald-300/80">${r.meaning}</div>
            </button>` : `
            <div class="p-2 rounded-lg bg-slate-950/40 border border-dashed border-slate-700/60 text-center opacity-60 cursor-not-allowed" title="${r.unlockLabel}">
              <div class="text-xs font-bold text-slate-500">🔒 ???</div>
              <div class="text-[9px] text-slate-500">未取得</div>
            </div>`;
          }).join("")}
        </div>

        ${kanjiUnlocked.length > 0 ? `
          <div class="pt-2 border-t border-emerald-400/20 space-y-1.5">
            <div class="text-[11px] font-bold text-amber-200">獲得した漢字パーツ（日・中）</div>
            <div class="flex flex-wrap gap-1.5">
              ${kanjiUnlocked.map(k => `<span class="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-100 text-xs font-bold">${k}</span>`).join("")}
            </div>
          </div>
        ` : ""}
      </section>

      <!-- 右：翻訳＆語源分解テーブル -->
      <section class="lg:col-span-7 panel-lang p-5 space-y-3">
        <div class="border-b border-emerald-400/20 pb-2">
          <h2 class="text-base font-bold text-emerald-200">多言語変換・語源分解デスク</h2>
          <p class="text-[11px] text-slate-300/80">発見した<strong>存在</strong>を日本語・英語・中国語の「語」として変換・再認識し、さらに語源や漢字に分解しよう。</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="border-b border-emerald-400/25 text-emerald-300">
                <th class="py-2 pr-2">存在（実体）</th>
                <th class="py-2 px-2">日本語 (ja)</th>
                <th class="py-2 px-2">English (en)</th>
                <th class="py-2 pl-2">中文 (zh)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-emerald-900/50">
              ${allDictIds.map(id => {
                const it = items[id];
                if (!it) return "";
                const isJa = jaRecognizedIds.includes(id);
                const isEn = translatedIds.includes(id);
                const isZh = zhTranslatedIds.includes(id);
                const enRule = wordDecomposeRules[id];
                const enAllGot = enRule ? enRule.roots.every(rt => rootsUnlocked.includes(rt)) : false;
                const kRule = kanjiDecomposeRules[id];
                const jaKGot = kRule ? kRule.ja.every(k => kanjiUnlocked.includes(k)) : false;
                const zhKGot = kRule ? kRule.zh.every(k => kanjiUnlocked.includes(k)) : false;

                return `
                  <tr class="hover:bg-emerald-950/40 align-top">
                    <td class="py-2.5 pr-2 text-white font-bold whitespace-nowrap">
                      <span class="text-base mr-1">${it.emoji}</span>
                      <span class="text-[10px] text-slate-400 font-normal block">（存在 #${id}）</span>
                    </td>

                    <td class="py-2.5 px-2">
                      ${!isJa
                        ? `<button type="button" data-recognize-ja="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-800 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold transition">語として認識</button>`
                        : `<div class="text-white font-bold">${it.ja}</div>
                           ${kRule ? (jaKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${kRule.ja.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:ja" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">認識済み</div>`}`
                      }
                    </td>

                    <td class="py-2.5 px-2">
                      ${!isEn
                        ? `<button type="button" data-translate="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-sky-800 border border-sky-500/40 text-sky-200 text-[10px] font-bold transition">翻訳する</button>`
                        : `<div class="text-emerald-100 font-bold">${it.en}</div>
                           ${enRule ? (enAllGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${enRule.roots.join(", ")}</div>`
                              : `<button type="button" data-word-decompose="${id}" class="mt-1 px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[9px] font-bold transition">語源に分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">翻訳済み</div>`}`
                      }
                    </td>

                    <td class="py-2.5 pl-2">
                      ${!isZh
                        ? `<button type="button" data-translate-zh="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-amber-800 border border-amber-500/40 text-amber-200 text-[10px] font-bold transition">翻訳する</button>`
                        : `<div class="text-amber-100 font-bold">${it.zh}</div>
                           ${kRule ? (zhKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${kRule.zh.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:zh" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">翻訳済み</div>`}`
                      }
                    </td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll("[data-recognize-ja]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.recognizeJa;
      if (!Array.isArray(state.jaRecognizedIds)) state.jaRecognizedIds = [];
      if (!state.jaRecognizedIds.includes(id)) {
        state.jaRecognizedIds.push(id);
        ctx.toast(`日本語の語として認識: 「${items[id].ja}」`, "success");
        ctx.saveState();
        ctx.renderMode();
      }
    });
  });

  container.querySelectorAll("[data-translate]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.translate;
      if (!Array.isArray(state.translatedIds)) state.translatedIds = [];
      if (!state.translatedIds.includes(id)) {
        state.translatedIds.push(id);
        ctx.toast(`英語へ翻訳: ${items[id].en}`, "success");
        ctx.saveState();
        ctx.renderMode();
      }
    });
  });

  container.querySelectorAll("[data-translate-zh]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.translateZh;
      if (!Array.isArray(state.zhTranslatedIds)) state.zhTranslatedIds = [];
      if (!state.zhTranslatedIds.includes(id)) {
        state.zhTranslatedIds.push(id);
        ctx.toast(`中国語へ翻訳: ${items[id].zh}`, "success");
        ctx.saveState();
        ctx.renderMode();
      }
    });
  });

  container.querySelectorAll("[data-kanji-decompose]").forEach(b => {
    b.addEventListener("click", () => {
      const [id, lang] = b.dataset.kanjiDecompose.split(":");
      const rule = kanjiDecomposeRules[id];
      if (!rule || !rule[lang]) return;
      if (!Array.isArray(state.kanjiUnlocked)) state.kanjiUnlocked = [];
      const newly = [];
      rule[lang].forEach(k => {
        if (!state.kanjiUnlocked.includes(k)) {
          state.kanjiUnlocked.push(k);
          newly.push(k);
        }
      });
      if (newly.length > 0) {
        ctx.toast(`漢字分解成功！ 「${newly.join("・")}」を獲得`, "success");
        ctx.saveState();
        ctx.renderMode();
      } else {
        ctx.toast("この語の漢字パーツはすでに獲得済みです。", "info");
      }
    });
  });

  container.querySelectorAll("[data-word-decompose]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.wordDecompose;
      const rule = wordDecomposeRules[id];
      if (!rule) return;
      if (!Array.isArray(state.rootsUnlocked)) state.rootsUnlocked = [];
      const newly = [];
      rule.roots.forEach(rt => {
        if (!state.rootsUnlocked.includes(rt)) {
          state.rootsUnlocked.push(rt);
          newly.push(rt);
        }
      });
      if (newly.length > 0) {
        ctx.toast(`語源分解成功！ ${newly.join(", ")} を獲得（${rule.note}）`, "success");
        ctx.saveState();
        ctx.renderMode();
      } else {
        ctx.toast("この単語の語源はすでに獲得済みです。", "info");
      }
    });
  });

  container.querySelectorAll("[data-root-pick]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.rootPick;
      if (!ctx.langSlots[0]) ctx.langSlots[0] = id;
      else if (!ctx.langSlots[1]) ctx.langSlots[1] = id;
      else ctx.langSlots[1] = id;
      ctx.renderMode();
    });
  });

  container.querySelectorAll("[data-lang-slot]").forEach(b => {
    b.addEventListener("click", () => {
      ctx.langSlots[Number(b.dataset.langSlot)] = null;
      ctx.renderMode();
    });
  });

  const langClearBtn = document.getElementById("lang-clear-btn");
  if (langClearBtn) {
    langClearBtn.addEventListener("click", () => {
      ctx.langSlots = [null, null];
      ctx.renderMode();
    });
  }

  const langCraftBtn = document.getElementById("lang-craft-btn");
  if (langCraftBtn) {
    langCraftBtn.addEventListener("click", () => {
      const [a, b] = ctx.langSlots;
      if (!a || !b) {
        ctx.toast("語根を2つ選んでから組み立ててください。", "warn");
        return;
      }
      const match = etymRecipes.find(r => ctx.samePair(r.a, r.b, a, b));
      if (!match) {
        ctx.toast("その組み合わせでは既知の概念が見つかりませんでした。", "warn");
        return;
      }
      if (!state.etymFound.includes(match.word)) {
        state.etymFound.push(match.word);
        if (match.type === "discipline" && match.disciplineId && !state.disciplines.includes(match.disciplineId)) {
          state.disciplines.push(match.disciplineId);
        }
        if (match.type === "blueprint" && match.targetItem && !state.blueprints.includes(match.targetItem)) {
          state.blueprints.push(match.targetItem);
        }
        ctx.toast(`新概念: ${match.ja} (${match.word}) を構築！`, "success");
        ctx.saveState();
        ctx.updateChrome();
      } else {
        ctx.toast(`${match.ja} (${match.word}) は既に構築済みです。`, "info");
      }
      ctx.langSlots = [null, null];
      ctx.renderMode();
    });
  }

  const openStarmapBtn = document.getElementById("open-starmap-btn");
  if (openStarmapBtn) {
    openStarmapBtn.addEventListener("click", () => openStarMap(ctx));
  }
}
