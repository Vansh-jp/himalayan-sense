"""Stage-1 Static Geophysical Susceptibility via Analytic Hierarchy Process (AHP).

Evaluates slow-changing terrain susceptibility from four geophysical criteria:
Slope, Elevation, Soil Type, and Land Cover using Saaty's pairwise comparison method.
"""

from typing import Any, Dict, Tuple
import numpy as np

AHP_CRITERIA = ("slope", "elevation", "soil", "land_cover")

# Saaty pairwise comparison matrix (Slope > Soil > Elevation > Land Cover)
# Rows/Cols order: [slope, elevation, soil, land_cover]
PAIRWISE_MATRIX = np.array(
    [
        [1.0, 3.0, 2.0, 4.0],
        [1.0 / 3.0, 1.0, 0.5, 2.0],
        [0.5, 2.0, 1.0, 3.0],
        [0.25, 0.5, 1.0 / 3.0, 1.0],
    ],
    dtype=float,
)

# Random Index (RI) for n = 4 criteria (Saaty, 1980)
SAATY_RI_4 = 0.90

SOIL_SUSCEPTIBILITY: Dict[str, float] = {
    "loose_colluvial": 0.92,
    "fractured_slate": 0.85,
    "clay_shale": 0.78,
    "sandy_gravel": 0.55,
    "loamy": 0.42,
    "alluvial": 0.35,
    "hard_rock": 0.18,
}

LAND_COVER_SUSCEPTIBILITY: Dict[str, float] = {
    "barren_scar": 0.95,
    "sparse_scrub": 0.78,
    "road_cut_urban": 0.72,
    "urban_paved": 0.62,
    "agriculture_terrace": 0.52,
    "mixed_forest": 0.30,
    "dense_forest": 0.15,
}


def compute_ahp_weights() -> Tuple[Dict[str, float], float]:
    """Compute normalized principal eigenvector weights and Saaty Consistency Ratio (CR)."""
    eigenvalues, eigenvectors = np.linalg.eig(PAIRWISE_MATRIX)
    max_idx = int(np.argmax(eigenvalues.real))
    lambda_max = float(eigenvalues[max_idx].real)

    principal_vec = np.abs(eigenvectors[:, max_idx].real)
    normalized = principal_vec / np.sum(principal_vec)

    n = len(AHP_CRITERIA)
    ci = (lambda_max - n) / (n - 1) if n > 1 else 0.0
    cr = ci / SAATY_RI_4 if SAATY_RI_4 > 0 else 0.0

    weights = {
        criterion: round(float(weight), 4)
        for criterion, weight in zip(AHP_CRITERIA, normalized)
    }
    return weights, round(float(cr), 4)


_CACHED_WEIGHTS, _CACHED_CR = compute_ahp_weights()


def score_slope(slope_deg: float) -> float:
    """Normalize slope angle (degrees) into [0.0, 1.0] susceptibility."""
    s = max(0.0, min(90.0, float(slope_deg)))
    points = [(0.0, 0.05), (10.0, 0.15), (20.0, 0.35), (30.0, 0.62), (40.0, 0.85), (55.0, 0.96), (90.0, 1.0)]
    xs, ys = zip(*points)
    return float(np.interp(s, xs, ys))


def score_elevation(elevation_m: float) -> float:
    """Normalize Himalayan elevation (meters) into [0.0, 1.0] susceptibility."""
    e = max(0.0, float(elevation_m))
    points = [(200.0, 0.12), (500.0, 0.28), (900.0, 0.52), (1400.0, 0.74), (2000.0, 0.88), (3500.0, 0.95)]
    xs, ys = zip(*points)
    return float(np.interp(e, xs, ys))


def score_soil(soil_type: str) -> float:
    """Lookup soil susceptibility score with safe default."""
    key = (soil_type or "loamy").strip().lower()
    return float(SOIL_SUSCEPTIBILITY.get(key, 0.45))


def score_land_cover(land_cover: str) -> float:
    """Lookup land-cover susceptibility score with safe default."""
    key = (land_cover or "mixed_forest").strip().lower()
    return float(LAND_COVER_SUSCEPTIBILITY.get(key, 0.40))


def compute_ahp_susceptibility(
    slope_deg: float = 22.0,
    elevation_m: float = 750.0,
    soil_type: str = "loamy",
    land_cover: str = "mixed_forest",
    terrain_baseline: float | None = None,
) -> Dict[str, Any]:
    """Evaluate Stage-1 static geophysical susceptibility using AHP weights.

    Returns an AHP score in [0.0, 1.0], consistency ratio, criteria weights, and factor scores.
    """
    factor_scores = {
        "slope": round(score_slope(slope_deg), 4),
        "elevation": round(score_elevation(elevation_m), 4),
        "soil": round(score_soil(soil_type), 4),
        "land_cover": round(score_land_cover(land_cover), 4),
    }

    weighted_sum = sum(_CACHED_WEIGHTS[k] * factor_scores[k] for k in AHP_CRITERIA)

    # Blend gently with legacy terrain_susceptibility_score only when custom terrain overrides exist
    if terrain_baseline is not None:
        clamped_base = max(0.0, min(1.0, float(terrain_baseline)))
        ahp_score = 0.85 * weighted_sum + 0.15 * clamped_base
    else:
        ahp_score = weighted_sum

    ahp_score = round(max(0.0, min(1.0, ahp_score)), 4)

    return {
        "ahp_score": ahp_score,
        "consistency_ratio": _CACHED_CR,
        "is_consistent": _CACHED_CR < 0.10,
        "criteria_weights": _CACHED_WEIGHTS,
        "factor_scores": factor_scores,
        "inputs": {
            "slope_deg": round(float(slope_deg), 2),
            "elevation_m": round(float(elevation_m), 1),
            "soil_type": soil_type,
            "land_cover": land_cover,
        },
    }
