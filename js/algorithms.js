/**
 * Food Rescue Optimizer — Core Graph Optimization Algorithms (ES6 Module)
 *
 * Ports and hardens the Greedy and Min-Cost Max-Flow (Bellman-Ford successive
 * shortest augmenting path) algorithms from the original Python prototype.
 * All costs are modeled unit costs (simulated unless explicitly sourced from
 * a verified distance provider).
 */

const EPS = 1e-9;

/**
 * Reproduce the legacy synthetic formula from the original Streamlit prototype:
 *   cost[i][j] = ((i + j) % 4) + 1
 * Clearly labeled as synthetic / simulated in the UI.
 */
export function buildLegacySyntheticMatrix(donorCount, ngoCount) {
  const matrix = [];
  for (let i = 0; i < donorCount; i += 1) {
    const row = [];
    for (let j = 0; j < ngoCount; j += 1) {
      row.push(((i + j) % 4) + 1);
    }
    matrix.push(row);
  }
  return matrix;
}

/**
 * Normalize total modeled cost to avoid floating-point display noise.
 */
function computeTotalCost(allocation, costs) {
  let total = 0;
  for (let i = 0; i < allocation.length; i += 1) {
    for (let j = 0; j < allocation[i].length; j += 1) {
      if (allocation[i][j] > 0) {
        total += allocation[i][j] * Number(costs[i][j]);
      }
    }
  }
  return Math.round(total * 100) / 100;
}

/**
 * Ensure cost matrix dimensions match donors x ngos.
 */
export function normalizeCostMatrix(donors, ngos, existingMatrix = [], defaultCost = 1) {
  return donors.map((_, i) =>
    ngos.map((__, j) => {
      const val = existingMatrix?.[i]?.[j];
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
        return Math.round(val * 100) / 100;
      }
      return defaultCost;
    })
  );
}

/**
 * Greedy Allocation:
 * Sorts all donor-NGO edges by ascending unit cost and assigns as many meals
 * as possible to each edge until supply or demand is exhausted.
 * Time complexity: O(E log E), where E = |D| * |N|.
 */
export function greedyAllocation(donors, ngos, costs) {
  const donorCount = donors.length;
  const ngoCount = ngos.length;
  const supply = donors.map((d) => d.supply);
  const demand = ngos.map((n) => n.demand);
  const allocation = Array.from({ length: donorCount }, () =>
    Array(ngoCount).fill(0)
  );

  if (donorCount === 0 || ngoCount === 0) {
    return {
      algorithm: "Greedy",
      allocation,
      flow: 0,
      cost: 0,
      unmet: demand,
      leftoverSupply: supply,
      edgesConsidered: 0,
      steps: [],
    };
  }

  const edges = [];
  for (let i = 0; i < donorCount; i += 1) {
    for (let j = 0; j < ngoCount; j += 1) {
      edges.push({ cost: Number(costs[i][j]), i, j });
    }
  }

  // Deterministic tie-breaking by (cost, donor index, ngo index)
  edges.sort((a, b) => a.cost - b.cost || a.i - b.i || a.j - b.j);

  let totalFlow = 0;
  const steps = [];

  for (const { cost, i, j } of edges) {
    const amount = Math.min(supply[i], demand[j]);
    if (amount > 0) {
      allocation[i][j] += amount;
      supply[i] -= amount;
      demand[j] -= amount;
      totalFlow += amount;
      steps.push({
        donor: donors[i].name,
        ngo: ngos[j].name,
        meals: amount,
        unitCost: cost,
        edgeCost: Math.round(amount * cost * 100) / 100,
      });
    }
  }

  return {
    algorithm: "Greedy",
    allocation,
    flow: totalFlow,
    cost: computeTotalCost(allocation, costs),
    unmet: demand,
    leftoverSupply: supply,
    edgesConsidered: edges.length,
    steps,
  };
}

/**
 * Min-Cost Max-Flow (Bellman-Ford Successive Shortest Augmenting Path):
 * Builds a directed residual graph:
 *   source -> donor_i (capacity = supply_i, cost = 0)
 *   donor_i -> ngo_j  (capacity = min(supply_i, demand_j), cost = costs[i][j])
 *   ngo_j -> sink     (capacity = demand_j, cost = 0)
 * Repeatedly finds the lowest-cost augmenting path (including reverse edges
 * that let the algorithm undo suboptimal earlier choices) and pushes flow.
 * Worst-case time complexity: O(F * V * E), where F is max flow.
 */
export function minCostMaxFlow(donors, ngos, costs) {
  const donorCount = donors.length;
  const ngoCount = ngos.length;
  const allocation = Array.from({ length: donorCount }, () =>
    Array(ngoCount).fill(0)
  );

  if (donorCount === 0 || ngoCount === 0) {
    return {
      algorithm: "Min-Cost Max-Flow",
      allocation,
      flow: 0,
      cost: 0,
      unmet: ngos.map((n) => n.demand),
      leftoverSupply: donors.map((d) => d.supply),
      augmentations: 0,
    };
  }

  const source = 0;
  const donorStart = 1;
  const ngoStart = donorStart + donorCount;
  const sink = ngoStart + ngoCount;
  const nodeCount = sink + 1;

  // Graph edge: { to, cap, cost, rev }
  const graph = Array.from({ length: nodeCount }, () => []);

  function addEdge(u, v, cap, cost) {
    const fwd = { to: v, cap, cost: Number(cost), rev: graph[v].length };
    const bwd = { to: u, cap: 0, cost: -Number(cost), rev: graph[u].length };
    graph[u].push(fwd);
    graph[v].push(bwd);
  }

  for (let i = 0; i < donorCount; i += 1) {
    if (donors[i].supply > 0) {
      addEdge(source, donorStart + i, donors[i].supply, 0);
    }
  }

  for (let i = 0; i < donorCount; i += 1) {
    for (let j = 0; j < ngoCount; j += 1) {
      const cap = Math.min(donors[i].supply, ngos[j].demand);
      if (cap > 0) {
        addEdge(donorStart + i, ngoStart + j, cap, costs[i][j]);
      }
    }
  }

  for (let j = 0; j < ngoCount; j += 1) {
    if (ngos[j].demand > 0) {
      addEdge(ngoStart + j, sink, ngos[j].demand, 0);
    }
  }

  let totalFlow = 0;
  let augmentations = 0;
  const maxIterations = donors.reduce((sum, d) => sum + d.supply, 0) + 1;

  while (augmentations < maxIterations) {
    const dist = Array(nodeCount).fill(Infinity);
    const parentNode = Array(nodeCount).fill(-1);
    const parentEdge = Array(nodeCount).fill(-1);
    dist[source] = 0;

    for (let iter = 0; iter < nodeCount - 1; iter += 1) {
      let updated = false;
      for (let u = 0; u < nodeCount; u += 1) {
        if (!Number.isFinite(dist[u])) continue;
        const adj = graph[u];
        for (let ei = 0; ei < adj.length; ei += 1) {
          const edge = adj[ei];
          if (edge.cap > 0 && dist[u] + edge.cost + EPS < dist[edge.to]) {
            dist[edge.to] = dist[u] + edge.cost;
            parentNode[edge.to] = u;
            parentEdge[edge.to] = ei;
            updated = true;
          }
        }
      }
      if (!updated) break;
    }

    if (!Number.isFinite(dist[sink])) break;

    let pathFlow = Infinity;
    for (let v = sink; v !== source; v = parentNode[v]) {
      const u = parentNode[v];
      const ei = parentEdge[v];
      if (u === -1) {
        pathFlow = 0;
        break;
      }
      pathFlow = Math.min(pathFlow, graph[u][ei].cap);
    }

    if (pathFlow <= 0 || !Number.isFinite(pathFlow)) break;

    for (let v = sink; v !== source; v = parentNode[v]) {
      const u = parentNode[v];
      const ei = parentEdge[v];
      const fwd = graph[u][ei];
      const bwd = graph[v][fwd.rev];
      fwd.cap -= pathFlow;
      bwd.cap += pathFlow;
    }

    totalFlow += pathFlow;
    augmentations += 1;
  }

  for (let i = 0; i < donorCount; i += 1) {
    const donorNode = donorStart + i;
    for (const edge of graph[donorNode]) {
      if (edge.to >= ngoStart && edge.to < sink) {
        const j = edge.to - ngoStart;
        allocation[i][j] = graph[edge.to][edge.rev].cap;
      }
    }
  }

  const unmet = ngos.map((ngo, j) => {
    let delivered = 0;
    for (let i = 0; i < donorCount; i += 1) delivered += allocation[i][j];
    return ngo.demand - delivered;
  });

  const leftoverSupply = donors.map((donor, i) => {
    let sent = 0;
    for (let j = 0; j < ngoCount; j += 1) sent += allocation[i][j];
    return donor.supply - sent;
  });

  return {
    algorithm: "Min-Cost Max-Flow",
    allocation,
    flow: totalFlow,
    cost: computeTotalCost(allocation, costs),
    unmet,
    leftoverSupply,
    augmentations,
  };
}

/**
 * Compare Greedy and Min-Cost Max-Flow side by side and enumerate edge differences.
 */
export function compareAlgorithms(donors, ngos, costs) {
  const greedy = greedyAllocation(donors, ngos, costs);
  const mcmf = minCostMaxFlow(donors, ngos, costs);
  const costSaved = Math.round((greedy.cost - mcmf.cost) * 100) / 100;
  const percentSaved =
    greedy.cost > 0 ? Math.round((costSaved / greedy.cost) * 1000) / 10 : 0;
  const extraMeals = mcmf.flow - greedy.flow;

  const routeDiffs = [];
  for (let i = 0; i < donors.length; i += 1) {
    for (let j = 0; j < ngos.length; j += 1) {
      const gMeals = greedy.allocation[i][j];
      const mMeals = mcmf.allocation[i][j];
      if (gMeals !== mMeals) {
        routeDiffs.push({
          donor: donors[i].name,
          ngo: ngos[j].name,
          unitCost: Number(costs[i][j]),
          greedyMeals: gMeals,
          mcmfMeals: mMeals,
          delta: mMeals - gMeals,
        });
      }
    }
  }

  return {
    greedy,
    mcmf,
    costSaved,
    percentSaved,
    extraMeals,
    routeDiffs,
    totalSupply: donors.reduce((s, d) => s + d.supply, 0),
    totalDemand: ngos.reduce((s, n) => s + n.demand, 0),
  };
}

/**
 * Flatten an allocation matrix into displayable positive rows.
 */
export function getAllocationRows(result, donors, ngos, costs) {
  const rows = [];
  for (let i = 0; i < donors.length; i += 1) {
    for (let j = 0; j < ngos.length; j += 1) {
      const meals = result.allocation?.[i]?.[j] ?? 0;
      if (meals > 0) {
        const unitCost = Number(costs?.[i]?.[j] ?? 0);
        rows.push({
          donor: donors[i].name,
          donorLocation: donors[i].location,
          ngo: ngos[j].name,
          ngoLocation: ngos[j].location,
          meals,
          unitCost,
          edgeCost: Math.round(meals * unitCost * 100) / 100,
        });
      }
    }
  }
  return rows;
}
