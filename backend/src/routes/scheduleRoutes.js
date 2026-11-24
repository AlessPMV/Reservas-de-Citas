const express = require("express");
const router = express.Router();
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");
const EmployeeController = require("../controllers/EmployeeController");
const { validateSchedules } = require("../validators/scheduleValidator");

const vSched = (req, res, next) => { try { validateSchedules(req.body.schedules || req.body); next(); } catch (e) { next(e); } };

router.use(auth, tenant);
router.get("/:employeeId", authorize("schedules:read"), (req, res, next) => { req.params.id = req.params.employeeId; return EmployeeController.getSchedules(req, res, next); });
router.put("/:employeeId", authorize("schedules:manage"), vSched, (req, res, next) => { req.params.id = req.params.employeeId; return EmployeeController.putSchedules(req, res, next); });

module.exports = router;
