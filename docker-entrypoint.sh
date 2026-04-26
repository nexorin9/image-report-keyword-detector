#!/bin/sh
set -e

# If data/.detector-cache.json exists inside container, remove it for clean start
if [ -f "/app/data/.detector-cache.json" ]; then
    rm -f /app/data/.detector-cache.json
fi

# If output directory has contents from previous runs, clean them
if [ -d "/app/output" ] && [ "$(ls -A /app/output 2>/dev/null)" ]; then
    rm -rf /app/output/*
fi

# Execute the provided command
exec "$@"