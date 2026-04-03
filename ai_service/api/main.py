from fastapi import FastAPI
from pydantic import BaseModel
import sys
import os

# Add parent directory to sys.path to easily import models
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.ml.risk_scorer import calculate_risk_score
from models.nlp.claim_analyzer import analyze_claim_text

app = FastAPI(title="Earnova AI Microservice", version="1.0")

class RiskRequest(BaseModel):
    weather_data: dict
    worker_profile: dict
    target_zone: str = ""

class ClaimAnalyzeRequest(BaseModel):
    claim_text: str

@app.get("/")
def read_root():
    return {"status": "AI Microservice is running!"}

@app.post("/api/v1/risk-score")
def get_risk_score(request: RiskRequest):
    """
    Called by backend when fetching Dynamic policy quotes.
    Returns: a risk multiplier for the policy cost.
    """
    score = calculate_risk_score(request.weather_data, request.worker_profile, request.target_zone)
    return {"success": True, "risk_score": score}

@app.post("/api/v1/analyze-claim")
def analyze_claim(request: ClaimAnalyzeRequest):
    """
    Called by backend when processing a claim to check for anomalies/fraud.
    """
    analysis = analyze_claim_text(request.claim_text)
    return {"success": True, "analysis": analysis}
