# Forest Fire Predictive Analytics Dashboard

A localhost AI/ML dashboard for forest fire detection, risk prediction, forecasting, scenario generation, policy analysis, and agent monitoring.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.10/3.11 recommended, FastAPI, SQLite |
| ML/AI | scikit-learn, XGBoost, TensorFlow/Keras, HuggingFace |
| Frontend | React 18, TailwindCSS, Recharts, Leaflet, Framer Motion |
| Runtime | `python app.py` and `npm run dev` |

## Quick Start

### Backend

```bash
cd forest-fire-dashboard/backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python scripts/retrain_models.py
python scripts/seed_database.py
python app.py
```

Windows setup helper:

```powershell
cd forest-fire-dashboard/backend
.\setup_backend_env.ps1
```

Backend runs at:

- http://localhost:8000
- http://localhost:8000/docs

Note: the pinned TensorFlow 2.14 dependency is best run with Python 3.10 or 3.11.

### Frontend

```bash
cd forest-fire-dashboard/frontend
npm install
npm run dev
```

Dashboard runs at:

- http://localhost:5173

## Enhanced Notebooks

The three primary training notebooks are presentation-ready:

- `backend/notebooks/01_classification_training.ipynb`
- `backend/notebooks/03_mlp_training.ipynb`
- `backend/notebooks/04_lstm_training.ipynb`

They include setup cells, `FAST_MODE`, feature engineering, statistical analysis, professional charts, advanced models, comparisons, and dashboard-compatible export cells.

Regenerate them:

```bash
python backend/notebooks/enhance_colab_notebooks.py
```

Validate them without executing training:

```bash
python backend/notebooks/validate_enhanced_notebooks.py
```

## Project Structure

```text
forest-fire-dashboard/
|-- backend/
|   |-- app.py
|   |-- config.py
|   |-- database.py
|   |-- requirements.txt
|   |-- models/
|   |-- routes/
|   |-- services/
|   |-- utils/
|   |-- data/
|   |-- notebooks/
|   `-- scripts/
|-- frontend/
|   |-- src/
|   |-- package.json
|   |-- tailwind.config.js
|   `-- vite.config.js
`-- database/
    `-- forest_fire.db
```

## AI/ML Modules

| # | Module | Algorithm | Endpoint |
|---:|---|---|---|
| 1 | Fire Risk Classification | RF, XGBoost, SVM, LR | `POST /api/classify` |
| 2 | Hotspot Clustering | K-Means, DBSCAN, Hierarchical | `POST /api/cluster` |
| 3 | Burn Area Prediction | MLP regression | `POST /api/predict-area` |
| 4 | 7-Day Forecast | LSTM | `GET /api/forecast` |
| 5 | Image Fire Detection | CNN | `POST /api/detect-fire` |
| 6 | Scenario Generator | CTGAN / empirical fallback | `POST /api/generate-scenario` |
| 7 | Policy AI | NER + summarization | `POST /api/analyze-policy` |
| 8 | Agentic Monitor | Alert, drone, strategy agents | `GET /api/agents/*` |

## Sample Data

| File | Rows | Description |
|---|---:|---|
| `algerian_fires.csv` | 250 | Weather, fire weather indices, fire class |
| `forest_fires_uci.csv` | 250 | Fire indices and burned area |
| `historical_weather.csv` | 1,461 | Daily weather series |
| `nasa_firms.csv` | 250 | Satellite fire detections |
| `sample_images/` | 5 | Fire, smoke, and no-fire images |
| `sample_documents/` | 2 | Wildfire policy documents |

## Fire Risk Thresholds

| Level | FWI Range |
|---|---:|
| No Risk | `< 5` |
| Low | `5-15` |
| Moderate | `15-25` |
| High | `25-40` |
| Extreme | `>= 40` |

## Troubleshooting

Backend dependency issue:

```bash
cd backend
pip install -r requirements.txt
```

Models not found:

```bash
cd backend
python scripts/retrain_models.py
```

Database errors:

```bash
cd backend
python scripts/seed_database.py
```

Notebook validation:

```bash
python backend/notebooks/validate_enhanced_notebooks.py
```

Full health check:

```bash
cd backend
python scripts/deep_audit.py
```
