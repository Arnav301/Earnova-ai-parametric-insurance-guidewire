import logging
import pandas as pd
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor

logger = logging.getLogger(__name__)

class MLRiskScorer:
    def __init__(self):
        self.model = None
        self.is_trained = False
        
    def _train_ml_model(self):
        logger.info("Initializing and training ML pricing model on synthetic historical data...")
        # Simulating a dataset of historical claims and weather contexts
        np.random.seed(42)
        n_samples = 2000
        
        # Features: [zone_risk_level, rainfall_mm, aqi, worker_age]
        zone_risk_levels = np.random.choice([0.0, 0.2, 0.5], size=n_samples)
        rainfall = np.random.exponential(scale=15, size=n_samples)
        aqi = np.random.normal(loc=120, scale=60, size=n_samples)
        
        X = pd.DataFrame({
            'zone_risk': zone_risk_levels,
            'rainfall_mm': rainfall,
            'aqi': aqi
        })
        
        # Target multiplier logic with some realistic ML noise
        y = 1.0 + zone_risk_levels + (rainfall > 30) * 0.4 + (aqi > 180) * 0.2 + np.random.normal(0, 0.05, n_samples)
        
        # Train a Gradient Boosting Regressor for continuous risk scoring
        self.model = GradientBoostingRegressor(n_estimators=100, learning_rate=0.1, max_depth=3, random_state=42)
        self.model.fit(X, y)
        self.is_trained = True
        logger.info("Risk model training complete.")

    def predict(self, weather_data: dict, worker_profile: dict, target_zone: str) -> float:
        if not self.is_trained:
            self._train_ml_model()
            
        # 1. Feature Engineering matching the frontend properties
        high_prone_areas = ["Odisha", "Kerala", "Koramangala", "Silk Board", "FloodZoneA"]
        medium_prone_areas = ["Indiranagar", "HSR Layout"]
        
        zone_risk = 0.0
        if target_zone in high_prone_areas:
            zone_risk = 0.5
        elif target_zone in medium_prone_areas:
            zone_risk = 0.2
            
        # Compile inference dataframe
        features = pd.DataFrame([{
            'zone_risk': zone_risk,
            'rainfall_mm': weather_data.get('rainfall_mm', 0),
            'aqi': weather_data.get('aqi', 50)
        }])
        
        # 2. ML Prediction
        predicted_multiplier = self.model.predict(features)[0]
        
        # 3. Post-processing constraints
        return round(max(1.0, predicted_multiplier), 2)

# Singleton instance for lazy loading
_scorer = MLRiskScorer()

def calculate_risk_score(weather_data: dict, worker_profile: dict, target_zone: str = "") -> float:
    """
    Uses a dynamic ML model (GradientBoostingRegressor via Scikit-Learn) to predict 
    premium risk multipliers based on location vulnerability and live weather features.
    """
    return _scorer.predict(weather_data, worker_profile, target_zone)
