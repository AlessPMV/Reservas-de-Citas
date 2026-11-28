const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");
const Tenant = require("../../models/Tenant");
const User = require("../../models/User");
const AuthAudit = require("../../models/AuthAudit");
const TenantRepository = require("../../repositories/TenantRepository");
const { normalizeEmail } = require("../validators/common");

const signToken = (user) =>
  jwt.sign(
    { sub: String(user._id), tenantId: String(user.tenantId), role: user.role, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

class AuthService {
  async registerOrganization(payload) {
    const email = normalizeEmail(payload.email);
    const slugBase = slugify(payload.organizationSlug || payload.organizationName);
    let slug = slugBase || `org-${Date.now()}`;
    let i = 1;
    while (await Tenant.findOne({ slug })) { slug = `${slugBase}-${i++}`; }

    const tenant = await Tenant.create({
      name: payload.organizationName,
      slug,
      businessType: payload.businessType,
      email,
      phone: payload.phone,
    });

    const passwordHash = await bcrypt.hash(payload.password, 10);
    const user = await User.create({
      tenantId: tenant._id,
      fullName: payload.adminName,
      email,
      passwordHash,
      role: "admin",
    });

    const token = signToken(user);
    return { token, tenant, user: this.safeUser(user) };
  }

  async login(payload, meta = {}) {
    const email = normalizeEmail(payload.email);
    // Find user by email across tenants - if multiple, require tenantSlug; if one, use it.
    let tenantId = payload.tenantId;
    if (!tenantId && payload.tenantSlug) {
      const t = await Tenant.findOne({ slug: String(payload.tenantSlug).toLowerCase().trim(), isActive: true });
      if (!t) throw new AppError("Credenciales inválidas", 401);
      tenantId = t._id;
    }

    let user;
    if (tenantId) {
      user = await User.findOne({ tenantId, email });
    } else {
      const users = await User.find({ email }).limit(2);
      if (users.length > 1) throw new AppError("Se requiere tenantSlug para iniciar sesión", 400);
      user = users[0];
    }

    if (!user) {
      await AuthAudit.create({ email, action: "login", success: false, reason: "not_found", ip: meta.ip, userAgent: meta.ua });
      throw new AppError("Credenciales inválidas", 401);
    }

    if (!user.isActive) {
      await AuthAudit.create({ tenantId: user.tenantId, userId: user._id, email, action: "login", success: false, reason: "inactive", ip: meta.ip, userAgent: meta.ua });
      throw new AppError("Tu cuenta se encuentra inactiva, contacta al administrador", 401);
    }

    const ok = await bcrypt.compare(payload.password, user.passwordHash);
    if (!ok) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      await user.save();
      await AuthAudit.create({ tenantId: user.tenantId, userId: user._id, email, action: "login", success: false, reason: "bad_password", ip: meta.ip, userAgent: meta.ua });
      throw new AppError("Credenciales inválidas", 401);
    }

    user.failedLoginAttempts = 0;
    await user.save();
    await AuthAudit.create({ tenantId: user.tenantId, userId: user._id, email, action: "login", success: true, ip: meta.ip, userAgent: meta.ua });

    const tenant = await Tenant.findById(user.tenantId).select("publicId name slug isActive");
    if (!tenant || !tenant.isActive) throw new AppError("Tu cuenta se encuentra inactiva, contacta al administrador", 401);

    const token = signToken(user);
    return { token, user: this.safeUser(user), tenant: { id: tenant._id, publicId: tenant.publicId, name: tenant.name, slug: tenant.slug } };
  }

  async getTenantSummary(tenantId) {
    return TenantRepository.findSummaryById(tenantId);
  }

  async listActiveTenants() {
    return TenantRepository.findActivePublic();
  }

  safeUser(user) {
    return {
      id: user._id, publicId: user.publicId, tenantId: user.tenantId, fullName: user.fullName, email: user.email,
      role: user.role, isActive: user.isActive, tokenVersion: user.tokenVersion,
      linkedEmployeeId: user.linkedEmployeeId, linkedClientId: user.linkedClientId,
    };
  }
}

module.exports = new AuthService();
