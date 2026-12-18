"""
Simple CLI to run Food Rescue Optimizer demo scenarios with the Python engine.

Usage:
    python3 python/cli.py
"""

from __future__ import annotations

from optimizer import compare_algorithms, legacy_synthetic_cost_matrix


SCENARIOS = [
    {
        "name": "Demo City Network (3x3, Balanced - SIMULATED COSTS)",
        "donors": [
            {"name": "Campus Dining Hall A", "location": "North Sector", "supply": 40},
            {"name": "Downtown Bakery Demo", "location": "Central Market", "supply": 25},
            {"name": "Community Event Kitchen", "location": "East Campus", "supply": 35},
        ],
        "ngos": [
            {"name": "Shelter Relief Center", "location": "West Ward", "demand": 30},
            {"name": "Neighborhood Food Bank", "location": "Old Town", "demand": 45},
            {"name": "Evening Meal Kitchen", "location": "Station Road", "demand": 25},
        ],
        "costs": [
            [2, 4, 8],
            [3, 11, 5],
            [7, 6, 2],
        ],
    },
    {
        "name": "Classic Greedy Trap (2x2 - SIMULATED COSTS)",
        "donors": [
            {"name": "North Dining Hall", "location": "Demo Zone A", "supply": 15},
            {"name": "Central Bakery", "location": "Demo Zone B", "supply": 15},
        ],
        "ngos": [
            {"name": "Hope Shelter", "location": "Demo Zone C", "demand": 15},
            {"name": "Riverbank Kitchen", "location": "Demo Zone D", "demand": 15},
        ],
        "costs": [
            [2, 5],
            [3, 12],
        ],
    },
    {
        "name": "Shortage / Unmet Demand (3x3 - SIMULATED COSTS)",
        "donors": [
            {"name": "Hostel Mess A", "location": "Campus West", "supply": 30},
            {"name": "City Catering Demo", "location": "Market Square", "supply": 25},
            {"name": "Hotel Buffet Surplus", "location": "Station Area", "supply": 25},
        ],
        "ngos": [
            {"name": "Youth Shelter", "location": "North Ward", "demand": 40},
            {"name": "Senior Care Kitchen", "location": "Central Ward", "demand": 45},
            {"name": "Community Pantry", "location": "South Ward", "demand": 30},
        ],
        "costs": [
            [2, 6, 7],
            [4, 3, 9],
            [8, 5, 2],
        ],
    },
    {
        "name": "Original Streamlit Example (2x2 - Legacy Formula)",
        "donors": [
            {"name": "Hostel A", "location": "Roorkee", "supply": 10},
            {"name": "Restaurant B", "location": "Roorkee", "supply": 20},
        ],
        "ngos": [
            {"name": "NGO X", "location": "Roorkee", "demand": 15},
            {"name": "NGO Y", "location": "Roorkee", "demand": 15},
        ],
        "costs": legacy_synthetic_cost_matrix(2, 2),
    },
]


def print_result(result: dict, donors: list[dict], ngos: list[dict]) -> None:
    print(f"  [{result['algorithm']}] Meals: {result['flow']} | Simulated Cost: {result['cost']:g}")
    for i, donor in enumerate(donors):
        for j, ngo in enumerate(ngos):
            meals = result["allocation"][i][j]
            if meals > 0:
                print(f"    - {donor['name']} -> {ngo['name']}: {meals} meals")
    unmet_pairs = [
        f"{ngos[j]['name']} ({u})" for j, u in enumerate(result["unmet"]) if u > 0
    ]
    if unmet_pairs:
        print(f"    Unmet demand: {', '.join(unmet_pairs)}")


def main() -> None:
    print("Food Rescue Optimizer — Python Reference CLI")
    print("Note: All scenarios use DEMO data and SIMULATED unit costs (not real distances).\n")

    for scenario in SCENARIOS:
        print(f"=== {scenario['name']} ===")
        summary = compare_algorithms(
            scenario["donors"], scenario["ngos"], scenario["costs"]
        )
        print_result(summary["greedy"], scenario["donors"], scenario["ngos"])
        print_result(summary["mcmf"], scenario["donors"], scenario["ngos"])
        print(f"  -> Cost saved by Min-Cost Max-Flow: {summary['cost_saved_by_mcmf']:g}\n")


if __name__ == "__main__":
    main()
