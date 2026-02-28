from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .predict_api import router as predict_router
from .predict_manual_api import router as manual_router
from .predict_csv_api import router as csv_router
from .predict_summary_api import router as summary_router
from .analytics_api import router as analytics_router
from .retrain_api import router as retrain_router

app = FastAPI(title="MarketPredict API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predict_router)
app.include_router(manual_router)
app.include_router(csv_router)
app.include_router(summary_router)
app.include_router(analytics_router)
app.include_router(retrain_router)


