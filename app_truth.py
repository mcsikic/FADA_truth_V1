# backend/app_truth.py
import os, json, hashlib, time
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from fada_space import normalize_pattern_mm
from svg_writer import pattern_to_svg_mm
from plotter_manager_truth import BatchPlotterManager

APP_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(APP_DIR, "out")
FRONTEND_DIR = APP_DIR  # Now serving from same directory
os.makedirs(OUT_DIR, exist_ok=True)

app = Flask(__name__, static_folder=FRONTEND_DIR)
CORS(app)

plotters = BatchPlotterManager()

def _hash_pattern(p):
    return hashlib.sha256(json.dumps(p, sort_keys=True).encode("utf-8")).hexdigest()[:12]

# Store current composition for Perception
current_composition = None

@app.route("/api/current-composition", methods=["GET"])
def get_current_composition():
    """Get the current composition for Perception to load"""
    if current_composition:
        return jsonify(current_composition)
    return jsonify({"error": "No composition available"}), 404

@app.route("/api/current-composition", methods=["POST"])
def set_current_composition():
    """Store current composition from Truth Studio"""
    global current_composition
    current_composition = request.get_json(force=True)
    return jsonify({"status": "stored"})

@app.route("/truth/preview_svg", methods=["POST"])
def truth_preview_svg():
    """
    Body: {"pattern": {"points": {...}, "paths":[...]}}
    Returns: {"filename": "truth_xxx.svg"}
    """
    import time
    data = request.get_json(force=True)
    pattern = normalize_pattern_mm(data["pattern"], margin=10.0)
    svg = pattern_to_svg_mm(pattern, stroke=0.20)
    # Add timestamp to make filenames unique even for same pattern
    timestamp = str(int(time.time()))
    pattern_hash = _hash_pattern(pattern)[:8]
    name = f"truth_{timestamp}_{pattern_hash}.svg"
    with open(os.path.join(OUT_DIR, name), "w") as f:
        f.write(svg)
    return jsonify({"filename": name})

@app.route("/files/<path:fname>")
def serve_file(fname):
    return send_from_directory(OUT_DIR, fname)

# -------- Plotter controls ----------
@app.route("/plotters/detect", methods=["GET"])
def detect():
    ports = plotters.detect_ports()
    return jsonify({"count": len(ports), "ports": ports})

@app.route("/plotters/connect", methods=["POST"])
def connect():
    ports = request.json.get("ports", [])
    n = plotters.connect(ports)
    return jsonify({"connected": n})

@app.route("/truth/plot", methods=["POST"])
def truth_plot():
    """
    Body: {"pattern": {...}}  (mm-true FADĀ pattern)
    Enqueues same job to all connected plotters.
    """
    data = request.get_json(force=True)
    pattern = normalize_pattern_mm(data["pattern"], margin=10.0)
    plotters.enqueue_all(pattern)
    return jsonify({"queued_on": len(plotters.workers)})

@app.route("/plotters/pause", methods=["POST"])
def pause():
    on = bool(request.json.get("on", True))
    plotters.pause_all(on)
    return jsonify({"paused": on})

@app.route("/plotters/stop", methods=["POST"])
def stop():
    plotters.stop_all()
    return jsonify({"stopped": True})

@app.route("/plotters/status", methods=["GET"])
def status():
    return jsonify({"plotters": plotters.status()})

# Serve frontend files
@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.route("/<path:filename>")
def serve_frontend(filename):
    return send_from_directory(FRONTEND_DIR, filename)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8002, debug=True)