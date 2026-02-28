import React from "react";
import { useAppContext } from "../context/AppContext";
import ManualPredictor from "../components/ManualPredictor";
import PageContainer from "../components/PageContainer";

function ManualPredictPage() {
    const { selectedProduct, setDataSource } = useAppContext();

    const handlePredictSuccess = () => {
        setDataSource("Manual");
    };

    return (
        <PageContainer>
            <ManualPredictor
                initialProduct={selectedProduct}
                onPredictSuccess={handlePredictSuccess}
            />
        </PageContainer>
    );
}

export default ManualPredictPage;
