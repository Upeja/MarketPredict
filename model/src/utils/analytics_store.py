"""
analytics_store.py — JSON-backed persistence for per-product analytics.

Store location: model_files/analytics_store.json
Schema:
{
  "<product_name>": { ...analytics_dict... },
  ...
}
"""

import json
from pathlib import Path
from typing import Optional

# Resolve path relative to this file (src/utils/analytics_store.py)
# parents[0] = utils/, parents[1] = src/, parents[2] = model/
_STORE_PATH = Path(__file__).resolve().parents[2] / "model_files" / "analytics_store.json"


# ─────────────────────────────────────────────────────────────
# Internal helpers
# ─────────────────────────────────────────────────────────────

def _load_raw() -> dict:
    """Load the full store dict from disk, returning {} if missing or corrupt."""
    if not _STORE_PATH.exists():
        return {}
    try:
        with open(_STORE_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}


def _write_raw(store: dict) -> None:
    """Persist the store dict to disk (atomic-ish via write then replace)."""
    _STORE_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = _STORE_PATH.with_suffix(".json.tmp")
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(store, f, indent=2, ensure_ascii=False)
    tmp_path.replace(_STORE_PATH)


# ─────────────────────────────────────────────────────────────
# Public API
# ─────────────────────────────────────────────────────────────

def load_store() -> dict:
    """Return the entire analytics store as a dict."""
    return _load_raw()


def save_analytics(product: str, analytics: dict) -> None:
    """
    Insert or update analytics for a single product and persist.
    Thread-safety: simple read-modify-write; fine for single-process use.
    """
    store = _load_raw()
    store[product] = analytics
    _write_raw(store)


def get_analytics(product: str) -> Optional[dict]:
    """Return analytics for a product, or None if not found."""
    return _load_raw().get(product)


def list_products() -> list:
    """Return sorted list of product names that have stored analytics."""
    return sorted(_load_raw().keys())
