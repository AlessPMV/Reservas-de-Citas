const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/AppointmentController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");

router.use(auth, tenant);
router.get("/availability", authorize("availability:read"), ctrl.availability);
router.get("/", authorize("appointments:read"), ctrl.list);
router.get("/:id", authorize("appointments:read"), ctrl.getById);
router.post("/", authorize("appointments:create"), ctrl.create);
router.put("/:id", authorize("appointments:reschedule"), ctrl.reschedule); // HU-07 reprogramación
router.put("/:id/reschedule", authorize("appointments:reschedule"), ctrl.reschedule); // spec alias
router.patch("/:id/cancel", authorize("appointments:cancel"), ctrl.cancel);
router.patch("/:id/status", authorize("appointments:status"), ctrl.changeStatus);

module.exports = router;
