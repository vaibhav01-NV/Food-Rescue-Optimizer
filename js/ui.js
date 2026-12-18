/**
 * DOM rendering helpers for Food Rescue Optimizer.
 * Uses explicit HTML escaping for all user-supplied text.
 */

import { getAllocationRows } from "./algorithms.js";
import { renderComparisonBarChart, renderFlowNetworkSvg } from "./charts.js";
import { SCENARIO_LIST } from "./scenarios.js";
import { escapeHtml } from "./validation.js";

function formatNumber(n) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function showToast(message, variant = "success") {
  const region = document.getElementById("toast-region");
  if (!region) return;
  const el = document.createElement("div");
  el.className = `toast ${variant === "error" ? "is-error" : variant === "warning" ? "is-warning" : ""}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

export function renderProfileChip(state) {
  const dot = document.getElementById("header-profile-dot");
  const label = document.getElementById("header-profile-label");
  if (!dot || !label) return;

  const p = state.userProfile;
  if (!p || p.role === "demo") {
    dot.className = "profile-chip-dot is-demo";
    label.textContent = "Demo · Switch Role";
  } else if (p.role === "donor") {
    dot.className = "profile-chip-dot";
    label.textContent = `${p.isDemoProfile ? "Demo Donor" : "Donor"} · ${p.orgName}`;
  } else {
    dot.className = "profile-chip-dot is-ngo";
    label.textContent = `${p.isDemoProfile ? "Demo NGO" : "NGO"} · ${p.orgName}`;
  }
}

export function renderRoleFocusCard(state, comparison) {
  const container = document.getElementById("role-focus-card");
  if (!container) return;

  const p = state.userProfile;
  const activeResult = state.selectedAlgorithm === "greedy" ? comparison.greedy : comparison.mcmf;

  if (!p || p.role === "demo") {
    container.innerHTML = `
      <div class="role-focus-head">
        <div>
          <span class="badge badge-demo">Demo Explorer Mode · Simulated Data</span>
          <h2>Exploring the full Food Rescue Optimizer</h2>
          <p class="role-focus-meta">
            You are browsing sample donors, NGOs, and simulated unit costs without entering personal details. Choose a role anytime to personalize your view.
          </p>
        </div>
        <div class="toolbar-actions">
          <button type="button" class="btn btn-primary btn-sm js-open-profile-editor">Choose Role / Enter Profile</button>
          <a href="#workspace" class="btn btn-secondary btn-sm">Go to Optimizer</a>
        </div>
      </div>
      <div class="notice-box info">
        <strong>Local-only simulation:</strong> All calculations run in your browser using <code>localStorage</code>. Nothing entered here is sent to a server or shared with real donors or NGOs.
      </div>
    `;
    return;
  }

  const isDonor = p.role === "donor";
  const badgeHtml = isDonor
    ? `<span class="badge badge-forest">${p.isDemoProfile ? "Demo Preview · Food Donor" : "Food Donor Workspace"}</span>`
    : `<span class="badge badge-demo">${p.isDemoProfile ? "Demo Preview · NGO Representative" : "NGO Representative Workspace"}</span>`;

  if (isDonor) {
    const donorIdx = state.donors.findIndex((d) => d.id === p.entityId);
    const donor = donorIdx >= 0 ? state.donors[donorIdx] : null;
    const supply = donor ? donor.supply : p.quantity;
    const leftover = donorIdx >= 0 ? (activeResult.leftoverSupply[donorIdx] ?? supply) : supply;
    const matched = Math.max(0, supply - leftover);
    const matches = [];
    if (donorIdx >= 0) {
      state.ngos.forEach((ngo, j) => {
        const meals = activeResult.allocation[donorIdx]?.[j] ?? 0;
        if (meals > 0) {
          matches.push({
            name: ngo.name,
            location: ngo.location,
            meals,
            unitCost: state.costs[donorIdx]?.[j] ?? 0,
          });
        }
      });
    }

    container.innerHTML = `
      <div class="role-focus-head">
        <div>
          ${badgeHtml}
          <h2>Welcome, ${escapeHtml(p.contactName)} · ${escapeHtml(p.orgName)}</h2>
          <p class="role-focus-meta">
            Location: <strong>${escapeHtml(p.location)}</strong> · Active algorithm: <strong>${escapeHtml(activeResult.algorithm)}</strong> · ${p.isDemoProfile ? "Viewing sample donor data" : "Paired with demo/simulated NGOs unless you customize them below"}.
          </p>
        </div>
        <div class="toolbar-actions">
          <button type="button" class="btn btn-secondary btn-sm js-open-profile-editor">Edit Profile / Switch Role</button>
          <a href="#workspace" class="btn btn-primary btn-sm">View Full Graphs &amp; Comparison</a>
        </div>
      </div>

      <div class="role-focus-grid">
        <div>
          <div class="role-stats-row">
            <div class="role-stat-box">
              <span>Available Meals</span>
              <strong>${formatNumber(supply)}</strong>
            </div>
            <div class="role-stat-box">
              <span>Matched to NGOs</span>
              <strong class="text-forest">${formatNumber(matched)}</strong>
            </div>
            <div class="role-stat-box">
              <span>Remaining Surplus</span>
              <strong class="${leftover > 0 ? "is-amber" : ""}">${formatNumber(leftover)}</strong>
            </div>
          </div>

          <form id="role-quick-qty-form" class="role-quick-form" novalidate>
            <div class="field">
              <label for="quick-qty-input">Update available meal quantity</label>
              <input type="number" id="quick-qty-input" min="1" step="1" value="${escapeHtml(supply)}" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Update Listing</button>
          </form>
          <div id="role-quick-qty-error" class="form-error" role="alert" hidden></div>

          <p class="text-muted" style="font-size: 0.85rem; margin-top: 12px;">
            <strong>How donor matching works:</strong> The optimizer compares your listed meals against all NGO requests and simulated unit costs. With <strong>Min-Cost Max-Flow</strong>, meals can be shifted across NGOs whenever a global swap lowers total network cost. <em>Entries stay local to this browser and are not broadcast to real NGOs.</em>
          </p>
        </div>

        <div class="role-match-panel">
          <h3>Suggested NGO Matches <span class="badge badge-demo" style="margin-left: 6px; font-size: 0.65rem;">Simulated</span></h3>
          <p class="card-subtitle">Current allocation from <strong>${escapeHtml(p.orgName)}</strong> using ${escapeHtml(activeResult.algorithm)}:</p>
          ${matches.length
            ? `<ul class="role-match-list">
                ${matches
                  .map(
                    (m) => `
                  <li class="role-match-item">
                    <div>
                      <strong>${escapeHtml(m.name)}</strong>
                      <div class="text-muted" style="font-size: 0.78rem;">${escapeHtml(m.location)} · unit cost ${formatNumber(m.unitCost)} (simulated)</div>
                    </div>
                    <strong class="text-forest tabular">${formatNumber(m.meals)} meals</strong>
                  </li>
                `
                  )
                  .join("")}
              </ul>`
            : `<div class="empty-state compact" style="margin-top: 12px;">
                <p class="empty-title">No NGO matches yet</p>
                <p class="empty-desc">Add NGOs in the Optimizer below or click “Load Demo Data” to simulate matches.</p>
              </div>`}
        </div>
      </div>
    `;
  } else {
    const ngoIdx = state.ngos.findIndex((n) => n.id === p.entityId);
    const ngo = ngoIdx >= 0 ? state.ngos[ngoIdx] : null;
    const demand = ngo ? ngo.demand : p.quantity;
    const unmet = ngoIdx >= 0 ? (activeResult.unmet[ngoIdx] ?? demand) : demand;
    const allocated = Math.max(0, demand - unmet);
    const pct = demand > 0 ? Math.min(100, (allocated / demand) * 100) : 0;

    const sources = [];
    if (ngoIdx >= 0) {
      state.donors.forEach((donor, i) => {
        const meals = activeResult.allocation[i]?.[ngoIdx] ?? 0;
        if (meals > 0) {
          sources.push({
            name: donor.name,
            location: donor.location,
            meals,
            unitCost: state.costs[i]?.[ngoIdx] ?? 0,
          });
        }
      });
    }

    container.innerHTML = `
      <div class="role-focus-head">
        <div>
          ${badgeHtml}
          <h2>Welcome, ${escapeHtml(p.contactName)} · ${escapeHtml(p.orgName)}</h2>
          <p class="role-focus-meta">
            Location: <strong>${escapeHtml(p.location)}</strong> · Active algorithm: <strong>${escapeHtml(activeResult.algorithm)}</strong> · ${p.isDemoProfile ? "Viewing sample NGO request" : "Matched against demo/simulated donors unless you customize them below"}.
          </p>
        </div>
        <div class="toolbar-actions">
          <button type="button" class="btn btn-secondary btn-sm js-open-profile-editor">Edit Profile / Switch Role</button>
          <a href="#workspace" class="btn btn-primary btn-sm">View Full Graphs &amp; Comparison</a>
        </div>
      </div>

      <div class="role-focus-grid">
        <div>
          <div class="role-stats-row">
            <div class="role-stat-box">
              <span>Meals Needed</span>
              <strong>${formatNumber(demand)}</strong>
            </div>
            <div class="role-stat-box">
              <span>Meals Allocated</span>
              <strong class="text-forest">${formatNumber(allocated)}</strong>
            </div>
            <div class="role-stat-box">
              <span>Unmet Demand</span>
              <strong class="${unmet > 0 ? "is-amber" : "text-forest"}">${formatNumber(unmet)}</strong>
            </div>
          </div>

          <div style="margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 5px; font-weight: 600;">
              <span>Request Fulfillment (${escapeHtml(activeResult.algorithm)})</span>
              <span class="tabular ${unmet > 0 ? "text-amber" : "text-forest"}">${pct.toFixed(0)}% fulfilled</span>
            </div>
            <div class="progress-track" style="height: 10px;">
              <div class="progress-fill ${unmet > 0 ? "is-partial" : ""}" style="width: ${pct.toFixed(1)}%"></div>
            </div>
          </div>

          <form id="role-quick-qty-form" class="role-quick-form" novalidate>
            <div class="field">
              <label for="quick-qty-input">Update meal quantity needed</label>
              <input type="number" id="quick-qty-input" min="1" step="1" value="${escapeHtml(demand)}" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Update Request</button>
          </form>
          <div id="role-quick-qty-error" class="form-error" role="alert" hidden></div>

          <p class="text-muted" style="font-size: 0.85rem; margin-top: 12px;">
            ${unmet > 0
              ? `<strong>Shortfall notice:</strong> ${formatNumber(unmet)} requested meals are currently unmet because total available supply in this scenario is lower than combined NGO demand.`
              : `<strong>Fully covered in this simulation:</strong> All ${formatNumber(demand)} requested meals are matched.`}
            <em>Entries stay local to this browser and are not submitted to real donors.</em>
          </p>
        </div>

        <div class="role-match-panel">
          <h3>Allocated Donor Sources <span class="badge badge-demo" style="margin-left: 6px; font-size: 0.65rem;">Simulated</span></h3>
          <p class="card-subtitle">Meals assigned to <strong>${escapeHtml(p.orgName)}</strong> using ${escapeHtml(activeResult.algorithm)}:</p>
          ${sources.length
            ? `<ul class="role-match-list">
                ${sources
                  .map(
                    (s) => `
                  <li class="role-match-item">
                    <div>
                      <strong>${escapeHtml(s.name)}</strong>
                      <div class="text-muted" style="font-size: 0.78rem;">${escapeHtml(s.location)} · unit cost ${formatNumber(s.unitCost)} (simulated)</div>
                    </div>
                    <strong class="text-forest tabular">${formatNumber(s.meals)} meals</strong>
                  </li>
                `
                  )
                  .join("")}
              </ul>`
            : `<div class="empty-state compact" style="margin-top: 12px;">
                <p class="empty-title">No donor allocations yet</p>
                <p class="empty-desc">Add donors in the Optimizer below or click “Load Demo Data” to simulate incoming supply.</p>
              </div>`}
        </div>
      </div>
    `;
  }
}

export function renderStatusBanner(state) {
  const el = document.getElementById("status-banner");
  if (!el) return;

  const storageNote = state.storageAvailable
    ? "Saved locally in this browser (localStorage)."
    : "Browser storage unavailable; changes apply for this session only.";

  if (state.isDemoData) {
    el.className = "status-banner";
    el.innerHTML = `
      <div>
        <span class="badge badge-demo" style="margin-right: 8px;">${escapeHtml(state.activeScenarioBadge || "DEMO DATA")}</span>
        <strong>You are viewing sample data with simulated unit costs (not real distances or real partners).</strong>
        Edit any entry or clear all data to model your own scenario.
      </div>
      <span style="font-size: 0.82rem;">${escapeHtml(storageNote)}</span>
    `;
  } else {
    el.className = "status-banner is-custom";
    el.innerHTML = `
      <div>
        <span class="badge badge-forest" style="margin-right: 8px;">Custom Workspace</span>
        <strong>Costs are modeled/simulated unit values unless you enter real quotes.</strong>
      </div>
      <span style="font-size: 0.82rem;">${escapeHtml(storageNote)}</span>
    `;
  }
}

export function renderScenarioPills(state) {
  const container = document.getElementById("scenario-pills");
  if (!container) return;
  container.innerHTML = SCENARIO_LIST.map((s) => {
    const active = state.isDemoData && state.activeScenarioId === s.id;
    return `
      <button type="button" class="scenario-pill ${active ? "is-active" : ""}" data-scenario="${escapeHtml(s.id)}">
        ${escapeHtml(s.label)}
      </button>
    `;
  }).join("");
}

export function renderKpis(state, comparison) {
  const container = document.getElementById("kpi-grid");
  if (!container) return;
  const activeResult = state.selectedAlgorithm === "greedy" ? comparison.greedy : comparison.mcmf;
  const totalUnmet = activeResult.unmet.reduce((sum, val) => sum + val, 0);
  const totalLeftover = activeResult.leftoverSupply.reduce((sum, val) => sum + val, 0);

  let balanceLabel = "Balanced";
  if (comparison.totalSupply === 0 && comparison.totalDemand === 0) balanceLabel = "No Data";
  else if (comparison.totalSupply > comparison.totalDemand) balanceLabel = `+${formatNumber(totalLeftover)} surplus`;
  else if (comparison.totalSupply < comparison.totalDemand) balanceLabel = "Shortage";

  container.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Meals Delivered</div>
      <div class="kpi-value">${formatNumber(activeResult.flow)}</div>
      <div class="kpi-foot">${escapeHtml(activeResult.algorithm)} · of ${formatNumber(comparison.totalSupply)} available</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Unmet Demand</div>
      <div class="kpi-value ${totalUnmet > 0 ? "is-amber" : ""}">${formatNumber(totalUnmet)}</div>
      <div class="kpi-foot">${escapeHtml(balanceLabel)} · ${formatNumber(comparison.totalDemand)} requested</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total Modeled Cost</div>
      <div class="kpi-value">${formatNumber(activeResult.cost)}</div>
      <div class="kpi-foot">${state.costMode === "legacy" ? "Legacy synthetic formula" : "Simulated unit cost"}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">MCMF vs. Greedy</div>
      <div class="kpi-value ${comparison.costSaved > 0 ? "text-forest" : ""}">
        ${comparison.costSaved > 0 ? `−${formatNumber(comparison.costSaved)}` : "0"}
      </div>
      <div class="kpi-foot">
        ${comparison.costSaved > 0
          ? `${comparison.percentSaved}% lower modeled cost`
          : "Same modeled cost on current matrix"}
      </div>
    </div>
  `;
}

export function renderAllocationTab(state, comparison) {
  const activeResult = state.selectedAlgorithm === "greedy" ? comparison.greedy : comparison.mcmf;
  const rows = getAllocationRows(activeResult, state.donors, state.ngos, state.costs);

  // Sync active algorithm toggle buttons
  const mcmfBtn = document.getElementById("algo-btn-mcmf");
  const greedyBtn = document.getElementById("algo-btn-greedy");
  if (mcmfBtn && greedyBtn) {
    mcmfBtn.classList.toggle("is-active", state.selectedAlgorithm === "mcmf");
    greedyBtn.classList.toggle("is-active", state.selectedAlgorithm === "greedy");
  }

  // Flow diagram
  const flowEl = document.getElementById("flow-diagram-container");
  if (flowEl) {
    flowEl.innerHTML = renderFlowNetworkSvg({
      donors: state.donors,
      ngos: state.ngos,
      costs: state.costs,
      result: activeResult,
      title: `${activeResult.algorithm} food allocation flow network`,
    });
  }

  // Allocation details table
  const tableEl = document.getElementById("allocation-table-container");
  if (tableEl) {
    if (!state.donors.length || !state.ngos.length) {
      tableEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">No allocation to calculate</p>
          <p class="empty-desc">Add at least one donor and one NGO, or load a demo preset to see allocations.</p>
        </div>
      `;
    } else if (!rows.length) {
      tableEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">Zero meals allocated</p>
          <p class="empty-desc">Check that donor supply and NGO demand values are positive.</p>
        </div>
      `;
    } else {
      tableEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor</th>
                <th>NGO</th>
                <th class="cell-num">Meals</th>
                <th class="cell-num">Unit Cost*</th>
                <th class="cell-num">Total Cost*</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (r) => `
                <tr>
                  <td><strong>${escapeHtml(r.donor)}</strong></td>
                  <td>${escapeHtml(r.ngo)}</td>
                  <td class="cell-num tabular">${formatNumber(r.meals)}</td>
                  <td class="cell-num tabular">${formatNumber(r.unitCost)}</td>
                  <td class="cell-num tabular">${formatNumber(r.edgeCost)}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <p class="text-muted" style="font-size: 0.78rem; margin-top: 8px;">*Simulated modeled costs, not real distances.</p>
      `;
    }
  }

  // Unmet demand table
  const unmetEl = document.getElementById("unmet-table-container");
  if (unmetEl) {
    if (!state.ngos.length) {
      unmetEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">No NGOs listed</p>
          <p class="empty-desc">Add NGOs in the Donors &amp; NGOs tab to monitor unmet demand.</p>
        </div>
      `;
    } else {
      unmetEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NGO</th>
                <th class="cell-num">Delivered / Req.</th>
                <th>Coverage</th>
                <th class="cell-num">Unmet</th>
              </tr>
            </thead>
            <tbody>
              ${state.ngos
                .map((ngo, j) => {
                  const unmet = activeResult.unmet[j] ?? ngo.demand;
                  const delivered = ngo.demand - unmet;
                  const pct = ngo.demand > 0 ? Math.min(100, (delivered / ngo.demand) * 100) : 0;
                  return `
                    <tr>
                      <td><strong>${escapeHtml(ngo.name)}</strong></td>
                      <td class="cell-num tabular">${formatNumber(delivered)} / ${formatNumber(ngo.demand)}</td>
                      <td>
                        <div class="progress-track" aria-label="${pct.toFixed(0)}% fulfilled">
                          <div class="progress-fill ${unmet > 0 ? "is-partial" : ""}" style="width: ${pct.toFixed(1)}%"></div>
                        </div>
                      </td>
                      <td class="cell-num tabular ${unmet > 0 ? "text-amber" : "text-forest"}">
                        <strong>${formatNumber(unmet)}</strong>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  // Heatmap matrix
  const matrixEl = document.getElementById("allocation-matrix-container");
  if (matrixEl) {
    if (!state.donors.length || !state.ngos.length) {
      matrixEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">Allocation matrix empty</p>
          <p class="empty-desc">Needs at least one donor and one NGO.</p>
        </div>
      `;
    } else {
      let maxMeal = 1;
      for (const row of activeResult.allocation) {
        for (const v of row) maxMeal = Math.max(maxMeal, v);
      }
      matrixEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor \\ NGO</th>
                ${state.ngos.map((n) => `<th class="cell-center">${escapeHtml(n.name)}</th>`).join("")}
                <th class="cell-num">Leftover</th>
              </tr>
            </thead>
            <tbody>
              ${state.donors
                .map((d, i) => {
                  const cells = state.ngos
                    .map((_, j) => {
                      const val = activeResult.allocation[i]?.[j] ?? 0;
                      const alpha = val > 0 ? 0.14 + (val / maxMeal) * 0.34 : 0;
                      const bg = val > 0 ? `rgba(31, 92, 72, ${alpha.toFixed(2)})` : "transparent";
                      return `<td class="matrix-heatmap-cell" style="background: ${bg};">${val > 0 ? formatNumber(val) : "—"}</td>`;
                    })
                    .join("");
                  const leftover = activeResult.leftoverSupply[i] ?? 0;
                  return `
                    <tr>
                      <td><strong>${escapeHtml(d.name)}</strong></td>
                      ${cells}
                      <td class="cell-num tabular text-muted">${formatNumber(leftover)}</td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }
}

export function renderEntitiesTab(state) {
  const ownedDonorId =
    state.userProfile && state.userProfile.role === "donor" && !state.userProfile.isDemoProfile
      ? state.userProfile.entityId
      : null;
  const ownedNgoId =
    state.userProfile && state.userProfile.role === "ngo" && !state.userProfile.isDemoProfile
      ? state.userProfile.entityId
      : null;

  const donorsEl = document.getElementById("donors-table-container");
  if (donorsEl) {
    if (!state.donors.length) {
      donorsEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">No donors added yet</p>
          <p class="empty-desc">Use the form above, import a CSV file, or click “Load Demo Data” to populate sample donors.</p>
        </div>
      `;
    } else {
      donorsEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor Name</th>
                <th>Location / Zone</th>
                <th class="cell-num">Available Meals</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${state.donors
                .map(
                  (d) => `
                <tr>
                  <td><strong>${escapeHtml(d.name)}</strong>${d.id === ownedDonorId ? `<span class="badge-you">You</span>` : ""}</td>
                  <td class="text-muted">${escapeHtml(d.location)}</td>
                  <td class="cell-num tabular">${formatNumber(d.supply)}</td>
                  <td>
                    <div class="cell-actions">
                      <button type="button" class="btn btn-secondary btn-sm js-edit-donor" data-id="${escapeHtml(d.id)}">Edit</button>
                      <button type="button" class="btn btn-danger btn-sm js-remove-donor" data-id="${escapeHtml(d.id)}">Remove</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  const ngosEl = document.getElementById("ngos-table-container");
  if (ngosEl) {
    if (!state.ngos.length) {
      ngosEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">No NGOs added yet</p>
          <p class="empty-desc">Add an NGO using the form above, import a CSV file, or load a demo scenario.</p>
        </div>
      `;
    } else {
      ngosEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NGO Name</th>
                <th>Location / Zone</th>
                <th class="cell-num">Required Meals</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${state.ngos
                .map(
                  (n) => `
                <tr>
                  <td><strong>${escapeHtml(n.name)}</strong>${n.id === ownedNgoId ? `<span class="badge-you">You</span>` : ""}</td>
                  <td class="text-muted">${escapeHtml(n.location)}</td>
                  <td class="cell-num tabular">${formatNumber(n.demand)}</td>
                  <td>
                    <div class="cell-actions">
                      <button type="button" class="btn btn-secondary btn-sm js-edit-ngo" data-id="${escapeHtml(n.id)}">Edit</button>
                      <button type="button" class="btn btn-danger btn-sm js-remove-ngo" data-id="${escapeHtml(n.id)}">Remove</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }
}

export function renderCostsTab(state) {
  const simRadio = document.getElementById("cost-mode-simulated");
  const legRadio = document.getElementById("cost-mode-legacy");
  if (simRadio) simRadio.checked = state.costMode === "simulated";
  if (legRadio) legRadio.checked = state.costMode === "legacy";

  const container = document.getElementById("cost-matrix-container");
  if (!container) return;

  if (!state.donors.length || !state.ngos.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p class="empty-title">Cost matrix needs donors and NGOs</p>
        <p class="empty-desc">Add at least one donor and one NGO to configure simulated delivery costs between them.</p>
      </div>
    `;
    return;
  }

  const disabled = state.costMode === "legacy";
  container.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Donor \\ NGO</th>
            ${state.ngos.map((n) => `<th class="cell-num">${escapeHtml(n.name)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${state.donors
            .map(
              (d, i) => `
            <tr>
              <td><strong>${escapeHtml(d.name)}</strong><br/><span class="text-muted" style="font-size: 0.78rem;">Supply: ${formatNumber(d.supply)}</span></td>
              ${state.ngos
                .map((n, j) => {
                  const val = state.costs[i]?.[j] ?? 1;
                  return `
                    <td class="cell-num">
                      <input
                        type="number"
                        class="cost-input js-cost-input"
                        min="0"
                        step="0.5"
                        value="${escapeHtml(val)}"
                        data-i="${i}"
                        data-j="${j}"
                        aria-label="Simulated unit cost from ${escapeHtml(d.name)} to ${escapeHtml(n.name)}"
                        ${disabled ? "disabled" : ""}
                      />
                    </td>
                  `;
                })
                .join("")}
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
    ${disabled
      ? `<p class="text-muted" style="font-size: 0.82rem; margin-top: 10px;">Inputs are read-only while Legacy Synthetic Formula mode is selected. Switch to Editable Simulated Costs to customize values.</p>`
      : `<p class="text-muted" style="font-size: 0.82rem; margin-top: 10px;">Tip: Non-negative integers or decimals are supported (e.g. 2, 4.5, 11). Changes recalculate allocations immediately.</p>`}
  `;
}

export function renderComparisonTab(state, comparison) {
  const calloutEl = document.getElementById("comparison-callout");
  const tableEl = document.getElementById("comparison-table-container");
  const chartsEl = document.getElementById("comparison-charts-container");
  const diffsEl = document.getElementById("route-diffs-container");

  if (!state.donors.length || !state.ngos.length) {
    const empty = `
      <div class="empty-state">
        <p class="empty-title">Nothing to compare yet</p>
        <p class="empty-desc">Add donors and NGOs or load a demo preset to compare Greedy against Min-Cost Max-Flow.</p>
      </div>
    `;
    if (calloutEl) calloutEl.innerHTML = "";
    if (tableEl) tableEl.innerHTML = empty;
    if (chartsEl) chartsEl.innerHTML = "";
    if (diffsEl) diffsEl.innerHTML = "";
    return;
  }

  if (calloutEl) {
    if (comparison.costSaved > 0) {
      calloutEl.innerHTML = `
        <div class="diff-callout">
          <div>
            <strong>Min-Cost Max-Flow saves ${formatNumber(comparison.costSaved)} simulated cost units (${comparison.percentSaved}%)</strong>
            <div style="font-size: 0.88rem; color: var(--ink-700); margin-top: 2px;">
              Both algorithms deliver ${formatNumber(comparison.mcmf.flow)} meals, but Min-Cost Max-Flow avoids Greedy’s locally optimal trap by reassigning ${comparison.routeDiffs.length} route entries.
            </div>
          </div>
          <span class="badge badge-forest">Global Optimum</span>
        </div>
      `;
    } else {
      calloutEl.innerHTML = `
        <div class="diff-callout">
          <div>
            <strong>Both algorithms achieved the same modeled cost (${formatNumber(comparison.mcmf.cost)}) on this matrix</strong>
            <div style="font-size: 0.88rem; color: var(--ink-700); margin-top: 2px;">
              Try the “Classic Greedy Trap (2×2)” preset or raise a secondary edge cost to observe Greedy becoming suboptimal.
            </div>
          </div>
          <span class="badge badge-neutral">Tie</span>
        </div>
      `;
    }
  }

  const gUnmet = comparison.greedy.unmet.reduce((a, b) => a + b, 0);
  const mUnmet = comparison.mcmf.unmet.reduce((a, b) => a + b, 0);

  if (tableEl) {
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Algorithm</th>
              <th class="cell-num">Meals Delivered</th>
              <th class="cell-num">Unmet Demand</th>
              <th class="cell-num">Total Modeled Cost*</th>
              <th>Guarantee</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Greedy</strong></td>
              <td class="cell-num tabular">${formatNumber(comparison.greedy.flow)}</td>
              <td class="cell-num tabular">${formatNumber(gUnmet)}</td>
              <td class="cell-num tabular">${formatNumber(comparison.greedy.cost)}</td>
              <td><span class="badge badge-neutral">Heuristic</span></td>
            </tr>
            <tr>
              <td><strong>Min-Cost Max-Flow</strong></td>
              <td class="cell-num tabular">${formatNumber(comparison.mcmf.flow)}</td>
              <td class="cell-num tabular">${formatNumber(mUnmet)}</td>
              <td class="cell-num tabular text-forest"><strong>${formatNumber(comparison.mcmf.cost)}</strong></td>
              <td><span class="badge badge-forest">Exact Optimum</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  if (chartsEl) {
    chartsEl.innerHTML =
      renderComparisonBarChart({
        title: "Meals Delivered",
        subtitle: "Higher is better (capped by supply and demand)",
        greedyValue: comparison.greedy.flow,
        mcmfValue: comparison.mcmf.flow,
        unit: "meals",
        lowerIsBetter: false,
      }) +
      renderComparisonBarChart({
        title: "Total Modeled Cost (Simulated)",
        subtitle: "Lower is better (sum of meals × simulated unit cost)",
        greedyValue: comparison.greedy.cost,
        mcmfValue: comparison.mcmf.cost,
        unit: "units",
        lowerIsBetter: true,
      });
  }

  if (diffsEl) {
    if (!comparison.routeDiffs.length) {
      diffsEl.innerHTML = `
        <div class="empty-state compact">
          <p class="empty-title">Identical route allocations</p>
          <p class="empty-desc">Greedy and Min-Cost Max-Flow produced the exact same donor–NGO assignment matrix for these inputs.</p>
        </div>
      `;
    } else {
      diffsEl.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Donor</th>
                <th>NGO</th>
                <th class="cell-num">Unit Cost*</th>
                <th class="cell-num">Greedy Meals</th>
                <th class="cell-num">MCMF Meals</th>
                <th class="cell-num">Shift (MCMF − Greedy)</th>
              </tr>
            </thead>
            <tbody>
              ${comparison.routeDiffs
                .map(
                  (d) => `
                <tr>
                  <td><strong>${escapeHtml(d.donor)}</strong></td>
                  <td>${escapeHtml(d.ngo)}</td>
                  <td class="cell-num tabular">${formatNumber(d.unitCost)}</td>
                  <td class="cell-num tabular">${formatNumber(d.greedyMeals)}</td>
                  <td class="cell-num tabular">${formatNumber(d.mcmfMeals)}</td>
                  <td class="cell-num tabular ${d.delta > 0 ? "delta-pos" : "delta-neg"}">
                    ${d.delta > 0 ? `+${formatNumber(d.delta)}` : formatNumber(d.delta)}
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }
}
