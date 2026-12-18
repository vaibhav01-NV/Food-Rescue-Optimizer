/**
 * Pure SVG data visualizations (zero external chart library dependencies):
 *   1. Bipartite Food Allocation Flow Network (Donors -> NGOs)
 *   2. Side-by-side Algorithm Comparison Bar Charts
 */

import { escapeHtml } from "./validation.js";

/**
 * Truncate long labels cleanly inside SVG graphics.
 */
function shortLabel(text, max = 20) {
  const str = String(text ?? "");
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

/**
 * Render an accessible bipartite flow SVG diagram linking donors to NGOs.
 */
export function renderFlowNetworkSvg({ donors, ngos, costs, result, title }) {
  if (!donors.length || !ngos.length) {
    return `
      <div class="empty-state compact">
        <p class="empty-title">Network diagram unavailable</p>
        <p class="empty-desc">Add at least one donor and one NGO to visualize allocation flows.</p>
      </div>
    `;
  }

  const maxNodes = Math.max(donors.length, ngos.length);
  const rowGap = 78;
  const topPad = 56;
  const bottomPad = 36;
  const width = 760;
  const height = Math.max(250, topPad + bottomPad + (maxNodes - 1) * rowGap + 56);

  const leftX = 195;
  const rightX = width - 195;

  const donorStep = donors.length === 1 ? 0 : (height - topPad - bottomPad - 56) / (donors.length - 1);
  const ngoStep = ngos.length === 1 ? 0 : (height - topPad - bottomPad - 56) / (ngos.length - 1);

  const donorPos = donors.map((_, i) => ({
    x: leftX,
    y: donors.length === 1 ? height / 2 : topPad + 28 + i * donorStep,
  }));
  const ngoPos = ngos.map((_, j) => ({
    x: rightX,
    y: ngos.length === 1 ? height / 2 : topPad + 28 + j * ngoStep,
  }));

  let maxMeals = 1;
  for (let i = 0; i < donors.length; i += 1) {
    for (let j = 0; j < ngos.length; j += 1) {
      maxMeals = Math.max(maxMeals, result.allocation[i]?.[j] ?? 0);
    }
  }

  // Draw inactive edges subtly, active edges boldly with curved Bezier paths
  const inactiveEdges = [];
  const activeEdges = [];
  const edgeLabels = [];

  for (let i = 0; i < donors.length; i += 1) {
    for (let j = 0; j < ngos.length; j += 1) {
      const meals = result.allocation[i]?.[j] ?? 0;
      const cost = costs[i]?.[j] ?? 0;
      const p1 = donorPos[i];
      const p2 = ngoPos[j];
      const midX = (p1.x + p2.x) / 2;
      const dPath = `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;

      if (meals > 0) {
        const strokeW = 2 + (meals / maxMeals) * 7.5;
        const opacity = 0.52 + (meals / maxMeals) * 0.42;
        activeEdges.push(`
          <path d="${dPath}" fill="none" stroke="var(--forest-600)" stroke-width="${strokeW.toFixed(1)}"
                stroke-linecap="round" opacity="${opacity.toFixed(2)}" class="flow-edge-active">
            <title>${escapeHtml(donors[i].name)} → ${escapeHtml(ngos[j].name)}: ${meals} meals (unit cost ${cost}, simulated)</title>
          </path>
        `);
        // Position label slightly staggered along the curve to avoid center pile-up
        const t = donors.length > 1 ? 0.36 + (i / (donors.length + 1)) * 0.28 : 0.5;
        const omt = 1 - t;
        const lx =
          omt * omt * omt * p1.x +
          3 * omt * omt * t * midX +
          3 * omt * t * t * midX +
          t * t * t * p2.x;
        const ly =
          omt * omt * omt * p1.y +
          3 * omt * omt * t * p1.y +
          3 * omt * t * t * p2.y +
          t * t * t * p2.y;

        edgeLabels.push(`
          <g class="flow-pill" transform="translate(${lx.toFixed(1)}, ${ly.toFixed(1)})">
            <rect x="-28" y="-11" width="56" height="22" rx="11" fill="#ffffff" stroke="var(--forest-300)" stroke-width="1"></rect>
            <text x="0" y="4" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--forest-900)">${meals} · c${cost}</text>
          </g>
        `);
      } else {
        inactiveEdges.push(
          `<path d="${dPath}" fill="none" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="4 5" opacity="0.7"></path>`
        );
      }
    }
  }

  const donorNodes = donors.map((donor, i) => {
    const p = donorPos[i];
    const leftover = result.leftoverSupply[i] ?? 0;
    const sent = donor.supply - leftover;
    return `
      <g transform="translate(14, ${(p.y - 24).toFixed(1)})">
        <rect width="174" height="48" rx="10" fill="#ffffff" stroke="var(--forest-700)" stroke-width="1.5"></rect>
        <text x="12" y="20" font-size="12" font-weight="600" fill="var(--ink-900)">${escapeHtml(shortLabel(donor.name, 21))}</text>
        <text x="12" y="36" font-size="10.5" fill="var(--ink-500)">Sent ${sent}/${donor.supply} meals</text>
      </g>
      <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="var(--forest-700)" stroke="#ffffff" stroke-width="2"></circle>
    `;
  });

  const ngoNodes = ngos.map((ngo, j) => {
    const p = ngoPos[j];
    const unmet = result.unmet[j] ?? 0;
    const received = ngo.demand - unmet;
    const stroke = unmet > 0 ? "var(--amber-600)" : "var(--sage-700)";
    const statusText = unmet > 0 ? `${received}/${ngo.demand} (${unmet} unmet)` : `${received}/${ngo.demand} fulfilled`;
    const statusFill = unmet > 0 ? "var(--amber-700)" : "var(--forest-700)";
    return `
      <circle cx="${p.x}" cy="${p.y}" r="5.5" fill="${stroke}" stroke="#ffffff" stroke-width="2"></circle>
      <g transform="translate(${rightX + 7}, ${(p.y - 24).toFixed(1)})">
        <rect width="174" height="48" rx="10" fill="#ffffff" stroke="${stroke}" stroke-width="1.5"></rect>
        <text x="12" y="20" font-size="12" font-weight="600" fill="var(--ink-900)">${escapeHtml(shortLabel(ngo.name, 21))}</text>
        <text x="12" y="36" font-size="10.5" fill="${statusFill}" font-weight="500">${escapeHtml(statusText)}</text>
      </g>
    `;
  });

  return `
    <svg class="flow-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(title)}">
      <text x="101" y="26" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="0.08em" fill="var(--ink-500)">DONORS (SUPPLY)</text>
      <text x="${width / 2}" y="26" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="0.08em" fill="var(--ink-500)">ALLOCATED MEALS · UNIT COST</text>
      <text x="${width - 101}" y="26" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="0.08em" fill="var(--ink-500)">NGOs (DEMAND)</text>
      ${inactiveEdges.join("")}
      ${activeEdges.join("")}
      ${edgeLabels.join("")}
      ${donorNodes.join("")}
      ${ngoNodes.join("")}
    </svg>
  `;
}

/**
 * Render clean horizontal comparison bars for Greedy vs Min-Cost Max-Flow.
 */
export function renderComparisonBarChart({ title, subtitle, greedyValue, mcmfValue, unit, lowerIsBetter = false }) {
  const maxVal = Math.max(1, greedyValue, mcmfValue);
  const gPct = Math.max(2, (greedyValue / maxVal) * 100);
  const mPct = Math.max(2, (mcmfValue / maxVal) * 100);

  const mcmfWins = lowerIsBetter ? mcmfValue < greedyValue : mcmfValue > greedyValue;
  const greedyWins = lowerIsBetter ? greedyValue < mcmfValue : greedyValue > mcmfValue;

  return `
    <div class="bar-chart-card">
      <div class="bar-chart-head">
        <h4>${escapeHtml(title)}</h4>
        <span class="bar-chart-sub">${escapeHtml(subtitle)}</span>
      </div>
      <div class="bar-row">
        <div class="bar-label-line">
          <span>Greedy</span>
          <strong class="tabular ${greedyWins ? "text-forest" : ""}">${greedyValue.toLocaleString()} ${escapeHtml(unit)}</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill bar-greedy" style="width: ${gPct.toFixed(1)}%"></div>
        </div>
      </div>
      <div class="bar-row">
        <div class="bar-label-line">
          <span>Min-Cost Max-Flow</span>
          <strong class="tabular ${mcmfWins ? "text-forest" : ""}">${mcmfValue.toLocaleString()} ${escapeHtml(unit)}</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill bar-mcmf" style="width: ${mPct.toFixed(1)}%"></div>
        </div>
      </div>
    </div>
  `;
}
