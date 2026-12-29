import { openStarMap } from "./map3d.js";

let deskSearch = "";
let deskOnlyPending = false;

export function renderLangMode(container, ctx) {
  const { items, etymRoots, jaMorphemes, zhMorphemes, lexicon = {} } = ctx.data;
  const { state } = ctx;
  const craftLang = state.langCraftMode || "en";
  const selected = (ctx.langSlots || []).filter(Boolean);
  const rootsUnlocked = state.rootsUnlocked || [];
  const kanjiUnlocked = state.kanjiUnlocked || [];
  const etymFoundLangs = state.etymFoundLangs || {};

  const getPool = () =>
    craftLang === "ja" ? (jaMorphemes || []).filter(m => kanjiUnlocked.includes(m.id)) :
    craftLang === "zh" ? (zhMorphemes || []).filter(m => kanjiUnlocked.includes(m.id)) :
    etymRoots.filter(r => rootsUnlocked.includes(r.id));

  const getPartObj = (id) => {
    const src = craftLang === "ja" ? jaMorphemes : craftLang === "zh" ? zhMorphemes : etymRoots;
    return (src || []).find(m => m.id === id) || { id, meaning: "" };
  };

  const availableParts = getPool();
  const allDictIds = [...new Set([...state.discovered, ...state.chemFound])];
  const translatedIds = state.translatedIds || [];
  const jaRecognizedIds = state.jaRecognizedIds || [];
  const zhTranslatedIds = state.zhTranslatedIds || [];

  // この言語で逆錬成できる語彙数（2ピース以上）
  const craftableEntries = Object.entries(lexicon).filter(([, e]) => (e[craftLang]?.parts?.length || 0) >= 2);
  const craftedInLangCount = craftableEntries.filter(([id]) => (etymFoundLangs[id] || []).includes(craftLang)).length;

  const getRowStatus = (id) => {
    const lex = lexicon[id] || {};
    const enParts = lex.en?.parts || [];
    const relRoots = lex.relatedRoots || [];
    const enUnlockable = [...new Set([...enParts, ...relRoots])];
    const jaParts = lex.ja?.parts || [];
    const zhParts = lex.zh?.parts || [];

    const isJa = jaRecognizedIds.includes(id);
    const isEn = translatedIds.includes(id);
    const isZh = zhTranslatedIds.includes(id);
    const enAllGot = enUnlockable.every(rt => rootsUnlocked.includes(rt));
    const jaKGot = jaParts.every(k => kanjiUnlocked.includes(k));
    const zhKGot = zhParts.every(k => kanjiUnlocked.includes(k));
    const isPending = !isJa || !isEn || !isZh || !enAllGot || !jaKGot || !zhKGot;

    return { lex, enParts, relRoots, enUnlockable, jaParts, zhParts, isJa, isEn, isZh, enAllGot, jaKGot, zhKGot, isPending };
  };

  const pendingCount = allDictIds.filter(id => items[id] && getRowStatus(id).isPending).length;

  const filteredIds = allDictIds.filter(id => {
    const it = items[id];
    if (!it) return false;
    if (deskOnlyPending && !getRowStatus(id).isPending) return false;
    if (deskSearch.trim()) {
      const q = deskSearch.trim().toLowerCase();
      return [id, it.ja, it.en, it.zh].some(v => (v || "").toLowerCase().includes(q));
    }
    return true;
  });

  const tabBtn = (langKey, label) => {
    const active = craftLang === langKey;
    return `<button type="button" data-lang-tab="${langKey}" class="px-3 py-1 rounded-lg text-[11px] font-bold transition border ${
      active ? "bg-emerald-600/80 border-emerald-400 text-white shadow" : "bg-slate-950/60 border-emerald-900/60 text-slate-400 hover:text-emerald-200"
    }">${label}</button>`;
  };

  const trayHtml = selected.length > 0
    ? selected.map((id, idx) => {
        const p = getPartObj(id);
        return `${idx > 0 ? `<span class="text-emerald-400 text-sm">＋</span>` : ""}
          <button type="button" data-lang-slot="${idx}" title="タップして外す"
            class="px-3 py-2 rounded-xl border border-emerald-400/70 bg-emerald-950/70 hover:bg-rose-950/60 hover:border-rose-400/60 text-center transition">
            <div class="text-sm font-bold text-white leading-tight">${p.id} <span class="text-[10px] text-emerald-300/70">×</span></div>
            <div class="text-[9px] text-emerald-300">${p.meaning || ""}</div>
          </button>`;
      }).join("")
    : `<div class="text-xs text-emerald-300/60 py-2">下のパーツを <strong>2つ以上</strong> タップして並べよう</div>`;

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pop-in">
      <!-- 左：語源・形態素トレイ（可変ピース） -->
      <section class="lg:col-span-5 panel-lang p-5 space-y-4">
        <div class="border-b border-emerald-400/20 pb-2 flex items-start justify-between gap-2">
          <div>
            <h2 class="text-base font-bold text-emerald-200">語源・形態素の再構成</h2>
            <p class="text-[11px] text-slate-300/80 mt-0.5 leading-relaxed">
              辞書（roots.json）の語源構成と一致する組み合わせ（順不同・2〜5ピース）で単語を照合・構築します。
            </p>
          </div>
          <button id="open-starmap-btn" type="button" class="shrink-0 px-3 py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/50 text-indigo-200 text-xs font-bold transition flex items-center gap-1 shadow">
            <span>🌌</span><span>3D星図</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 bg-slate-950/50 p-1 rounded-xl border border-emerald-900/50">
            ${tabBtn("en", "English")}
            ${tabBtn("ja", "日本語")}
            ${tabBtn("zh", "中文")}
          </div>
          <div class="text-[11px] text-emerald-300/90 font-mono">構築: ${craftedInLangCount} / ${craftableEntries.length}</div>
        </div>

        <div class="min-h-[76px] p-3 rounded-2xl border-2 border-dashed border-emerald-700/60 bg-slate-950/40 flex flex-wrap items-center justify-center gap-2">
          ${trayHtml}
        </div>

        <div class="flex gap-2">
          <button id="lang-craft-btn" type="button" class="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs shadow transition">
            照合して構築する（${selected.length}ピース）
          </button>
          <button id="lang-clear-btn" type="button" class="px-3 py-2.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-emerald-800 text-xs text-slate-200 transition">
            クリア
          </button>
        </div>

        <div class="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1 max-h-60 overflow-y-auto pr-1">
          ${availableParts.length > 0 ? availableParts.map(r => `
            <button type="button" data-root-pick="${r.id}"
              class="p-2 rounded-lg bg-slate-950/60 hover:bg-emerald-900/50 border border-emerald-700/50 text-center transition active:scale-95">
              <div class="text-xs font-bold text-emerald-100">${r.id}</div>
              <div class="text-[9px] text-emerald-300/80">${r.meaning}</div>
            </button>`).join("") : `
            <div class="col-span-full text-[11px] text-slate-400 py-3 text-center border border-dashed border-slate-700/70 rounded-xl">
              まだこの言語のパーツがありません。<br>右のデスクで翻訳・分解してみよう！
            </div>`}
        </div>
      </section>

      <!-- 右：多言語変換・分解デスク -->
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
              pendingCount > 0 ? "bg-amber-600/90 hover:bg-amber-500 border-amber-400 text-white" : "bg-slate-800/70 border-slate-700 text-slate-400 cursor-default"
            }" ${pendingCount === 0 ? "disabled" : ""}>
            <span>⚡</span><span>未完了を一括で翻訳・分解</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <input id="desk-search-input" type="text" value="${deskSearch.replace(/"/g, "&quot;")}"
            placeholder="要素名・IDで検索..."
            class="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-950/70 border border-emerald-800/70 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400" />
          <button id="desk-filter-pending-btn" type="button"
            class="px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              deskOnlyPending ? "bg-emerald-700/80 border-emerald-400 text-white" : "bg-slate-950/60 border-emerald-900/70 text-slate-300 hover:text-white"
            }">未完了のみ表示</button>
        </div>

        <div class="overflow-auto max-h-[420px] rounded-xl border border-emerald-900/50 bg-slate-950/30 pr-1">
          <table class="w-full text-xs text-left border-collapse">
            <thead class="sticky top-0 z-10 bg-slate-900/95 backdrop-blur border-b border-emerald-400/25 text-emerald-300">
              <tr>
                <th class="py-2 pl-3 pr-2">存在</th>
                <th class="py-2 px-2">日本語 (ja)</th>
                <th class="py-2 px-2">English (en)</th>
                <th class="py-2 pl-2 pr-3">中文 (zh)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-emerald-900/40">
              ${filteredIds.length > 0 ? filteredIds.map(id => {
                const it = items[id];
                const st = getRowStatus(id);
                const jaLabel = st.lex.ja?.word || it.ja || id;
                const enLabel = st.lex.en?.word || it.en || id;
                const zhLabel = st.lex.zh?.word || it.zh || id;
                const enBtnText = st.enParts.length > 0 ? "語源分解" : "古典語根を抽出";

                return `
                  <tr class="hover:bg-emerald-950/40 align-top">
                    <td class="py-2.5 pl-3 pr-2 text-white font-bold whitespace-nowrap">
                      <span class="text-base mr-1">${it.emoji}</span>
                      <span class="text-[10px] text-slate-400 font-normal block">#${id}</span>
                    </td>
                    <td class="py-2.5 px-2">
                      ${!st.isJa
                        ? `<button type="button" data-recognize-ja="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-800 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold transition">認識</button>`
                        : `<div class="text-white font-bold">${jaLabel}</div>
                           ${st.jaParts.length > 0 ? (st.jaKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${st.jaParts.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:ja" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">認識済</div>`}`}
                    </td>
                    <td class="py-2.5 px-2">
                      ${!st.isEn
                        ? `<button type="button" data-translate="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-sky-800 border border-sky-500/40 text-sky-200 text-[10px] font-bold transition">翻訳</button>`
                        : `<div class="text-emerald-100 font-bold">${enLabel}</div>
                           ${st.enUnlockable.length > 0 ? (st.enAllGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${[
                                  st.enParts.length > 0 ? st.enParts.join(", ") : "単一語",
                                  st.relRoots.length > 0 ? `古典: ${st.relRoots.join(", ")}` : ""
                                ].filter(Boolean).join(" / ")}</div>`
                              : `<button type="button" data-word-decompose="${id}" class="mt-1 px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[9px] font-bold transition">${enBtnText}</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">単一語</div>`}`}
                    </td>
                    <td class="py-2.5 pl-2 pr-3">
                      ${!st.isZh
                        ? `<button type="button" data-translate-zh="${id}" class="px-2 py-1 rounded bg-slate-800 hover:bg-amber-800 border border-amber-500/40 text-amber-200 text-[10px] font-bold transition">翻訳</button>`
                        : `<div class="text-amber-100 font-bold">${zhLabel}</div>
                           ${st.zhParts.length > 0 ? (st.zhKGot
                              ? `<div class="text-[9px] text-emerald-300 mt-0.5">✓ ${st.zhParts.join("・")}</div>`
                              : `<button type="button" data-kanji-decompose="${id}:zh" class="mt-1 px-1.5 py-0.5 rounded bg-amber-700/80 hover:bg-amber-600 text-white text-[9px] font-bold transition">漢字分解</button>`)
                             : `<div class="text-[9px] text-slate-400 mt-0.5">翻訳済</div>`}`}
                    </td>
                  </tr>`;
              }).join("") : `<tr><td colspan="4" class="py-8 text-center text-slate-400 text-xs">条件に一致する要素がありません。</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;

  // 検索・フィルター
  const searchInput = document.getElementById("desk-search-input");
  if (searchInput) {
    searchInput.addEventListener("input", e => {
      deskSearch = e.target.value;
      const pos = e.target.selectionStart;
      ctx.renderMode();
      const next = document.getElementById("desk-search-input");
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }
  document.getElementById("desk-filter-pending-btn")?.addEventListener("click", () => {
    deskOnlyPending = !deskOnlyPending;
    ctx.renderMode();
  });

  // 一括翻訳・分解
  document.getElementById("desk-bulk-all-btn")?.addEventListener("click", () => {
    state.jaRecognizedIds ||= [];
    state.translatedIds ||= [];
    state.zhTranslatedIds ||= [];
    state.rootsUnlocked ||= [];
    state.kanjiUnlocked ||= [];
    let transCount = 0, newRoots = 0, newKanji = 0;

    allDictIds.forEach(id => {
      if (!items[id]) return;
      if (!state.jaRecognizedIds.includes(id)) { state.jaRecognizedIds.push(id); transCount++; }
      if (!state.translatedIds.includes(id)) { state.translatedIds.push(id); transCount++; }
      if (!state.zhTranslatedIds.includes(id)) { state.zhTranslatedIds.push(id); transCount++; }

      const st = getRowStatus(id);
      st.enUnlockable.forEach(rt => {
        if (!state.rootsUnlocked.includes(rt)) { state.rootsUnlocked.push(rt); newRoots++; }
      });
      [...st.jaParts, ...st.zhParts].forEach(k => {
        if (!state.kanjiUnlocked.includes(k)) { state.kanjiUnlocked.push(k); newKanji++; }
      });
    });

    if (transCount || newRoots || newKanji) {
      ctx.toast(`一括完了！ 認識・翻訳 ${transCount}件 / 新語根 ${newRoots}個 / 新形態素 ${newKanji}個`, "success");
      ctx.saveState();
      ctx.renderMode();
    }
  });

  // 言語タブ
  container.querySelectorAll("[data-lang-tab]").forEach(b => {
    b.addEventListener("click", () => {
      state.langCraftMode = b.dataset.langTab;
      ctx.langSlots = [];
      ctx.saveState();
      ctx.renderMode();
    });
  });

  // 個別の認識・翻訳・分解
  const unlockOnce = (key, id, msg) => {
    state[key] ||= [];
    if (!state[key].includes(id)) {
      state[key].push(id);
      ctx.toast(msg, "success");
      ctx.saveState();
      ctx.renderMode();
    }
  };
  container.querySelectorAll("[data-recognize-ja]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.recognizeJa;
    unlockOnce("jaRecognizedIds", id, `日本語の語として認識: 「${lexicon[id]?.ja?.word || items[id].ja}」`);
  }));
  container.querySelectorAll("[data-translate]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.translate;
    unlockOnce("translatedIds", id, `英語へ翻訳: ${lexicon[id]?.en?.word || items[id].en}`);
  }));
  container.querySelectorAll("[data-translate-zh]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.translateZh;
    unlockOnce("zhTranslatedIds", id, `中国語へ翻訳: ${lexicon[id]?.zh?.word || items[id].zh}`);
  }));
  container.querySelectorAll("[data-kanji-decompose]").forEach(b => b.addEventListener("click", () => {
    const [id, lang] = b.dataset.kanjiDecompose.split(":");
    const parts = lexicon[id]?.[lang]?.parts || [];
    state.kanjiUnlocked ||= [];
    const newly = parts.filter(k => !state.kanjiUnlocked.includes(k));
    newly.forEach(k => state.kanjiUnlocked.push(k));
    if (newly.length) {
      ctx.toast(`形態素分解成功！ 「${newly.join("・")}」を獲得`, "success");
      ctx.saveState();
      ctx.renderMode();
    }
  }));
  container.querySelectorAll("[data-word-decompose]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.wordDecompose;
    const st = getRowStatus(id);
    state.rootsUnlocked ||= [];
    const newly = st.enUnlockable.filter(rt => !state.rootsUnlocked.includes(rt));
    newly.forEach(rt => state.rootsUnlocked.push(rt));
    if (newly.length) {
      const note = st.lex.en?.note ? `（${st.lex.en.note}）` : "";
      ctx.toast(`語源獲得！ ${newly.join(", ")} ${note}`, "success");
      ctx.saveState();
      ctx.renderMode();
    }
  }));

  // トレイ操作
  container.querySelectorAll("[data-root-pick]").forEach(b => b.addEventListener("click", () => {
    ctx.langSlots = [...selected, b.dataset.rootPick];
    ctx.renderMode();
  }));
  container.querySelectorAll("[data-lang-slot]").forEach(b => b.addEventListener("click", () => {
    const next = [...selected];
    next.splice(Number(b.dataset.langSlot), 1);
    ctx.langSlots = next;
    ctx.renderMode();
  }));
  document.getElementById("lang-clear-btn")?.addEventListener("click", () => {
    ctx.langSlots = [];
    ctx.renderMode();
  });

  // 辞書逆引きによる構築
  document.getElementById("lang-craft-btn")?.addEventListener("click", () => {
    if (selected.length < 2) {
      ctx.toast("パーツを2つ以上選んでから照合してください。", "warn");
      return;
    }
    const matches = ctx.lookupByMorphs(craftLang, selected);
    if (matches.length === 0) {
      ctx.toast(`「${selected.join(" ＋ ")}」に一致する語は辞書にありませんでした。`, "warn");
      return;
    }

    state.etymFound ||= [];
    state.etymFoundLangs ||= {};
    let anyNew = false;

    matches.forEach(entry => {
      state.etymFoundLangs[entry.id] ||= [];
      const isNewConcept = !state.etymFound.includes(entry.id);
      const isNewLang = !state.etymFoundLangs[entry.id].includes(craftLang);

      if (isNewConcept) state.etymFound.push(entry.id);
      if (isNewLang) { state.etymFoundLangs[entry.id].push(craftLang); anyNew = true; }
      if (entry.type === "discipline" && entry.disciplineId && !state.disciplines.includes(entry.disciplineId)) {
        state.disciplines.push(entry.disciplineId);
      }
      if (entry.type === "blueprint" && entry.targetItem && !state.blueprints.includes(entry.targetItem)) {
        state.blueprints.push(entry.targetItem);
      }

      const word = entry[craftLang]?.word || entry.id;
      const compareLine = [entry.en?.word, entry.ja?.word, entry.zh?.word].filter(Boolean).join(" / ");
      if (isNewConcept || isNewLang) {
        ctx.toast(`構築成功(${craftLang.toUpperCase()}): ${word}`, "success");
        ctx.showDiscovery?.({
          emoji: items[entry.id]?.emoji || entry.emoji || "📘",
          ja: word,
          en: compareLine
        }, {
          note: entry.history || entry[craftLang]?.note || entry.desc || ""
        });
      } else {
        ctx.toast(`「${word}」はすでにこの言語で構築済みです。`, "info");
      }
    });

    if (anyNew) {
      ctx.saveState();
      ctx.updateChrome();
    }
    ctx.langSlots = [];
    ctx.renderMode();
  });

  document.getElementById("open-starmap-btn")?.addEventListener("click", () => openStarMap(ctx));
}
