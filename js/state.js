/**
 * Persistent application state backed by browser localStorage.
 *
 * Storage limitations (documented in UI and README):
 *   - Data persists across page reloads and browser restarts on THIS device/browser.
 *   - Data is NOT synced across devices or shared between users.
 *   - Clearing browser site data removes saved state.
 */

import { buildLegacySyntheticMatrix, normalizeCostMatrix } from "./algorithms.js";
import { SCENARIOS } from "./scenarios.js";
import { makeId } from "./validation.js";

const STORAGE_KEY = "food_rescue_optimizer_state_v1";

function cloneScenario(scenario) {
  return {
    version: 2,
    donors: scenario.donors.map((d) => ({ ...d })),
    ngos: scenario.ngos.map((n) => ({ ...n })),
    costs: scenario.costs.map((row) => [...row]),
    costMode: scenario.costMode, // "simulated" | "legacy"
    isDemoData: true,
    activeScenarioId: scenario.id,
    activeScenarioBadge: scenario.badge,
    selectedAlgorithm: "mcmf", // "mcmf" | "greedy"
    userProfile: null, // null -> show Role Selection Dashboard on first visit
    lastSavedAt: new Date().toISOString(),
  };
}

export function createInitialState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        Array.isArray(parsed.donors) &&
        Array.isArray(parsed.ngos) &&
        Array.isArray(parsed.costs)
      ) {
        const profile =
          parsed.userProfile &&
          typeof parsed.userProfile === "object" &&
          ["donor", "ngo", "demo"].includes(parsed.userProfile.role)
            ? parsed.userProfile
            : null;
        return {
          version: 2,
          donors: parsed.donors,
          ngos: parsed.ngos,
          costs: normalizeCostMatrix(parsed.donors, parsed.ngos, parsed.costs, 1),
          costMode: parsed.costMode === "legacy" ? "legacy" : "simulated",
          isDemoData: Boolean(parsed.isDemoData),
          activeScenarioId: parsed.activeScenarioId ?? null,
          activeScenarioBadge: parsed.activeScenarioBadge ?? null,
          selectedAlgorithm: parsed.selectedAlgorithm === "greedy" ? "greedy" : "mcmf",
          userProfile: profile,
          lastSavedAt: parsed.lastSavedAt ?? null,
          storageAvailable: true,
        };
      }
    }
  } catch {
    // Fallback cleanly if localStorage is disabled or corrupted
  }

  const seeded = cloneScenario(SCENARIOS.cityDemo);
  return { ...seeded, storageAvailable: isStorageAvailable() };
}

export function isStorageAvailable() {
  try {
    const testKey = "__fro_storage_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function saveState(state) {
  state.lastSavedAt = new Date().toISOString();
  try {
    const payload = {
      version: 2,
      donors: state.donors,
      ngos: state.ngos,
      costs: state.costs,
      costMode: state.costMode,
      isDemoData: state.isDemoData,
      activeScenarioId: state.activeScenarioId,
      activeScenarioBadge: state.activeScenarioBadge,
      selectedAlgorithm: state.selectedAlgorithm,
      userProfile: state.userProfile,
      lastSavedAt: state.lastSavedAt,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    state.storageAvailable = true;
    return true;
  } catch {
    state.storageAvailable = false;
    return false;
  }
}

export function loadScenarioIntoState(state, scenarioId) {
  const scenario = SCENARIOS[scenarioId] ?? SCENARIOS.cityDemo;
  const existingProfile = state.userProfile;
  const fresh = cloneScenario(scenario);
  Object.assign(state, fresh);
  // Reset cleanly into a demo preview profile when switching presets so the
  // top dashboard never points at a stale entity ID from a previous custom entry.
  if (existingProfile) {
    if (existingProfile.role === "donor") {
      const sampleDonor = state.donors[0];
      state.userProfile = {
        role: "donor",
        contactName: "Demo Visitor",
        orgName: sampleDonor?.name ?? "Demo Donor",
        location: sampleDonor?.location ?? "Simulated City",
        quantity: sampleDonor?.supply ?? 0,
        entityId: sampleDonor?.id ?? null,
        isDemoProfile: true,
        updatedAt: new Date().toISOString(),
      };
    } else if (existingProfile.role === "ngo") {
      const sampleNgo = state.ngos[1] ?? state.ngos[0];
      state.userProfile = {
        role: "ngo",
        contactName: "Demo Visitor",
        orgName: sampleNgo?.name ?? "Demo NGO",
        location: sampleNgo?.location ?? "Simulated City",
        quantity: sampleNgo?.demand ?? 0,
        entityId: sampleNgo?.id ?? null,
        isDemoProfile: true,
        updatedAt: new Date().toISOString(),
      };
    } else {
      state.userProfile = {
        role: "demo",
        contactName: "Demo Explorer",
        orgName: "Sample Network",
        location: "Simulated City",
        quantity: 0,
        entityId: null,
        isDemoProfile: true,
        updatedAt: new Date().toISOString(),
      };
    }
  }
  saveState(state);
}

export function clearAllState(state) {
  state.donors = [];
  state.ngos = [];
  state.costs = [];
  state.costMode = "simulated";
  state.isDemoData = false;
  state.activeScenarioId = null;
  state.activeScenarioBadge = null;
  saveState(state);
}

/**
 * Remove any previously linked profile entity if the user switches roles.
 */
function removeEntityById(list, matrix, id, isDonor) {
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return;
  list.splice(idx, 1);
  if (isDonor) {
    if (matrix[idx]) matrix.splice(idx, 1);
  } else {
    matrix.forEach((row) => row.splice(idx, 1));
  }
}

/**
 * Apply a validated user profile (Food donor or NGO representative) into the
 * workspace so their listing/request immediately appears in the optimization model.
 * Keeps demo counterparts (or loads them if empty) clearly marked as demo/simulated.
 */
export function applyUserProfile(state, formData) {
  const prev = state.userProfile;
  const role = formData.role; // "donor" | "ngo"

  // Seed demo counterparts if workspace has no entries on the opposite side
  if (state.donors.length === 0 || state.ngos.length === 0) {
    const scenario = SCENARIOS.cityDemo;
    state.donors = scenario.donors.map((d) => ({ ...d }));
    state.ngos = scenario.ngos.map((n) => ({ ...n }));
    state.costs = scenario.costs.map((row) => [...row]);
    state.costMode = "simulated";
    state.activeScenarioId = scenario.id;
    state.activeScenarioBadge = "DEMO COUNTERPARTS · SIMULATED COSTS";
  }

  // If switching roles or renaming a previously linked real entity, clean up old link
  if (prev && !prev.isDemoProfile && prev.entityId) {
    if (prev.role !== role) {
      removeEntityById(
        prev.role === "donor" ? state.donors : state.ngos,
        state.costs,
        prev.entityId,
        prev.role === "donor"
      );
    }
  }

  const targetList = role === "donor" ? state.donors : state.ngos;
  const qtyField = role === "donor" ? "supply" : "demand";
  let entityId = prev && !prev.isDemoProfile && prev.role === role ? prev.entityId : null;
  let existing = entityId ? targetList.find((item) => item.id === entityId) : null;

  // Ensure name uniqueness if user picked a name matching another non-profile row
  const normalized = formData.orgName.trim().toLowerCase();
  const clash = targetList.find(
    (item) => item.id !== entityId && item.name.trim().toLowerCase() === normalized
  );
  if (clash) {
    existing = clash;
    entityId = clash.id;
  }

  if (existing) {
    existing.name = formData.orgName;
    existing.location = formData.location;
    existing[qtyField] = formData.quantity;
    existing.isUserOwned = true;
  } else {
    entityId = makeId(role === "donor" ? "d-you" : "n-you");
    const newItem = {
      id: entityId,
      name: formData.orgName,
      location: formData.location,
      [qtyField]: formData.quantity,
      isUserOwned: true,
    };
    if (role === "donor") {
      state.donors.unshift(newItem);
      const newCosts = state.ngos.map((_, j) => ((j * 2) % 5) + 2);
      state.costs.unshift(newCosts);
    } else {
      state.ngos.unshift(newItem);
      state.costs.forEach((row, i) => {
        row.unshift(((i * 2) % 5) + 2);
      });
    }
  }

  state.userProfile = {
    role,
    contactName: formData.contactName,
    orgName: formData.orgName,
    location: formData.location,
    quantity: formData.quantity,
    entityId,
    isDemoProfile: false,
    updatedAt: new Date().toISOString(),
  };

  state.isDemoData = false;
  state.activeScenarioBadge = "YOUR ENTRY + DEMO COUNTERPARTS";
  syncMatrixDimensions(state, 3);
  saveState(state);
}

/**
 * Activate a demo explorer profile without requiring any personal info.
 * mode: "demo" | "donor" | "ngo"
 */
export function enterDemoProfile(state, mode = "demo") {
  const scenario = SCENARIOS.cityDemo;
  const fresh = cloneScenario(scenario);
  Object.assign(state, fresh);

  if (mode === "donor") {
    const sampleDonor = state.donors[0];
    state.userProfile = {
      role: "donor",
      contactName: "Demo Visitor",
      orgName: sampleDonor.name,
      location: sampleDonor.location,
      quantity: sampleDonor.supply,
      entityId: sampleDonor.id,
      isDemoProfile: true,
      updatedAt: new Date().toISOString(),
    };
  } else if (mode === "ngo") {
    const sampleNgo = state.ngos[1] ?? state.ngos[0];
    state.userProfile = {
      role: "ngo",
      contactName: "Demo Visitor",
      orgName: sampleNgo.name,
      location: sampleNgo.location,
      quantity: sampleNgo.demand,
      entityId: sampleNgo.id,
      isDemoProfile: true,
      updatedAt: new Date().toISOString(),
    };
  } else {
    state.userProfile = {
      role: "demo",
      contactName: "Demo Explorer",
      orgName: "Sample Network",
      location: "Simulated City",
      quantity: 0,
      entityId: null,
      isDemoProfile: true,
      updatedAt: new Date().toISOString(),
    };
  }

  saveState(state);
}

/**
 * Quickly update the quantity for the active profile's linked donor/NGO entry.
 */
export function updateProfileQuantity(state, newQuantity) {
  const profile = state.userProfile;
  if (!profile || !profile.entityId) return false;
  const isDonor = profile.role === "donor";
  const list = isDonor ? state.donors : state.ngos;
  const entity = list.find((item) => item.id === profile.entityId);
  if (!entity) return false;
  entity[isDonor ? "supply" : "demand"] = newQuantity;
  profile.quantity = newQuantity;
  profile.updatedAt = new Date().toISOString();
  if (!profile.isDemoProfile) state.isDemoData = false;
  saveState(state);
  return true;
}

export function syncMatrixDimensions(state, fillCost = 3) {
  if (state.costMode === "legacy") {
    state.costs = buildLegacySyntheticMatrix(state.donors.length, state.ngos.length);
  } else {
    state.costs = normalizeCostMatrix(state.donors, state.ngos, state.costs, fillCost);
  }
}

export function getCostBasisLabel(state) {
  return state.costMode === "legacy"
    ? "Simulated (legacy formula ((i+j)%4)+1, not real distance)"
    : "Simulated (editable modeled unit cost, not real distance)";
}
