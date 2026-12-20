#!/bin/bash

set -e

echo "🚀 Flash Sale Engine - Load Test"
echo "=================================="

# Ensure services are running
echo "✅ Checking if services are running..."
timeout 5 bash -c 'cat < /dev/null > /dev/tcp/localhost/3000' || {
  echo "❌ API Server not running on port 3000"
  exit 1
}

# Create test data
echo "📝 Creating test products..."
PRODUCT_RESPONSE=$(curl -s -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "LOAD-TEST-'$(date +%s)'",
    "name": "Load Test Product",
    "price": 99.99,
    "totalInventory": 100,
    "category": "Testing"
  }')

PRODUCT_ID=$(echo $PRODUCT_RESPONSE | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)
echo "✅ Product created: $PRODUCT_ID"

# Export for Artillery
export PRODUCT_ID=$PRODUCT_ID

# Run load test
echo "⚙️ Running load test..."
artillery run tests/load/flash-sale.yml --target http://localhost:3000

echo "✅ Load test completed!"