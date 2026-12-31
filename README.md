# VANTARA — AI-Powered Customer Intelligence Platform

Full-stack enterprise analytics SaaS built strictly around the completed Google Colab ML pipeline in **`Vantara_Final.ipynb`** (Online Retail II dataset).

> **Integrity Guarantee:** This application never retrains models, never modifies `Vantara_Final.ipynb`, never invents missing model artifacts, and never fabricates prediction outputs. When a trained `.pkl` / `.keras` model or CSV artifact is not yet placed locally, the backend returns structured `503 ARTIFACT_MISSING` responses naming the exact required file(s).

---

## Features & Verified Notebook Benchmarks

- **Cyber-Luxury UI (`#0A0A0A`, `#007BA7`, `#FF2D95`)**: Global interactive HTML5 Canvas `ParticleField`, ultra-translucent glassmorphic panels, gliding `layoutId` sidebar navigation, spring slide-over customer drawer, and `motion/react` animations respecting reduced motion.
- **Public Landing Page (`/`) & Full Dashboard (`/dashboard`)**:
  - **Overview** — 6 animated KPI cards, monthly revenue trend, segment distribution, 90-day churn proxy split, revenue by segment, anomaly & model highlights, and top countries.
  - **Customer Intelligence** — Search by Customer ID, segment/churn/anomaly filters, sort, pagination, CSV export, and slide-over profile drawer.
  - **Churn Prediction** — XGBoost (`ROC-AUC 0.804`, `Recall 0.809`), single & batch CSV scoring, configurable Low/Medium/High risk thresholds, SHAP local explanations, and explicit 90-day no-purchase churn proxy disclaimer.
  - **Revenue Intelligence** — Two-stage **Predicted 90-Day Revenue** proxy (`R² 0.611`, `MAE 437.43`): Stage 1 LR `1 - P(Churn=1)` × Stage 2 GBR Huber `expm1`.
  - **Customer Segmentation** — K-Means (`K=2`, Silhouette `0.352`), exact `log1p` transform on `Frequency`, `Monetary`, `Avg_Order_Value` (raw `Recency`).
  - **Anomaly Detection** — Autoencoder (`7→5→3→5→7`), 95th-percentile MSE threshold (`0.477470`, `294` flagged customers).
  - **Model Performance** — Full comparison across all 8 churn models (incl. ANN & LSTM), 6 CLV/90D revenue experiments, K-Means vs GMM/DBSCAN, saved ANN/LSTM confusion matrices, and verified SHAP/LIME sample on Customer `#12737`.
  - **Data Explorer** — CSV upload profiling, dtype & missing-value audit, preview filter/export, and strict ML schema compatibility checker.
  - **Settings** — Live `/health` artifact registry inspector + planned future **Personalized Product Recommendations** slot (not implemented in `Vantara_Final.ipynb`).

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Motion (`motion/react`), Recharts, Lucide React, React Router v6
- **Backend:** Python 3.11+ (FastAPI, Pydantic v2, Pandas, NumPy, Scikit-learn, XGBoost, Joblib; optional TensorFlow `2.22.0`, SHAP, LIME)
- **Database:** PostgreSQL / SQLite via SQLAlchemy 2.0 & Alembic migrations
- **Containerization:** Docker & Docker Compose (Nginx + Uvicorn + PostgreSQL 16)

---

## Project Structure

```text
Vantara_Customer_Intelligence/
├── backend/                  # FastAPI + SQLAlchemy + Alembic + ML services
│   ├── app/
│   │   ├── api/routes/       # health, dashboard, customers, predictions, segments, models_perf, data_explorer
│   │   ├── core/             # config, logging, exceptions
│   │   ├── database/         # session, ORM models, idempotent CSV seeder
│   │   ├── schemas/          # Pydantic validation schemas
│   │   ├── services/         # ModelRegistry, prediction_service, analytics_service
│   │   ├── utils/            # safe CSV upload/export validation
│   │   └── main.py
│   ├── alembic/              # PostgreSQL/SQLite migrations
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
├── frontend/                 # React 18 + TypeScript + Vite + Tailwind + Motion + Recharts
│   ├── src/
│   │   ├── components/       # ParticleField, KpiCard, CustomerDrawer, ArtifactBanner, VantaraLogo
│   │   ├── layouts/          # DashboardLayout (collapsible sidebar + sticky topbar)
│   │   ├── lib/              # motion.ts, format.ts
│   │   ├── pages/            # Home + all 9 dashboard views
│   │   ├── services/api.ts   # Environment-based API client (VITE_API_BASE_URL)
│   │   └── types/api.ts
│   ├── .env.example
│   ├── package.json
│   ├── nginx.conf
│   └── Dockerfile
├── models/                   # Drop trained .pkl/.keras + model_metadata.json here
├── data/                     # Drop exported CSV/Parquet datasets here
├── results/                  # Contains notebook_verified_metrics.json + drop exported CSVs
├── tests/                    # pytest suite (API, validation, CLV math, feature order)
├── docker-compose.yml
├── pytest.ini
└── Vantara_Final.ipynb       # Original notebook (untouched)
```

---

## Installation & Local Execution (Windows PowerShell)

### 1. Clone the Repository
```powershell
git clone https://github.com/shritha27/Vantara-Customer-Intelligence-Platform.git
cd Vantara-Customer-Intelligence-Platform
```

### 2. Backend Setup (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Optional for .keras models (ANN/LSTM/Autoencoder) & SHAP/LIME:
# pip install tensorflow==2.22.0 shap lime
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```
- Backend URL: `http://localhost:8000`
- Swagger UI Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

### 3. Frontend Setup (React + Vite)
In a second terminal:
```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```
- Frontend URL: `http://localhost:5173`

### 4. Docker Compose (PostgreSQL + Backend + Frontend)
```powershell
docker compose up --build
```
- Frontend: `http://localhost`
- Backend: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`

---

## Environment Variable Configuration

### Backend (`backend/.env` from `backend/.env.example`)
| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `APP_ENV` | Runtime environment (`development` / `production`) | `development` |
| `DATABASE_URL` | SQLAlchemy DB URL (PostgreSQL or SQLite) | `sqlite:///./vantara.db` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173,...` |
| `MODELS_DIR` | Path to exported `.pkl`/`.keras` models | `../models` |
| `DATA_DIR` | Path to exported feature CSVs | `../data` |
| `RESULTS_DIR` | Path to evaluation & metric files | `../results` |
| `CHURN_RISK_LOW_MAX` | Upper cutoff for Low Risk churn tier | `0.35` |
| `CHURN_RISK_MEDIUM_MAX` | Upper cutoff for Medium Risk churn tier | `0.65` |
| `MAX_UPLOAD_SIZE_MB` | CSV upload size limit | `10` |

### Frontend (`frontend/.env` from `frontend/.env.example`)
| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Backend origin URL (leave empty to use Vite/Nginx `/api` proxy) | `""` |

---

## API Documentation

Interactive OpenAPI/Swagger documentation is served automatically at **`/docs`** (and ReDoc at **`/redoc`**).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | DB connectivity, loaded artifact inventory, capability flags |
| `GET` | `/api/dashboard/summary` | Executive KPIs, revenue trends, segments, churn split |
| `GET` | `/api/customers` | Paginated, searchable, filterable, sortable customer table |
| `GET` | `/api/customers/{customer_id}` | Full customer profile, 12-mo sequence, SHAP drivers |
| `GET` | `/api/customers/export` | Download filtered customer dataset as CSV |
| `POST` | `/api/predict/churn` | Single XGBoost churn proxy prediction + SHAP |
| `POST` | `/api/predict/churn/batch` | CSV batch churn scoring (JSON or downloadable CSV) |
| `POST` | `/api/predict/clv` | Two-stage **Predicted 90-Day Revenue** estimate |
| `POST` | `/api/predict/clv/batch` | CSV batch 90-day revenue scoring |
| `POST` | `/api/predict/segment` | Live K-Means (`K=2`) segment classification |
| `POST` | `/api/predict/anomaly` | Autoencoder MSE anomaly score & flag |
| `GET` | `/api/segments` | Segment profiles, K-sweep, clustering comparison |
| `GET` | `/api/segments/{segment_id}` | Segment profile & sample customers |
| `GET` | `/api/models/performance` | Verified metrics for 8 churn, 6 CLV, and clustering models |
| `POST` | `/api/data/profile` | Safe CSV upload profiler & ML schema compatibility checker |

---

## Trained Model Artifacts & Storage Guidance

The `.pkl`, `.keras`, and exported `.csv` files generated inside Google Colab are **not yet present locally** in this repository (`models/`, `data/`, `results/` contain drop-in READMEs and `results/notebook_verified_metrics.json`). Once exported from `Vantara_Final.ipynb`:
- Place small non-sensitive artifacts under `models/`, `data/`, and `results/` locally.
- For versioned cloud storage of large binaries (`>100 MB` GitHub limit) or sensitive datasets, use **Git LFS**, **S3 / GCS / Cloudflare R2**, or **Hugging Face Hub** rather than committing raw customer CSVs or large binaries directly to Git.

### Exact Model Feature Order (`Vantara_Final.ipynb`)
- **Churn / Two-Stage 90D Revenue / ANN (6 features):** `Recency`, `Frequency`, `Monetary`, `Avg_Order_Value`, `Unique_Products`, `Total_Quantity`
- **K-Means Segmentation (4 features):** `Recency` (raw), `Frequency` (`log1p`), `Monetary` (`log1p`), `Avg_Order_Value` (`log1p`) → `segmentation_scaler`
- **Autoencoder Anomaly Detection (7 features):** `Recency`, `Frequency`, `Monetary`, `Avg_Order_Value`, `Avg_Basket_Size`, `Unique_Products`, `Return_Rate` (`log1p(clip>=0)` on all 7) → `autoencoder_scaler`

---

## Testing

```powershell
backend\.venv\Scripts\python.exe -m pytest --cov=backend/app --cov-report=term-missing
```

Current status: **20/20 tests passing — 86% backend coverage**.

Frontend build verification:
```powershell
cd frontend
npm.cmd run build
```
