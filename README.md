# Web 3 with Blockchain — Interactive Learning Lab

A visual, hands-on learning site for understanding **centralized**, **decentralized**, and **distributed** systems. Choose an architecture, change the network, send messages, simulate failures, and follow each event in the activity log.

## What is included

- **Three interactive network labs** with live SVG topology diagrams.
- **Centralized lab:** send client requests to a central server and simulate a server outage.
- **Decentralized lab:** route peer-to-peer messages around failed nodes and run a simplified majority-vote demonstration.
- **Distributed lab:** split a calculation across nodes, keep copies of work, and observe reassignment after a node failure.
- **Step-by-step activity log**, node health indicators, reset and pause controls.
- **Responsive interface** with keyboard-accessible node selection and reduced-motion support.
- **Architecture comparison** and beginner-friendly explanations with real-world examples.

## Requirements

- Python 3.9 or newer
- pip

## Run locally

### Windows PowerShell

```powershell
cd web-3
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app.py
```

### macOS / Linux

```bash
cd web-3
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

## Run tests

Install pytest if it is not already available:

```bash
python -m pip install pytest
python -m pytest -q
```

## Project structure

```text
web-3/
├── app.py                 # Flask routes and lesson content
├── sim.py                 # Pure Python network simulation rules
├── test_app.py            # Simulation and route tests
├── requirements.txt       # Runtime dependencies
├── templates/
│   └── index.html         # Accessible learning interface
└── static/
    ├── app.js             # Browser interactions and SVG animation
    └── style.css          # Responsive visual design
```

## Important learning note

The decentralized consensus button is an **educational majority-vote simplification**. It is not an implementation of Bitcoin proof of work, Ethereum proof of stake, or a production consensus protocol. The examples are intended to explain architecture concepts, not reproduce the internal implementation of each named platform.

## Technology

- Python and Flask for the application and simulation API
- Vanilla JavaScript for interactions and animated network messages
- SVG for network diagrams
- HTML and CSS for the responsive interface

Built as an educational project by **Ganesh Creations**.
