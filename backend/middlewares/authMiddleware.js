const jwt = require("jsonwebtoken");
const AppError = require("../src/utils/AppError");
const User = require("../models/User");

const authMiddleware = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return next(new AppError("Authentication required", 401));

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return next(new AppError("Invalid or expired token", 401));
    }

    const user = await User.findById(payload.sub).select(
      "tenantId fullName email role isActive tokenVersion linkedEmployeeId linkedClientId"
    );
    if (!user || !user.isActive) {
      return next(new AppError("Tu cuenta se encuentra inactiva, contacta al administrador", 401));
    }

    const tokenTenant = String(payload.tenantId || "");
    const tokenRole = payload.role;
    const tokenVersion = Number(payload.tokenVersion ?? 0);
    if (
      tokenTenant !== String(user.tenantId) ||
      tokenRole !== user.role ||
      tokenVersion !== Number(user.tokenVersion ?? 0)
    ) {
      return next(
        new AppError("Tu rol o permisos han sido actualizados, por favor inicia sesión nuevamente", 401)
      );
    }

    req.user = {
      id: String(user._id),
      tenantId: String(user.tenantId),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion,
      linkedEmployeeId: user.linkedEmployeeId ? String(user.linkedEmployeeId) : null,
      linkedClientId: user.linkedClientId ? String(user.linkedClientId) : null,
    };
    req.tenantId = req.user.tenantId;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = authMiddleware;
