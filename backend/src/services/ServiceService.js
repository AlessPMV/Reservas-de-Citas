const AppError = require("../utils/AppError");
const ServiceRepository = require("../../repositories/ServiceRepository");
const AppointmentRepository = require("../../repositories/AppointmentRepository");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");

class ServiceService {
  async list(currentUser) {
    AuthorizationPolicy.authorize(currentUser, "services:read");
    return ServiceRepository.find(currentUser.tenantId, {}, { sort: { createdAt: -1 } });
  }

  async getById(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "services:read");
    const svc = await ServiceRepository.findById(currentUser.tenantId, id);
    if (!svc) throw new AppError("Servicio no encontrado", 404);
    return svc;
  }

  async create(currentUser, payload) {
    AuthorizationPolicy.authorize(currentUser, "services:manage");
    return ServiceRepository.create(currentUser.tenantId, {
      name: payload.name, description: payload.description,
      durationMinutes: Number(payload.durationMinutes), price: Number(payload.price),
      color: payload.color || "#2563eb", isActive: payload.isActive !== false,
    });
  }

  async update(currentUser, id, payload) {
    AuthorizationPolicy.authorize(currentUser, "services:manage");
    const svc = await ServiceRepository.findById(currentUser.tenantId, id);
    if (!svc) throw new AppError("Servicio no encontrado", 404);
    const update = { ...payload };
    if (update.durationMinutes !== undefined) update.durationMinutes = Number(update.durationMinutes);
    if (update.price !== undefined) update.price = Number(update.price);
    // price changes apply to future appointments only; priceSnapshot preserves historical
    return ServiceRepository.updateById(currentUser.tenantId, id, update);
  }

  async remove(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "services:manage");
    const svc = await ServiceRepository.findById(currentUser.tenantId, id);
    if (!svc) throw new AppError("Servicio no encontrado", 404);
    const inUse = await AppointmentRepository.count(currentUser.tenantId, { serviceId: id, status: { $in: ["programada", "confirmada"] } });
    if (inUse > 0) {
      throw new AppError("El servicio está en citas activas. Solo puede desactivarse.", 409, { canDeactivate: true });
    }
    await ServiceRepository.deleteById(currentUser.tenantId, id);
    return { deleted: true };
  }

  async deactivate(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "services:manage");
    const svc = await ServiceRepository.updateById(currentUser.tenantId, id, { isActive: false });
    if (!svc) throw new AppError("Servicio no encontrado", 404);
    return svc;
  }
}

module.exports = new ServiceService();
