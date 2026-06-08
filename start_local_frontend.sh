#!/bin/bash
echo "Starting Live Dukaan Frontend (Local)..."
cd "$(dirname "$0")/frontend"
npm install -q
echo ""
echo "✅ Frontend starting..."
echo "   URL: http://localhost:3000"
echo ""
npm run dev
