"""
Seed the SQLite database with sample data for all 8 tables.
Creates the database at database/forest_fire.db relative to project root.

Usage:
    python backend/scripts/seed_database.py
"""
import sqlite3
import json
import os
import random
from datetime import datetime, timedelta
import numpy as np

# Resolve paths
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(SCRIPT_DIR)
PROJECT_DIR = os.path.dirname(BACKEND_DIR)
DB_DIR = os.path.join(PROJECT_DIR, 'database')
DB_PATH = os.path.join(DB_DIR, 'forest_fire.db')

os.makedirs(DB_DIR, exist_ok=True)

print("=" * 60)
print("Forest Fire Analytics Dashboard - Database Seeder")
print("=" * 60)
print(f"Database: {DB_PATH}")

np.random.seed(42)
random.seed(42)

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# ─────────────────────────────────────────────────────────────
# Create Tables
# ─────────────────────────────────────────────────────────────
cursor.executescript('''
CREATE TABLE IF NOT EXISTS classifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    temperature REAL, humidity REAL, wind_speed REAL, rainfall REAL,
    fwi REAL, risk_level TEXT, confidence REAL, model_used TEXT
);

CREATE TABLE IF NOT EXISTS clusters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    latitude REAL, longitude REAL, cluster_id INTEGER,
    algorithm TEXT, hotspot_density REAL
);

CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    predicted_area REAL, actual_area REAL, mae REAL, input_features TEXT
);

CREATE TABLE IF NOT EXISTS forecasts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    forecast_date DATE, risk_score REAL, confidence_lower REAL, confidence_upper REAL
);

CREATE TABLE IF NOT EXISTS detections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    image_path TEXT, fire_detected BOOLEAN, smoke_detected BOOLEAN,
    confidence REAL, bounding_boxes TEXT
);

CREATE TABLE IF NOT EXISTS scenarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    scenario_data TEXT, extreme_type TEXT
);

CREATE TABLE IF NOT EXISTS policy_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    document_name TEXT, summary TEXT, entities TEXT, compliance_checklist TEXT
);

CREATE TABLE IF NOT EXISTS agent_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    agent_type TEXT, event_type TEXT, details TEXT, severity TEXT
);
''')
conn.commit()
print("\n✓ Tables created/verified")

base_time = datetime.now() - timedelta(days=30)
risk_levels = ['No Risk', 'Low', 'Moderate', 'High', 'Extreme']
models_list = ['random_forest', 'xgboost', 'svm', 'logistic_regression']
extreme_types = ['high_temperature_low_humidity', 'high_wind', 'drought_conditions', 'combined_extreme']

# ─────────────────────────────────────────────────────────────
# Seed classifications (50 rows)
# ─────────────────────────────────────────────────────────────
print("\nSeeding classifications...")
for i in range(50):
    ts = (base_time + timedelta(hours=i * 14)).isoformat()
    fwi = random.uniform(0, 60)
    risk = risk_levels[min(int(fwi / 12), 4)]
    cursor.execute(
        'INSERT INTO classifications (timestamp, temperature, humidity, wind_speed, rainfall, fwi, risk_level, confidence, model_used) VALUES (?,?,?,?,?,?,?,?,?)',
        (ts, round(random.uniform(15, 45), 1), round(random.uniform(10, 90), 1),
         round(random.uniform(0, 30), 1), round(random.uniform(0, 5), 2),
         round(fwi, 2), risk, round(random.uniform(0.70, 0.99), 3), random.choice(models_list))
    )
print(f"  ✓ 50 classification records")

# ─────────────────────────────────────────────────────────────
# Seed clusters (50 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding clusters...")
algorithms = ['kmeans', 'dbscan', 'hierarchical']
for i in range(50):
    ts = (base_time + timedelta(hours=i * 10)).isoformat()
    cursor.execute(
        'INSERT INTO clusters (timestamp, latitude, longitude, cluster_id, algorithm, hotspot_density) VALUES (?,?,?,?,?,?)',
        (ts, round(random.uniform(35, 42), 4), round(random.uniform(-125, -114), 4),
         random.randint(0, 4), random.choice(algorithms), round(random.uniform(0.1, 1.0), 3))
    )
print(f"  ✓ 50 cluster records")

# ─────────────────────────────────────────────────────────────
# Seed predictions (50 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding predictions...")
for i in range(50):
    ts = (base_time + timedelta(hours=i * 12)).isoformat()
    pred = round(random.uniform(0, 300), 2)
    actual = round(pred * random.uniform(0.6, 1.4), 2)
    features = json.dumps({
        'ffmc': round(random.uniform(18, 96), 1),
        'dmc': round(random.uniform(1, 291), 1),
        'dc': round(random.uniform(7, 860), 1),
        'isi': round(random.uniform(0, 56), 1),
        'temp': round(random.uniform(2, 33), 1),
        'rh': round(random.uniform(15, 100), 1),
        'wind': round(random.uniform(0.4, 9.4), 1),
        'rain': round(random.uniform(0, 6.4), 2)
    })
    cursor.execute(
        'INSERT INTO predictions (timestamp, predicted_area, actual_area, mae, input_features) VALUES (?,?,?,?,?)',
        (ts, pred, actual, round(abs(pred - actual), 2), features)
    )
print(f"  ✓ 50 prediction records")

# ─────────────────────────────────────────────────────────────
# Seed forecasts (50 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding forecasts...")
for i in range(50):
    ts = (base_time + timedelta(hours=i * 8)).isoformat()
    forecast_date = (base_time + timedelta(days=i % 30)).strftime('%Y-%m-%d')
    risk_score = round(random.uniform(10, 85), 2)
    cursor.execute(
        'INSERT INTO forecasts (timestamp, forecast_date, risk_score, confidence_lower, confidence_upper) VALUES (?,?,?,?,?)',
        (ts, forecast_date, risk_score, round(risk_score * 0.85, 2), round(risk_score * 1.15, 2))
    )
print(f"  ✓ 50 forecast records")

# ─────────────────────────────────────────────────────────────
# Seed detections (20 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding detections...")
for i in range(20):
    ts = (base_time + timedelta(hours=i * 36)).isoformat()
    fire = random.choice([True, False])
    smoke = random.choice([True, False])
    bboxes = json.dumps([
        {'type': 'fire', 'bbox': [random.randint(50, 150), random.randint(50, 150),
                                   random.randint(150, 250), random.randint(150, 250)],
         'confidence': round(random.uniform(0.70, 0.99), 3)}
    ] if fire else [])
    cursor.execute(
        'INSERT INTO detections (timestamp, image_path, fire_detected, smoke_detected, confidence, bounding_boxes) VALUES (?,?,?,?,?,?)',
        (ts, f'/data/sample_images/fire_sample_{i % 2 + 1}.jpg',
         fire, smoke, round(random.uniform(0.70, 0.99), 3), bboxes)
    )
print(f"  ✓ 20 detection records")

# ─────────────────────────────────────────────────────────────
# Seed scenarios (20 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding scenarios...")
for i in range(20):
    ts = (base_time + timedelta(hours=i * 36)).isoformat()
    scenario = json.dumps({
        'temperature': round(random.uniform(35, 45), 1),
        'humidity': round(random.uniform(5, 20), 1),
        'wind_speed': round(random.uniform(20, 40), 1),
        'rainfall': round(random.uniform(0, 1), 2),
        'fwi': round(random.uniform(35, 60), 2)
    })
    cursor.execute(
        'INSERT INTO scenarios (timestamp, scenario_data, extreme_type) VALUES (?,?,?)',
        (ts, scenario, random.choice(extreme_types))
    )
print(f"  ✓ 20 scenario records")

# ─────────────────────────────────────────────────────────────
# Seed policy_analyses (5 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding policy analyses...")
sample_docs = [
    ('wildfire_policy_sample.txt',
     'This policy establishes a comprehensive framework for wildfire prevention, preparedness, response, and recovery across state-managed forest lands.',
     {'organizations': ['CAL FIRE', 'USDA Forest Service', 'Air Resources Board'],
      'locations': ['California', 'Sierra Nevada', 'WUI zones'],
      'dates': ['January 1, 2024'],
      'regulations': ['AB 38', 'SB 901', 'Executive Order N-82-20']},
     [{'item': 'Fuel reduction zones', 'status': 'mentioned'},
      {'item': 'Evacuation plans', 'status': 'detailed'},
      {'item': 'Resource allocation', 'status': 'mentioned'},
      {'item': 'Air quality compliance', 'status': 'mentioned'}]),
    ('cal_fire_report_sample.txt',
     'CAL FIRE responded to over 7,200 wildland fires in 2023, protecting communities and natural resources throughout California.',
     {'organizations': ['CAL FIRE', 'USDA Forest Service', 'Bureau of Land Management', 'National Park Service'],
      'locations': ['California', 'Shasta', 'Plumas', 'Sierra Nevada'],
      'dates': ['2023', 'August'],
      'regulations': []},
     [{'item': 'Annual statistics reporting', 'status': 'detailed'},
      {'item': 'Air operations documentation', 'status': 'detailed'},
      {'item': 'Prevention programs', 'status': 'mentioned'},
      {'item': 'Budget transparency', 'status': 'detailed'}]),
]

for i, (doc_name, summary, entities, checklist) in enumerate(sample_docs):
    ts = (base_time + timedelta(days=i * 7)).isoformat()
    cursor.execute(
        'INSERT INTO policy_analyses (timestamp, document_name, summary, entities, compliance_checklist) VALUES (?,?,?,?,?)',
        (ts, doc_name, summary, json.dumps(entities), json.dumps(checklist))
    )
print(f"  ✓ {len(sample_docs)} policy analysis records")

# ─────────────────────────────────────────────────────────────
# Seed agent_logs (100 rows)
# ─────────────────────────────────────────────────────────────
print("Seeding agent logs...")
agent_types = ['alert_agent', 'drone_agent', 'strategy_agent']
event_types = ['threshold_check', 'alert_triggered', 'detection_event', 'recommendation_generated', 'status_update']
severities = ['info', 'info', 'info', 'warning', 'warning', 'critical']  # weighted toward info

for i in range(100):
    ts = (base_time + timedelta(hours=i * 7)).isoformat()
    agent = random.choice(agent_types)
    event = random.choice(event_types)
    severity = random.choice(severities)

    if agent == 'alert_agent':
        details = json.dumps({
            'temperature': round(random.uniform(20, 45), 1),
            'humidity': round(random.uniform(10, 80), 1),
            'wind_speed': round(random.uniform(5, 35), 1),
            'fwi': round(random.uniform(5, 55), 2),
            'message': f'Threshold check #{i}'
        })
    elif agent == 'drone_agent':
        details = json.dumps({
            'frame_id': random.randint(1000, 9999),
            'smoke_detected': random.choice([True, False]),
            'confidence': round(random.uniform(0.7, 0.99), 3),
            'coordinates': {'lat': round(random.uniform(35, 42), 4), 'lon': round(random.uniform(-125, -114), 4)}
        })
    else:
        details = json.dumps({
            'recommendations_count': random.randint(1, 5),
            'fire_crews_deployed': random.randint(2, 10),
            'current_area_ha': round(random.uniform(10, 500), 1)
        })

    cursor.execute(
        'INSERT INTO agent_logs (timestamp, agent_type, event_type, details, severity) VALUES (?,?,?,?,?)',
        (ts, agent, event, details, severity)
    )
print(f"  ✓ 100 agent log records")

conn.commit()

# ─────────────────────────────────────────────────────────────
# Verify
# ─────────────────────────────────────────────────────────────
print("\n" + "=" * 60)
print("Database seeding complete. Row counts:")
tables = ['classifications', 'clusters', 'predictions', 'forecasts',
          'detections', 'scenarios', 'policy_analyses', 'agent_logs']
total = 0
for table in tables:
    cursor.execute(f'SELECT COUNT(*) FROM {table}')
    count = cursor.fetchone()[0]
    total += count
    print(f"  {table:25s} {count:4d} rows")
print(f"  {'TOTAL':25s} {total:4d} rows")
print("=" * 60)

conn.close()
