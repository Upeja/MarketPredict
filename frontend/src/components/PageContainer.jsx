import React from "react";
import "./PageContainer.css";

/**
 * Standard content wrapper for every page.
 * Enforces consistent max-width, padding, and background.
 */
function PageContainer({ children, noPad }) {
    return (
        <div className={`page-container${noPad ? " no-pad" : ""}`}>
            {children}
        </div>
    );
}

export default PageContainer;
