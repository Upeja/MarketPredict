import React, { useState, useEffect, useRef } from "react";

const ICONS = {
    success: "✅",
    error: "❌",
    info: "ℹ️",
};

const COLORS = {
    success: { bg: "#f0fdf4", border: "#22c55e", text: "#166534", bar: "#22c55e" },
    error: { bg: "#fef2f2", border: "#ef4444", text: "#991b1b", bar: "#ef4444" },
    info: { bg: "#eff6ff", border: "#3b82f6", text: "#1e40af", bar: "#3b82f6" },
};

function Toast({ id, message, type = "info", onDismiss }) {
    const [visible, setVisible] = useState(false);
    const [exiting, setExiting] = useState(false);
    const timerRef = useRef(null);

    useEffect(() => {
        // Fade in
        requestAnimationFrame(() => setVisible(true));

        // Fade out before auto-dismiss
        timerRef.current = setTimeout(() => {
            setExiting(true);
            setTimeout(() => onDismiss(id), 350);
        }, 3600);

        return () => clearTimeout(timerRef.current);
    }, [id, onDismiss]);

    const handleClose = () => {
        setExiting(true);
        setTimeout(() => onDismiss(id), 350);
    };

    const c = COLORS[type] || COLORS.info;

    return (
        <div
            onClick={handleClose}
            style={{
                pointerEvents: "all",
                cursor: "pointer",
                background: c.bg,
                border: `1.5px solid ${c.border}`,
                borderLeft: `4px solid ${c.bar}`,
                borderRadius: "10px",
                padding: "0.75rem 1rem",
                minWidth: "280px",
                maxWidth: "360px",
                display: "flex",
                alignItems: "flex-start",
                gap: "0.6rem",
                boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
                transform: visible && !exiting ? "translateX(0)" : "translateX(120%)",
                opacity: visible && !exiting ? 1 : 0,
                transition: "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s ease",
            }}
        >
            <span style={{ fontSize: "1.1rem", flexShrink: 0, marginTop: "1px" }}>
                {ICONS[type] || ICONS.info}
            </span>
            <span style={{ color: c.text, fontSize: "0.9rem", fontWeight: 500, lineHeight: 1.4 }}>
                {message}
            </span>
        </div>
    );
}

export default Toast;
