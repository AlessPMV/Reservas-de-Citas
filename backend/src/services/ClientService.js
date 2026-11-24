const AppError = require("../utils/AppError");
const ClientRepository = require("../../repositories/ClientRepository");
const AppointmentRepository = require("../../repositories/AppointmentRepository");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const { normalizeEmail } = require("../validators/common");

class ClientService {
  async list(currentUser) {
    AuthorizationPolicy.authorize(currentUser, "clients:read");
    const scope = AuthorizationPolicy.scopeFilter(currentUser, "clients:read");
    const filter = {};
    if (scope.clientId) filter._id = scope.clientId;
    return ClientRepository.find(currentUser.tenantId, filter, { sort: { createdAt: -1 } });
  }

  async getById(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "clients:read", { id });
    const client = await ClientRepository.findById(currentUser.tenantId, id);
    if (!client) throw new AppError("Cliente no encontrado", 404);
    return client;
  }

  async create(currentUser, payload) {
    AuthorizationPolicy.authorize(currentUser, "clients:create");
    const email = normalizeEmail(payload.email);
    const existing = await ClientRepository.findOne(currentUser.tenantId, { email });
    if (existing) throw new AppError("Verifica los campos obligatorios o el correo ya está registrado", 409);
    return ClientRepository.create(currentUser.tenantId, {
      fullName: payload.fullName, documentId: payload.documentId, email, phone: payload.phone, notes: payload.notes,
    });
  }

  async update(currentUser, id, payload) {
    AuthorizationPolicy.authorize(currentUser, "clients:update", { id });
    const client = await ClientRepository.findById(currentUser.tenantId, id);
    if (!client) throw new AppError("Cliente no encontrado", 404);
    if (payload.email) {
      const email = normalizeEmail(payload.email);
      const dup = await ClientRepository.findOne(currentUser.tenantId, { email, _id: { $ne: id } });
      if (dup) throw new AppError("Verifica los campos obligatorios o el correo ya está registrado", 409);
      payload.email = email;
    }
    return ClientRepository.updateById(currentUser.tenantId, id, payload);
  }

  async remove(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "clients:delete", { id });
    const client = await ClientRepository.findById(currentUser.tenantId, id);
    if (!client) throw new AppError("Cliente no encontrado", 404);
    const hasHistory = await AppointmentRepository.count(currentUser.tenantId, { clientId: id });
    if (hasHistory > 0) {
      throw new AppError("El cliente tiene citas asociadas. Usa desactivación lógica.", 409, { canDeactivate: true });
    }
    await ClientRepository.deleteById(currentUser.tenantId, id);
    return { deleted: true };
  }

  async deactivate(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "clients:delete", { id });
    const client = await ClientRepository.updateById(currentUser.tenantId, id, { isActive: false });
    if (!client) throw new AppError("Cliente no encontrado", 404);
    return client;
  }
}

module.exports = new ClientService();
