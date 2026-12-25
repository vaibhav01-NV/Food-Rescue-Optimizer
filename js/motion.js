/**
 * Reference-inspired scroll choreography & interactive motion system.
 * Respects both OS `prefers-reduced-motion` and the manual Motion toggle.
 */

const ROADMAP_STAGES = [
  {
    id: 0,
    short: "Built Now",
    badge: "COMPLETED · LOCAL APP",
    title: "Browser Optimizer + C11 & Python Engines",
    description:
      "Role-specific donor and NGO onboarding, editable simulated cost matrix, SVG flow diagrams, CSV import/export, and verified Greedy vs. Min-Cost Max-Flow parity across JS, Python, and C11.",
  },
  {
    id: 1,
    short: "Deploy & CI",
    badge: "NEXT MILESTONE",
    title: "Public Hosting, Screenshots & Benchmarks",
    description:
      "Publish on GitHub Pages with automated CI checks (Python unittest, C11 build/run, ES6 module check) and honest scaling benchmarks on synthetic graphs from 10 to 250 nodes.",
  },
  {
    id: 2,
    short: "Backend API",
    badge: "PLANNED UPGRADE",
    title: "Shared Multi-User Database Backend",
    description:
      "Introduce a FastAPI + SQLite/PostgreSQL service so real donors and NGOs could persist, discover, and update listings across separate devices instead of browser-only localStorage.",
  },
  {
    id: 3,
    short: "Real Routing",
    badge: "PLANNED INTEGRATION",
    title: "Proxied Road-Distance Matrix API",
    description:
      "Replace editable simulated unit costs with actual road distances and travel-time estimates fetched safely through a server-side routing provider (such as OpenRouteService).",
  },
  {
    id: 4,
    short: "Scaled Solver",
    badge: "LONG-TERM EXPLORATION",
    title: "Johnson-Dijkstra & Perishability Priority",
    description:
      "Upgrade Bellman-Ford to Dijkstra with Johnson potentials for larger networks, and explore time-window, vehicle capacity, and food-perishability weighting constraints.",
  },
];

const FEATURE_CIRCLES = [
  {
    step: "01",
    label: "Donor & NGO details",
    script: "Donor & NGO",
    badge: "01 · Role-Based Onboarding",
    title: "Donor & NGO Details",
    description:
      "Choose Food Donor or NGO Requesting Food to unlock tailored forms capturing contact name, organization or NGO name, location, and meal count—with duplicate, blank, and integer validation.",
  },
  {
    step: "02",
    label: "Food availability & requests",
    script: "Availability",
    badge: "02 · Live Editable Inputs",
    title: "Food Availability & Requests",
    description:
      "List available surplus meals or requested demand directly from the personalized dashboard, edit rows anytime, or bulk import via RFC 4180 CSV with row-level error reporting.",
  },
  {
    step: "03",
    label: "Optimized allocation",
    script: "Allocation",
    badge: "03 · Min-Cost Max-Flow",
    title: "Optimized Allocation",
    description:
      "Visualize exactly which donor supplies each NGO using an interactive SVG bipartite flow diagram, detailed route table, and color-intensity allocation matrix.",
  },
  {
    step: "04",
    label: "Unmet demand",
    script: "Unmet demand",
    badge: "04 · Shortfall Visibility",
    title: "Unmet Demand Tracking",
    description:
      "When combined NGO requests exceed available surplus, every shortfall is surfaced transparently with per-NGO coverage bars and exact unmet meal counts.",
  },
  {
    step: "05",
    label: "Algorithm comparison",
    script: "Comparison",
    badge: "05 · Greedy vs. MCMF",
    title: "Algorithm Comparison",
    description:
      "Compare Greedy (O(E log E)) against Min-Cost Max-Flow (O(F·V·E)) side by side—seeing exact route shifts and simulated cost differences without misleading timing charts.",
  },
];

let reducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let activeFeatureIdx = 1; // Starts spotlighting second circle just like reference frame 02
let activeRoadmapIdx = 0;
let circlePaused = false;
let circleTimer = null;
let counterAnimated = false;

function applyMotionClass() {
  document.body.classList.toggle("reduce-motion", reducedMotion);
  const btn = document.getElementById("motion-toggle-btn");
  if (btn) {
    btn.setAttribute("aria-pressed", String(reducedMotion));
    const label = btn.querySelector(".motion-label");
    if (label) label.textContent = reducedMotion ? "Motion: Off" : "Motion: On";
  }
  if (reducedMotion) {
    document
      .querySelectorAll("[data-reveal], .stadium-card, .roadmap-graph-card")
      .forEach((el) => el.classList.add("is-visible"));
    document.querySelectorAll(".word-reveal-text .w").forEach((w) => w.classList.add("is-lit"));
    stopCircleTimer();
  } else if (!circlePaused) {
    startCircleTimer();
  }
}

function animateHeroCounter() {
  if (counterAnimated) return;
  counterAnimated = true;
  const el = document.getElementById("preview-mcmf-cost");
  if (!el) return;
  if (reducedMotion) {
    el.textContent = "335";
    return;
  }
  const start = 485;
  const target = 335;
  const duration = 1250;
  const t0 = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = String(Math.round(start + (target - start) * eased));
    if (p < 1) requestAnimationFrame(tick);
  }
  setTimeout(() => requestAnimationFrame(tick), 420);
}

/* Scroll progress hairline + adaptive header + progressive word illumination */
function handleScrollEffects() {
  const rail = document.getElementById("scroll-progress");
  const header = document.querySelector("#landing-view .site-header");
  const y = window.scrollY;

  if (rail) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    rail.style.width = `${max > 0 ? Math.min(100, (y / max) * 100) : 0}%`;
  }

  if (header) {
    header.classList.toggle("is-scrolled", y > 24);
  }

  // Progressive word-opacity reveal (reference frame 03)
  if (!reducedMotion) {
    const band = document.getElementById("word-reveal-text");
    if (band) {
      const rect = band.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.88 - rect.top) / (vh * 0.56);
      const progress = Math.max(0, Math.min(1, raw));
      const words = band.querySelectorAll(".w");
      const litCount = Math.round(progress * words.length);
      words.forEach((w, idx) => w.classList.toggle("is-lit", idx < litCount));
    }
  }
}

function setupWordReveal() {
  const el = document.getElementById("word-reveal-text");
  if (!el) return;
  const text = el.textContent.trim();
  el.innerHTML = text
    .split(/\s+/)
    .map((word) => `<span class="w">${word}</span>`)
    .join(" ");
  if (reducedMotion) {
    el.querySelectorAll(".w").forEach((w) => w.classList.add("is-lit"));
  }
}

function setupScrollReveals() {
  const targets = document.querySelectorAll("[data-reveal], .stadium-card, .roadmap-graph-card");
  if (reducedMotion || typeof IntersectionObserver === "undefined") {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  // Only enable hidden-before-reveal state once IntersectionObserver is confirmed active
  document.documentElement.classList.add("js-motion");

  // Immediately reveal anything already visible inside the initial viewport
  const vh = window.innerHeight || 800;
  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.96 && rect.bottom > 0) {
      el.classList.add("is-visible");
    }
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -24px 0px" }
  );

  targets.forEach((el) => {
    if (!el.classList.contains("is-visible")) {
      observer.observe(el);
    }
  });
}

/* Future Potential Roadmap Graph */
function renderRoadmapDetail() {
  const stage = ROADMAP_STAGES[activeRoadmapIdx];
  const badgeEl = document.getElementById("roadmap-detail-badge");
  const titleEl = document.getElementById("roadmap-detail-title");
  const descEl = document.getElementById("roadmap-detail-desc");
  if (badgeEl) badgeEl.textContent = stage.badge;
  if (titleEl) titleEl.textContent = stage.title;
  if (descEl) descEl.textContent = stage.description;

  document.querySelectorAll("[data-roadmap-idx]").forEach((el) => {
    const isActive = Number(el.dataset.roadmapIdx) === activeRoadmapIdx;
    el.classList.toggle("is-active", isActive);
    if (el.tagName === "BUTTON") {
      el.setAttribute("aria-pressed", String(isActive));
    }
  });
}

function setupRoadmap() {
  const pillsContainer = document.getElementById("roadmap-stage-pills");
  if (pillsContainer) {
    pillsContainer.innerHTML = ROADMAP_STAGES.map(
      (s) =>
        `<button type="button" class="roadmap-stage-pill ${s.id === activeRoadmapIdx ? "is-active" : ""}" data-roadmap-idx="${s.id}" aria-pressed="${s.id === activeRoadmapIdx}">${s.short}</button>`
    ).join("");
  }

  document.querySelectorAll("[data-roadmap-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      activeRoadmapIdx = Number(el.dataset.roadmapIdx);
      renderRoadmapDetail();
    });
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activeRoadmapIdx = Number(el.dataset.roadmapIdx);
        renderRoadmapDetail();
      }
    });
  });

  renderRoadmapDetail();
}

/* Horizontal Thin-Bordered Circular Feature Row */
function renderCircleFeatures() {
  const f = FEATURE_CIRCLES[activeFeatureIdx];
  const badgeEl = document.getElementById("circle-feature-badge");
  const titleEl = document.getElementById("circle-feature-title");
  const descEl = document.getElementById("circle-feature-desc");
  if (badgeEl) badgeEl.textContent = f.badge;
  if (titleEl) titleEl.textContent = f.title;
  if (descEl) descEl.textContent = f.description;

  document.querySelectorAll("[data-circle-idx]").forEach((btn) => {
    const isActive = Number(btn.dataset.circleIdx) === activeFeatureIdx;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function setupCircleFeatures() {
  const track = document.getElementById("circles-track");
  if (!track) return;

  track.innerHTML = FEATURE_CIRCLES.map(
    (f, idx) => `
      <button
        type="button"
        class="feature-circle ${idx === activeFeatureIdx ? "is-active" : ""}"
        data-circle-idx="${idx}"
        aria-pressed="${idx === activeFeatureIdx}"
        aria-label="${f.step}: ${f.title}"
      >
        <span class="circle-num">${f.step}</span>
        <span class="circle-label">${f.label}</span>
        <span class="circle-script-title script-accent">${f.script}</span>
      </button>
    `
  ).join("");

  track.querySelectorAll("[data-circle-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFeatureIdx = Number(btn.dataset.circleIdx);
      renderCircleFeatures();
      if (!reducedMotion && !circlePaused) {
        stopCircleTimer();
        startCircleTimer();
      }
    });
  });

  document.getElementById("orbit-prev-btn")?.addEventListener("click", () => {
    activeFeatureIdx = (activeFeatureIdx - 1 + FEATURE_CIRCLES.length) % FEATURE_CIRCLES.length;
    renderCircleFeatures();
  });

  document.getElementById("orbit-next-btn")?.addEventListener("click", () => {
    activeFeatureIdx = (activeFeatureIdx + 1) % FEATURE_CIRCLES.length;
    renderCircleFeatures();
  });

  const pauseBtn = document.getElementById("orbit-pause-btn");
  pauseBtn?.addEventListener("click", () => {
    circlePaused = !circlePaused;
    pauseBtn.textContent = circlePaused ? "Resume cycle" : "Pause cycle";
    pauseBtn.setAttribute("aria-pressed", String(circlePaused));
    if (circlePaused) stopCircleTimer();
    else startCircleTimer();
  });

  renderCircleFeatures();
}

function startCircleTimer() {
  stopCircleTimer();
  if (reducedMotion || circlePaused) return;
  circleTimer = window.setInterval(() => {
    const landing = document.getElementById("landing-view");
    if (landing && landing.hidden) return;
    activeFeatureIdx = (activeFeatureIdx + 1) % FEATURE_CIRCLES.length;
    renderCircleFeatures();
  }, 3400);
}

function stopCircleTimer() {
  if (circleTimer) {
    window.clearInterval(circleTimer);
    circleTimer = null;
  }
}

/* Interactive inverting cards on How It Works (reference frames 05 & 06) */
function setupInvertCards() {
  const cards = document.querySelectorAll(".invert-card");
  cards.forEach((card) => {
    card.addEventListener("click", () => {
      cards.forEach((c) => c.classList.remove("is-active"));
      card.classList.add("is-active");
    });
  });
}

export function initLandingMotion() {
  setupWordReveal();
  applyMotionClass();
  setupRoadmap();
  setupCircleFeatures();
  setupInvertCards();
  setupScrollReveals();
  animateHeroCounter();
  handleScrollEffects();

  window.addEventListener("scroll", handleScrollEffects, { passive: true });

  document.getElementById("motion-toggle-btn")?.addEventListener("click", () => {
    reducedMotion = !reducedMotion;
    applyMotionClass();
    handleScrollEffects();
  });

  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.addEventListener) {
      mq.addEventListener("change", (ev) => {
        reducedMotion = ev.matches;
        applyMotionClass();
      });
    }
  }
}
