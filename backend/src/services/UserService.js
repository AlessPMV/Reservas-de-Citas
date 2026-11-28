const bcrypt = require("bcryptjs");
const AppError = require("../utils/AppError");
const UserRepository = require("../../repositories/UserRepository");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const { normalizeEmail } = require("../validators/common");

class UserService {
  async list(currentUser) {
    AuthorizationPolicy.authorize(currentUser, "users:manage");
    return UserRepository.find(currentUser.tenantId, {}, { sort: { createdAt: -1 }, select: "-passwordHash" });
  }

  async create(currentUser, payload) {
    AuthorizationPolicy.authorize(currentUser, "users:manage");
    const email = normalizeEmail(payload.email);
    const existing = await UserRepository.findByEmail(currentUser.tenantId, email);
    if (existing) throw new AppError("El correo ya está registrado", 409);
    const passwordHash = await bcrypt.hash(payload.password, 10);
    const user = await UserRepository.create(currentUser.tenantId, {
      fullName: payload.fullName, email, passwordHash, role: payload.role,
      linkedEmployeeId: payload.linkedEmployeeId, linkedClientId: payload.linkedClientId,
      isActive: payload.isActive !== false,
    });
    const obj = user.toObject();
    delete obj.passwordHash;
    return obj;
  }

  async updateRole(currentUser, id, role) {
    AuthorizationPolicy.authorize(currentUser, "users:manage");
    const user = await UserRepository.findById(currentUser.tenantId, id);
    if (!user) throw new AppError("Usuario no encontrado", 404);
    if (String(user._id) === String(currentUser.id) && role !== "admin") {
      throw new AppError("No puedes cambiar tu propio rol de administrador", 400);
    }
    user.role = role;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // revoke active sessions
    await user.save();
    const obj = user.toObject(); delete obj.passwordHash; return obj;
  }

  async updateStatus(currentUser, id, isActive) {
    AuthorizationPolicy.authorize(currentUser, "users:manage");
    const user = await UserRepository.findById(currentUser.tenantId, id);
    if (!user) throw new AppError("Usuario no encontrado", 404);
    if (String(user._id) === String(currentUser.id) && !isActive) {
      throw new AppError("No puedes desactivar tu propia cuenta", 400);
    }
    user.isActive = !!isActive;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // force re-login
    await user.save();
    const obj = user.toObject(); delete obj.passwordHash; return obj;
  }

  async remove(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "users:manage");
    const user = await UserRepository.findById(currentUser.tenantId, id);
    if (!user) throw new AppError("Usuario no encontrado", 404);
    if (String(user._id) === String(currentUser.id) && user.isActive) {
      throw new AppError("No puedes eliminar tu propia cuenta activa", 400);
    }
    await UserRepository.deleteById(currentUser.tenantId, id);
    const obj = user.toObject(); delete obj.passwordHash; return obj;
  }
}

module.exports = new UserService();
