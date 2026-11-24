const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/ServiceController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");
const { validateService } = require("../validators/serviceValidator");

const v = (partial) => (req, res, next) => { try { validateService(req.body, partial); next(); } catch (e) { next(e); } };

router.use(auth, tenant);
router.get("/", authorize("services:read"), ctrl.list);
router.get("/:id", authorize("services:read"), ctrl.getById);
router.post("/", authorize("services:manage"), v(false), ctrl.create);
router.put("/:id", authorize("services:manage"), v(true), ctrl.update);
router.patch("/:id/deactivate", authorize("services:manage"), ctrl.deactivate);
router.delete("/:id", authorize("services:manage"), ctrl.remove);

module.exports = router;
