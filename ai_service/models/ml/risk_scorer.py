def calculate_risk_score(weather_data: dict, worker_profile: dict, target_zone: str = "") -> float:
    """
    Dummy ML model to calculate risk score based on weather, worker profile, and zone vulnerability.
    Returns a multiplier (e.g., 1.0, 1.2, 1.5).
    """
    # Base risk starts at 1.0
    base_risk = 1.0
    
    # 1. Zone/Area Vulnerability (Historical Risk)
    high_prone_areas = ["Koramangala", "Silk Board", "FloodZoneA"]
    medium_prone_areas = ["Indiranagar", "HSR Layout"]
    
    if target_zone in high_prone_areas:
        base_risk += 0.5  # High premium for high prone area
    elif target_zone in medium_prone_areas:
        base_risk += 0.2  # Medium premium
    else:
        base_risk += 0.0  # Low premium for low prone area

    # 2. Live Weather Impact
    if weather_data.get("rainfall_mm", 0) > 20:
        base_risk += 0.3
    
    # 3. Live AQI Impact
    if weather_data.get("aqi", 0) > 150:
        base_risk += 0.2
        
    return round(base_risk, 2)
