import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";

// ─────────────────────────────────────────────────────────────
// Context definition
// ─────────────────────────────────────────────────────────────
const AppContext = createContext(null);

/**
 * Global application state provider.
 * Fetches product list once and exposes:
 *  - products / productsLoading
 *  - selectedProduct / setSelectedProduct
 *  - lastUpdated / setLastUpdated
 *  - dataSource / setDataSource
 */
export function AppProvider({ children }) {
    const [products, setProducts] = useState([]);
    const [productsLoading, setProductsLoading] = useState(true);
    const [selectedProduct, setSelectedProduct] = useState("");
    const [lastUpdated, setLastUpdated] = useState(null);
    const [dataSource, setDataSource] = useState("POS Export");

    const fetchProducts = useCallback(async () => {
        try {
            const res = await axios.get("http://127.0.0.1:8000/predict/summary");
            const prods = res.data?.available_products ?? [];
            setProducts(prods);
            if (prods.length > 0) setSelectedProduct(prods[0]);

            // Pull lastUpdated from summary if available
            if (res.data?.last_updated) {
                setLastUpdated(res.data.last_updated.substring(0, 7));
            }
        } catch {
            // Backend offline — app still works with empty products
            setProducts([]);
        } finally {
            setProductsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const value = {
        products,
        productsLoading,
        selectedProduct,
        setSelectedProduct,
        lastUpdated,
        setLastUpdated,
        dataSource,
        setDataSource,
        refetchProducts: fetchProducts,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/**
 * Hook to consume app-wide context.
 * Must be used inside <AppProvider>.
 */
export function useAppContext() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error("useAppContext must be used inside <AppProvider>");
    return ctx;
}

export default AppContext;
