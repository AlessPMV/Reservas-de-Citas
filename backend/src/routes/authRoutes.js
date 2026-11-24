const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/AuthController");
const { validateRegisterTenant, validateLogin } = require("../validators/authValidator");
const authMiddleware = require("../../middlewares/authMiddleware");
const tenantMiddleware = require("../../middlewares/tenantMiddleware");

const validate = (fn) => (req, res, next) => { try { fn(req.body); next(); } catch (e) { next(e); } };

router.post("/register-organization", validate(validateRegisterTenant), ctrl.registerOrganization);
router.post("/register-tenant", validate(validateRegisterTenant), ctrl.registerTenantAlias); // HU-16 alias
router.get("/tenants", ctrl.listTenants);
router.post("/login", validate(validateLogin), ctrl.login);
router.get("/me", authMiddleware, tenantMiddleware, ctrl.me);

module.exports = router;
