import { openStarMap } from "./map3d.js";

// フィルター・検索状態（再描画しても保持）
let deskSearch = "";
let deskOnlyPending = false;

export function renderLangMode(container, ctx) {
  const {
    items,
    etymRoots,
    jaMorphemes,
    zhMorphemes,
    wordDecomposeRules,
    kanjiDecomposeRules,
    etymRecipes,
    morphemeRecipes
  } = ctx.data;
  const { state, langSlots } = ctx;

  const craftLang = state.langCraftMode || "en"; // "en" | "ja" | "zh"
  const rootsUnlocked = state.rootsUnlocked || [];
  const kanjiUnlocked = state.kanjiUnlocked || [];

  const getPartsForLang = () => {
    if (craftLang === "ja") {
      return (jaMorphemes || []).filter(m => kanjiUnlocked.includes(m.id));
    }
    if (craftLang === "zh") {
      return (zhMorphemes || []).filter(m => kanjiUnlocked.includes(m.id));
    }
    return etymRoots.filter(r => rootsUnlocked.includes(r.id));
  };

  const getPartObj = (id) => {
    if (!id) return null;
    if (craftLang === "ja") return (jaMorphemes || []).find(m => m.id === id) || { id, meaning: "" };
    if (craftLang === "zh") return (zhMorphemes || []).find(m => m.id === id) || { id, meaning: "" };
    return etymRoots.find(r => r.id === id) || { id, meaning: "" };
  };

  const slotEl = (idx) => {
    const id = langSlots[idx];
    const part = getPartObj(id);
    const placeholder = craftLang === "en" ? `語根 ${idx + 1}` : `形態素 ${idx + 1}`;
    return `
      <button type="button" data-lang-slot="${idx}"
        class="px-4 py-3 min-w-[110px] rounded-xl border-2 text-center transition ${part ? "border-emerald-400/70 bg-emerald-950/60 text-white" : "border-dashed border-emerald-700/60 bg-slate-950/40 text-emerald-300/60"}">
        ${part ? `<div class="text-base font-bold">${part.id}</div><div class="text-[10px] text-emerald-300">${part.meaning || ""}</div>` : `<div class="text-xs">${placeholder}</div>`}
      </button>`;
  };

  const availableParts = getPartsForLang();
  const allDictIds = [...new Set([...state.discovered, ...state.chemFound])];
  const translatedIds = state.translatedIds || [];
  const jaRecognizedIds = state.jaRecognizedIds || [];
  const zhTranslatedIds = state.zhTranslatedIds || [];

  // 各行のステータス判定と件数カウント
  const getRowStatus = (id) => {
    const isJa = jaRecognizedIds.includes(id);
    const isEn = translatedIds.includes(id);
    const isZh = zhTranslatedIds.includes(id);
    const enRule = wordDecomposeRules[id];
    const enHasRoots = enRule && Array.isArray(enRule.roots) && enRule.roots.length > 0;
    const enAllGot = enHasRoots ? enRule.roots.every(rt => rootsUnlocked.includes(rt)) : true;
    const kRule = kanjiDecomposeRules[id];
    const jaKGot = kRule && kRule.ja ? kRule.ja.every(k => kanjiUnlocked.includes(k)) : true;
    const zhKGot = kRule && kRule.zh ? kRule.zh.every(k => kanjiUnlocked.includes(k)) : true;
    const isPending = !isJa || !isEn || !isZh || !enAllGot || !jaKGot || !zhKGot;
    return { isJa, isEn, isZh, enRule, enHasRoots, enAllGot, kRule, jaKGot, zhKGot, isPending };
  };

  const pendingCount = allDictIds.filter(id => items[id] && getRowStatus(id).isPending).length;

  // 検索＆「未完了のみ」フィルター適用
  const filteredIds = allDictIds.filter(id => {
    const it = items[id];
    if (!it) return false;
    if (deskOnlyPending && !getRowStatus(id).isPending) return false;
    if (deskSearch.trim()) {
      const q = deskSearch.trim().toLowerCase();
      return (
        id.toLowerCase().includes(q) ||
        (it.ja || "").toLowerCase().includes(q) ||
        (it.en || "").toLowerCase().includes(q) ||
        (it.zh || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabBtn = (langKey, label) => {
    const active = craftLang === langKey;
    return `
      <button type="button" data-lang-tab="${langKey}"
        class="px-3 py-1 rounded-lg text-[11px] font-bold transition border ${
          active
            ? "bg-emerald-600/80 border-emerald-400 text-white shadow"
            : "bg-slate-950/60 border-emerald-900/60 text-slate-400 hover:text-emerald-200"
        }">
        ${label}
      </button>`;
  };

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pop-in">
      <!-- 左：言語別 語源・形態素合成 -->
      <section class="lg:col-span-5 panel-lang p-5 space-y-4">
        <div class="border-b border-emerald-400/20 pb-2 flex items-start justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-emerald-200">語源・形態素合成</h2>
            <p class="text-[11px] text-slate-300/80 mt-0.5 leading-relaxed">
              言語を切り替えて、右の書斎で分解した<strong>語源・形態素</strong>から概念や学問を組み立てます。
            </p>
          </div>
          <button id="open-starmap-btn" type="button" class="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/50 text-indigo-200 text-xs font-bold transition flex items-center gap-1 shadow">
            <span>🌌</span><span>3D星図</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 bg-slate-950/50 p-1 rounded-xl border border-emerald-900/50 w-fit">
          ${tabBtn("en", "English (語根)")}
          ${tabBtn("ja", "日本語 (形態素)")}
          ${tabBtn("zh", "中文 (形態素)")}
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

        <div class="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1 max-h-60 overflow-y-auto pr-1">
          ${availableParts.length > 0 ? availableParts.map(r => `
            <button type="button" data-root-pick="${r.id}"
              class="p-2 rounded-lg bg-slate-950/60 hover:bg-emerald-900/50 border border-emerald-700/50 text-center transition">
              <div class="text-xs font-bold text-emerald-100">${r.id}</div>
              <div class="text-[9px] text-emerald-300/80">${r.meaning}</div>
            </button>`).join("") : `
            <div class="col-span-full text-[11px] text-slate-400 py-3 text-center border border-dashed border-slate-700/70 rounded-xl">
              まだこの言語の${craftLang === "en" ? "語源パーツ" : "形態素パーツ"}がありません。<br>
              右のデスクで一括翻訳・分解してみよう！
            </div>`}
        </div>
      </section>

      <!-- 右：翻訳＆語源分解テーブル（スクロール枠＋検索＋一括実行） -->
      <section class="lg:col-span-7 panel-lang p-5 space-y-3">
        <div class="border-b border-emerald-400/20 pb-2.5 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-emerald-200">多言語変換・語源分解デスク</h2>
            <p class="text-[11px] text-slate-300/80 mt-0.5">
              全 ${allDictIds.length} 件中、<span class="${pendingCount > 0 ? "text-amber-300 font-bold" : "text-emerald-300"}">未完了 ${pendingCount} 件</span>
            </p>
          </div>
          <button id="desk-bulk-all-btn" type="button"
            class="px-3 py-1.5 rounded-xl text-[11px] font-bold transition shadow flex items-center gap-1.5 border ${
              pendingCount > 0
                ? "bg-amber-600/90 hover:bg-amber-500 border-amber-400 text-white"
                : "bg-slate-800/70 border-slate-700 text-slate-400 cursor-default"
            }" ${pendingCount === 0 ? "disabled" : ""}>
            <span>⚡</span><span>未完了を一括で翻訳・分解</span>
          </button>
        </div>

        <!-- 検索＆フィルターバー -->
        <div class="flex flex-wrap items-center gap-2">
          <input id="desk-search-input" type="text" value="${deskSearch.replace(/"/g, "&quot;")}"
            placeholder="要素名・IDで検索..."
            class="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-950/70 border border-emerald-800/70 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400" />
          <button id="desk-filter-pending-btn" type="button"
            class="px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              deskOnlyPending
                ? "bg-emerald-700/80 border-emerald-400 text-white"
                : "bg-slate-950/60 border-emerald-900/70 text-slate-300 hover:text-white"
            }">
            未完了のみ表示
          </button>
        </div>

        <!-- 高さ固定＋ヘッダー固定スクロール領域 -->
        <div class="overflow-auto max-h-[420px] rounded-xl border border-emerald-900/50 bg-slate-950/30 pr-1">
          <table class="w-full text-xs text-left border-collapse">
            <thead class="sticky top-0 z-10 bg-slate-900/95 backdrop-blur border-b border-emerald-400/25 text-emerald-300">
              <tr>
                <th class="py-2 pl-3 pr-2">存在（実体）</th>
                <th class="py-2 px-2">日本語 (ja)</th>
                <th class="py-2 px-2">English (en)</th>
                <th class="py-2 pl-2 pr-3">中文 (zh)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-emerald-900/40">
              ${filteredIds.length > 0 ? filteredIds.map(id => {
                const it = items[id];
                const { isJa, isEn, isZh, enRule, enHasRoots, enAllGot, kRule, jaKGot, zhKGot } = getRowStatus(id);

                return `
                  <tr class="hover:bg-emerald-950/40 align-top">
                    <td class="py-2.5 pl-3 pr-2 text-white font-bold whitespace-nowrap">
                      <span class="text-base mr-1">${it.emoji}</span>
                      <span class="text-[10px] text-slate-400 font-normal block">#${id}</span>
                    </td>

                    <td class="py-2.5 px-2">
                      ${!isJa
                        ? `<button type="button" data-recognize-ja="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-800 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold transition">認識</button>`
                        : `<div class="text-white font-bold">${it.ja}</div>
                           ${kRule && kRule.ja ? (jaKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${kRule.ja.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:ja" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">認識済</div>`}`
                      }
                    </td>

                    <td class="py-2.5 px-2">
                      ${!isEn
                        ? `<button type="button" data-translate="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-sky-800 border border-sky-500/40 text-sky-200 text-[10px] font-bold transition">翻訳</button>`
                        : `<div class="text-emerald-100 font-bold">${it.en}</div>
                           ${enHasRoots ? (enAllGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${enRule.roots.join(", ")}</div>`
                              : `<button type="button" data-word-decompose="${id}" class="mt-1 px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[9px] font-bold transition">語源分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">単一語</div>`}`
                      }
                    </td>

                    <td class="py-2.5 pl-2 pr-3">
                      ${!isZh
                        ? `<button type="button" data-translate-zh="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-amber-800 border border-amber-500/40 text-amber-200 text-[10px] font-bold transition">翻訳</button>`
                        : `<div class="text-amber-100 font-bold">${it.zh}</div>
                           ${kRule && kRule.zh ? (zhKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${kRule.zh.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:zh" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">翻訳済</div>`}`
                      }
                    </td>
                  </tr>`;
              }).join("") : `
                <tr>
                  <td colspan="4" class="py-8 text-center text-slate-400 text-xs">
                    条件に一致する要素がありません。
                  </td>
                </tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  // 検索バー＆フィルター
  const searchInput = document.getElementById("desk-search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      deskSearch = e.target.value;
      const pos = e.target.selectionStart;
      ctx.renderMode();
      const next = document.getElementById("desk-search-input");
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  const filterBtn = document.getElementById("desk-filter-pending-btn");
  if (filterBtn) {
    filterBtn.addEventListener("click", () => {
      deskOnlyPending = !deskOnlyPending;
      ctx.renderMode();
    });
  }

  // 一括翻訳・分解ボタン
  const bulkBtn = document.getElementById("desk-bulk-all-btn");
  if (bulkBtn) {
    bulkBtn.addEventListener("click", () => {
      if (!Array.isArray(state.jaRecognizedIds)) state.jaRecognizedIds = [];
      if (!Array.isArray(state.translatedIds)) state.translatedIds = [];
      if (!Array.isArray(state.zhTranslatedIds)) state.zhTranslatedIds = [];
      if (!Array.isArray(state.rootsUnlocked)) state.rootsUnlocked = [];
      if (!Array.isArray(state.kanjiUnlocked)) state.kanjiUnlocked = [];

      let transCount = 0;
      let newRoots = 0;
      let newKanji = 0;

      allDictIds.forEach(id => {
        if (!items[id]) return;

        if (!state.jaRecognizedIds.includes(id)) {
          state.jaRecognizedIds.push(id);
          transCount++;
        }
        if (!state.translatedIds.includes(id)) {
          state.translatedIds.push(id);
          transCount++;
        }
        if (!state.zhTranslatedIds.includes(id)) {
          state.zhTranslatedIds.push(id);
          transCount++;
        }

        const enRule = wordDecomposeRules[id];
        if (enRule && Array.isArray(enRule.roots)) {
          enRule.roots.forEach(rt => {
            if (!state.rootsUnlocked.includes(rt)) {
              state.rootsUnlocked.push(rt);
              newRoots++;
            }
          });
        }

        const kRule = kanjiDecomposeRules[id];
        if (kRule) {
          ["ja", "zh"].forEach(lang => {
            if (Array.isArray(kRule[lang])) {
              kRule[lang].forEach(k => {
                if (!state.kanjiUnlocked.includes(k)) {
                  state.kanjiUnlocked.push(k);
                  newKanji++;
                }
              });
            }
          });
        }
      });

      if (transCount > 0 || newRoots > 0 || newKanji > 0) {
        ctx.toast(`一括完了！ 認識・翻訳 ${transCount}件 / 新語根 ${newRoots}個 / 新形態素 ${newKanji}個`, "success");
        ctx.saveState();
        ctx.renderMode();
      } else {
        ctx.toast("すべて翻訳・分解済みです。", "info");
      }
    });
  }

  // 言語切り替えタブ
  container.querySelectorAll("[data-lang-tab]").forEach(b => {
    b.addEventListener("click", () => {
      state.langCraftMode = b.dataset.langTab;
      ctx.langSlots = [null, null];
      ctx.saveState();
      ctx.renderMode();
    });
  });

  // 個別の認識・翻訳・分解ボタン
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
        ctx.toast(`形態素分解成功！ 「${newly.join("・")}」を獲得`, "success");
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
        ctx.toast("パーツを2つ選んでから組み立ててください。", "warn");
        return;
      }

      if (craftLang === "en") {
        const match = etymRecipes.find(r => ctx.samePair(r.a, r.b, a, b));
        if (!match) {
          ctx.toast("その語源の組み合わせでは既知の概念が見つかりませんでした。", "warn");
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
      } else {
        const pool = (morphemeRecipes || []).filter(r => r.lang === craftLang);
        const match = pool.find(r => ctx.samePair(r.a, r.b, a, b));
        if (!match) {
          ctx.toast("その形態素の組み合わせでは既知の語が見つかりませんでした。", "warn");
          return;
        }
        const key = `${craftLang}:${match.word}`;
        if (!state.etymFound.includes(key)) {
          state.etymFound.push(key);
          if (match.type === "discipline" && match.disciplineId && !state.disciplines.includes(match.disciplineId)) {
            state.disciplines.push(match.disciplineId);
          }
          ctx.toast(`新語構築(${craftLang.toUpperCase()}): 「${match.word}」— ${match.desc}`, "success");
          ctx.saveState();
          ctx.updateChrome();
        } else {
          ctx.toast(`「${match.word}」は既に構築済みです。`, "info");
        }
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
