# Food Rescue Optimizer

An interactive web application that demonstrates how graph optimization matches surplus food donors with community NGOs—comparing **Greedy allocation** against **Min-Cost Max-Flow (Bellman-Ford successive shortest augmenting paths)**.

> **Live Demo:** *Pending deployment* — deployment configs for GitHub Pages and Vercel are included below.  
> **Data Notice:** All built-in scenarios use **demo data** and **simulated unit costs**. No real partner organizations, road distances, or real-world impact figures are claimed.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Key Features](#key-features)
3. [Screenshots](#screenshots)
4. [Architecture & Stack Choice](#architecture--stack-choice)
5. [Algorithms Explained](#algorithms-explained)
6. [Data & Cost Assumptions](#data--cost-assumptions)
7. [C11 & Python Reference Engines](#c11--python-reference-engines)
8. [Run Locally](#run-locally)
9. [Deploy Publicly](#deploy-publicly)
10. [Limitations & Future Improvements](#limitations--future-improvements)
11. [About & Contact](#about--contact)

---

## Project Overview

This project upgrades an earlier Streamlit Design & Analysis of Algorithms (DAA) prototype (`legacy/streamlit_app_legacy.py`) into a polished, responsive web application suitable for a public software engineering portfolio.

When coordinating surplus meals between donors and NGOs, making locally cheapest decisions one pair at a time (**Greedy**) can trap the overall network in a higher total cost. Modeling the problem as a directed flow network (**Min-Cost Max-Flow**) lets the optimizer revise earlier assignments via residual reverse edges to find a **globally minimum-cost maximum flow**.

---

## Key Features

- **Role Selection Dashboard & Personalized Views** — First-visit onboarding asks visitors to choose **Food donor** or **NGO representative requesting food**, showing only role-relevant fields with inline validation. After submission, the workspace tailors the top dashboard to listing surplus & viewing matched NGOs (donor) or tracking requested meals, allocated supply, and unmet demand (NGO). Visitors can edit their profile, switch roles anytime, or jump straight into demo mode without entering personal info. All entries stay local to the browser (`localStorage`) and are not shared with real organizations.
- **Modern Responsive Web App** — Replaces Streamlit with a clean, mobile-friendly HTML5 / CSS3 / modular ES6 JavaScript interface (zero build step, zero runtime npm dependencies).
- **Polished Landing Page & Demo Presets** — Includes one-click **Load Demo Data** and four curated presets:
  1. *City Demo Network (3×3)* — Balanced 100 meals where Min-Cost Max-Flow saves 150 simulated units (−30.9%) vs. Greedy.
  2. *Classic Greedy Trap (2×2)* — Minimal teaching example where Greedy pays 210 vs. 120.
  3. *Supply Shortage (3×3)* — 80 supply vs. 115 demand, clearly reporting 35 unmet meals per NGO.
  4. *Original Prototype (2×2)* — Reproduces the initial Streamlit dataset using `((i + j) % 4) + 1`.
- **Transparent Editable Cost Matrix** — Defaults to editable simulated unit costs (never mislabeled as real road distances). Optional toggle reproduces the legacy formula for reproducibility.
- **Rich Allocation Visualizations** — Pure SVG bipartite flow network diagram (weighted curves proportional to meals delivered), allocation details table, heatmap allocation matrix, and unmet-demand coverage bars.
- **Greedy vs. Min-Cost Max-Flow Comparison** — Side-by-side summary metrics, SVG bar charts, and a route-level shift table highlighting every changed donor–NGO pair. Avoids misleading microsecond runtime charts on tiny datasets.
- **Input Validation & Empty States** — Validates blanks, duplicate names (case-insensitive), negative/non-integer meal counts, and invalid/negative costs with inline errors and accessible toast feedback.
- **CSV Import & Export** — RFC 4180 CSV support with formula-injection protection for donors, NGOs, allocations, comparison summaries, and cost matrices. Import includes row-level validation reporting and downloadable templates.
- **Browser Persistence** — Saves state across browser reloads and restarts via `localStorage`.
- **Verified Multi-Language Parity** — Matching Greedy and Min-Cost Max-Flow engines in **JavaScript** (live app), **Python** (`python/optimizer.py` + `unittest`), and **C11** (`c/food_rescue.c`).

---

## Screenshots

*Placeholders — capture screenshots after launching locally or deploying publicly, and save them under `docs/screenshots/`:*

| View | File Path | Status |
|---|---|---|
| Landing Page Hero | `docs/screenshots/landing-hero.png` | Pending capture |
| Allocation & SVG Flow Network | `docs/screenshots/allocation-flow.png` | Pending capture |
| Greedy vs. Min-Cost Max-Flow | `docs/screenshots/algorithm-comparison.png` | Pending capture |
| Mobile Responsive View | `docs/screenshots/mobile-view.png` | Pending capture |

See [docs/screenshots/README.md](docs/screenshots/README.md) for recommended capture sizes.

---

## Architecture & Stack Choice

### Why Static HTML5 + CSS3 + ES6 Modules?

For a student portfolio optimization visualizer:
- **Zero hosting cost & instant cold starts** — Static assets load immediately on GitHub Pages, Vercel, or Netlify without sleeping backend dynos.
- **Zero build complexity** — Native ES6 modules keep source code readable directly by recruiters and reviewers with no bundler boilerplate.
- **Maintainable modularity** — Clean separation of algorithms, validation, CSV handling, state persistence, SVG visualization, and DOM rendering.

### Repository Layout

```text
Food-Rescue-Optimizer/
├── index.html                  # Semantic single-page web application
├── styles/
│   ├── tokens.css              # Palette, typography, spacing, elevation tokens
│   ├── base.css                # Reset, layout primitives, buttons, forms, badges
│   ├── components.css          # Navigation, hero, tables, SVG charts, modal, toast
│   └── responsive.css          # Tablet/mobile rules & prefers-reduced-motion
├── js/
│   ├── main.js                 # App bootstrap, event wiring, render coordinator
│   ├── state.js                # localStorage persistence & scenario loading
│   ├── algorithms.js           # Greedy & Min-Cost Max-Flow (Bellman-Ford)
│   ├── scenarios.js            # Demo data & teaching scenarios
│   ├── validation.js           # Input validation, duplicate checks, escaping
│   ├── csv.js                  # RFC 4180 CSV import/export + validation report
│   ├── charts.js               # Pure SVG flow diagram & comparison bar charts
│   └── ui.js                   # Safe DOM rendering helpers & toasts
├── python/
│   ├── optimizer.py            # Preserved & cleaned Python stdlib engine
│   ├── cli.py                  # Terminal scenario runner
│   ├── test_optimizer.py       # unittest suite
│   └── requirements.txt        # Documents stdlib-only requirement
├── c/
│   ├── food_rescue.c           # Upgraded C11 Greedy + Min-Cost Max-Flow engine
│   └── Makefile                # Strict C11 build rules (-Wall -Wextra -Werror)
├── legacy/
│   └── streamlit_app_legacy.py # Original Streamlit prototype (archived)
├── docs/screenshots/README.md  # Screenshot placeholder checklist
├── .github/workflows/
│   ├── ci.yml                  # Automated Python, C11, and JS verification checks
│   └── deploy-pages.yml        # Automated GitHub Pages deployment
├── .env.example                # Optional future routing API template (no secrets)
├── vercel.json                 # Optional Vercel static deployment config
├── .gitignore
├── LICENSE                     # MIT License
└── README.md
```

---

## Algorithms Explained

### 1. Greedy Allocation — `O(E log E)`

1. Enumerate all donor–NGO pairs `(i, j)` with their modeled unit cost.
2. Sort all edges by ascending unit cost (tie-broken deterministically by donor and NGO index).
3. For each pair, assign `min(remaining supply[i], remaining demand[j])` meals.

**Trade-off:** Simple and fast, but permanently locks in early choices—even when taking one cheap edge forces another donor onto a much costlier route.

### 2. Min-Cost Max-Flow (Bellman-Ford) — `O(F · V · E)`

1. Build a directed residual graph:
   - `source → donor_i` (capacity = `supply_i`, cost = `0`)
   - `donor_i → ngo_j` (capacity = `min(supply_i, demand_j)`, cost = `cost[i][j]`)
   - `ngo_j → sink` (capacity = `demand_j`, cost = `0`)
2. Repeatedly run **Bellman-Ford** to find the lowest-cost augmenting path with positive residual capacity from `source` to `sink`.
3. Push the bottleneck flow along that path and update reverse edges (negative cost). Those reverse edges let later iterations *undo* earlier assignments whenever a better global swap reduces total cost.

**Guarantee:** Always finds the maximum deliverable flow at the minimum possible total modeled cost.

### Built-In Scenario Results (Verified Parity: JS, Python, C11)

| Scenario | Size | Supply / Demand | Meals Delivered | Greedy Cost* | MCMF Cost* | Saving |
|---|---|---|---|---:|---:|---:|
| City Demo Network | 3×3 | 100 / 100 | 100 | 485 | **335** | 150 (30.9%) |
| Classic Greedy Trap | 2×2 | 30 / 30 | 30 | 210 | **120** | 90 (42.9%) |
| Supply Shortage | 3×3 | 80 / 115 | 80 (35 unmet) | 185 | **185** | 0 |
| Original Prototype | 2×2 | 30 / 30 | 30 | 65 | **65** | 0 |

*\*All costs are simulated modeled units, not real distances.*

### Note on Runtime Benchmarking

Both algorithms run in fractions of a millisecond on small interactive datasets (2–10 nodes). Execution time on tiny inputs is dominated by browser/interpreter overhead and is **not** meaningful performance evidence. This app focuses on **solution quality** (meals delivered, unmet demand, total modeled cost) and **asymptotic complexity**.

---

## Data & Cost Assumptions

- **Demo Data:** Sample donor and NGO names (e.g., *Campus Dining Hall A*, *Shelter Relief Center*) are fictional placeholders for demonstration.
- **Simulated Costs:** By default, cost matrix entries represent relative modeled effort/cost per meal (editable by the user). They are **not** real driving distances or transport costs.
- **Legacy Synthetic Formula:** Optionally recreates the original Streamlit formula `((i + j) % 4) + 1` for reproducibility.
- **Real Distances (Not Active):** Real travel distances require a backend proxy calling a routing service (e.g., OpenRouteService or Google Routes). See `.env.example` for the placeholder configuration pattern. Never expose private API keys in frontend JavaScript.
- **CSV Format:**
  - Donors CSV: `name,location,supply`
  - NGOs CSV: `name,location,demand`
  - Exports include formula-injection protection (prefixing leading `=`, `+`, `-`, `@` cells with `'`).

---

## C11 & Python Reference Engines

### `c/food_rescue.c`

Previously, `food_rescue.c` only printed hardcoded donor/NGO counts and supplies/demands without computing any allocation. It has been upgraded to a full **C11 implementation** of both **Greedy** and **Min-Cost Max-Flow (Bellman-Ford)** that compiles cleanly with `-Wall -Wextra -Werror -std=c11` and prints exact allocations, unmet demand, and cost savings across three built-in scenarios.

### `python/optimizer.py`

Preserves and hardens the original Python Greedy and Min-Cost Max-Flow implementations using only the Python 3.10+ standard library (adds input validation, floating-point epsilon safety to prevent zero-cost cycle loops with decimal costs, and deterministic tie-breaking).

---

## Run Locally

No Node.js or third-party Python packages are required.

### 1. Run the Web Application

```bash
cd Food-Rescue-Optimizer
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser.

### 2. Run Python Engine & Unit Tests

```bash
python3 python/cli.py
python3 -m unittest discover -s python -v
```

### 3. Build & Run the C11 Engine

```bash
make -C c run
# or directly:
gcc -Wall -Wextra -Werror -std=c11 -O2 c/food_rescue.c -o c/food_rescue
./c/food_rescue
```

---

## Deploy Publicly

### Recommended Platform: GitHub Pages

GitHub Pages is the best fit because this app is 100% static, free, fast, requires no database maintenance, and integrates directly with GitHub via the included workflow (`.github/workflows/deploy-pages.yml`).

1. Create a new public GitHub repository (for example, `Food-Rescue-Optimizer`).
2. Push this folder to the `main` branch:
   ```bash
   cd Food-Rescue-Optimizer
   git init
   git add .
   git commit -m "Initial public web app release of Food Rescue Optimizer"
   git branch -M main
   git remote add origin https://github.com/vaibhav01-NV/Food-Rescue-Optimizer.git
   git push -u origin main
   ```
3. In the repository on GitHub, go to **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. The included workflow `.github/workflows/deploy-pages.yml` automatically stages `index.html`, `styles/`, and `js/` and publishes your site.
6. Verify the generated public URL in the Actions log, then update the **Live Demo** line at the top of this README.

### Alternative Platform: Vercel

`vercel.json` is included with clean security headers. Import the GitHub repository in Vercel with Framework Preset set to **Other** and Output Directory set to `.` (no build command needed).

### Environment Variables

No environment variables are required for the static deployment. `.env.example` documents optional variables if you later add a backend routing-distance proxy.

---

## Limitations & Future Improvements

### Current Limitations

- **Local-only persistence:** Data is saved in browser `localStorage`. It persists across restarts on the same browser/device, but is **not** shared across devices or users and is cleared if site data is reset.
- **Simulated costs:** Cost matrix values are manually editable estimates rather than live road distances, traffic times, or vehicle fuel costs.
- **Single-commodity, single-period model:** Treats all meals identically without modeling food perishability windows, refrigeration constraints, vehicle capacities, or pickup time slots.
- **Algorithm scaling:** Bellman-Ford `O(F · V · E)` is great for educational clarity and small-to-medium networks, whereas very large logistics networks would benefit from faster solvers.

### Future Improvements

- Add an optional FastAPI + SQLite/PostgreSQL backend for multi-user shared scenarios and real server-side persistence.
- Integrate a proxied routing API (e.g., OpenRouteService) to compare simulated vs. actual road travel times and distances.
- Implement **Dijkstra with Johnson potentials** or **Successive Shortest Path with SPFA** for larger graphs, and benchmark rigorously on generated 50–500 node graphs.
- Add perishability/priority weights and vehicle capacity constraints.

---

## About & Contact

**Vaibhav Kumar**  
Interested in technology and software engineering internships. Feel free to connect.

- **GitHub:** https://github.com/vaibhav01-NV/Vaibhavkumar
- **LinkedIn:** https://www.linkedin.com/in/vaibhav-kumar-9b42b4375/
- **Email:** vaibhavk7181@gmail.com

---

## License

Licensed under the [MIT License](LICENSE).
