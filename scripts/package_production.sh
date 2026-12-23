#!/bin/bash
set -e

# Configuration
PROJECT_ROOT=$(pwd)
DIST_DIR="${PROJECT_ROOT}/dist"
ARTIFACT_NAME="production_bundle_$(date +%Y%m%d_%H%M%S).tar.gz"
LOG_FILE="${PROJECT_ROOT}/build_report.txt"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}Starting Production Build Process...${NC}"

# 1. Clean previous builds
echo "Cleaning up..."
rm -rf .next "${DIST_DIR}" "${LOG_FILE}"

# 2. Build
echo "Running Next.js Build..."
# We pipe output to tee to show it and save it
npm run build 2>&1 | tee "${LOG_FILE}"

# Check if build was successful
if [ ${PIPESTATUS[0]} -ne 0 ]; then
    echo -e "${RED}Build failed!${NC}"
    exit 1
fi

# 3. Prepare Artifact
echo "Preparing deployment artifact..."
mkdir -p "${DIST_DIR}"

# Copy standalone build
# Note: * does not include hidden files like .next, so we copy it explicitly
cp -r .next/standalone/* "${DIST_DIR}/"
if [ -d ".next/standalone/.next" ]; then
    cp -r .next/standalone/.next "${DIST_DIR}/"
fi

# Copy static assets (Required for standalone mode)
# Note: standalone/.next exists now, so we copy static into it
mkdir -p "${DIST_DIR}/.next/static"
cp -r .next/static/* "${DIST_DIR}/.next/static/"

# Copy public folder
cp -r public "${DIST_DIR}/public"

# Copy .env if exists (Critical for runtime configuration)
if [ -f ".env" ]; then
    cp .env "${DIST_DIR}/"
fi

# Copy ecosystem.config.js if exists, or create a simple start script
if [ -f "ecosystem.config.js" ]; then
    cp ecosystem.config.js "${DIST_DIR}/"
fi

# Create a start script
echo "node server.js" > "${DIST_DIR}/start.sh"
chmod +x "${DIST_DIR}/start.sh"

# 4. Verification
echo "Verifying build..."
cd "${DIST_DIR}"
# Start server in background
SERVER_LOG="${DIST_DIR}/server_startup.log"
PORT=3002 node server.js > "${SERVER_LOG}" 2>&1 &
SERVER_PID=$!

# Wait for server to start
sleep 10

# Check if process is running
if ps -p $SERVER_PID > /dev/null; then
    echo -e "${GREEN}Verification Successful: Server started (PID: $SERVER_PID)${NC}"
    kill $SERVER_PID
else
    echo -e "${RED}Verification Failed: Server did not start${NC}"
    echo "Server Logs:"
    cat "${SERVER_LOG}"
    exit 1
fi

cd "${PROJECT_ROOT}"

# 5. Compress
echo "Compressing artifact..."
tar -czf "${ARTIFACT_NAME}" -C "${DIST_DIR}" .

# 6. Report
SIZE=$(du -h "${ARTIFACT_NAME}" | cut -f1)
echo -e "${GREEN}=============================================${NC}"
echo -e "${GREEN}Build Complete!${NC}"
echo -e "Artifact: ${ARTIFACT_NAME}"
echo -e "Size: ${SIZE}"
echo -e "Report: ${LOG_FILE}"
echo -e "${GREEN}=============================================${NC}"

# Extract build metrics from log (simplified)
echo "Build Metrics:"
grep -A 10 "Route (app)" "${LOG_FILE}" || true
