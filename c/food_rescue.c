/*
 * Food Rescue Allocation Optimizer — C11 Implementation
 *
 * Upgraded from the original stub (which only printed hardcoded donor/NGO
 * counts and supplies/demands) to actually execute both:
 *   1. Greedy Allocation (lowest unit-cost edge first)
 *   2. Min-Cost Max-Flow (Bellman-Ford successive shortest augmenting path)
 *
 * All built-in scenarios use DEMO data and SIMULATED unit costs (not real
 * travel distances).
 *
 * Compile:
 *   gcc -Wall -Wextra -Werror -std=c11 -O2 food_rescue.c -o food_rescue
 * Run:
 *   ./food_rescue
 */

#include <limits.h>
#include <stdio.h>
#include <stdlib.h>

#define MAX_DONORS 16
#define MAX_NGOS   16
#define MAX_NODES  (2 + MAX_DONORS + MAX_NGOS)
#define MAX_EDGES  (2 * (MAX_DONORS + MAX_NGOS + MAX_DONORS * MAX_NGOS))
#define INF_COST   (INT_MAX / 4)

typedef struct {
    const char *name;
    int supply;
} Donor;

typedef struct {
    const char *name;
    int demand;
} Ngo;

typedef struct {
    int cost;
    int donor_idx;
    int ngo_idx;
} PairEdge;

typedef struct {
    int to;
    int cap;
    int cost;
    int rev;
} FlowEdge;

typedef struct {
    FlowEdge edges[MAX_NODES][MAX_NODES];
    int count[MAX_NODES];
} Graph;

typedef struct {
    int allocation[MAX_DONORS][MAX_NGOS];
    int unmet[MAX_NGOS];
    int total_flow;
    int total_cost;
} Result;

static int min_int(int a, int b) {
    return (a < b) ? a : b;
}

static int compare_pair_edges(const void *a, const void *b) {
    const PairEdge *ea = (const PairEdge *)a;
    const PairEdge *eb = (const PairEdge *)b;
    if (ea->cost != eb->cost) return ea->cost - eb->cost;
    if (ea->donor_idx != eb->donor_idx) return ea->donor_idx - eb->donor_idx;
    return ea->ngo_idx - eb->ngo_idx;
}

static Result run_greedy(
    int donor_count,
    int ngo_count,
    const Donor donors[],
    const Ngo ngos[],
    const int costs[MAX_DONORS][MAX_NGOS]
) {
    Result res = {0};
    int rem_supply[MAX_DONORS] = {0};
    int rem_demand[MAX_NGOS] = {0};
    PairEdge pairs[MAX_DONORS * MAX_NGOS];
    int pair_count = 0;

    for (int i = 0; i < donor_count; i++) rem_supply[i] = donors[i].supply;
    for (int j = 0; j < ngo_count; j++) rem_demand[j] = ngos[j].demand;

    for (int i = 0; i < donor_count; i++) {
        for (int j = 0; j < ngo_count; j++) {
            pairs[pair_count].cost = costs[i][j];
            pairs[pair_count].donor_idx = i;
            pairs[pair_count].ngo_idx = j;
            pair_count++;
        }
    }

    qsort(pairs, (size_t)pair_count, sizeof(PairEdge), compare_pair_edges);

    for (int k = 0; k < pair_count; k++) {
        int i = pairs[k].donor_idx;
        int j = pairs[k].ngo_idx;
        int amount = min_int(rem_supply[i], rem_demand[j]);
        if (amount > 0) {
            res.allocation[i][j] += amount;
            rem_supply[i] -= amount;
            rem_demand[j] -= amount;
            res.total_flow += amount;
            res.total_cost += amount * pairs[k].cost;
        }
    }

    for (int j = 0; j < ngo_count; j++) {
        res.unmet[j] = rem_demand[j];
    }

    return res;
}

static void add_edge(Graph *g, int u, int v, int cap, int cost) {
    int u_idx = g->count[u];
    int v_idx = g->count[v];

    g->edges[u][u_idx].to = v;
    g->edges[u][u_idx].cap = cap;
    g->edges[u][u_idx].cost = cost;
    g->edges[u][u_idx].rev = v_idx;
    g->count[u]++;

    g->edges[v][v_idx].to = u;
    g->edges[v][v_idx].cap = 0;
    g->edges[v][v_idx].cost = -cost;
    g->edges[v][v_idx].rev = u_idx;
    g->count[v]++;
}

static Result run_mcmf(
    int donor_count,
    int ngo_count,
    const Donor donors[],
    const Ngo ngos[],
    const int costs[MAX_DONORS][MAX_NGOS]
) {
    Result res = {0};
    Graph *g = calloc(1, sizeof(Graph));
    if (!g) {
        fprintf(stderr, "Memory allocation failed.\n");
        exit(EXIT_FAILURE);
    }

    int source = 0;
    int donor_start = 1;
    int ngo_start = donor_start + donor_count;
    int sink = ngo_start + ngo_count;
    int node_count = sink + 1;

    for (int i = 0; i < donor_count; i++) {
        if (donors[i].supply > 0) {
            add_edge(g, source, donor_start + i, donors[i].supply, 0);
        }
    }
    for (int i = 0; i < donor_count; i++) {
        for (int j = 0; j < ngo_count; j++) {
            int cap = min_int(donors[i].supply, ngos[j].demand);
            if (cap > 0) {
                add_edge(g, donor_start + i, ngo_start + j, cap, costs[i][j]);
            }
        }
    }
    for (int j = 0; j < ngo_count; j++) {
        if (ngos[j].demand > 0) {
            add_edge(g, ngo_start + j, sink, ngos[j].demand, 0);
        }
    }

    while (1) {
        int dist[MAX_NODES];
        int parent_node[MAX_NODES];
        int parent_edge[MAX_NODES];

        for (int v = 0; v < node_count; v++) {
            dist[v] = INF_COST;
            parent_node[v] = -1;
            parent_edge[v] = -1;
        }
        dist[source] = 0;

        for (int iter = 0; iter < node_count - 1; iter++) {
            int updated = 0;
            for (int u = 0; u < node_count; u++) {
                if (dist[u] == INF_COST) continue;
                for (int ei = 0; ei < g->count[u]; ei++) {
                    FlowEdge *e = &g->edges[u][ei];
                    if (e->cap > 0 && dist[u] + e->cost < dist[e->to]) {
                        dist[e->to] = dist[u] + e->cost;
                        parent_node[e->to] = u;
                        parent_edge[e->to] = ei;
                        updated = 1;
                    }
                }
            }
            if (!updated) break;
        }

        if (dist[sink] == INF_COST) break;

        int path_flow = INT_MAX;
        for (int v = sink; v != source; v = parent_node[v]) {
            int u = parent_node[v];
            int ei = parent_edge[v];
            if (u == -1) {
                path_flow = 0;
                break;
            }
            path_flow = min_int(path_flow, g->edges[u][ei].cap);
        }

        if (path_flow <= 0) break;

        for (int v = sink; v != source; v = parent_node[v]) {
            int u = parent_node[v];
            int ei = parent_edge[v];
            FlowEdge *fwd = &g->edges[u][ei];
            FlowEdge *rev = &g->edges[v][fwd->rev];
            fwd->cap -= path_flow;
            rev->cap += path_flow;
        }

        res.total_flow += path_flow;
        res.total_cost += path_flow * dist[sink];
    }

    for (int i = 0; i < donor_count; i++) {
        int d_node = donor_start + i;
        for (int ei = 0; ei < g->count[d_node]; ei++) {
            FlowEdge *e = &g->edges[d_node][ei];
            if (e->to >= ngo_start && e->to < sink) {
                int j = e->to - ngo_start;
                FlowEdge *rev = &g->edges[e->to][e->rev];
                res.allocation[i][j] = rev->cap;
            }
        }
    }

    for (int j = 0; j < ngo_count; j++) {
        int delivered = 0;
        for (int i = 0; i < donor_count; i++) {
            delivered += res.allocation[i][j];
        }
        res.unmet[j] = ngos[j].demand - delivered;
    }

    free(g);
    return res;
}

static void print_result(
    const char *label,
    int donor_count,
    int ngo_count,
    const Donor donors[],
    const Ngo ngos[],
    const Result *res
) {
    printf("  [%s] Meals Delivered: %d | Total Simulated Cost: %d\n",
           label, res->total_flow, res->total_cost);
    for (int i = 0; i < donor_count; i++) {
        for (int j = 0; j < ngo_count; j++) {
            if (res->allocation[i][j] > 0) {
                printf("    - %s -> %s: %d meals\n",
                       donors[i].name, ngos[j].name, res->allocation[i][j]);
            }
        }
    }
    int any_unmet = 0;
    for (int j = 0; j < ngo_count; j++) {
        if (res->unmet[j] > 0) {
            if (!any_unmet) {
                printf("    Unmet demand:");
                any_unmet = 1;
            }
            printf(" %s (%d)", ngos[j].name, res->unmet[j]);
        }
    }
    if (any_unmet) printf("\n");
}

static void run_scenario(
    const char *title,
    int donor_count,
    int ngo_count,
    const Donor donors[],
    const Ngo ngos[],
    const int costs[MAX_DONORS][MAX_NGOS]
) {
    printf("=== %s ===\n", title);
    Result greedy = run_greedy(donor_count, ngo_count, donors, ngos, costs);
    Result mcmf = run_mcmf(donor_count, ngo_count, donors, ngos, costs);

    print_result("Greedy", donor_count, ngo_count, donors, ngos, &greedy);
    print_result("Min-Cost Max-Flow", donor_count, ngo_count, donors, ngos, &mcmf);
    printf("  -> Cost saved by Min-Cost Max-Flow: %d simulated cost units\n\n",
           greedy.total_cost - mcmf.total_cost);
}

int main(void) {
    printf("Food Rescue Allocation Optimizer (C11 Engine)\n");
    printf("Note: Built-in scenarios use DEMO data and SIMULATED unit costs (not real distances).\n\n");

    /* Scenario 1: Default 3x3 Demo City Network */
    Donor d1[] = {
        {"Campus Dining Hall A", 40},
        {"Downtown Bakery Demo", 25},
        {"Community Event Kitchen", 35}
    };
    Ngo n1[] = {
        {"Shelter Relief Center", 30},
        {"Neighborhood Food Bank", 45},
        {"Evening Meal Kitchen", 25}
    };
    int c1[MAX_DONORS][MAX_NGOS] = {
        {2, 4, 8},
        {3, 11, 5},
        {7, 6, 2}
    };
    run_scenario("Demo City Network (3x3, Balanced)", 3, 3, d1, n1, c1);

    /* Scenario 2: Classic 2x2 Greedy Trap */
    Donor d2[] = {
        {"North Dining Hall", 15},
        {"Central Bakery", 15}
    };
    Ngo n2[] = {
        {"Hope Shelter", 15},
        {"Riverbank Kitchen", 15}
    };
    int c2[MAX_DONORS][MAX_NGOS] = {
        {2, 5},
        {3, 12}
    };
    run_scenario("Classic Greedy Trap (2x2)", 2, 2, d2, n2, c2);

    /* Scenario 3: Original food_rescue.c Input (2x2) */
    Donor d3[] = {
        {"Donor D1", 10},
        {"Donor D2", 20}
    };
    Ngo n3[] = {
        {"NGO N1", 15},
        {"NGO N2", 15}
    };
    int c3[MAX_DONORS][MAX_NGOS] = {
        {2, 4},
        {3, 5}
    };
    run_scenario("Original C Prototype Input (2x2)", 2, 2, d3, n3, c3);

    return 0;
}
