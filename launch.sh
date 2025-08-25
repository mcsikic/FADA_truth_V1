#!/bin/bash

echo "========================================="
echo "   TRUTH STUDIO - Standalone"
echo "========================================="

# Kill any existing process on port 8002
lsof -ti:8002 | xargs kill -9 2>/dev/null || true

# Start Truth Studio
echo "Starting Truth Studio on port 8002..."
python3 app_truth.py &
PID=$!

sleep 2

if lsof -i :8002 >/dev/null 2>&1; then
    echo "✓ Truth Studio is running"
    echo ""
    echo "Access at: http://127.0.0.1:8002"
    echo ""
    echo "Press Ctrl+C to stop"
else
    echo "✗ Failed to start Truth Studio"
fi

trap "kill $PID 2>/dev/null; exit" INT TERM
wait