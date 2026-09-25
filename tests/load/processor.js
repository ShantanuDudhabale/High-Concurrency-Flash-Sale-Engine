// Shared user pool
const users = [];
const maxUsers = 1000;
let userCounter = 0;

module.exports = {
  setup: function(context, ee, next) {
    console.log("📊 Setting up load test...");
    // Pre-generate user IDs
    for (let i = 0; i < maxUsers; i++) {
      users.push(`load-test-user-${i}`);
    }
    return next();
  },

  getUserId: function(requestParams, context, ee, next) {
    // Distribute load across pool
    context.vars.userId = users[userCounter % maxUsers];
    userCounter++;
    return next();
  },

  cleanup: function(context, ee, next) {
    console.log("✅ Load test completed");
    return next();
  },
};