let slotA = null;
let slotB = null;

export function renderIntuitive(ctx) {
  const panel = document.getElementById("tab-intuitive");
  const items = ctx.state.discovered.map(id => ctx.data.elements[id]).filter(Boolean);

  panel.innerHTML = `
    <div class="card">
      <h2>直感アプローチ（経験則 ＋ 副産物）</h2>
      <div class="palette">
        ${items.map(item => `
          <button class="chip ${slotA === item.id || slotB === item.id ? "selected" : ""}" data-id="${item.id}">
            ${item.icon} ${item.label}
          </button>
        `).join("")}
      </div>
      <div class="slots">
        <div class="slot ${slotA ? "filled" : ""}">${slotA ? ctx.data.elements[slotA].label : "スロットA"}</div>
        <span>＋</span>
        <div class="slot ${slotB ? "filled" : ""}">${slotB ? ctx.data.elements[slotB].label : "スロットB"}</div>
        <button id="int-combine" class="btn" ${slotA && slotB ? "" : "disabled"}>合成</button>
        <button id="int-clear" class="btn sub">クリア</button>
      </div>
      <div id="int-result"></div>
    </div>
  `;

  panel.querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      if (!slotA) slotA = id;
      else if (!slotB) slotB = id;
      else { slotA = id; slotB = null; }
      renderIntuitive(ctx);
    });
  });

  document.getElementById("int-clear").addEventListener("click", () => {
    slotA = null; slotB = null;
    renderIntuitive(ctx);
  });

  document.getElementById("int-combine").addEventListener("click", () => {
    const recipe = ctx.data.recipes.intuitive.find(
      r => (r.a === slotA && r.b === slotB) || (r.a === slotB && r.b === slotA)
    );
    const resEl = document.getElementById("int-result");
    if (!recipe) {
      resEl.innerHTML = `<p style="color:#f87171;">この組み合わせでは新しい発見はありませんでした。</p>`;
      return;
    }
    const unlocked = [];
    if (ctx.unlockElement(recipe.result)) unlocked.push(ctx.data.elements[recipe.result].label);
    (recipe.byproducts || []).forEach(bp => {
      if (ctx.unlockElement(bp)) unlocked.push(ctx.data.elements[bp].label);
    });
    const main = ctx.data.elements[recipe.result];
    const bps = (recipe.byproducts || []).map(id => ctx.data.elements[id].label).join(" / ");
    resEl.innerHTML = `
      <div class="equation">発見: ${main.icon} ${main.label} ${bps ? `(同時発見: ${bps})` : ""}</div>
      <p style="color:var(--muted); font-size:0.9rem;">${recipe.note}</p>
    `;
    ctx.toast(unlocked.length ? `発見！ ${unlocked.join("・")}` : "すでに発見済みの組み合わせです");
    slotA = null; slotB = null;
    ctx.renderAll();
  });
}
