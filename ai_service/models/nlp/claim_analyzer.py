import logging

logger = logging.getLogger(__name__)

# We use global variable for lazy loading to avoid long startup times on boot
_nlp_pipeline = None

def get_pipeline():
    global _nlp_pipeline
    if _nlp_pipeline is None:
        try:
            from transformers import pipeline
            logger.info("Loading HuggingFace sentiment-analysis model...")
            # distilbert-base is lightweight and fast for basic sentiment and text classification
            _nlp_pipeline = pipeline("sentiment-analysis")
        except ImportError:
            logger.warning("Transformers library not found. Falling back to heuristic rules.")
            _nlp_pipeline = "fallback"
    return _nlp_pipeline

def analyze_claim_text(text: str) -> dict:
    """
    Analyzes claim descriptions for fraud or negative sentiment.
    Attempts to use HuggingFace Transformers, gracefully falling back to heuristics.
    """
    pipeline_obj = get_pipeline()
    
    fraud_keywords = ["fake", "lie", "scam", "test", "fraud", "exaggerated", "made up"]
    text_lower = text.lower()
    
    # 1. Base keyword analysis (Heuristic layer)
    has_fraud_keywords = any(word in text_lower for word in fraud_keywords)

    if pipeline_obj == "fallback":
        # Fallback purely to keywords
        return {
            "sentiment": "neutral",
            "is_suspicious": has_fraud_keywords,
            "confidence_score": 0.85 if has_fraud_keywords else 0.95,
            "model_used": "heuristic-fallback"
        }

    # 2. Advanced NLP Analysis (Transformers layer)
    try:
        # Pass text to pre-trained transformer model
        result = pipeline_obj(text)[0] # e.g. {'label': 'NEGATIVE', 'score': 0.99}
        
        label = result['label']
        score = result['score']
        
        # If the claim is highly negative AND contains fraud keywords, it's flagged as highly suspicious
        is_suspicious = has_fraud_keywords or (label == "NEGATIVE" and score > 0.95 and len(text.split()) < 5)
        
        # Confidence score blends transformer confidence with heuristic flags
        confidence_score = score if is_suspicious else (score * 0.9)
        
        return {
            "sentiment": label,
            "is_suspicious": is_suspicious,
            "confidence_score": round(confidence_score, 4),
            "model_used": "transformers",
            "details": {
                "transformer_score": round(score, 4),
                "fraud_keywords_detected": has_fraud_keywords
            }
        }
    except Exception as e:
        logger.error(f"NLP error during claim analysis: {e}")
        return {
            "sentiment": "neutral",
            "is_suspicious": has_fraud_keywords,
            "confidence_score": 0.80,
            "model_used": "error-fallback"
        }
