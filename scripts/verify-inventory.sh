#!/bin/bash

PRODUCT_ID=$1

if [ -z "$PRODUCT_ID" ]; then
    echo "Usage: $0 <product_id>"
    exit 1
fi

echo "📊 Verifying inventory..."

RESPONSE=$(curl -s http://localhost:3000/api/products/$PRODUCT_ID)

INVENTORY=$(echo "$RESPONSE" | grep -o '"inventoryCount":[0-9]*' | cut -d':' -f2)

TOTAL=$(echo "$RESPONSE" | grep -o '"totalInventory":[0-9]*' | cut -d':' -f2)

SOLD=$((TOTAL - INVENTORY))

echo "Total Inventory: $TOTAL"
echo "Current Inventory: $INVENTORY"
echo "Units Sold: $SOLD"

if [ "$SOLD" -le "$TOTAL" ]; then
    echo "✅ No overselling detected!"
else
    echo "❌ OVERSELLING DETECTED!"
    exit 1
fi
