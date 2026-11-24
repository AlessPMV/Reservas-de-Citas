const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/EmployeeController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");
const { validateEmployee } = require("../validators/employeeValidator");
const { validateSchedules } = require("../validators/scheduleValidator");

const vEmp = (partial) => (req, res, next) => { try { validateEmployee(req.body, partial); next(); } catch (e) { next(e); } };
const vSched = (req, res, next) => { try { validateSchedules(req.body.schedules || req.body); next(); } catch (e) { next(e); } };

router.use(auth, tenant);
router.get("/", authorize("employees:read"), ctrl.list);
router.get("/:id", authorize("employees:read"), ctrl.getById);
router.post("/", authorize("employees:create"), vEmp(false), ctrl.create);
router.put("/:id", authorize("employees:update"), vEmp(true), ctrl.update);
router.get("/:id/schedules", authorize("schedules:read"), ctrl.getSchedules);
router.put("/:id/schedules", authorize("schedules:manage"), vSched, ctrl.putSchedules);
router.patch("/:id/deactivate", authorize("employees:delete"), ctrl.deactivate);
router.delete("/:id", authorize("employees:delete"), ctrl.remove);

module.exports = router;
