const AuthorizationPolicy = require("../policies/AuthorizationPolicy");

const authorize = (action, getResource) => (req, res, next) => {
  try {
    const resource = typeof getResource === "function" ? getResource(req) : null;
    AuthorizationPolicy.authorize(req.user, action, resource);
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = authorize;
