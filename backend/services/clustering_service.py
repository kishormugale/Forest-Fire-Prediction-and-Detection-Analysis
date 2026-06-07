"""Clustering service — K-Means, DBSCAN, Hierarchical."""

import json
import logging
from datetime import datetime
from typing import List

import numpy as np

from database import get_db_connection
from services.mock_service import mock_clustering
from services.model_manager import model_manager

logger = logging.getLogger(__name__)

_RISK_LEVELS = ["Low", "Moderate", "High", "High", "Extreme"]


def _build_heatmap(coords: np.ndarray, labels: np.ndarray, grid_size: int = 10) -> list:
    """Build a grid_size x grid_size density heatmap from coordinates."""
    if len(coords) == 0:
        return [[0.0] * grid_size for _ in range(grid_size)]

    lat_min, lat_max = coords[:, 0].min(), coords[:, 0].max()
    lon_min, lon_max = coords[:, 1].min(), coords[:, 1].max()

    # Avoid division by zero when all points have same coordinate
    lat_range = max(lat_max - lat_min, 1e-6) or 1.0
    lon_range = max(lon_max - lon_min, 1e-6) or 1.0

    grid = np.zeros((grid_size, grid_size))
    for lat, lon in coords[:, :2]:
        r = min(int((lat - lat_min) / lat_range * grid_size), grid_size - 1)
        c = min(int((lon - lon_min) / lon_range * grid_size), grid_size - 1)
        grid[r][c] += 1

    max_val = grid.max() or 1.0
    return [[round(float(v) / max_val, 3) for v in row] for row in grid]


def cluster(coordinates: List[dict], algorithm: str = "kmeans", n_clusters: int = 5) -> dict:
    """Run clustering on hotspot coordinates."""
    if not coordinates:
        return mock_clustering()

    try:
        from sklearn.preprocessing import StandardScaler
        from sklearn.cluster import KMeans, DBSCAN, AgglomerativeClustering

        # Extract coordinates and validate
        pts = np.array([[c["lat"], c["lon"], c.get("brightness", 300)] for c in coordinates])
        
        # Check for valid coordinates
        if len(pts) < 2:
            logger.warning("Not enough points for clustering, returning mock data")
            return mock_clustering()
        
        # Remove any NaN or infinite values
        pts = pts[~np.isnan(pts).any(axis=1)]
        pts = pts[~np.isinf(pts).any(axis=1)]
        
        if len(pts) < 2:
            logger.warning("No valid points after filtering, returning mock data")
            return mock_clustering()
        
        scaler = StandardScaler()
        scaled = scaler.fit_transform(pts)

        algo = algorithm.lower()
        if algo == "kmeans":
            k = min(n_clusters, len(pts))
            if model_manager.is_available("kmeans_model"):
                mdl = model_manager.get_model("kmeans_model")
                try:
                    labels = mdl.predict(scaled)
                except Exception:
                    labels = KMeans(n_clusters=k, n_init=10, random_state=42).fit_predict(scaled)
            else:
                labels = KMeans(n_clusters=k, n_init=10, random_state=42).fit_predict(scaled)

        elif algo == "dbscan":
            # Auto-tune eps using k-nearest neighbor distance
            from sklearn.neighbors import NearestNeighbors
            k = max(3, min(5, len(pts) // 10))
            nbrs = NearestNeighbors(n_neighbors=k).fit(scaled)
            distances, _ = nbrs.kneighbors(scaled)
            kth_distances = np.sort(distances[:, -1])
            # Use the elbow point (75th percentile) as eps
            auto_eps = float(np.percentile(kth_distances, 75))
            auto_eps = max(0.3, min(2.0, auto_eps))

            if model_manager.is_available("dbscan_model"):
                mdl = model_manager.get_model("dbscan_model")
                try:
                    labels = mdl.fit_predict(scaled)
                    # If too few clusters, retry with auto eps
                    n_found = len(set(labels)) - (1 if -1 in labels else 0)
                    if n_found < 2:
                        from sklearn.cluster import DBSCAN as _DBSCAN
                        labels = _DBSCAN(eps=auto_eps, min_samples=3).fit_predict(scaled)
                except Exception:
                    from sklearn.cluster import DBSCAN as _DBSCAN
                    labels = _DBSCAN(eps=auto_eps, min_samples=3).fit_predict(scaled)
            else:
                from sklearn.cluster import DBSCAN as _DBSCAN
                labels = _DBSCAN(eps=auto_eps, min_samples=3).fit_predict(scaled)

        else:  # hierarchical
            k = min(n_clusters, len(pts))
            labels = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(scaled)

        unique_labels = sorted(set(labels))
        clusters_out = []
        cluster_idx = 0  # Use sequential index for cluster_id
        for lbl in unique_labels:
            if lbl == -1:
                continue  # DBSCAN noise
            mask = labels == lbl
            cluster_pts = pts[mask]
            
            # Skip empty clusters
            if len(cluster_pts) == 0:
                continue
                
            center_lat = float(cluster_pts[:, 0].mean())
            center_lon = float(cluster_pts[:, 1].mean())
            avg_brightness = float(cluster_pts[:, 2].mean())
            
            # Assign risk level based on brightness and cluster size
            # Higher brightness and more points = higher risk
            point_count = int(mask.sum())
            if avg_brightness >= 450 or point_count >= 30:
                risk_level = "Extreme"
            elif avg_brightness >= 400 or point_count >= 25:
                risk_level = "High"
            elif avg_brightness >= 350 or point_count >= 20:
                risk_level = "Moderate"
            elif avg_brightness >= 320:
                risk_level = "Low"
            else:
                risk_level = "No Risk"
            
            clusters_out.append({
                "cluster_id": cluster_idx,
                "center": {"lat": round(center_lat, 4), "lon": round(center_lon, 4)},
                "points": point_count,
                "avg_brightness": round(avg_brightness, 1),
                "risk_level": risk_level,
            })
            cluster_idx += 1

        high_risk = sum(1 for c in clusters_out if c["risk_level"] in ("High", "Extreme"))
        moderate_risk = sum(1 for c in clusters_out if c["risk_level"] == "Moderate")

        result = {
            "clusters": clusters_out,
            "statistics": {
                "total_hotspots": len(coordinates),
                "high_risk_zones": high_risk,
                "moderate_risk_zones": moderate_risk,
            },
            "heatmap_data": _build_heatmap(pts, labels),
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

        _save_clusters(clusters_out, algorithm)
        return result

    except Exception as exc:
        logger.error("Clustering failed: %s", exc, exc_info=True)
        return mock_clustering()


def _save_clusters(clusters: list, algorithm: str):
    try:
        with get_db_connection() as conn:
            for c in clusters:
                conn.execute(
                    """INSERT INTO clusters (latitude, longitude, cluster_id, algorithm, hotspot_density)
                       VALUES (?, ?, ?, ?, ?)""",
                    (
                        c["center"]["lat"],
                        c["center"]["lon"],
                        c["cluster_id"],
                        algorithm,
                        float(c["points"]),
                    ),
                )
    except Exception as exc:
        logger.error("Failed to save clusters: %s", exc)
