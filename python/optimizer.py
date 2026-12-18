"""
Core optimization algorithms for the Food Rescue Optimizer.

Preserves and cleans up the Greedy and Min-Cost Max-Flow (Bellman-Ford
successive shortest augmenting path) algorithms from the original prototype,
adding floating-point safety tolerances and input validation.

Zero external dependencies required (Python 3.10+ standard library only).
"""

from __future__ import annotations

import math
from typing import Any

EPS = 1e-9


def legacy_synthetic_cost_matrix(donor_count: int, ngo_count: int) -> list[list[float]]:
    """Reproduce the original prototype's synthetic cost formula: ((i + j) % 4) + 1.

    Note: These values are purely synthetic and do NOT represent real distances.
    """
    return [[float(((i + j) % 4) + 1) for j in range(ngo_count)] for i in range(donor_count)]


def _validate_inputs(
    donors: list[dict[str, Any]],
    ngos: list[dict[str, Any]],
    costs: list[list[float]],
) -> None:
    if len(costs) != len(donors):
        raise ValueError(
            f"Cost matrix row count ({len(costs)}) must match donor count ({len(donors)})."
        )
    for i, donor in enumerate(donors):
        supply = donor.get("supply", 0)
        if not isinstance(supply, int) or isinstance(supply, bool) or supply < 0:
            raise ValueError(f"Donor '{donor.get('name', i)}' supply must be a non-negative integer.")
        if len(costs[i]) != len(ngos):
            raise ValueError(
                f"Cost matrix row {i} length ({len(costs[i])}) must match NGO count ({len(ngos)})."
            )
        for j, value in enumerate(costs[i]):
            if not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value) or value < 0:
                raise ValueError(f"Cost [{i}][{j}] must be a finite non-negative number.")
    for j, ngo in enumerate(ngos):
        demand = ngo.get("demand", 0)
        if not isinstance(demand, int) or isinstance(demand, bool) or demand < 0:
            raise ValueError(f"NGO '{ngo.get('name', j)}' demand must be a non-negative integer.")


def _compute_total_cost(allocation: list[list[int]], costs: list[list[float]]) -> float:
    total = 0.0
    for i, row in enumerate(allocation):
        for j, qty in enumerate(row):
            if qty > 0:
                total += qty * float(costs[i][j])
    return round(total, 6)


def greedy_allocation(
    donors: list[dict[str, Any]],
    ngos: list[dict[str, Any]],
    costs: list[list[float]],
) -> dict[str, Any]:
    """Allocate meals greedily by selecting lowest unit-cost donor-NGO pairs first."""
    _validate_inputs(donors, ngos, costs)

    donor_count = len(donors)
    ngo_count = len(ngos)
    supply = [d["supply"] for d in donors]
    demand = [n["demand"] for n in ngos]
    allocation = [[0 for _ in range(ngo_count)] for _ in range(donor_count)]

    if donor_count == 0 or ngo_count == 0:
        return {
            "algorithm": "Greedy",
            "allocation": allocation,
            "flow": 0,
            "cost": 0.0,
            "unmet": demand,
            "leftover_supply": supply,
        }

    edges = [
        (float(costs[i][j]), i, j)
        for i in range(donor_count)
        for j in range(ngo_count)
    ]
    # Stable tie-breaking by (cost, donor index, ngo index)
    edges.sort(key=lambda item: (item[0], item[1], item[2]))

    total_flow = 0
    for _, i, j in edges:
        amount = min(supply[i], demand[j])
        if amount > 0:
            allocation[i][j] += amount
            supply[i] -= amount
            demand[j] -= amount
            total_flow += amount

    return {
        "algorithm": "Greedy",
        "allocation": allocation,
        "flow": total_flow,
        "cost": _compute_total_cost(allocation, costs),
        "unmet": demand,
        "leftover_supply": supply,
    }


def min_cost_max_flow(
    donors: list[dict[str, Any]],
    ngos: list[dict[str, Any]],
    costs: list[list[float]],
) -> dict[str, Any]:
    """Compute a globally optimal Min-Cost Max-Flow allocation using Bellman-Ford.

    Constructs a directed flow network:
        source -> donor_i (capacity = supply_i, cost = 0)
        donor_i -> ngo_j  (capacity = min(supply_i, demand_j), cost = costs[i][j])
        ngo_j -> sink     (capacity = demand_j, cost = 0)
    """
    _validate_inputs(donors, ngos, costs)

    donor_count = len(donors)
    ngo_count = len(ngos)
    allocation = [[0 for _ in range(ngo_count)] for _ in range(donor_count)]

    if donor_count == 0 or ngo_count == 0:
        return {
            "algorithm": "Min-Cost Max-Flow",
            "allocation": allocation,
            "flow": 0,
            "cost": 0.0,
            "unmet": [n["demand"] for n in ngos],
            "leftover_supply": [d["supply"] for d in donors],
        }

    source = 0
    donor_start = 1
    ngo_start = donor_start + donor_count
    sink = ngo_start + ngo_count
    node_count = sink + 1

    # Edge format: [destination, residual_capacity, cost, reverse_edge_index]
    graph: list[list[list[Any]]] = [[] for _ in range(node_count)]

    def add_edge(u: int, v: int, capacity: int, cost: float) -> None:
        forward = [v, capacity, float(cost), len(graph[v])]
        backward = [u, 0, -float(cost), len(graph[u])]
        graph[u].append(forward)
        graph[v].append(backward)

    for i, donor in enumerate(donors):
        if donor["supply"] > 0:
            add_edge(source, donor_start + i, donor["supply"], 0.0)

    for i in range(donor_count):
        for j in range(ngo_count):
            cap = min(donors[i]["supply"], ngos[j]["demand"])
            if cap > 0:
                add_edge(donor_start + i, ngo_start + j, cap, costs[i][j])

    for j, ngo in enumerate(ngos):
        if ngo["demand"] > 0:
            add_edge(ngo_start + j, sink, ngo["demand"], 0.0)

    total_flow = 0
    max_augmentations = sum(d["supply"] for d in donors) + 1
    augmentations = 0

    while augmentations < max_augmentations:
        dist = [math.inf] * node_count
        parent_node = [-1] * node_count
        parent_edge = [-1] * node_count
        dist[source] = 0.0

        for _ in range(node_count - 1):
            updated = False
            for u in range(node_count):
                if not math.isfinite(dist[u]):
                    continue
                for edge_index, edge in enumerate(graph[u]):
                    v, capacity, cost, _ = edge
                    if capacity > 0 and dist[u] + cost + EPS < dist[v]:
                        dist[v] = dist[u] + cost
                        parent_node[v] = u
                        parent_edge[v] = edge_index
                        updated = True
            if not updated:
                break

        if not math.isfinite(dist[sink]):
            break

        path_flow = math.inf
        v = sink
        while v != source:
            u = parent_node[v]
            edge_index = parent_edge[v]
            if u == -1:
                path_flow = 0
                break
            path_flow = min(path_flow, graph[u][edge_index][1])
            v = u

        if path_flow <= 0 or not math.isfinite(path_flow):
            break

        v = sink
        while v != source:
            u = parent_node[v]
            edge_index = parent_edge[v]
            edge = graph[u][edge_index]
            reverse_index = edge[3]
            edge[1] -= path_flow
            graph[v][reverse_index][1] += path_flow
            v = u

        total_flow += int(path_flow)
        augmentations += 1

    # Recover allocation matrix from reverse residual edges
    for i in range(donor_count):
        donor_node = donor_start + i
        for edge in graph[donor_node]:
            target = edge[0]
            if ngo_start <= target < sink:
                j = target - ngo_start
                reverse_edge = graph[target][edge[3]]
                allocation[i][j] = int(reverse_edge[1])

    unmet = [
        ngos[j]["demand"] - sum(allocation[i][j] for i in range(donor_count))
        for j in range(ngo_count)
    ]
    leftover_supply = [
        donors[i]["supply"] - sum(allocation[i][j] for j in range(ngo_count))
        for i in range(donor_count)
    ]

    return {
        "algorithm": "Min-Cost Max-Flow",
        "allocation": allocation,
        "flow": total_flow,
        "cost": _compute_total_cost(allocation, costs),
        "unmet": unmet,
        "leftover_supply": leftover_supply,
    }


def compare_algorithms(
    donors: list[dict[str, Any]],
    ngos: list[dict[str, Any]],
    costs: list[list[float]],
) -> dict[str, Any]:
    """Run both Greedy and Min-Cost Max-Flow and summarize differences."""
    greedy = greedy_allocation(donors, ngos, costs)
    mcmf = min_cost_max_flow(donors, ngos, costs)
    return {
        "greedy": greedy,
        "mcmf": mcmf,
        "cost_saved_by_mcmf": round(greedy["cost"] - mcmf["cost"], 6),
        "extra_meals_by_mcmf": mcmf["flow"] - greedy["flow"],
    }
