/* Cat Champions v2.4.9 — shared expandable Home / public profile display.
 * Server effective stats are authoritative. Passive gains are effective minus
 * base; never apply a rounded percentage a second time. Special is added AFTER
 * Focus. BigInt keeps the displayed integer calculations exact.
 */
(() => {
  "use strict";
  const DISCIPLINES = [
    {id:"strength", name:"Strength", key:"core_attack", label:"Attack", target:"Core Attack", special:"special_attack", bonus:"attack"},
    {id:"guard", name:"Guard", key:"core_defense", label:"Defense", target:"Core Defense", special:"special_defense", bonus:"defense"},
    {id:"vitality", name:"Vitality", key:"max_health", label:"Health", target:"Health"},
    {id:"intellect", name:"Intellect", key:"max_knowledge", label:"Knowledge", target:"Knowledge"},
    {id:"agility", name:"Agility", key:"max_energy", label:"Energy", target:"Energy"},
  ];
  const PRIMARY = {core_attack:"strength", core_defense:"guard", strength:"strength", guard:"guard", vitality:"vitality", intellect:"intellect", agility:"agility"};
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const integer = v => /^-?\d+$/.test(String(v ?? "")) ? BigInt(v) : 0n;
  const commas = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const whole = v => commas(integer(v));
  const signed = v => (v >= 0n ? "+" : "−") + commas(v < 0n ? -v : v);
  const SCALE = 100000000n;
  // Server percentages and scores are fixed-point decimal strings.
  function units(v) {
    const m = String(v ?? "0").match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!m) return 0n;
    return (m[1] ? -1n : 1n) * (BigInt(m[2]) * SCALE + BigInt((m[3] || "").padEnd(8,"0").slice(0,8)));
  }
  function fixed(v, places, trim=false) {
    const negative = v < 0n;
    const div = 10n ** BigInt(8-places);
    const rounded = ((negative ? -v : v) + div/2n) / div;
    const factor = 10n ** BigInt(places);
    let frac = (rounded % factor).toString().padStart(places,"0");
    if (trim) frac = frac.replace(/0+$/, "");
    return (negative && rounded !== 0n ? "−" : "") + commas(rounded/factor) + (frac ? "."+frac : "");
  }
  const pct = v => (v >= 0n ? "+" : "") + fixed(v,4,true) + "%";
  const line = (label, value, cls="") => `<div class="cc-pa-calc-line ${cls}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
  let nextId = 0;
  const uniqueId = kind => `cc-pa-${kind}-${++nextId}`;
  const spacedSigned = v => signed(v).replace(/^([+−])/, "$1 ");

  function buildRow(d, data) {
    const baseStats = data.dojo_base_stats || {};
    const mods = data.dojo_passives || {};
    const detail = (data.dojo_disciplines || {})[d.id] || {};
    const hasBase = baseStats[d.key] != null;
    const base = integer(hasBase ? baseStats[d.key] : data[d.key]);
    const effective = integer(data[d.key] ?? base);
    const gain = hasBase ? effective - base : 0n;
    const disciplinePct = hasBase ? units(mods[`${d.id}_pct`] ?? detail.total_pct) : 0n;
    const capacityPct = !d.special && hasBase ? units(mods[`${d.key}_pct`]) : 0n;
    const special = d.special ? integer(data[d.special]) : 0n;
    const bonus = d.bonus ? integer(data[d.bonus]) : 0n;
    const total = effective + special + bonus;
    const focus = units(detail.score);
    const primary = PRIMARY[data.primary_trait] === d.id;
    const id = uniqueId("row");
    // Resource modifiers stack additively. Use the actual combined integer
    // gain from the server rather than reapplying the displayed percentages.
    const spacedPct = v => pct(v).replace(/^([+−])/, "$1 ");
    const passivePct = capacityPct !== 0n
      ? `${spacedPct(disciplinePct)} ${spacedPct(capacityPct)} Belt`
      : spacedPct(disciplinePct);
    const passiveLabel = capacityPct !== 0n
      ? `${d.name} ${pct(disciplinePct)}, Belt ${pct(capacityPct)}`
      : `${d.name} ${pct(disciplinePct)}`;
    // The adjusted core is already visible in combat summaries. Show only
    // its base and percentage, followed by the full total. Resources keep
    // the base + percentage = effective-capacity equation. The exact integer
    // gain remains in the accessible description, never recalculated from
    // the rounded display percentage.
    const basePart = `<span class="cc-pa-core">${whole(base)}</span>`;
    const passivePart = `<span class="cc-pa-passive-color">${esc(passivePct)}</span>`;
    const totalPart = `<span class="cc-pa-result">${whole(total)}</span>`;
    const resultPart = d.special
      ? `<span class="cc-pa-combat-total">Total: ${totalPart}</span>`
      : `<span class="cc-pa-core"><span class="cc-pa-equals">= </span>${whole(effective)}</span>`;
    const equation = d.special
      ? `<span class="cc-pa-base-formula">${basePart} ${passivePart}</span> ${resultPart}`
      : `${basePart} ${passivePart} ${resultPart}`;
    const visible = d.special
      ? `<span class="cc-pa-core">${whole(effective)}</span> <span class="cc-pa-special">${spacedSigned(special)}</span> <span class="cc-pa-bonus">${spacedSigned(bonus)}</span>`
      : totalPart;
    const description = `Base ${d.target} ${whole(base)}; ${passiveLabel}, gain ${signed(gain)}; ${d.special ? `${d.target} after discipline, before Special` : `Effective ${d.target}`} ${whole(effective)}${d.special ? `; Total ${d.label} ${whole(total)}` : ""}`;
    const star = primary ? '<span class="cc-pa-star" role="img" aria-label="Primary breed discipline">★</span>' : "";
    const showTrainingDetails = data.show_training_details !== false;
    const canExpand = showTrainingDetails || Boolean(d.special);
    const chevron = canExpand ? '<span class="cc-pa-chevron" aria-hidden="true"></span>' : '';
    const fields = `
        <span class="cc-pa-attribute-group">
          <span class="cc-pa-attribute">${d.label}</span>
          <span class="cc-pa-value"><span class="cc-pa-display">${visible}</span>${chevron}</span>
        </span>
        <span class="cc-pa-discipline-group">
          <span class="cc-pa-discipline"><img src="../assets/icons/${d.id}.svg" data-fallback="../assets/icons/${d.id}.png" width="16" height="16" alt="" draggable="false"> <span>${d.name}</span>${star ? " " + star : ""}</span>
          <span class="cc-pa-focus">${fixed(focus,4)}</span>
        </span>`;
    if (!canExpand) {
      return `<div class="cc-pa-entry" data-discipline="${d.id}"><div class="cc-pa-row" style="cursor:default">${fields}</div></div>`;
    }
    const visibleDescription = showTrainingDetails ? description : `Total ${d.label} ${whole(total)}`;
    const visibleEquation = showTrainingDetails ? equation : resultPart;
    return `<details class="cc-pa-entry${d.special ? " cc-pa-combat" : ""}" id="${id}" data-discipline="${d.id}">
      <summary class="cc-pa-row">${fields}</summary>
      <div class="cc-pa-breakdown"><div class="cc-pa-equation" role="img" aria-label="${esc(visibleDescription)}">${visibleEquation}</div></div>
    </details>`;
  }
  function render(data) {
    const rows = DISCIPLINES.map(d => buildRow(d, data)).join("");
    return `<section class="cc-pa-panel profile-section" aria-label="Attributes and disciplines">
      <div class="cc-pa-head"><div class="cc-pa-head-left"><span class="profile-section-title cc-pa-head-attr">Attributes</span> <button type="button" class="cc-pa-toggle" aria-expanded="false">Expand All</button></div> <span class="profile-section-title cc-pa-head-disc">Disciplines</span></div>
      ${rows}
    </section>`;
  }
  // Preserve lifetime ratio information, but reveal it inline on click only.
  function ratio(numerator, denominator, isPercent) {
    if (denominator <= 0n) return "—";
    const scaled = (numerator * (isPercent ? 10000n : 100n) + denominator/2n) / denominator;
    return commas(scaled/100n) + "." + String(scaled%100n).padStart(2,"0") + (isPercent ? "%" : "");
  }
  function renderStats(data) {
    const wins = integer(data.fights_won), losses = integer(data.fights_lost), kills = integer(data.kills), deaths = integer(data.deaths);
    const winId = uniqueId("win-ratio"), killId = uniqueId("kill-ratio");
    const stat = (label, value, id) => `<div class="cc-pa-stat"><span>${label}</span> ${id ? `<button type="button" class="cc-pa-stat-value cc-pa-ratio-toggle" aria-controls="${id}" aria-expanded="false" aria-label="${label}: ${whole(value)}; toggle ratios">${whole(value)}</button>` : `<span class="cc-pa-stat-value">${whole(value)}</span>`}</div>`;
    return `<section class="cc-pa-stats profile-section" aria-label="Lifetime statistics"><div class="profile-section-title">Stats</div><div class="cc-pa-stats-grid">
      ${stat("Fights Won",wins,winId)}${stat("Fights Lost",losses,winId)}
      <div class="cc-pa-ratio" id="${winId}" hidden>${line("Win ratio",ratio(wins,wins+losses,true))}</div>
      ${stat("Kills",kills,killId)}${stat("Deaths",deaths,killId)}
      <div class="cc-pa-ratio" id="${killId}" hidden>${line("Kill ratio",ratio(kills,kills+deaths,true))}${line("K/D ratio",ratio(kills,deaths,false))}</div>
      ${stat("Jobs Completed",data.jobs_completed,null)}
    </div></section>`;
  }


  // Copy only the text the player actually selected. CSS grid/flex gaps are
  // visual, not clipboard separators. Keep partial selections, omit hidden
  // calculations and decorative controls, and retain surrounding selected text.
  function selectedText(element, range, includeClosed = false) {
    if (!element || !range.intersectsNode(element)) return "";
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let text = "", node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest("[hidden]") || !range.intersectsNode(node)) continue;
      const closed = parent.closest("details:not([open])");
      if (!includeClosed && closed && parent.closest("summary")?.parentElement !== closed) continue;
      const start = range.startContainer === node ? range.startOffset : 0;
      const end = range.endContainer === node ? range.endOffset : node.length;
      text += node.data.slice(start, end);
    }
    return text.replace(/\s+/g, " ").trim();
  }
  const pair = (label, value) => [label, value].filter(Boolean).join(": ");
  function formatSelection(section, range) {
    const read = (root, selector) => selectedText(root.querySelector(selector), range);
    const lines = [];
    if (section.classList.contains("cc-pa-panel")) {
      // Pad only paired columns, using the selected text rather than fixed
      // widths. Do not append invisible trailing spaces or pad isolated values.
      const entries = [{left: read(section, ".cc-pa-head-attr"),
        name: read(section, ".cc-pa-head-disc"), value: "", heading: true}];
      section.querySelectorAll(".cc-pa-entry").forEach(row => {
        entries.push({
          left: pair(read(row, ".cc-pa-attribute"), read(row, ".cc-pa-display")),
          name: [read(row, ".cc-pa-discipline > span:not(.cc-pa-star)"), read(row, ".cc-pa-star")].filter(Boolean).join(" "),
          value: read(row, ".cc-pa-focus"),
          equation: row.open ? read(row, ".cc-pa-equation") : ""
        });
      });
      const paired = entries.filter(e => e.left && (e.name || e.value));
      const leftWidth = Math.max(0, ...paired.map(e => e.left.length));
      const labelWidth = Math.max(0, ...paired.filter(e => !e.heading && e.name && e.value).map(e => e.name.length + 1));
      entries.forEach(e => {
        const right = e.left && e.name && e.value
          ? (e.name + ":").padEnd(labelWidth) + " " + e.value
          : pair(e.name, e.value);
        const summary = e.left && right
          ? e.left.padEnd(leftWidth) + "  |  " + right
          : e.left || right;
        if (summary) lines.push(summary);
        if (e.equation) lines.push((summary ? "  " : "") + e.equation);
      });
    } else {
      const heading = read(section, ".profile-section-title");
      if (heading) lines.push(heading);
      section.querySelectorAll(".cc-pa-stat, .cc-pa-ratio:not([hidden]) .cc-pa-calc-line").forEach(row => {
        const line = pair(selectedText(row.firstElementChild, range), selectedText(row.lastElementChild, range));
        if (line) lines.push(line);
      });
    }
    return lines.join("\n");
  }
  // Match a section's selected visible text against the native selection,
  // ignoring browser-inserted whitespace. Use original offsets to leave any
  // selected chat/comments/changelog text outside our sections unchanged.
  function compactOffsets(text) {
    let key = "";
    const offsets = [];
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i])) continue;
      key += text[i]; offsets.push(i);
    }
    return {key, offsets};
  }
  let copyBound = false;
  function bindCopy() {
    if (copyBound) return;
    copyBound = true;
    document.addEventListener("copy", event => {
      if (event.defaultPrevented || !event.clipboardData) return;
      const editable = "textarea, input, [contenteditable]:not([contenteditable='false'])";
      if (event.target?.closest?.(editable) || document.activeElement?.closest(editable)) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return;
      const range = selection.getRangeAt(0);
      const ancestor = range.commonAncestorContainer;
      const element = ancestor.nodeType === Node.ELEMENT_NODE ? ancestor : ancestor.parentElement;
      if (element?.closest(editable)) return;
      const sections = [...document.querySelectorAll(".cc-pa-panel[data-cc-pa-bound], .cc-pa-stats[data-cc-pa-bound]")]
        .filter(section => range.intersectsNode(section));
      if (!sections.length) return;
      const nativeText = selection.toString();
      if (!nativeText.trim()) return;
      const contained = sections.find(section => section.contains(range.startContainer) && section.contains(range.endContainer));
      let result = nativeText;
      if (contained) {
        const formatted = formatSelection(contained, range);
        if (!formatted) return;
        result = formatted;
      } else {
        const {key, offsets} = compactOffsets(nativeText);
        const replacements = [];
        for (const section of sections) {
          const formatted = formatSelection(section, range);
          if (!formatted) continue;
          // Chromium can include closed <details> text in Selection.toString()
          // when the range crosses a section boundary. Recognize either native
          // representation, but always output only the visible selection.
          const candidates = [...new Set([selectedText(section, range, true), selectedText(section, range)])]
            .map(text => text.replace(/\s/g, "")).filter(Boolean);
          for (const raw of candidates) {
            const start = key.indexOf(raw);
            // A partial selection may also appear in unrelated text. Do not
            // rewrite an ambiguous match or guess at an unmatched range.
            if (start < 0 || key.indexOf(raw, start + 1) !== -1) continue;
            replacements.push({start: offsets[start], end: offsets[start + raw.length - 1] + 1, formatted});
            break;
          }
        }
        replacements.sort((a,b) => b.start - a.start);
        let boundary = nativeText.length;
        for (const part of replacements) {
          if (part.end > boundary) continue;
          result = result.slice(0, part.start) + part.formatted + result.slice(part.end);
          boundary = part.start;
        }
      }
      if (result === nativeText) return;
      // Plain text is intentional for pasting into the profile comment textarea.
      // Do not copy icon images, hidden DOM, or the rich HTML of these controls.
      event.clipboardData.setData("text/plain", result);
      event.preventDefault();
    });
  }

  function attach(container) {
    if (!container) return;
    bindCopy();
    container.querySelectorAll(".cc-pa-discipline img[data-fallback]").forEach(img => {
      if (img.dataset.ccPaBound) return;
      img.dataset.ccPaBound = "1";
      const fallback = () => {
        if (!img.dataset.fallback) { img.hidden = true; return; }
        img.src = img.dataset.fallback; delete img.dataset.fallback;
      };
      img.addEventListener("error",fallback);
      if (img.complete && !img.naturalWidth) fallback();
    });
    container.querySelectorAll(".cc-pa-panel").forEach(panel => {
      if (panel.dataset.ccPaBound) return;
      panel.dataset.ccPaBound = "1";
      const rows = [...panel.querySelectorAll("details.cc-pa-entry")];
      const toggle = panel.querySelector(".cc-pa-toggle");
      if (!toggle || !rows.length) return;
      toggle.setAttribute("aria-controls", rows.map(row => row.id).join(" "));
      function sync() {
        const allOpen = rows.every(row => row.open);
        toggle.textContent = allOpen ? "Collapse All" : "Expand All";
        toggle.setAttribute("aria-expanded", String(allOpen));
      }
      // Native details/summary supports mouse, touch and keyboard. No exclusive
      // name attribute, no hover/floating UI, no scrollIntoView/focus calls.
      toggle.addEventListener("click", () => {
        const expand = !rows.every(row => row.open);
        rows.forEach(row => { row.open = expand; });
        sync();
      });
      rows.forEach(row => row.addEventListener("toggle", sync));
      sync();
    });
    container.querySelectorAll(".cc-pa-stats").forEach(stats => {
      if (stats.dataset.ccPaBound) return;
      stats.dataset.ccPaBound = "1";
      const triggers = [...stats.querySelectorAll(".cc-pa-ratio-toggle")];
      triggers.forEach(trigger => trigger.addEventListener("click", () => {
        const id = trigger.getAttribute("aria-controls");
        const region = document.getElementById(id);
        if (!region || !stats.contains(region)) return;
        region.hidden = !region.hidden;
        triggers.filter(t => t.getAttribute("aria-controls") === id).forEach(t => {
          t.setAttribute("aria-expanded", String(!region.hidden));
        });
      }));
    });
  }
  // Preserve the shared API for both pages and the older upload sequence.
  window.CCDojoProfile = {render, renderStats, attach, renderAttributes:render, renderDisciplines:()=>"", attachIcons:attach};
})();
