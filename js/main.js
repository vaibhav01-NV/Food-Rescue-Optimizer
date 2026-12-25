/**
 * Food Rescue Optimizer — Application bootstrap and event wiring.
 *
 * Manages:
 *   - Primary 5-section animated scrolling landing page (#landing-view)
 *   - Role-specific intake modal (#role-modal: Food Donor or NGO Requesting Food)
 *   - Full interactive optimizer workspace (#app-view) with all preserved features
 */

import {
  buildLegacySyntheticMatrix,
  compareAlgorithms,
  getAllocationRows,
} from "./algorithms.js";
import {
  buildAllocationsCsv,
  buildComparisonCsv,
  buildCostMatrixCsv,
  buildDonorsCsv,
  buildNgosCsv,
  downloadCsv,
  parseEntityCsv,
} from "./csv.js";
import { initLandingMotion } from "./motion.js";
import {
  applyUserProfile,
  clearAllState,
  createInitialState,
  enterDemoProfile,
  getCostBasisLabel,
  loadScenarioIntoState,
  saveState,
  syncMatrixDimensions,
  updateProfileQuantity,
} from "./state.js";
import {
  renderAllocationTab,
  renderComparisonTab,
  renderCostsTab,
  renderEntitiesTab,
  renderKpis,
  renderProfileChip,
  renderRoleFocusCard,
  renderScenarioPills,
  renderStatusBanner,
  showToast,
} from "./ui.js";
import {
  escapeHtml,
  LIMITS,
  makeId,
  validateCostValue,
  validateEntity,
  validateProfileForm,
} from "./validation.js";

const state = createInitialState();
let editingDonorId = null;
let editingNgoId = null;
let pendingImport = null;
let onboardingSelectedRole = null; // "donor" | "ngo" | null
let isEditingExistingProfile = false;

function clearOnboardingErrors() {
  ["contactName", "orgName", "location", "quantity"].forEach((key) => {
    const errEl = document.getElementById(`err-profile-${key}`);
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
  });
  document
    .querySelectorAll("#onboarding-form input")
    .forEach((el) => el.classList.remove("is-invalid"));
  const roleErr = document.getElementById("role-select-error");
  if (roleErr) {
    roleErr.hidden = true;
    roleErr.textContent = "";
  }
}

function selectOnboardingRole(role) {
  onboardingSelectedRole = role === "donor" || role === "ngo" ? role : null;
  clearOnboardingErrors();

  const donorCard = document.getElementById("role-card-donor");
  const ngoCard = document.getElementById("role-card-ngo");
  const form = document.getElementById("onboarding-form");

  donorCard?.classList.toggle("is-selected", onboardingSelectedRole === "donor");
  donorCard?.setAttribute("aria-checked", String(onboardingSelectedRole === "donor"));
  ngoCard?.classList.toggle("is-selected", onboardingSelectedRole === "ngo");
  ngoCard?.setAttribute("aria-checked", String(onboardingSelectedRole === "ngo"));

  if (!onboardingSelectedRole || !form) {
    if (form) form.hidden = true;
    return;
  }

  const isDonor = onboardingSelectedRole === "donor";
  const badge = document.getElementById("onboarding-form-badge");
  badge.textContent = isDonor ? "Role: Food Donor" : "Role: NGO Requesting Food";
  badge.className = isDonor ? "badge badge-forest" : "badge badge-demo";

  document.getElementById("role-modal-heading").textContent = isEditingExistingProfile
    ? "Edit your profile or switch role"
    : isDonor
      ? "Enter your surplus food details"
      : "Enter your NGO meal request details";
  document.getElementById("onboarding-form-instructions").textContent = isDonor
    ? "We’ll add your listing locally and show how your available meals can be matched with sample NGOs."
    : "We’ll add your request locally and clearly show allocated meals and any unmet demand.";
  document.getElementById("label-profile-org-name").textContent = isDonor
    ? "Donor organization or business name"
    : "NGO name";
  document.getElementById("profile-org-name").placeholder = isDonor
    ? "e.g. North Campus Dining Hall"
    : "e.g. Hope Community Shelter";
  document.getElementById("label-profile-quantity").textContent = isDonor
    ? "Available meal quantity"
    : "Meal quantity needed";
  document.getElementById("hint-profile-quantity").textContent = isDonor
    ? "Whole number of meals available for rescue matching."
    : "Whole number of meals your NGO needs in this scenario.";
  document.getElementById("onboarding-submit-btn").textContent = isEditingExistingProfile
    ? "Save Profile Changes"
    : isDonor
      ? "Open Donor Dashboard"
      : "Open NGO Dashboard";

  form.hidden = false;
  document.getElementById("profile-contact-name")?.focus();
}

function openRoleModal({ preselectRole = null, editMode = false } = {}) {
  isEditingExistingProfile = editMode;
  clearOnboardingErrors();

  const p = state.userProfile;
  if (editMode && p && !p.isDemoProfile && (p.role === "donor" || p.role === "ngo")) {
    document.getElementById("profile-contact-name").value = p.contactName || "";
    document.getElementById("profile-org-name").value = p.orgName || "";
    document.getElementById("profile-location").value = p.location || "";
    document.getElementById("profile-quantity").value = p.quantity || "";
    selectOnboardingRole(preselectRole || p.role);
  } else {
    document.getElementById("onboarding-form")?.reset();
    selectOnboardingRole(preselectRole);
  }

  document.getElementById("role-modal").hidden = false;
}

function closeRoleModal() {
  document.getElementById("role-modal").hidden = true;
  isEditingExistingProfile = false;
}

function showLandingView() {
  document.getElementById("landing-view").hidden = false;
  document.getElementById("app-view").hidden = true;
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showAppView(scrollTargetId = "role-focus") {
  document.getElementById("landing-view").hidden = true;
  document.getElementById("app-view").hidden = false;
  renderAll();
  if (scrollTargetId === "role-focus") {
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: "smooth" });
  }
}

function setActiveTab(tabId) {
  const buttons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");
  buttons.forEach((btn) => {
    const isTarget = btn.dataset.tab === tabId;
    btn.classList.toggle("is-active", isTarget);
    btn.setAttribute("aria-selected", String(isTarget));
  });
  panels.forEach((panel) => {
    panel.hidden = panel.id !== `panel-${tabId}`;
  });
}

function getCurrentComparison() {
  return compareAlgorithms(state.donors, state.ngos, state.costs);
}

function renderAll() {
  syncMatrixDimensions(state, 3);
  const comparison = getCurrentComparison();
  renderProfileChip(state);
  renderRoleFocusCard(state, comparison);
  renderStatusBanner(state);
  renderScenarioPills(state);
  renderKpis(state, comparison);
  renderAllocationTab(state, comparison);
  renderEntitiesTab(state);
  renderCostsTab(state);
  renderComparisonTab(state, comparison);
}

function resetDonorForm() {
  editingDonorId = null;
  document.getElementById("donor-form")?.reset();
  const submit = document.getElementById("donor-submit-btn");
  if (submit) submit.textContent = "Add Donor";
  const err = document.getElementById("donor-form-error");
  if (err) {
    err.hidden = true;
    err.textContent = "";
  }
}

function resetNgoForm() {
  editingNgoId = null;
  document.getElementById("ngo-form")?.reset();
  const submit = document.getElementById("ngo-submit-btn");
  if (submit) submit.textContent = "Add NGO";
  const err = document.getElementById("ngo-form-error");
  if (err) {
    err.hidden = true;
    err.textContent = "";
  }
}

function handleLoadScenario(scenarioId, toastMsg) {
  loadScenarioIntoState(state, scenarioId);
  resetDonorForm();
  resetNgoForm();
  renderAll();
  showToast(toastMsg || "Demo scenario loaded (simulated costs).");
}

function openCsvModal(kind) {
  pendingImport = null;
  const modal = document.getElementById("csv-modal");
  const isDonor = kind === "donor";
  modal.dataset.kind = kind;
  document.getElementById("csv-modal-title").textContent = isDonor ? "Import Donors CSV" : "Import NGOs CSV";
  document.getElementById("csv-modal-desc").textContent = isDonor
    ? "Upload a CSV with headers name, location, and supply (whole numbers > 0). Invalid or duplicate rows are skipped and reported."
    : "Upload a CSV with headers name, location, and demand (whole numbers > 0). Invalid or duplicate rows are skipped and reported.";
  document.getElementById("csv-modal-sample").textContent = isDonor
    ? "name,location,supply\nCampus Dining Demo,North Sector,30\nCorner Bakery Demo,Main Street,20"
    : "name,location,demand\nCommunity Shelter Demo,West Ward,25\nEvening Kitchen Demo,Station Road,25";
  document.getElementById("csv-file-input").value = "";
  const report = document.getElementById("csv-import-report");
  report.hidden = true;
  report.innerHTML = "";
  document.getElementById("csv-modal-apply-btn").disabled = true;
  modal.hidden = false;
}

function closeCsvModal() {
  document.getElementById("csv-modal").hidden = true;
  pendingImport = null;
}

function bindEvents() {
  // Landing page role CTAs
  document.querySelectorAll(".js-open-role").forEach((btn) => {
    btn.addEventListener("click", () => {
      openRoleModal({ preselectRole: btn.dataset.role, editMode: false });
    });
  });

  // Explore Demo buttons (landing & modal)
  document.querySelectorAll(".js-explore-demo").forEach((btn) => {
    btn.addEventListener("click", () => {
      enterDemoProfile(state, "demo");
      showAppView("role-focus");
      showToast("Opened interactive demo (sample organizations & simulated costs).");
    });
  });

  document.getElementById("role-modal-demo-btn")?.addEventListener("click", () => {
    closeRoleModal();
    enterDemoProfile(state, onboardingSelectedRole || "demo");
    showAppView("role-focus");
    showToast("Exploring demo dataset (sample organizations & simulated costs).");
  });

  // Return to landing page
  document.getElementById("back-to-landing-btn")?.addEventListener("click", showLandingView);
  document.querySelectorAll(".js-go-landing").forEach((btn) => {
    btn.addEventListener("click", showLandingView);
  });

  // Role modal controls
  document.getElementById("role-modal-close")?.addEventListener("click", closeRoleModal);
  document.getElementById("onboarding-cancel-btn")?.addEventListener("click", closeRoleModal);
  document.getElementById("role-modal")?.addEventListener("click", (event) => {
    if (event.target.id === "role-modal") closeRoleModal();
  });

  document.querySelectorAll("[data-select-role]").forEach((card) => {
    card.addEventListener("click", () => selectOnboardingRole(card.dataset.selectRole));
  });

  // Clear onboarding field error as user types
  const fieldIdMap = {
    contactName: "profile-contact-name",
    orgName: "profile-org-name",
    location: "profile-location",
    quantity: "profile-quantity",
  };
  Object.entries(fieldIdMap).forEach(([key, inputId]) => {
    document.getElementById(inputId)?.addEventListener("input", (event) => {
      event.target.classList.remove("is-invalid");
      const errEl = document.getElementById(`err-profile-${key}`);
      if (errEl) {
        errEl.hidden = true;
        errEl.textContent = "";
      }
    });
  });

  // Role intake / edit profile submit
  document.getElementById("onboarding-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    clearOnboardingErrors();

    const validation = validateProfileForm({
      role: onboardingSelectedRole,
      contactName: document.getElementById("profile-contact-name").value,
      orgName: document.getElementById("profile-org-name").value,
      location: document.getElementById("profile-location").value,
      quantity: document.getElementById("profile-quantity").value,
    });

    if (!validation.ok) {
      if (validation.errors.role) {
        const rErr = document.getElementById("role-select-error");
        rErr.textContent = validation.errors.role;
        rErr.hidden = false;
      }
      Object.entries(validation.errors).forEach(([field, msg]) => {
        if (!fieldIdMap[field]) return;
        const inputEl = document.getElementById(fieldIdMap[field]);
        const errEl = document.getElementById(`err-profile-${field}`);
        inputEl?.classList.add("is-invalid");
        if (errEl) {
          errEl.textContent = msg;
          errEl.hidden = false;
        }
      });
      return;
    }

    applyUserProfile(state, validation.value);
    closeRoleModal();
    showAppView("role-focus");
    showToast(
      validation.value.role === "donor"
        ? `Donor dashboard ready for ${validation.value.orgName} (simulated matching).`
        : `NGO dashboard ready for ${validation.value.orgName} (simulated matching).`
    );
  });

  // Header & personalized card profile editor triggers
  document.getElementById("header-profile-btn")?.addEventListener("click", () => {
    openRoleModal({ editMode: true });
  });
  document.getElementById("mobile-edit-profile-btn")?.addEventListener("click", () => {
    openRoleModal({ editMode: true });
  });
  document.getElementById("role-focus-card")?.addEventListener("click", (event) => {
    if (event.target.closest(".js-open-profile-editor")) {
      openRoleModal({ editMode: true });
    }
  });

  // Quick meal quantity update inside personalized donor / NGO card
  document.getElementById("role-focus-card")?.addEventListener("submit", (event) => {
    if (event.target.id !== "role-quick-qty-form") return;
    event.preventDefault();
    const errEl = document.getElementById("role-quick-qty-error");
    const raw = document.getElementById("quick-qty-input")?.value?.trim() ?? "";
    const num = Number(raw);
    if (!raw || !Number.isFinite(num) || !Number.isInteger(num) || num <= 0 || num > LIMITS.MAX_QUANTITY) {
      errEl.textContent = `Please enter a whole number between 1 and ${LIMITS.MAX_QUANTITY.toLocaleString()} meals.`;
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    const updated = updateProfileQuantity(state, num);
    if (updated) {
      renderAll();
      showToast(`Updated quantity to ${num.toLocaleString()} meals.`);
    } else {
      showToast("Your profile entry was removed from the table. Edit profile to re-add it.", "warning");
    }
  });

  // Workspace mobile menu
  const menuBtn = document.getElementById("menu-toggle-btn");
  const mobileNav = document.getElementById("mobile-nav");
  menuBtn?.addEventListener("click", () => {
    const open = mobileNav.classList.toggle("is-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  mobileNav?.querySelectorAll("a, button").forEach((el) => {
    el.addEventListener("click", () => {
      mobileNav.classList.remove("is-open");
      menuBtn?.setAttribute("aria-expanded", "false");
    });
  });

  // Load demo triggers inside workspace
  document.getElementById("header-load-demo-btn")?.addEventListener("click", () => {
    handleLoadScenario("cityDemo", "Loaded City Demo Network (demo data, simulated costs).");
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("mobile-load-demo-btn")?.addEventListener("click", () => {
    handleLoadScenario("cityDemo", "Loaded City Demo Network (demo data, simulated costs).");
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("load-demo-btn")?.addEventListener("click", () => {
    handleLoadScenario("cityDemo", "Loaded City Demo Network (demo data, simulated costs).");
  });

  // Scenario pills + table Load buttons (delegated)
  document.addEventListener("click", (event) => {
    const pill = event.target.closest("[data-scenario]");
    if (pill) {
      const id = pill.dataset.scenario;
      handleLoadScenario(id, `Loaded scenario: ${pill.textContent.trim()}.`);
      if (pill.classList.contains("js-load-scenario")) {
        setActiveTab("comparison");
        document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
      }
    }
  });

  // Clear all data
  document.getElementById("clear-data-btn")?.addEventListener("click", () => {
    if (!state.donors.length && !state.ngos.length) {
      showToast("Workspace is already empty.", "warning");
      return;
    }
    const ok = window.confirm(
      "Clear all donors, NGOs, and cost entries from this browser? You can reload demo data anytime."
    );
    if (!ok) return;
    clearAllState(state);
    resetDonorForm();
    resetNgoForm();
    renderAll();
    showToast("All data cleared.");
  });

  // Workspace tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
  });

  // Algorithm toggle
  document.querySelectorAll("[data-algo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedAlgorithm = btn.dataset.algo === "greedy" ? "greedy" : "mcmf";
      saveState(state);
      renderAll();
    });
  });

  // Donor form submit
  document.getElementById("donor-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const errEl = document.getElementById("donor-form-error");
    const check = validateEntity({
      name: document.getElementById("donor-name").value,
      location: document.getElementById("donor-location").value,
      quantity: document.getElementById("donor-supply").value,
      kind: "donor",
      existingList: state.donors,
      ignoreId: editingDonorId,
    });
    if (!check.ok) {
      errEl.textContent = check.error;
      errEl.hidden = false;
      return;
    }
    if (editingDonorId) {
      const target = state.donors.find((d) => d.id === editingDonorId);
      if (target) Object.assign(target, check.value);
      showToast(`Updated donor "${check.value.name}".`);
    } else {
      state.donors.push({ id: makeId("d"), ...check.value });
      showToast(`Added donor "${check.value.name}".`);
    }
    state.isDemoData = false;
    syncMatrixDimensions(state, 3);
    saveState(state);
    resetDonorForm();
    renderAll();
  });

  // NGO form submit
  document.getElementById("ngo-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const errEl = document.getElementById("ngo-form-error");
    const check = validateEntity({
      name: document.getElementById("ngo-name").value,
      location: document.getElementById("ngo-location").value,
      quantity: document.getElementById("ngo-demand").value,
      kind: "ngo",
      existingList: state.ngos,
      ignoreId: editingNgoId,
    });
    if (!check.ok) {
      errEl.textContent = check.error;
      errEl.hidden = false;
      return;
    }
    if (editingNgoId) {
      const target = state.ngos.find((n) => n.id === editingNgoId);
      if (target) Object.assign(target, check.value);
      showToast(`Updated NGO "${check.value.name}".`);
    } else {
      state.ngos.push({ id: makeId("n"), ...check.value });
      showToast(`Added NGO "${check.value.name}".`);
    }
    state.isDemoData = false;
    syncMatrixDimensions(state, 3);
    saveState(state);
    resetNgoForm();
    renderAll();
  });

  // Edit / remove donor & NGO actions
  document.getElementById("donors-table-container")?.addEventListener("click", (event) => {
    const editBtn = event.target.closest(".js-edit-donor");
    const rmBtn = event.target.closest(".js-remove-donor");
    if (editBtn) {
      const donor = state.donors.find((d) => d.id === editBtn.dataset.id);
      if (!donor) return;
      editingDonorId = donor.id;
      document.getElementById("donor-name").value = donor.name;
      document.getElementById("donor-location").value = donor.location;
      document.getElementById("donor-supply").value = donor.supply;
      document.getElementById("donor-submit-btn").textContent = "Save Changes";
      document.getElementById("donor-name").focus();
    } else if (rmBtn) {
      const idx = state.donors.findIndex((d) => d.id === rmBtn.dataset.id);
      if (idx === -1) return;
      const [removed] = state.donors.splice(idx, 1);
      if (state.costs[idx]) state.costs.splice(idx, 1);
      if (editingDonorId === removed.id) resetDonorForm();
      state.isDemoData = false;
      syncMatrixDimensions(state, 3);
      saveState(state);
      renderAll();
      showToast(`Removed donor "${removed.name}".`);
    }
  });

  document.getElementById("ngos-table-container")?.addEventListener("click", (event) => {
    const editBtn = event.target.closest(".js-edit-ngo");
    const rmBtn = event.target.closest(".js-remove-ngo");
    if (editBtn) {
      const ngo = state.ngos.find((n) => n.id === editBtn.dataset.id);
      if (!ngo) return;
      editingNgoId = ngo.id;
      document.getElementById("ngo-name").value = ngo.name;
      document.getElementById("ngo-location").value = ngo.location;
      document.getElementById("ngo-demand").value = ngo.demand;
      document.getElementById("ngo-submit-btn").textContent = "Save Changes";
      document.getElementById("ngo-name").focus();
    } else if (rmBtn) {
      const idx = state.ngos.findIndex((n) => n.id === rmBtn.dataset.id);
      if (idx === -1) return;
      const [removed] = state.ngos.splice(idx, 1);
      state.costs.forEach((row) => row.splice(idx, 1));
      if (editingNgoId === removed.id) resetNgoForm();
      state.isDemoData = false;
      syncMatrixDimensions(state, 3);
      saveState(state);
      renderAll();
      showToast(`Removed NGO "${removed.name}".`);
    }
  });

  // Cost mode toggle
  document.querySelectorAll('input[name="cost-mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      state.costMode = radio.value === "legacy" ? "legacy" : "simulated";
      if (state.costMode === "legacy") {
        state.costs = buildLegacySyntheticMatrix(state.donors.length, state.ngos.length);
      }
      saveState(state);
      document.getElementById("cost-matrix-error").hidden = true;
      renderAll();
      showToast(
        state.costMode === "legacy"
          ? "Switched to legacy synthetic formula ((i+j)%4)+1."
          : "Switched to editable simulated costs."
      );
    });
  });

  // Inline editable cost matrix
  document.getElementById("cost-matrix-container")?.addEventListener("change", (event) => {
    const input = event.target.closest(".js-cost-input");
    if (!input) return;
    const i = Number(input.dataset.i);
    const j = Number(input.dataset.j);
    const errEl = document.getElementById("cost-matrix-error");
    const check = validateCostValue(input.value);
    if (!check.ok) {
      input.classList.add("is-invalid");
      errEl.textContent = `Row ${i + 1}, Column ${j + 1}: ${check.error}`;
      errEl.hidden = false;
      return;
    }
    input.classList.remove("is-invalid");
    errEl.hidden = true;
    state.costs[i][j] = check.value;
    state.isDemoData = false;
    saveState(state);
    renderAll();
  });

  // CSV Exports
  document.getElementById("export-donors-btn")?.addEventListener("click", () => {
    if (!state.donors.length) return showToast("No donors to export.", "warning");
    downloadCsv("food_rescue_donors.csv", buildDonorsCsv(state.donors));
    showToast("Exported donors CSV.");
  });
  document.getElementById("export-ngos-btn")?.addEventListener("click", () => {
    if (!state.ngos.length) return showToast("No NGOs to export.", "warning");
    downloadCsv("food_rescue_ngos.csv", buildNgosCsv(state.ngos));
    showToast("Exported NGOs CSV.");
  });
  document.getElementById("export-alloc-csv-btn")?.addEventListener("click", () => {
    const comparison = getCurrentComparison();
    const active = state.selectedAlgorithm === "greedy" ? comparison.greedy : comparison.mcmf;
    const rows = getAllocationRows(active, state.donors, state.ngos, state.costs);
    if (!rows.length) return showToast("No allocations available to export.", "warning");
    downloadCsv(
      `food_rescue_allocations_${state.selectedAlgorithm}.csv`,
      buildAllocationsCsv(rows, active.algorithm, getCostBasisLabel(state))
    );
    showToast(`Exported ${active.algorithm} allocations CSV.`);
  });
  document.getElementById("export-comparison-btn")?.addEventListener("click", () => {
    if (!state.donors.length || !state.ngos.length) {
      return showToast("Add donors and NGOs before exporting comparison.", "warning");
    }
    downloadCsv(
      "food_rescue_comparison.csv",
      buildComparisonCsv(getCurrentComparison(), getCostBasisLabel(state))
    );
    showToast("Exported comparison summary CSV.");
  });
  document.getElementById("export-costs-btn")?.addEventListener("click", () => {
    if (!state.donors.length || !state.ngos.length) return showToast("Cost matrix is empty.", "warning");
    downloadCsv("food_rescue_cost_matrix.csv", buildCostMatrixCsv(state.donors, state.ngos, state.costs));
    showToast("Exported cost matrix CSV.");
  });

  // CSV Import Modal
  document.getElementById("import-donors-btn")?.addEventListener("click", () => openCsvModal("donor"));
  document.getElementById("import-ngos-btn")?.addEventListener("click", () => openCsvModal("ngo"));
  document.getElementById("csv-modal-close")?.addEventListener("click", closeCsvModal);
  document.getElementById("csv-modal")?.addEventListener("click", (event) => {
    if (event.target.id === "csv-modal") closeCsvModal();
  });

  document.getElementById("csv-download-template-btn")?.addEventListener("click", () => {
    const kind = document.getElementById("csv-modal").dataset.kind;
    if (kind === "donor") {
      downloadCsv(
        "donors_template.csv",
        "name,location,supply\nCampus Dining Demo,North Sector,30\nCorner Bakery Demo,Main Street,20\n"
      );
    } else {
      downloadCsv(
        "ngos_template.csv",
        "name,location,demand\nCommunity Shelter Demo,West Ward,25\nEvening Kitchen Demo,Station Road,25\n"
      );
    }
  });

  function evaluateImportFile(file) {
    if (!file) return;
    const modal = document.getElementById("csv-modal");
    const kind = modal.dataset.kind;
    const mode = document.querySelector('input[name="csv-import-mode"]:checked')?.value || "append";
    const existing = mode === "replace" ? [] : kind === "donor" ? state.donors : state.ngos;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseEntityCsv(String(reader.result || ""), kind, existing);
      pendingImport = { kind, mode, ...parsed };
      const report = document.getElementById("csv-import-report");
      const errorItems = parsed.errors
        .slice(0, 8)
        .map((e) => `<li>${escapeHtml(e)}</li>`)
        .join("");
      const moreNote =
        parsed.errors.length > 8
          ? `<li>…and ${parsed.errors.length - 8} more issue(s).</li>`
          : "";
      report.innerHTML = `
        <strong>Parsed ${parsed.totalRows} row(s):</strong>
        <span class="text-forest">${parsed.valid.length} valid</span>,
        <span class="${parsed.errors.length ? "text-amber" : "text-muted"}">${parsed.errors.length} skipped</span>.
        ${errorItems ? `<ul>${errorItems}${moreNote}</ul>` : ""}
      `;
      report.hidden = false;
      document.getElementById("csv-modal-apply-btn").disabled = parsed.valid.length === 0;
    };
    reader.readAsText(file);
  }

  document.getElementById("csv-file-input")?.addEventListener("change", (event) => {
    evaluateImportFile(event.target.files?.[0]);
  });
  document.querySelectorAll('input[name="csv-import-mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const file = document.getElementById("csv-file-input")?.files?.[0];
      if (file) evaluateImportFile(file);
    });
  });
  document.getElementById("csv-modal-apply-btn")?.addEventListener("click", () => {
    if (!pendingImport || !pendingImport.valid.length) return;
    if (pendingImport.kind === "donor") {
      state.donors =
        pendingImport.mode === "replace"
          ? pendingImport.valid
          : [...state.donors, ...pendingImport.valid];
    } else {
      state.ngos =
        pendingImport.mode === "replace"
          ? pendingImport.valid
          : [...state.ngos, ...pendingImport.valid];
    }
    state.isDemoData = false;
    syncMatrixDimensions(state, 3);
    saveState(state);
    renderAll();
    showToast(`Imported ${pendingImport.valid.length} ${pendingImport.kind}(s) from CSV.`);
    closeCsvModal();
  });

  // Escape closes active modal
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!document.getElementById("role-modal").hidden) closeRoleModal();
    if (!document.getElementById("csv-modal").hidden) closeCsvModal();
  });
}

bindEvents();
initLandingMotion();
renderAll();
showLandingView();
