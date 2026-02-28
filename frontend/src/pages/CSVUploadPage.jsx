import React from "react";
import { useAppContext } from "../context/AppContext";
import CSVUpload from "../components/CSVUpload";
import PageContainer from "../components/PageContainer";

function CSVUploadPage() {
    const { setDataSource, setLastUpdated } = useAppContext();

    const handleUploadSuccess = () => {
        setDataSource("CSV Upload");
        const today = new Date().toISOString().substring(0, 7);
        setLastUpdated(today);
    };

    return (
        <PageContainer>
            <CSVUpload onUploadSuccess={handleUploadSuccess} />
        </PageContainer>
    );
}

export default CSVUploadPage;
