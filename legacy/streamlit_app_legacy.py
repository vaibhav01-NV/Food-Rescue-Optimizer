"""
Archived legacy Streamlit prototype (superseded by the modern static web app).
Kept for reference and historical comparison only.
"""

import streamlit as st
import pandas as pd
import time

# ---------------- CONFIG ----------------

st.set_page_config(
    page_title="Food Rescue Allocation Optimizer",
    page_icon="🍱",
    layout="wide"
)

# ---------------- CSS ----------------

st.markdown("""
<style>
.stApp {
    background-color: #F4F7F5;
}
h1, h2, h3, h4, p, label, span {
    color: #173B2F;
}
div[data-testid="stMetric"] {
    background-color: white;
    padding: 18px;
    border-radius: 12px;
    border: 1px solid #DDE8E1;
}
</style>
""", unsafe_allow_html=True)

# ---------------- SESSION STATE ----------------

if "donors" not in st.session_state:
    st.session_state.donors = [
        {"name": "Hostel A", "location": "Roorkee", "supply": 10},
        {"name": "Restaurant B", "location": "Roorkee", "supply": 20}
    ]

if "ngos" not in st.session_state:
    st.session_state.ngos = [
        {"name": "NGO X", "location": "Roorkee", "demand": 15},
        {"name": "NGO Y", "location": "Roorkee", "demand": 15}
    ]

# ---------------- COST MATRIX ----------------

def create_cost_matrix(donors, ngos):
    return [
        [((i + j) % 4) + 1 for j in range(len(ngos))]
        for i in range(len(donors))
    ]


# ---------------- GREEDY ----------------

def greedy_allocation(donors, ngos, costs):
    supply = [d["supply"] for d in donors]
    demand = [n["demand"] for n in ngos]
    allocation = [[0 for _ in ngos] for _ in donors]
    edges = []
    for i in range(len(donors)):
        for j in range(len(ngos)):
            edges.append((costs[i][j], i, j))
    edges.sort(key=lambda x: x[0])
    total_cost = 0
    total_flow = 0
    for cost, i, j in edges:
        amount = min(supply[i], demand[j])
        if amount > 0:
            allocation[i][j] += amount
            supply[i] -= amount
            demand[j] -= amount
            total_flow += amount
            total_cost += amount * cost
    return {
        "allocation": allocation,
        "flow": total_flow,
        "cost": total_cost,
        "unmet": demand
    }


# ---------------- MIN COST MAX FLOW ----------------

def min_cost_max_flow(donors, ngos, costs):
    donor_count = len(donors)
    ngo_count = len(ngos)
    source = 0
    donor_start = 1
    ngo_start = donor_start + donor_count
    sink = ngo_start + ngo_count
    node_count = sink + 1
    graph = [[] for _ in range(node_count)]

    def add_edge(u, v, capacity, cost):
        forward = [v, capacity, cost, len(graph[v])]
        backward = [u, 0, -cost, len(graph[u])]
        graph[u].append(forward)
        graph[v].append(backward)

    for i, donor in enumerate(donors):
        add_edge(source, donor_start + i, donor["supply"], 0)
    for i in range(donor_count):
        for j in range(ngo_count):
            add_edge(donor_start + i, ngo_start + j, min(donors[i]["supply"], ngos[j]["demand"]), costs[i][j])
    for j, ngo in enumerate(ngos):
        add_edge(ngo_start + j, sink, ngo["demand"], 0)

    total_flow = 0
    total_cost = 0
    while True:
        dist = [float("inf")] * node_count
        parent_node = [-1] * node_count
        parent_edge = [-1] * node_count
        dist[source] = 0
        for _ in range(node_count - 1):
            updated = False
            for u in range(node_count):
                if dist[u] == float("inf"):
                    continue
                for edge_index, edge in enumerate(graph[u]):
                    v, capacity, cost, reverse_index = edge
                    if capacity > 0 and dist[u] + cost < dist[v]:
                        dist[v] = dist[u] + cost
                        parent_node[v] = u
                        parent_edge[v] = edge_index
                        updated = True
            if not updated:
                break
        if dist[sink] == float("inf"):
            break
        path_flow = float("inf")
        v = sink
        while v != source:
            u = parent_node[v]
            edge_index = parent_edge[v]
            if u == -1:
                path_flow = 0
                break
            path_flow = min(path_flow, graph[u][edge_index][1])
            v = u
        if path_flow <= 0:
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
        total_flow += path_flow
        total_cost += path_flow * dist[sink]

    allocation = [[0 for _ in range(ngo_count)] for _ in range(donor_count)]
    for i in range(donor_count):
        donor_node = donor_start + i
        for j in range(ngo_count):
            ngo_node = ngo_start + j
            for edge in graph[donor_node]:
                if edge[0] == ngo_node:
                    reverse_edge = graph[ngo_node][edge[3]]
                    allocation[i][j] = reverse_edge[1]
                    break
    unmet = [ngos[j]["demand"] - sum(allocation[i][j] for i in range(donor_count)) for j in range(ngo_count)]
    return {
        "allocation": allocation,
        "flow": total_flow,
        "cost": total_cost,
        "unmet": unmet
    }
