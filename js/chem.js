let cSlotA = null;
let cSlotB = null;

export function renderChem(ctx) {
  const panel = document.getElementById("tab-chem");
  const decomposable = ctx.state.discovered
    .map(id => ctx.data.elements[id])
    .filter(e => e && e.decompChem);

  panel.innerHTML = `
    <div class="card">
      <h2>1. 分解機（純物質 → 元素）</h2>
      <div class="palette">
        ${decomposable.map(e => `
          <button class="btn chem" data-decomp="${e.id}">
            ${e.icon} ${e.label} を分解 (${e.decompChem.join(", ")})
          </button>
        `).join("")}
      </div>
    </div>

    <div class="card">
      <h2>2. 化学反応式チャンバー（分子・酸化物の合成）</h2>
      <div class="palette">
        ${ctx.state.chemTokens.length === 0 ? `<span style="color:var(--muted);">まだ元素がありません。上の分解機で抽出してください。</span>` : ""}
        ${ctx.state.chemTokens.map(tok => `
          <button class="chip ${cSlotA === tok || cSlotB === tok ? "selected" : ""}" data-tok="${tok}">
            ${tok}
          </button>
        `).join("")}
      </div>
      <div class="slots">
        <div class="slot ${cSlotA ? "filled" : ""}">${cSlotA || "物質A"}</div>
        <span>＋</span>
        <div class="slot ${cSlotB ? "filled" : ""}">${cSlotB || "物質B"}</div>
        <button id="chem-react" class="btn chem" ${cSlotA && cSlotB ? "" : "disabled"}>反応させる</button>
        <button id="chem-clear" class="btn sub">クリア</button>
      </div>
      <div id="chem-result"></div>
    </div>
  `;

  panel.querySelectorAll("[data-decomp]").forEach(btn => {
    btn.addEventListener("click", () => {
      const el = ctx.data.elements[btn.dataset.decomp];
      el.decompChem.forEach(tok => {
        if (!ctx.state.chemTokens.includes(tok)) ctx.state.chemTokens.push(tok);
      });
      ctx.save();
      ctx.toast(`${el.label} から ${el.decompChem.join(", ")} を抽出しました`);
      renderChem(ctx);
    });
  });

  panel.querySelectorAll("[data-tok]").forEach(btn => {
    btn.addEventListener("click", () => {
      const tok = btn.dataset.tok;
      if (!cSlotA) cSlotA = tok;
      else if (!cSlotB) cSlotB = tok;
      else { cSlotA = tok; cSlotB = null; }
      renderChem(ctx);
    });
  });

  document.getElementById("chem-clear").addEventListener("click", () => {
    cSlotA = null; cSlotB = null;
    renderChem(ctx);
  });

  document.getElementById("chem-react").addEventListener("click", () => {
    const recipe = ctx.data.recipes.chem.find(
      r => (r.a === cSlotA && r.b === cSlotB) || (r.a === cSlotB && r.b === cSlotA)
    );
    const resEl = document.getElementById("chem-result");
    if (!recipe) {
      resEl.innerHTML = `<p style="color:#f87171;">この組み合わせでは化学反応は起きませんでした。</p>`;
      return;
    }
    if (!ctx.state.chemTokens.includes(recipe.result)) {
      ctx.state.chemTokens.push(recipe.result);
    }
    if (recipe.unlockElement && ctx.unlockElement(recipe.unlockElement)) {
      ctx.toast(`新要素解放: ${ctx.data.elements[recipe.unlockElement].label}！`);
    } else {
      ctx.toast(`反応成功: ${recipe.equation}`);
    }
    ctx.save();
    resEl.innerHTML = `<div class="equation">${recipe.equation}</div>`;
    cSlotA = null; cSlotB = null;
    ctx.renderAll();
  });
}
