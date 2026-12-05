from collections import defaultdict
from datetime import datetime, timezone
import math

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.preprocessing import normalize

WEIGHTS = {"VIEW": 1.0, "FAVORITE": 4.0}
HALF_LIFE_DAYS = 30.0


def _date(value) -> datetime:
    if isinstance(value, datetime):
        parsed = value
    else:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _available(product: dict) -> bool:
    """Stock only when exposed by the existing product repository."""
    if product.get("stock") is not None:
        return int(product["stock"]) > 0
    return True


def _cold_start(products: list[dict], allowed: list[int], limit: int) -> list[int]:
    """Deterministic category round-robin. Not claimed to be best sellers."""
    by_category = defaultdict(list)
    for idx in sorted(allowed, key=lambda i: int(products[i]["id"])):
        key = products[idx].get("category_id")
        by_category[str(key)].append(idx)
    groups = [by_category[key] for key in sorted(by_category)]
    picked = []
    while groups and len(picked) < limit:
        next_groups = []
        for group in groups:
            if len(picked) >= limit:
                break
            if group:
                picked.append(group.pop(0))
            if group:
                next_groups.append(group)
        groups = next_groups
    return picked


def recommend_for_user(engine, interactions: list[dict], limit: int = 12) -> list[dict]:
    """Return ranked product IDs + similarity scores, without user identifiers."""
    if not 1 <= limit <= 24:
        raise ValueError("limit must be between 1 and 24")

    products = engine.products
    matrix = engine.tfidf_matrix  # already normalized by existing TfidfEngine
    index_by_id = engine.id_to_index
    now = datetime.now(timezone.utc)

    blocked = {
        int(event["productId"])
        for event in interactions
        if event["eventType"] == "NOT_INTERESTED"
    }
    allowed = [
        idx for idx, product in enumerate(products)
        if int(product["id"]) not in blocked and _available(product)
    ]
    if not allowed:
        return []

    positive_weights = defaultdict(float)
    occurrence_count = defaultdict(int)
    seen_ids = set()

    # DB returns latest events first. Recent events have more weight.
    for event in interactions:
        product_id = int(event["productId"])
        kind = event["eventType"]
        if product_id not in index_by_id or product_id in blocked or kind not in WEIGHTS:
            continue
        key = (product_id, kind)
        if occurrence_count[key] >= (3 if kind == "VIEW" else 1):
            continue
        occurrence_count[key] += 1
        seen_ids.add(product_id)
        days_old = max(0.0, (now - _date(event["createdAt"])).total_seconds() / 86400.0)
        weight = WEIGHTS[kind] * (2.0 ** (-days_old / HALF_LIFE_DAYS))
        positive_weights[index_by_id[product_id]] += weight

    if not positive_weights:
        indices = _cold_start(products, allowed, limit)
        return [
            {"productId": int(products[idx]["id"]),
             "similarityScore": 0.0, "reason": "Découverte du catalogue"}
            for idx in indices
        ]

    indices = list(positive_weights)
    weights = np.array([positive_weights[idx] for idx in indices], dtype=float)
    profile = csr_matrix(weights.reshape(1, -1)) @ matrix[indices, :]
    profile = normalize(profile, norm="l2")
    scores = np.asarray((matrix @ profile.T).toarray()).reshape(-1)

    # Promote discovery: avoid recently interacted items if possible.
    fresh = [idx for idx in allowed if int(products[idx]["id"]) not in seen_ids]
    pool = fresh if len(fresh) >= limit else allowed
    pool.sort(key=lambda i: (-float(scores[i]), int(products[i]["id"])))
    pool = pool[:max(limit * 8, 60)]

    selected = []
    categories = defaultdict(int)
    category_cap = max(2, math.ceil(limit * 0.65))
    while pool and len(selected) < limit:
        best = None
        best_rank = -float("inf")
        for idx in pool:
            redundancy = max(
                (float(matrix[idx].multiply(matrix[j]).sum()) for j in selected),
                default=0.0,
            )
            category = str(products[idx].get("category_id"))
            category_penalty = 0.07 if categories[category] >= category_cap else 0.0
            rank = 0.85 * float(scores[idx]) - 0.15 * redundancy - category_penalty
            if rank > best_rank:
                best_rank, best = rank, idx
        selected.append(best)
        categories[str(products[best].get("category_id"))] += 1
        pool.remove(best)

    return [
        {"productId": int(products[idx]["id"]),
         "similarityScore": round(float(scores[idx]), 4),
         "reason": "Selon vos consultations et favoris"}
        for idx in selected
    ]
