const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/ClientController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");
const { validateClient } = require("../validators/clientValidator");

const v = (partial) => (req, res, next) => { try { validateClient(req.body, partial); next(); } catch (e) { next(e); } };

router.use(auth, tenant);
router.get("/", authorize("clients:read"), ctrl.list);
router.get("/:id", authorize("clients:read"), ctrl.getById);
router.post("/", authorize("clients:create"), v(false), ctrl.create);
router.put("/:id", authorize("clients:update"), v(true), ctrl.update);
router.patch("/:id/deactivate", authorize("clients:delete"), ctrl.deactivate);
router.delete("/:id", authorize("clients:delete"), ctrl.remove);

module.exports = router;
