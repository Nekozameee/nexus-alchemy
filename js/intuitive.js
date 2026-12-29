export function renderIntuitiveMode(container, ctx) {
  const { items } = ctx.data;
  const { state, intSlots, lastMessage } = ctx;

  const slotHtml = (idx) => {
    const id = intSlots[idx];
    const item = id ? items[id] : null;
    return `
      <button type="button" data-int-slot="${idx}"
        class="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border-2 transition flex flex-col items-center justify-center gap-1 p-2 ${item ? "bg-slate-800/90 border-amber-400/70 shadow-lg" : "bg-slate-900/50 border-dashed border-slate-600 hover:border-amber-400/50"}">
        ${item ? `<span class="text-4xl">${item.emoji}</span><span class="text-xs font-bold text-white">${item.ja}</span>` : `<span class="text-xs text-slate-400">スロット ${idx + 1}</span>`}
      </button>`;
  };

  const msgTone =
    lastMessage.tone === "success" ? "bg-emerald-950/40 border-emerald-400/50 text-emerald-100" :
    lastMessage.tone === "error"   ? "bg-rose-950/40 border-rose-400/50 text-rose-100" :
    lastMessage.tone === "hint"    ? "bg-sky-950/40 border-sky-400/50 text-sky-100" :
                                     "bg-slate-900/70 border-slate-700/60 text-slate-200";

  const blueprintBanner = state.blueprints.filter(id => !state.discovered.includes(id)).map(id => `
    <div class="rounded-2xl bg-emerald-950/40 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
      <span>📐</span><span><strong>設計図（仮説）:</strong> 『${items[id].ja}』が存在しそうです。レンズを組み合わせて作ってみよう！</span>
    </div>
  `).join("");

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pop-in">
      <section class="lg:col-span-5 glass-intuitive p-5 space-y-4 shadow-2xl">
        <div>
          <h2 class="text-base font-extrabold text-amber-200">🔥 直感アトリエ</h2>
          <p class="text-xs text-slate-400 mt-0.5">2つの要素をタップして混ぜ合わせ、世界を広げよう。</p>
        </div>

        ${blueprintBanner}

        <div class="flex items-center justify-center gap-3 py-2">
          ${slotHtml(0)}
          <span class="text-2xl font-bold text-amber-300/70">＋</span>
          ${slotHtml(1)}
        </div>

        <div class="flex gap-2">
          <button id="int-combine-btn" type="button" class="flex-1 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 active:scale-[0.98] text-white font-extrabold text-sm shadow-lg transition">
            ✨ 錬成する！
          </button>
          <button id="int-clear-btn" type="button" class="px-4 py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-700 border border-slate-600/50 text-xs font-bold text-slate-200 transition">
            クリア
          </button>
        </div>

        <button id="int-hint-btn" type="button" class="w-full py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold transition">
          💡 ヒントを見る（次に作れる組み合わせ）
        </button>

        <div class="rounded-2xl border p-3.5 text-xs leading-relaxed ${msgTone}">
          <div class="font-extrabold text-sm text-white mb-0.5">${lastMessage.title}</div>
          <div>${lastMessage.body}</div>
        </div>
      </section>

      <section class="lg:col-span-7 glass-intuitive p-5 space-y-3 shadow-2xl">
        <h2 class="text-base font-extrabold text-white">🎒 発見した要素</h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          ${state.discovered.map(id => {
            const it = items[id];
            return `
              <button type="button" data-int-pick="${id}"
                class="rounded-2xl bg-slate-900/75 hover:bg-slate-800 border border-slate-700/70 hover:border-amber-400/60 p-3 flex flex-col items-center gap-1 transition active:scale-95">
                <span class="text-3xl">${it.emoji}</span>
                <span class="text-xs font-bold text-white">${it.ja}</span>
              </button>`;
          }).join("")}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll("[data-int-slot]").forEach(b => {
    b.addEventListener("click", () => {
      ctx.intSlots[Number(b.dataset.intSlot)] = null;
      ctx.renderMode();
    });
  });

  container.querySelectorAll("[data-int-pick]").forEach(b => {
    b.addEventListener("click", () => {
      const id = b.dataset.intPick;
      if (!ctx.intSlots[0]) ctx.intSlots[0] = id;
      else if (!ctx.intSlots[1]) ctx.intSlots[1] = id;
      else ctx.intSlots[1] = id;
      ctx.renderMode();
    });
  });

  document.getElementById("int-clear-btn").addEventListener("click", () => {
    ctx.intSlots = [null, null];
    ctx.renderMode();
  });

  document.getElementById("int-combine-btn").addEventListener("click", () => handleIntuitiveCombine(ctx));
  document.getElementById("int-hint-btn").addEventListener("click", () => showIntuitiveHint(ctx));
}

function handleIntuitiveCombine(ctx) {
  const [a, b] = ctx.intSlots;
  const { items, intuitiveRecipes } = ctx.data;
  if (!a || !b) {
    ctx.lastMessage = { tone: "warn", title: "要素が足りません", body: "スロットに2つの要素を入れてから錬成してください。" };
    ctx.renderMode();
    return;
  }

  const match = intuitiveRecipes.find(r => ctx.samePair(r.a, r.b, a, b));
  if (!match) {
    ctx.lastMessage = {
      tone: "error",
      title: "反応なし…",
      body: `<strong>${items[a].ja} ＋ ${items[b].ja}</strong> では何も起きませんでした。別の組み合わせを試してみよう！`
    };
    ctx.intSlots = [null, null];
    ctx.renderMode();
    return;
  }

  const newlyFound = [];
  if (!ctx.state.discovered.includes(match.out)) {
    ctx.state.discovered.push(match.out);
    newlyFound.push(match.out);
  }

  const bpFound = [];
  if (Array.isArray(match.byproducts)) {
    match.byproducts.forEach(bp => {
      if (!ctx.state.discovered.includes(bp)) {
        ctx.state.discovered.push(bp);
        newlyFound.push(bp);
        bpFound.push(bp);
      }
    });
  }

  const mainItem = items[match.out];
  const bpText = bpFound.length > 0
    ? `<div class="mt-1 text-emerald-300">同時発見（副産物）: ${bpFound.map(id => `${items[id].emoji} ${items[id].ja}`).join(" / ")}</div>`
    : "";

  ctx.lastMessage = {
    tone: "success",
    title: newlyFound.length > 0 ? `✨ 新発見: ${mainItem.emoji} ${mainItem.ja}` : `${mainItem.emoji} ${mainItem.ja}（発見済み）`,
    body: `${match.note}${bpText}`
  };

  if (newlyFound.length > 0) {
    ctx.toast(`発見！ ${newlyFound.map(id => items[id].ja).join("・")}`, "success");
    if (typeof ctx.showDiscovery === "function") {
      ctx.showDiscovery(mainItem, {
        note: match.note || "",
        byproducts: bpFound.map(id => items[id]).filter(Boolean)
      });
    }
  }

  if (match.out === "science" && !ctx.state.scienceUnlocked) {
    ctx.state.scienceUnlocked = true;
    ctx.openCelebrate(
      "🌌",
      "「科学」が誕生しました！",
      "観察と記録が積み重なり、世界を分解・再構成する知性が目覚めました。<br>下部のドックから <strong>🧪 化学ラボ</strong> と <strong>🔤 言語書斎</strong> が使えるようになります！"
    );
  }

  ctx.intSlots = [null, null];
  ctx.saveState();
  ctx.updateChrome();
  ctx.renderMode();
}

function showIntuitiveHint(ctx) {
  const { items, intuitiveRecipes } = ctx.data;
  const candidate = intuitiveRecipes.find(r =>
    ctx.state.discovered.includes(r.a) &&
    ctx.state.discovered.includes(r.b) &&
    (
      !ctx.state.discovered.includes(r.out) ||
      (Array.isArray(r.byproducts) && r.byproducts.some(bp => !ctx.state.discovered.includes(bp)))
    )
  );

  if (candidate) {
    ctx.lastMessage = {
      tone: "hint",
      title: "💡 ヒント",
      body: `<strong>${items[candidate.a].emoji} ${items[candidate.a].ja} ＋ ${items[candidate.b].emoji} ${items[candidate.b].ja}</strong> を混ぜてみよう！`
    };
  } else {
    ctx.lastMessage = {
      tone: "hint",
      title: "💡 すべての直感レシピを発見済み！",
      body: "🧪 化学ラボや 🔤 言語書斎でさらに知識を広げてみよう。"
    };
  }
  ctx.renderMode();
}
