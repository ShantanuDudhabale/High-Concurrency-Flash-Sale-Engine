
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const API_URL = 'http://localhost:3000/api';
const TEST_INVENTORY = 100;

async function setup() {

  // Get test password from environment variable
  const TEST_USER_PASSWORD = process.env.LOAD_TEST_PASSWORD;

  if (!TEST_USER_PASSWORD) {
    throw new Error('LOAD_TEST_PASSWORD environment variable is missing');
  }

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Create test user
  const userResponse = await axios.post(`${API_URL}/auth/register`, {
    name: 'Flash Sale Load Test User',
    email: `load-test-${suffix}@example.com`,
    password: TEST_USER_PASSWORD,
  });

  // Create test product
  const productResponse = await axios.post(`${API_URL}/products`, {
    sku: `LOAD-TEST-${suffix}`,
    name: 'Known Inventory Load Test Product',
    price: 100,
    totalInventory: TEST_INVENTORY,
    category: 'Load Test',
  });

  // Store test configuration
  const config = {
    userId: userResponse.data.data.id,
    productId: productResponse.data.data.id,
    inventory: TEST_INVENTORY,
  };

  fs.writeFileSync(
    path.join(__dirname, '.load-test.json'),
    JSON.stringify(config, null, 2)
  );

  console.log(
    `Load test setup: product=${config.productId}, inventory=${config.inventory}, user=${config.userId}`
  );
}

setup().catch((error) => {
  console.error(
    'Failed to set up load test:',
    error.response?.data || error.message
  );
  process.exit(1);
});
