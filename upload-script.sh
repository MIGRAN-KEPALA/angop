#!/bin/bash

# Upload Script Helper
# Usage: ./upload-script.sh [script-file] [script-id] [version]

SCRIPT_FILE="${1:-main.lua}"
SCRIPT_ID="${2:-main}"
VERSION="${3:-1.0.0}"
ADMIN_TOKEN="your-admin-token-here"  # Change this!
API_URL="https://your-app.vercel.app"  # Change this!

if [ ! -f "$SCRIPT_FILE" ]; then
    echo "Error: Script file '$SCRIPT_FILE' not found!"
    exit 1
fi

echo "================================================"
echo "Upload Script to Lua Script Loader"
echo "================================================"
echo "Script File: $SCRIPT_FILE"
echo "Script ID: $SCRIPT_ID"
echo "Version: $VERSION"
echo "API URL: $API_URL"
echo "================================================"

# Read script content and escape for JSON
CONTENT=$(cat "$SCRIPT_FILE" | jq -Rs .)

# Upload
RESPONSE=$(curl -s -X POST "$API_URL/api/admin/upload-script" \
  -H "Content-Type: application/json" \
  -d "{
    \"adminToken\": \"$ADMIN_TOKEN\",
    \"scriptId\": \"$SCRIPT_ID\",
    \"content\": $CONTENT,
    \"version\": \"$VERSION\"
  }")

echo ""
echo "Response:"
echo "$RESPONSE" | jq .

# Check if successful
if echo "$RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
    echo ""
    echo "✅ Upload successful!"
    echo ""
    echo "Load with:"
    echo "loadstring(game:HttpGet(\"$API_URL?id=$SCRIPT_ID\"))()"
else
    echo ""
    echo "❌ Upload failed!"
    exit 1
fi
