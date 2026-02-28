import React from "react";
import PageContainer from "../components/PageContainer";

function ComingSoon({ title = "Coming Soon", subtitle }) {
    return (
        <PageContainer>
            <div className="cs-wrapper">
                <div className="cs-card">
                    <div className="cs-icon">🚧</div>
                    <h1 className="cs-title">{title}</h1>
                    <p className="cs-subtitle">
                        {subtitle ??
                            "This section is under active development and will be available soon."}
                    </p>
                    <div className="cs-tag">Coming Soon</div>
                </div>
            </div>

            <style>{`
        .cs-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
        }
        .cs-card {
          background: white;
          border-radius: 20px;
          padding: 4rem 3.5rem;
          text-align: center;
          box-shadow: 0 20px 60px rgba(102, 126, 234, 0.12);
          border: 1px solid rgba(102, 126, 234, 0.12);
          max-width: 520px;
          width: 100%;
          position: relative;
          overflow: hidden;
        }
        .cs-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 5px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }
        .cs-icon {
          font-size: 4rem;
          margin-bottom: 1.5rem;
          display: block;
        }
        .cs-title {
          font-size: 2rem;
          font-weight: 800;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin: 0 0 1rem;
          letter-spacing: -0.5px;
        }
        .cs-subtitle {
          font-size: 1rem;
          color: #5f6368;
          line-height: 1.65;
          margin: 0 0 2rem;
        }
        .cs-tag {
          display: inline-block;
          padding: 0.4rem 1.2rem;
          background: linear-gradient(135deg, rgba(102, 126, 234, 0.1), rgba(118, 75, 162, 0.1));
          border: 1px solid rgba(102, 126, 234, 0.25);
          color: #667eea;
          border-radius: 50px;
          font-size: 0.82rem;
          font-weight: 700;
          letter-spacing: 0.5px;
        }
      `}</style>
        </PageContainer>
    );
}

export default ComingSoon;
