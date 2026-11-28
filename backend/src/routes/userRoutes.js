const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/UserController");
const auth = require("../../middlewares/authMiddleware");
const tenant = require("../../middlewares/tenantMiddleware");
const authorize = require("../../middlewares/authorize");
const { validateCreateUser, validateUpdateRole, validateUpdateStatus } = require("../validators/userValidator");

const v = (fn) => (req, res, next) => { try { fn(req.body); next(); } catch (e) { next(e); } };

router.use(auth, tenant);
router.get("/", authorize("users:manage"), ctrl.list);
router.post("/", authorize("users:manage"), v(validateCreateUser), ctrl.create);
router.patch("/:id/role", authorize("users:manage"), v(validateUpdateRole), ctrl.updateRole);
router.patch("/:id/status", authorize("users:manage"), v(validateUpdateStatus), ctrl.updateStatus);
router.delete("/:id", authorize("users:manage"), ctrl.remove);


module.exports = router;
