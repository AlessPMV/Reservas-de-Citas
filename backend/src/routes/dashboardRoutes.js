const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/DashboardController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");

router.use(auth, tenant);
router.get("/metrics", authorize("dashboard:read"), ctrl.metrics);
router.get("/stats", authorize("dashboard:read"), ctrl.metrics); // spec alias

module.exports = router;
