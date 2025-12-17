from fastapi import FastAPI
from src.predict_api import router as predict_router

app = FastAPI()

app.include_router(predict_router)

@app.get("/")
def home():
    return {"message": "MarketPredict API Running"}
