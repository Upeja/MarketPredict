"""
analytics_api.py — Read-only analytics endpoints.

GET /analytics?product=<str>&horizon=<int>
GET /analytics/products
"""

from fastapi import APIRouter, HTTPException, Query
from .utils.analytics_store import get_analytics, list_products

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/products")
def analytics_products():
    """Return list of products that have stored analytics."""
    return {"products": list_products()}


@router.get("")
def get_model_analytics(
    product: str = Query(..., description="Product name"),
    horizon: int = Query(90, description="Forecast horizon in days (metadata only)"),
):
    """
    Return stored analytics for a product.

    Analytics are computed and persisted by POST /retrain.
    This endpoint is read-only and fast (JSON file read).

    Returns 404 if no analytics have been stored for the product yet.
    """
    analytics = get_analytics(product)
    if analytics is None:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Analytics not available for '{product}'. "
                "Train the model first using POST /retrain?product=<product>."
            ),
        )

    # Merge in the requested horizon for reference (does not change stored data)
    response = dict(analytics)
    response["horizon"] = horizon
    return response
