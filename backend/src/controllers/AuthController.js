const AuthService = require("../services/AuthService");

const registerOrganization = async (req, res, next) => {
  try {
    const result = await AuthService.registerOrganization(req.body);
    res.status(201).json({ status: "success", data: result });
  } catch (err) { next(err); }
};

const registerTenantAlias = registerOrganization;

const login = async (req, res, next) => {
  try {
    const meta = { ip: req.ip, ua: req.headers["user-agent"] };
    const result = await AuthService.login(req.body, meta);
    res.json({ status: "success", data: result });
  } catch (err) { next(err); }
};

const me = async (req, res, next) => {
  try {
    const tenant = await AuthService.getTenantSummary(req.tenantId);
    res.json({ status: "success", data: { user: req.user, tenant } });
  } catch (err) { next(err); }
};

const listTenants = async (req, res, next) => {
  try {
    const tenants = await AuthService.listActiveTenants();
    res.json({ status: "success", data: tenants });
  } catch (err) { next(err); }
};

module.exports = { registerOrganization, registerTenantAlias, login, me, listTenants };
