const AppError = require("../utils/AppError");
const EmployeeRepository = require("../../repositories/EmployeeRepository");
const WorkScheduleRepository = require("../../repositories/WorkScheduleRepository");
const AppointmentRepository = require("../../repositories/AppointmentRepository");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const { normalizeEmail } = require("../validators/common");
const { normalizeServiceIds } = require("../validators/employeeValidator");

class EmployeeService {
  async list(currentUser) {
    AuthorizationPolicy.authorize(currentUser, "employees:read");
    const scope = AuthorizationPolicy.scopeFilter(currentUser, "employees:read");
    const filter = scope.employeeId ? { _id: scope.employeeId } : { ...scope };
    return EmployeeRepository.find(currentUser.tenantId, filter, { sort: { createdAt: -1 }, populate: "serviceIds" });
  }

  async getById(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "employees:read", { id });
    const emp = await EmployeeRepository.findById(currentUser.tenantId, id, { populate: "serviceIds" });
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    return emp;
  }

  async create(currentUser, payload) {
    AuthorizationPolicy.authorize(currentUser, "employees:create");
    const data = {
      fullName: payload.fullName, specialty: payload.specialty, phone: payload.phone,
      serviceIds: normalizeServiceIds(payload.serviceIds) || [], isActive: payload.isActive !== false,
    };
    if (payload.email) data.email = normalizeEmail(payload.email);
    const emp = await EmployeeRepository.create(currentUser.tenantId, data);

    // schedules mandatory on create
    const schedules = payload.schedules.map((s) => ({
      tenantId: currentUser.tenantId, employeeId: emp._id, dayOfWeek: s.dayOfWeek,
      startTime: s.startTime, endTime: s.endTime, breakStart: s.breakStart, breakEnd: s.breakEnd,
      isWorkingDay: s.isWorkingDay !== false,
    }));
    await WorkScheduleRepository.model.insertMany(schedules);
    return emp;
  }

  async update(currentUser, id, payload) {
    AuthorizationPolicy.authorize(currentUser, "employees:update", { id });
    const emp = await EmployeeRepository.findById(currentUser.tenantId, id);
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    const update = { ...payload };
    if (update.email) update.email = normalizeEmail(update.email);
    if (Object.prototype.hasOwnProperty.call(update, "serviceIds")) {
      update.serviceIds = normalizeServiceIds(update.serviceIds) || [];
    }
    delete update.schedules;
    const updated = await EmployeeRepository.updateById(currentUser.tenantId, id, update);
    if (Array.isArray(payload.schedules)) {
      await this.replaceSchedules(currentUser, id, payload.schedules);
    }
    return updated;
  }

  async replaceSchedules(currentUser, employeeId, schedules) {
    AuthorizationPolicy.authorize(currentUser, "schedules:manage", { id: employeeId, employeeId });
    const emp = await EmployeeRepository.findById(currentUser.tenantId, employeeId);
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    await WorkScheduleRepository.model.deleteMany({ tenantId: currentUser.tenantId, employeeId });
    const docs = schedules.map((s) => ({
      tenantId: currentUser.tenantId, employeeId, dayOfWeek: s.dayOfWeek,
      startTime: s.startTime, endTime: s.endTime, breakStart: s.breakStart, breakEnd: s.breakEnd,
      isWorkingDay: s.isWorkingDay !== false,
    }));
    if (docs.length) await WorkScheduleRepository.model.insertMany(docs);
    return WorkScheduleRepository.find(currentUser.tenantId, { employeeId }, { sort: { dayOfWeek: 1 } });
  }

  async getSchedules(currentUser, employeeId) {
    AuthorizationPolicy.authorize(currentUser, "schedules:read", { id: employeeId, employeeId });
    const emp = await EmployeeRepository.findById(currentUser.tenantId, employeeId);
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    return WorkScheduleRepository.find(currentUser.tenantId, { employeeId }, { sort: { dayOfWeek: 1 } });
  }

  async remove(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "employees:delete", { id });
    const emp = await EmployeeRepository.findById(currentUser.tenantId, id);
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    const now = new Date();
    const future = await AppointmentRepository.count(currentUser.tenantId, {
      employeeId: id, startTime: { $gte: now }, status: { $in: ["programada", "confirmada"] },
    });
    if (future > 0) {
      throw new AppError("El empleado tiene citas futuras. Reasigna/cancela o desactiva el perfil.", 409, { canDeactivate: true });
    }
    await WorkScheduleRepository.model.deleteMany({ tenantId: currentUser.tenantId, employeeId: id });
    await EmployeeRepository.deleteById(currentUser.tenantId, id);
    return { deleted: true };
  }

  async deactivate(currentUser, id) {
    AuthorizationPolicy.authorize(currentUser, "employees:delete", { id });
    const emp = await EmployeeRepository.updateById(currentUser.tenantId, id, { isActive: false });
    if (!emp) throw new AppError("Empleado no encontrado", 404);
    return emp;
  }
}

module.exports = new EmployeeService();
