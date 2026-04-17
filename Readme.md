# 🚀 Earnova: Parametric Micro-Insurance for Gig Workers

![Hackathon](https://img.shields.io/badge/Hackathon-Guidewire%20DEVTrails-blue)
![Team](https://img.shields.io/badge/Team-Optimizers-orange)
![Stack](https://img.shields.io/badge/Stack-Node%2BReact%2BPython-green)
![AI](https://img.shields.io/badge/AI-Risk%20Prediction-purple)
![Model](https://img.shields.io/badge/Pricing-Weekly-yellow)

### 🏆 Guidewire DEVTrails 2026 Submission  
**Team:** Optimizers

---

# 📌 Overview

**Earnova** is an AI-powered parametric insurance platform designed to protect **gig delivery workers** from income loss caused by external disruptions such as **heavy rain, extreme heat, pollution, floods, or curfews**.

Delivery partners rely on daily work hours to earn income. When environmental disruptions occur, they often lose earnings with no financial safety net. Earnova solves this by combining:

- 🌧 **Environmental monitoring** (OpenWeatherMap & AQICN)
- 🤖 **AI-based risk prediction** (Gradient Boosting ML)
- ⚡ **Automated parametric claim triggers** (Node-Cron Engine)
- 💳 **Instant payout & payment pipelines** (Razorpay & Firebase mock integration)

The platform automatically detects disruptions and **initiates compensation for lost income without manual claims**, while also providing NLP-based fraud detection for any manually submitted claims.

---

# 🏗 What We Built (E2E Architecture)

Our solution spans a modern, multi-tier microservices architecture:

### 1. Node.js Backend (Core Engine)
- **Framework:** Express.js, running on Port `5000`.
- **Database:** Supabase (PostgreSQL) using **Row Level Security (RLS)** bypasses via `Service Role Keys` for secure admin operations.
- **Parametric Trigger Cron (`jobs/parametricTrigger.js`):** Runs periodically to check weather and AQI for active policy zones. If thresholds are breached (e.g., Rainfall > 50mm, AQI > 400), it auto-generates payouts.
- **Integrations:**
  - **Razorpay:** Generates orders, handles test keys gracefully, and implements HMAC SHA256 Signature verification to activate policies.
  - **Firebase Admin SDK:** Server-side push notifications (simulated) alerting workers of bad weather and auto-payouts.

### 2. Python AI Microservice (`ai_service`)
- **Framework:** FastAPI / Uvicorn, running on Port `8000`.
- **Machine Learning Pricing (`risk_scorer.py`):** Uses **Scikit-Learn's `GradientBoostingRegressor`** trained in-memory on a synthetic dataset of 2,000 historical weather/zone variables to dynamically calculate risk multiplier premiums.
- **NLP Fraud Detection (`claim_analyzer.py`):** Utilizes **HuggingFace `transformers` (`sentiment-analysis`)** to analyze manually submitted claim text. It flags suspicious claims based on intense negative sentiment or explicit fraud keywords ("fake", "scam").

### 3. React Frontend (`frontend`)
- **Framework:** Vite + React + Axios, running on Port `3000`.
- **Testing Dashboard:** Built an interactive Single Page Application (SPA) testing UI (`src/App.jsx`) to:
  1. Register/Login users.
  2. Select geographic zones (Delhi, Kerala, Odisha) and request a dynamic quote from the AI via the backend.
  3. Create mock Razorpay orders to securely bin a 7-day active policy to the user.
  4. Submit manual claims with text descriptions that get piped directly into the NLP fraud analysis module.

---

# 🚀 How to Run the Project Locally

The project requires three separate terminal windows side-by-side to replicate the real microservice environment.

### Step 1: Start the Backend (Node.js)
```bash
cd backend
npm install
# Ensure .env contains SUPABASE, RAZORPAY, OPENWEATHER, AQICN keys
node server.js
```
*(Runs on `http://localhost:5000`)*

### Step 2: Start the AI Service (Python)
```bash
cd ai_service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn api.main:app --reload --port 8000
```
*(Runs on `http://localhost:8000`. First request will train the ML model & download the HuggingFace NLP pipeline)*

### Step 3: Start the Frontend (React)
```bash
cd frontend
npm install
npm run dev
```
*(Runs on `http://localhost:3000`. Open this in your browser to interact with the system!)*

---

# ✨ Key Features & Task Completion

| Module | Feature | Status |
|-------|---------|--------|
| **Core DB** | Supabase Auth, Profiles, Plans, Policies, Claims | ✅ Complete |
| **Backend** | Escrow bypass (Service Keys), Axios wrappers | ✅ Complete |
| **Security** | Razorpay HMAC Verification, RLS Bypasses | ✅ Complete |
| **AI Pricing** | Scikit-Learn GradientBoost risk scoring | ✅ Complete |
| **AI NLP** | HuggingFace Transformers claim fraud detection | ✅ Complete |
| **Web UI** | Vite React Client linking all APIs | ✅ Complete |
| **Automation**| Node-Cron Parametric Environmental Triggers | ✅ Complete |
| **Alerts** | Firebase Push Notification stubs | ✅ Complete |

---

# 🏗 System Architecture

```mermaid
flowchart TD

A[Worker App / Vite UI P:3000]
B[Node.js Express Backend P:5000]
C[Python FastAPI AI P:8000]
D[Supabase PostgreSQL]
E[Razorpay Gateway]
F[OpenWeather & AQICN]

A -->|Request Quote / Claim| B
B <-->|Auth & Sync| D
B -->|Fetch Risk / NLP Score| C
C -->|Predicts Value| B
B -->|Fetch Weather| F
B -->|Generate Order| E
```

---

*Built with ❤️ for Guidewire DEVTrails 2026!*

---

# ⚡ Adversarial Defense & Anti-Spoofing Strategy

## 🚨 Threat Model
- Fake GPS spoofing  
- Mass coordinated claims (fraud rings)  
- Location replay attacks  
- Device/account farming  

## 🧠 Multi-Layer Fraud Detection Architecture

### 1️⃣ Location Integrity Verification
- GPS + Network mismatch detection  
- Cell tower consistency checks  
- Historical movement patterns  
- Impossible speed detection  

### 2️⃣ Behavioral Anomaly Detection
- Track working hours, routes, zones  
- Flag abnormal activity spikes  
- Detect identical behavior across accounts  

### 3️⃣ Fraud Ring Detection
- Shared device fingerprints  
- IP clustering  
- Synchronized claims  
- Graph-based cluster detection  

### 4️⃣ Environmental Cross-Validation
- Match claims with Weather / AQI / Disaster APIs  
- Reject if no real-world disruption exists  

### 5️⃣ Risk Scoring Engine
Risk Score = Location + Behavior + Network + Pattern  

Low → Auto payout  
Medium → Verification  
High → Block  

## ⚖️ False Positive Protection
- GPS drift tolerance  
- Multi-signal validation  
- Progressive penalties  

## 🔒 System Resilience
- Continuous model retraining  
- Adaptive thresholds  
- Real-time monitoring  

---

# 🔄 Workflow

```mermaid
flowchart LR

A[Worker Registers] --> B[Risk Profiling]
B --> C[Weekly Premium Generated]
C --> D[Coverage Activated]
D --> E[Environmental Monitoring]

E --> F{Disruption Detected}

F -- Yes --> G[Auto Claim Triggered]
G --> H[Payout Processed]

F -- No --> E
```

---

# 📡 API Research & Data Sources

Earnova integrates multiple APIs to detect disruptions.

| API | Purpose | Example |
|----|--------|--------|
| 🌧 Weather API | Detect rainfall & extreme heat | OpenWeatherMap |
| 🌫 Pollution API | Monitor AQI levels | AQICN |
| 🌍 Disaster API | Flood & disaster alerts | NASA EONET |
| 📍 Location API | Worker location detection | Google Maps |
| 🗺 Map API | Risk zone visualization | Mapbox / Leaflet |
| 🔔 Notification API | Alerts to workers | Firebase FCM |
| 🔐 Auth API | Secure login | Firebase Auth |
| 💳 Payment API | Weekly payments & payouts | Razorpay |

---

# 💰 Weekly Premium Calculation

Earnova dynamically calculates weekly premiums using risk scoring.

```
Weekly Premium = Base Rate × Risk Score × Coverage Factor
```

Example:

```
Base Rate = ₹30
Risk Score = 1.3
Coverage Factor = 1.2

Premium ≈ ₹47 per week
```

---

# ⚡ Parametric Triggers

| Trigger | Condition | Action |
|-------|----------|-------|
| 🌧 Heavy Rain | Rainfall > 50mm | Auto compensation |
| 🌫 Severe Pollution | AQI > 400 | Coverage activated |
| 🌊 Flood Alert | Disaster alert issued | Claim triggered |
| 🚧 Curfew | Zone closure detected | Income protection |

---

# 🤖 AI Models

### Risk Prediction
Predicts disruption probability using:

- Weather history
- Pollution data
- Flood zones
- Traffic patterns
- Delivery demand

### Fraud Detection
Detects anomalies such as:

- GPS spoofing  
- Duplicate claims  
- False disruption reports  

Possible algorithms:

- Random Forest  
- Gradient Boosting  
- Isolation Forest  

---

# 🛠 Tech Stack

| Layer | Technology |
|------|------------|
| Frontend | React.js |
| Backend | Node.js, Express |
| Database | MongoDB |
| AI/ML | Python, Scikit-Learn |
| Maps | Google Maps API |
| Payments | Razorpay / Stripe |

---

# 📊 Dashboard

### Worker Dashboard
- Active weekly protection
- Earnings protected
- Claim history

### Admin Dashboard
- Risk analytics
- Fraud alerts
- Disruption heatmaps

---

# 🎥 Demo

Demo Video  
```
https://drive.google.com/file/d/1Dz8LI2vgZsSlIizoiBZ_4_3mVklJXH-G/view?usp=sharing
```

Live Prototype  
```
🚧 Currently in development — deployment coming soon
```

---

# 💼 Business Model & Impact

Earnova follows a **weekly micro-insurance subscription model** designed for gig workers.

| Tier | Weekly Premium | Protection |
|----|---------------|-----------|
| Basic | ₹20–30 | ₹500 coverage |
| Standard | ₹40–60 | ₹1000 coverage |
| Premium | ₹70–100 | ₹2000 coverage |

### Market Opportunity

- 15M+ gig workers in India  
- Rapidly growing gig economy  
- Potential to protect millions of workers from income instability

---

# 👥 Team Optimizers

| Name | Role | Contribution |
|------|------|-------------|
| Arnav Verma | System Design / Full Stack | Architecture, backend APIs, system planning |
| Ashish Kumar Singh | Backend Developer | API development, insurance logic, database handling |
| Arvish Lotta | AI Developer | AI model integration, risk prediction logic |
| Diya Batra | AI/ML Engineer | Risk prediction models, data analysis |
| Chhavi Garg | UI/UX Designer | Interface design, user experience, dashboard aesthetics |

---

# 🚀 Future Improvements

- Hyper-local risk prediction  
- Multi-platform gig worker coverage  
- Advanced fraud detection  
- Real-time disruption heatmaps  

---

<p align="center">
Made with ❤️ by <b>Team Optimizers</b>
</p>

<p align="center">
© 2026 Earnova Project — All Rights Reserved
</p>
