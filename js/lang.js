let lSlotA = null;
let lSlotB = null;

export function renderLang(ctx) {
  const panel = document.getElementById("tab-lang");
  const items = ctx.state.discovered.map(id => ctx.data.elements[id]).filter(Boolean);

  panel.innerHTML = `
    <div class="card">
      <h2>1. 存在 → 言語の変換（再認識）と語源分解</h2>
      <table class="lang-grid">
        <thead>
          <tr><th>要素</th><th>日本語 (ja)</th><th>English (en)</th><th>中文 (zh)</th></tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>${item.icon}</td>
              ${["ja", "en", "zh"].map(lang => renderLangCell(ctx, item, lang)).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>2. 語源パズル（分解して得たパーツのみ使用可）</h2>
      <div class="palette">
        ${ctx.state.rootsUnlocked.length === 0 ? `<span style="color:var(--muted);">まだ語源パーツがありません。上の表で変換→分解してください。</span>` : ""}
        ${ctx.state.rootsUnlocked.map(r => `
          <button class="chip ${lSlotA === r || lSlotB === r ? "selected" : ""}" data-root="${r}">
            ${r}
          </button>
        `).join("")}
      </div>
      <div class="slots">
        <div class="slot ${lSlotA ? "filled" : ""}">${lSlotA || "語源A"}</div>
        <span>＋</span>
        <div class="slot ${lSlotB ? "filled" : ""}">${lSlotB || "語源B"}</div>
        <button id="lang-combine" class="btn lang" ${lSlotA && lSlotB ? "" : "disabled"}>錬成・予測</button>
        <button id="lang-clear" class="btn sub">クリア</button>
      </div>
      <div id="lang-result"></div>
    </div>
  `;

  panel.querySelectorAll("[data-trans]").forEach(btn => {
    btn.addEventListener("click", () => {
      const [id, lang] = btn.dataset.trans.split(":");
      ctx.state.translated[id] = ctx.state.translated[id] || {};
      ctx.state.translated[id][lang] = true;
      ctx.save();
      renderLang(ctx);
    });
  });

  panel.querySelectorAll("[data-decomp]").forEach(btn => {
    btn.addEventListener("click", () => {
      const [id, lang] = btn.dataset.decomp.split(":");
      const roots = ctx.data.elements[id].langs[lang].roots || [];
      ctx.state.decomposed[id] = ctx.state.decomposed[id] || {};
      ctx.state.decomposed[id][lang] = true;
      roots.forEach(r => {
        if (!ctx.state.rootsUnlocked.includes(r)) ctx.state.rootsUnlocked.push(r);
      });
      ctx.save();
      ctx.toast(roots.length ? `語源獲得: ${roots.join(" / ")}` : "これ以上分解できる語源はありません");
      renderLang(ctx);
    });
  });

  panel.querySelectorAll("[data-root]").forEach(btn => {
    btn.addEventListener("click", () => {
      const r = btn.dataset.root;
      if (!lSlotA) lSlotA = r;
      else if (!lSlotB) lSlotB = r;
      else { lSlotA = r; lSlotB = null; }
      renderLang(ctx);
    });
  });

  document.getElementById("lang-clear").addEventListener("click", () => {
    lSlotA = null; lSlotB = null;
    renderLang(ctx);
  });

  document.getElementById("lang-combine").addEventListener("click", () => {
    const recipe = ctx.data.recipes.etym.find(
      r => (r.a === lSlotA && r.b === lSlotB) || (r.a === lSlotB && r.b === lSlotA)
    );
    const resEl = document.getElementById("lang-result");
    if (!recipe) {
      resEl.innerHTML = `<p style="color:#f87171;">この語源の組み合わせは登録されていません。</p>`;
      return;
    }
    resEl.innerHTML = `<div class="equation">${recipe.a} + ${recipe.b} → ${recipe.result}</div><p style="color:var(--muted);">${recipe.note}</p>`;
    lSlotA = null; lSlotB = null;
  });
}

function renderLangCell(ctx, item, lang) {
  const isTrans = ctx.state.translated[item.id]?.[lang];
  const isDecomp = ctx.state.decomposed[item.id]?.[lang];
  const data = item.langs[lang];
  if (!isTrans) {
    return `<td><button class="btn sub" data-trans="${item.id}:${lang}">変換</button></td>`;
  }
  const rootsHtml = isDecomp
    ? (data.roots.length ? data.roots.map(r => `<span class="badge root">${r}</span>`).join("") : `<span style="color:var(--muted);font-size:0.8rem;">最小単位</span>`)
    : `<button class="btn lang" style="padding:0.2rem 0.6rem;font-size:0.75rem;" data-decomp="${item.id}:${lang}">分解</button>`;
  return `<td><div><strong>${data.word}</strong></div><div style="margin-top:0.25rem;">${rootsHtml}</div></td>`;
}
