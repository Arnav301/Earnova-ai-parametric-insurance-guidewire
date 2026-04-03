def analyze_claim_text(text: str) -> dict:
    """
    Dummy NLP model to analyze claim descriptions for fraud or sentiment.
    """
    # In a real scenario, this would use HuggingFace Transformers, spaCy, or similar
    fraud_keywords = ["fake", "lie", "scam", "test"]
    text_lower = text.lower()
    
    is_suspicious = any(word in text_lower for word in fraud_keywords)
    
    return {
        "sentiment": "neutral",
        "is_suspicious": is_suspicious,
        "confidence_score": 0.85 if is_suspicious else 0.95
    }
