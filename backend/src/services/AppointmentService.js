const dayjs = require("../utils/dayjs");
const AppError = require("../utils/AppError");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const AppointmentRepository = require("../../repositories/AppointmentRepository");
const ClientRepository = require("../../repositories/ClientRepository");
const EmployeeRepository = require("../../repositories/EmployeeRepository");
const ServiceRepository = require("../../repositories/ServiceRepository");
const WorkScheduleRepository = require("../../repositories/WorkScheduleRepository");
const Tenant = require("../../models/Tenant");
const { normalizeEmail } = require("../validators/common");
const AvailabilityService = require("./AvailabilityService");

const ACTIVE = ["programada", "confirmada"];

class AppointmentService {
  async list(currentUser, q) {
    AuthorizationPolicy.authorize(currentUser, "appointments:read");
    const filter = {};
    const scope = AuthorizationPolicy.scopeFilter(currentUser, "appointments:read");
    Object.assign(filter, scope);
    if (q.clientId) filter.clientId = q.clientId;
    if (q.employeeId) filter.employeeId = q.employeeId;
    if (q.serviceId) filter.serviceId = q.serviceId;
    if (q.status) filter.status = this.normalizeStatus(q.status);
    if (q.startDate || q.endDate) {
      filter.date = {};
      if (q.startDate) filter.date.$gte = q.startDate;
      if (q.endDate) filter.date.$lte = q.endDate;
    }
    if (q.search) {
      // basic search on notes; client/employee name search would require lookup - keep simple
      filter.notes = { $regex: String(q.search), $options: "i" };
    }

    const items = await AppointmentRepository.find(currentUser.tenantId, filter, {
      sort: { startTime: 1 },
      populate: ["clientId", "employeeId", "serviceId"],
    });
    const now = new Date();
    return items.map((a) => {
      const obj = a.toObject ? a.toObject() : a;
      obj.isOverdue = ["programada", "confirmada"].includes(obj.status) && new Date(obj.endTime) < now;
      return obj;
    });
  }

  async getById(currentUser, id) {
    const appt = await AppointmentRepository.findById(currentUser.tenantId, id, { populate: ["clientId", "employeeId", "serviceId"] });
    if (!appt) throw new AppError("Cita no encontrada", 404);
    AuthorizationPolicy.authorize(currentUser, "appointments:read", { employeeId: appt.employeeId?._id || appt.employeeId, clientId: appt.clientId?._id || appt.clientId });
    const obj = appt.toObject();
    obj.isOverdue = ["programada", "confirmada"].includes(obj.status) && new Date(obj.endTime) < new Date();
    return obj;
  }

  normalizeStatus(s) {
    const v = String(s).toLowerCase().trim();
    if (v === "no asistió" || v === "no asistio" || v === "no_asistio") return "no_asistio";
    return v;
  }

  async resolveClient(currentUser, payload) {
    if (payload.clientId) {
      const client = await ClientRepository.findById(currentUser.tenantId, payload.clientId);
      if (!client) throw new AppError("Cliente no encontrado", 404);
      return client;
    }
    const nc = payload.newClient;
    const email = normalizeEmail(nc.email);
    let client = await ClientRepository.findOne(currentUser.tenantId, { email });
    if (!client) {
      client = await ClientRepository.create(currentUser.tenantId, {
        fullName: nc.fullName, email, phone: nc.phone, documentId: nc.documentId, notes: nc.notes,
      });
    }
    return client;
  }

  async create(currentUser, payload) {
    const employee = await EmployeeRepository.findById(currentUser.tenantId, payload.employeeId);
    if (!employee || !employee.isActive) throw new AppError("Empleado no encontrado", 404);
    const service = await ServiceRepository.findById(currentUser.tenantId, payload.serviceId);
    if (!service || !service.isActive) throw new AppError("Servicio no encontrado", 404);
    const client = await this.resolveClient(currentUser, payload);

    // RBAC scope enforcement
    if (currentUser.role === "cliente") {
      if (!currentUser.linkedClientId || String(currentUser.linkedClientId) !== String(client._id)) {
        throw new AppError("No tienes permisos para realizar esta acción", 403);
      }
    }
    if (currentUser.role === "profesional") {
      if (!currentUser.linkedEmployeeId || String(currentUser.linkedEmployeeId) !== String(employee._id)) {
        throw new AppError("No tienes permisos para realizar esta acción", 403);
      }
    }
    AuthorizationPolicy.authorize(currentUser, "appointments:create", { employeeId: employee._id, clientId: client._id });

    const start = dayjs(`${payload.date}T${String(payload.startTime).slice(0,5)}:00`);
    if (!start.isValid()) throw new AppError("Fecha u hora inválida", 400);
    if (start.isBefore(dayjs())) throw new AppError("No es posible agendar en fechas pasadas", 400);
    const end = start.add(service.durationMinutes, "minute");

    await this.assertWithinSchedule(currentUser.tenantId, employee._id, payload.date, start, end);
    await this.assertNoConflict(currentUser.tenantId, employee._id, start.toDate(), end.toDate());

    try {
      const appt = await AppointmentRepository.create(currentUser.tenantId, {
        clientId: client._id, employeeId: employee._id, serviceId: service._id,
        date: payload.date, startTime: start.toDate(), endTime: end.toDate(),
        status: "programada", priceSnapshot: Number(service.price), notes: payload.notes,
      });
      return this.getById(currentUser, appt._id);
    } catch (err) {
      if (err.code === 11000) throw new AppError("Este horario ya no está disponible para el profesional seleccionado", 409);
      throw err;
    }
  }

  async assertWithinSchedule(tenantId, employeeId, date, start, end) {
    const dow = dayjs(date).day();
    const schedule = await WorkScheduleRepository.findOne(tenantId, { employeeId, dayOfWeek: dow });
    if (!schedule || !schedule.isWorkingDay) throw new AppError("El empleado no tiene jornada laboral en la fecha seleccionada", 400);
    const workStart = dayjs(`${date}T${schedule.startTime}:00`);
    const workEnd = dayjs(`${date}T${schedule.endTime}:00`);
    if (start.isBefore(workStart) || end.isAfter(workEnd)) {
      throw new AppError("El horario está fuera de la jornada laboral del empleado", 400);
    }
    if (schedule.breakStart && schedule.breakEnd) {
      const bStart = dayjs(`${date}T${schedule.breakStart}:00`);
      const bEnd = dayjs(`${date}T${schedule.breakEnd}:00`);
      if (start.isBefore(bEnd) && end.isAfter(bStart)) {
        throw new AppError("El horario coincide con el descanso del empleado", 400);
      }
    }
  }

  async assertNoConflict(tenantId, employeeId, start, end, excludeId = null) {
    const filter = { employeeId, status: { $in: ACTIVE }, startTime: { $lt: end }, endTime: { $gt: start } };
    if (excludeId) filter._id = { $ne: excludeId };
    const conflict = await AppointmentRepository.findOne(tenantId, filter);
    if (conflict) {
      const err = new AppError("Este horario ya no está disponible para el profesional seleccionado", 409);
      err.details = { conflictId: conflict._id };
      throw err;
    }
  }

  async reschedule(currentUser, id, payload) {
    const appt = await AppointmentRepository.findById(currentUser.tenantId, id);
    if (!appt) throw new AppError("Cita no encontrada", 404);
    AuthorizationPolicy.authorize(currentUser, "appointments:reschedule", { employeeId: appt.employeeId, clientId: appt.clientId });
    if (["completada", "cancelada"].includes(appt.status)) {
      throw new AppError("No es posible modificar una cita en este estado", 400);
    }

    const employeeId = payload.employeeId || String(appt.employeeId);
    const employee = await EmployeeRepository.findById(currentUser.tenantId, employeeId);
    if (!employee || !employee.isActive) throw new AppError("Empleado no encontrado", 404);
    const service = await ServiceRepository.findById(currentUser.tenantId, String(appt.serviceId));
    if (!service) throw new AppError("Servicio no encontrado", 404);

    if (currentUser.role === "profesional" && String(currentUser.linkedEmployeeId) !== String(employeeId)) {
      throw new AppError("No tienes permisos para realizar esta acción", 403);
    }

    const start = dayjs(`${payload.date}T${String(payload.startTime).slice(0,5)}:00`);
    if (!start.isValid() || start.isBefore(dayjs())) throw new AppError("No es posible agendar en fechas pasadas", 400);
    const end = start.add(service.durationMinutes, "minute");

    await this.assertWithinSchedule(currentUser.tenantId, employeeId, payload.date, start, end);
    try {
      await this.assertNoConflict(currentUser.tenantId, employeeId, start.toDate(), end.toDate(), id);
    } catch (err) {
      if (err.statusCode === 409) {
        const suggestions = await AvailabilityService.getAvailability(currentUser, { employeeId, date: payload.date, serviceId: String(service._id) });
        err.details = { ...(err.details || {}), suggestions: suggestions.suggestions || [], availableSlots: suggestions.availableSlots };
      }
      throw err;
    }

    appt.employeeId = employeeId;
    appt.date = payload.date;
    appt.startTime = start.toDate();
    appt.endTime = end.toDate();
    await appt.save();
    return this.getById(currentUser, id);
  }

  async cancel(currentUser, id, payload = {}) {
    const appt = await AppointmentRepository.findById(currentUser.tenantId, id);
    if (!appt) throw new AppError("Cita no encontrada", 404);
    AuthorizationPolicy.authorize(currentUser, "appointments:cancel", { employeeId: appt.employeeId, clientId: appt.clientId });
    if (appt.status === "completada") throw new AppError("No se puede cancelar una cita que ya fue completada", 400);
    if (appt.status === "cancelada") return this.getById(currentUser, id);

    const tenant = await Tenant.findById(currentUser.tenantId).select("minCancellationHours");
    const minHours = tenant?.minCancellationHours ?? 2;
    const hoursUntil = dayjs(appt.startTime).diff(dayjs(), "hour", true);
    const observation = hoursUntil < minHours ? "Cancelación fuera de plazo" : null;

    appt.status = "cancelada";
    appt.cancellationReason = payload.reason || payload.cancellationReason;
    appt.cancellationObservation = observation || payload.cancellationObservation;
    await appt.save();
    return this.getById(currentUser, id);
  }

  async changeStatus(currentUser, id, statusRaw) {
    const status = this.normalizeStatus(statusRaw);
    const appt = await AppointmentRepository.findById(currentUser.tenantId, id);
    if (!appt) throw new AppError("Cita no encontrada", 404);
    if (status === "cancelada") return this.cancel(currentUser, id, {});
    AuthorizationPolicy.authorize(currentUser, "appointments:status", { employeeId: appt.employeeId, clientId: appt.clientId });

    const allowed = {
      programada: ["confirmada", "completada", "cancelada", "no_asistio"],
      confirmada: ["completada", "cancelada", "no_asistio"],
      completada: [],
      cancelada: [],
      no_asistio: [],
    };

    if (appt.status === status) return this.getById(currentUser, id);
    if (!(allowed[appt.status] || []).includes(status)) {
      if (appt.status === "cancelada" && status === "completada") throw new AppError("No es posible completar una cita cancelada", 400);
      throw new AppError(`No es posible cambiar de ${appt.status} a ${status}`, 400);
    }

    appt.status = status;
    await appt.save();
    return this.getById(currentUser, id);
  }
}

module.exports = new AppointmentService();
