"""Unit tests for the preserved Python Food Rescue Optimizer engine."""

from __future__ import annotations

import unittest

from optimizer import (
    compare_algorithms,
    greedy_allocation,
    legacy_synthetic_cost_matrix,
    min_cost_max_flow,
)


class TestFoodRescueOptimizer(unittest.TestCase):
    def test_demo_city_network_mcmf_beats_greedy(self) -> None:
        donors = [
            {"name": "Campus Dining Hall A", "supply": 40},
            {"name": "Downtown Bakery Demo", "supply": 25},
            {"name": "Community Event Kitchen", "supply": 35},
        ]
        ngos = [
            {"name": "Shelter Relief Center", "demand": 30},
            {"name": "Neighborhood Food Bank", "demand": 45},
            {"name": "Evening Meal Kitchen", "demand": 25},
        ]
        costs = [
            [2, 4, 8],
            [3, 11, 5],
            [7, 6, 2],
        ]
        result = compare_algorithms(donors, ngos, costs)
        self.assertEqual(result["greedy"]["flow"], 100)
        self.assertEqual(result["mcmf"]["flow"], 100)
        self.assertEqual(result["greedy"]["cost"], 485.0)
        self.assertEqual(result["mcmf"]["cost"], 335.0)
        self.assertEqual(result["cost_saved_by_mcmf"], 150.0)
        self.assertEqual(result["mcmf"]["unmet"], [0, 0, 0])

    def test_classic_greedy_trap(self) -> None:
        donors = [
            {"name": "North Dining Hall", "supply": 15},
            {"name": "Central Bakery", "supply": 15},
        ]
        ngos = [
            {"name": "Hope Shelter", "demand": 15},
            {"name": "Riverbank Kitchen", "demand": 15},
        ]
        costs = [[2, 5], [3, 12]]
        result = compare_algorithms(donors, ngos, costs)
        self.assertEqual(result["greedy"]["cost"], 210.0)
        self.assertEqual(result["mcmf"]["cost"], 120.0)
        self.assertEqual(result["cost_saved_by_mcmf"], 90.0)

    def test_shortage_reports_unmet_demand(self) -> None:
        donors = [
            {"name": "D1", "supply": 30},
            {"name": "D2", "supply": 25},
            {"name": "D3", "supply": 25},
        ]
        ngos = [
            {"name": "N1", "demand": 40},
            {"name": "N2", "demand": 45},
            {"name": "N3", "demand": 30},
        ]
        costs = [[2, 6, 7], [4, 3, 9], [8, 5, 2]]
        mcmf = min_cost_max_flow(donors, ngos, costs)
        self.assertEqual(mcmf["flow"], 80)
        self.assertEqual(sum(mcmf["unmet"]), 35)
        self.assertEqual(sum(mcmf["leftover_supply"]), 0)

    def test_legacy_streamlit_example(self) -> None:
        donors = [
            {"name": "Hostel A", "supply": 10},
            {"name": "Restaurant B", "supply": 20},
        ]
        ngos = [
            {"name": "NGO X", "demand": 15},
            {"name": "NGO Y", "demand": 15},
        ]
        costs = legacy_synthetic_cost_matrix(2, 2)
        self.assertEqual(costs, [[1.0, 2.0], [2.0, 3.0]])
        mcmf = min_cost_max_flow(donors, ngos, costs)
        greedy = greedy_allocation(donors, ngos, costs)
        self.assertEqual(mcmf["flow"], 30)
        self.assertEqual(greedy["flow"], 30)
        self.assertLessEqual(mcmf["cost"], greedy["cost"])

    def test_decimal_costs_no_infinite_loop(self) -> None:
        donors = [{"name": "A", "supply": 10}, {"name": "B", "supply": 10}]
        ngos = [{"name": "X", "demand": 10}, {"name": "Y", "demand": 10}]
        costs = [[0.1, 0.2], [0.2, 0.3]]
        mcmf = min_cost_max_flow(donors, ngos, costs)
        self.assertEqual(mcmf["flow"], 20)
        self.assertAlmostEqual(mcmf["cost"], 4.0, places=5)

    def test_empty_inputs(self) -> None:
        self.assertEqual(min_cost_max_flow([], [], [])["flow"], 0)
        self.assertEqual(greedy_allocation([], [], [])["flow"], 0)

    def test_invalid_inputs_raise(self) -> None:
        with self.assertRaises(ValueError):
            min_cost_max_flow([{"name": "A", "supply": -5}], [{"name": "X", "demand": 5}], [[1]])
        with self.assertRaises(ValueError):
            greedy_allocation([{"name": "A", "supply": 5}], [{"name": "X", "demand": 5}], [[-1]])
        with self.assertRaises(ValueError):
            min_cost_max_flow([{"name": "A", "supply": 5}], [{"name": "X", "demand": 5}], [[1, 2]])


if __name__ == "__main__":
    unittest.main()
