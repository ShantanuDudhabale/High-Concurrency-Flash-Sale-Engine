const fs = require('fs');
const path = require('path');

const LOAD_TEST_CONFIG_PATH = path.join(__dirname, '.load-test.json');

module.exports = {
  setupLoadTest: function(context, events, done) {
    const config = JSON.parse(fs.readFileSync(LOAD_TEST_CONFIG_PATH, 'utf8'));
    context.vars.userId = config.userId;
    context.vars.productId = config.productId;
    context.vars.expectedInventory = config.inventory;
    return done();
  },
  getUserId: function(context, events, done) {
    const config = JSON.parse(fs.readFileSync(LOAD_TEST_CONFIG_PATH, 'utf8'));
    context.vars.userId = config.userId;
    context.vars.productId = config.productId;
    return done();
  },
};
