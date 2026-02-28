import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";

const AppContext = createContext(null);

// Helper: parse JWT payload without verifying (client-side display only)
function parseToken(token) {
    try {
        const payload = token.split(".")[1];
        return JSON.parse(atob(payload));
    } catch {
        return null;
    }
}

export function AppProvider({ children }) {
    const [products, setProducts] = useState([]);
    const [productsLoading, setProductsLoading] = useState(true);
    const [selectedProduct, setSelectedProduct] = useState("");
    const [lastUpdated, setLastUpdated] = useState(null);
    const [dataSource, setDataSource] = useState("POS Export");

    // ── Auth state ──────────────────────────────────────────────
    const [currentUser, setCurrentUser] = useState(() => {
        const token = localStorage.getItem("token");
        if (!token) return null;
        const payload = parseToken(token);
        if (!payload) return null;
        // Check expiry
        if (payload.exp && Date.now() / 1000 > payload.exp) {
            localStorage.removeItem("token");
            localStorage.removeItem("role");
            return null;
        }
        return { id: payload.id, username: payload.username, role: payload.role };
    });

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("role");
        setCurrentUser(null);
        window.location.href = "/login";
    }, []);

    const login = useCallback((token, user) => {
        localStorage.setItem("token", token);
        localStorage.setItem("role", user.role);
        setCurrentUser(user);
    }, []);

    // ── Products ─────────────────────────────────────────────────
    const fetchProducts = useCallback(async () => {
        try {
            const res = await axios.get("http://127.0.0.1:8000/predict/summary");
            const prods = res.data?.available_products ?? [];
            setProducts(prods);
            if (prods.length > 0) setSelectedProduct(prods[0]);
            if (res.data?.last_updated) {
                setLastUpdated(res.data.last_updated.substring(0, 7));
            }
        } catch {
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
        // Auth
        currentUser,
        login,
        logout,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error("useAppContext must be used inside <AppProvider>");
    return ctx;
}

export default AppContext;
