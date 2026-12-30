# Web 3 with Blockchain

Interactive lessons on centralized, decentralized and distributed systems.
Python (Flask) holds the simulation rules; a small JavaScript file animates them. No Node or build step.

## Run
    python -m venv .venv
    source .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python app.py                  # open http://127.0.0.1:5000

## Test
    pip install pytest
    python -m pytest

`sim.py` rules, `app.py` routes and lesson text, `templates/`, `static/`.
The consensus demo is a simplified majority vote, not a real blockchain protocol.
