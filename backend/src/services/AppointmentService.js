const mongoose = require("mongoose");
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
const TERMINAL_STATUSES = ["completada", "cancelada", "no_asistio"];
const appointmentLocks = new Map();
let transactionsSupported = true;

const withEmployeeLocks = async (tenantId, employeeIds, operation) => {
  const keys = [...new Set(employeeIds.map((id) => `${String(tenantId)}:${String(id)}`))].sort();
  const acquired = [];
  try {
    for (const key of keys) {
      const previous = appointmentLocks.get(key) || Promise.resolve();
      let release;
      const current = new Promise((resolve) => { release = resolve; });
      const tail = previous.then(() => current);
      appointmentLocks.set(key, tail);
      await previous;
      acquired.push({ key, tail, release });
    }
    return await operation();
  } finally {
    for (const { key, tail, release } of acquired.reverse()) {
      release();
      if (appointmentLocks.get(key) === tail) appointmentLocks.delete(key);
    }
  }
};

const isTransactionUnsupported = (err) =>
  err?.code === 20 || /replica set|transactions are not supported/i.test(err?.message || "");

const isDuplicateKeyError = (err) => err?.code === 11000;

const withAppointmentTransaction = async (tenantId, employeeIds, operation) =>
  withEmployeeLocks(tenantId, employeeIds, async () => {
    if (!transactionsSupported) return operation(null);
    let session;
    try {
      session = await mongoose.startSession();
      session.startTransaction();
      const result = await operation(session);
      await session.commitTransaction();
      return result;
    } catch (err) {
      if (session?.inTransaction()) {
        try { await session.abortTransaction(); } catch (_) {}
      }
      if (isTransactionUnsupported(err)) {
        transactionsSupported = false;
        return operation(null);
      }
      throw err;
    } finally {
      if (session) await session.endSession();
    }
  });

class AppointmentService {
  async list(currentUser, q = {}) {
    AuthorizationPolicy.authorize(currentUser, "appointments:read");
    const filter = {};
    if (q.clientId) filter.clientId = q.clientId;
    if (q.employeeId) filter.employeeId = q.employeeId;
    if (q.serviceId) filter.serviceId = q.serviceId;
    if (q.status) filter.status = this.normalizeStatus(q.status);
    if (q.startDate || q.endDate) {
      filter.date = {};
      if (q.startDate) filter.date.$gte = q.startDate;
      if (q.endDate) filter.date.$lte = q.endDate;
    }
    const search = q.search ? String(q.search).trim().toLowerCase() : "";

    const scope = AuthorizationPolicy.scopeFilter(currentUser, "appointments:read");
    const scopeMismatch =
      (scope.clientId && q.clientId && String(scope.clientId) !== String(q.clientId)) ||
      (scope.employeeId && q.employeeId && String(scope.employeeId) !== String(q.employeeId));
    if (scopeMismatch) throw new AppError("No tienes permisos para realizar esta acción", 403);
    Object.assign(filter, scope);

    let items = await AppointmentRepository.find(currentUser.tenantId, filter, {
      sort: { startTime: 1 },
      populate: ["clientId", "employeeId", "serviceId"],
    });
    if (search) {
      items = items.filter((a) => [a.notes, a.clientId?.fullName, a.employeeId?.fullName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search));
    }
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

  assertServiceAssigned(employee, serviceId) {
    const assignedServiceIds = (employee.serviceIds || []).map((id) => String(id._id || id));
    if (!assignedServiceIds.includes(String(serviceId))) {
      throw new AppError("El profesional seleccionado no ofrece el servicio indicado.", 400);
    }
  }

  async withConflictSuggestions(err, currentUser, context) {
    if (err?.statusCode !== 409) return err;
    const empty = { nearbySlots: [], otherDays: [], otherEmployees: [] };
    try {
      const availability = await AvailabilityService.getAvailability(currentUser, {
        employeeId: context.employeeId, date: context.date, serviceId: context.serviceId,
      });
      const suggestions = availability.suggestions || await AvailabilityService.suggest(currentUser, {
        employeeId: context.employeeId, date: context.date, serviceId: context.serviceId,
        service: context.service, employee: context.employee,
      });
      err.details = {
        ...(err.details || {}),
        suggestions: suggestions || empty,
        availableSlots: availability.availableSlots || [],
      };
    } catch (_) {
      err.details = { ...(err.details || {}), suggestions: empty, availableSlots: [] };
    }
    return err;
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
    this.assertServiceAssigned(employee, service._id);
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

    let appt;
    try {
      appt = await withAppointmentTransaction(currentUser.tenantId, [employee._id], async (session) => {
        await this.assertNoConflict(currentUser.tenantId, employee._id, start.toDate(), end.toDate(), null, session);
        try {
          return await AppointmentRepository.create(currentUser.tenantId, {
            clientId: client._id, employeeId: employee._id, serviceId: service._id,
            date: payload.date, startTime: start.toDate(), endTime: end.toDate(),
            status: "programada", priceSnapshot: Number(service.price), notes: payload.notes,
          }, { session });
        } catch (err) {
          if (isDuplicateKeyError(err)) throw new AppError("Este horario ya no está disponible para el profesional seleccionado", 409);
          throw err;
        }
      });
    } catch (err) {
      throw await this.withConflictSuggestions(err, currentUser, {
        employeeId: employee._id, date: payload.date, serviceId: service._id, employee, service,
      });
    }
    return this.getById(currentUser, appt._id);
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

  async assertNoConflict(tenantId, employeeId, start, end, excludeId = null, session = null) {
    const filter = { employeeId, status: { $in: ACTIVE }, startTime: { $lt: end }, endTime: { $gt: start } };
    if (excludeId) filter._id = { $ne: excludeId };
    const conflict = await AppointmentRepository.findOne(tenantId, filter, { session });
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
    if (["completada", "cancelada", "no_asistio"].includes(appt.status)) {
      throw new AppError("No es posible modificar una cita en este estado", 400);
    }

    const previousEmployeeId = String(appt.employeeId);
    const employeeId = payload.employeeId || previousEmployeeId;
    const employee = await EmployeeRepository.findById(currentUser.tenantId, employeeId);
    if (!employee || !employee.isActive) throw new AppError("Empleado no encontrado", 404);
    const service = await ServiceRepository.findById(currentUser.tenantId, String(appt.serviceId));
    if (!service) throw new AppError("Servicio no encontrado", 404);
    this.assertServiceAssigned(employee, service._id);

    if (currentUser.role === "profesional" && String(currentUser.linkedEmployeeId) !== employeeId) {
      throw new AppError("No tienes permisos para realizar esta acción", 403);
    }

    const start = dayjs(`${payload.date}T${String(payload.startTime).slice(0,5)}:00`);
    if (!start.isValid() || start.isBefore(dayjs())) throw new AppError("No es posible agendar en fechas pasadas", 400);
    const end = start.add(service.durationMinutes, "minute");

    await this.assertWithinSchedule(currentUser.tenantId, employeeId, payload.date, start, end);
    try {
      await withAppointmentTransaction(currentUser.tenantId, [previousEmployeeId, employeeId], async (session) => {
        const current = await AppointmentRepository.findById(currentUser.tenantId, id, { session });
        if (!current) throw new AppError("Cita no encontrada", 404);
        if (["completada", "cancelada", "no_asistio"].includes(current.status)) {
          throw new AppError("No es posible modificar una cita en este estado", 400);
        }
        await this.assertNoConflict(currentUser.tenantId, employeeId, start.toDate(), end.toDate(), id, session);
        current.employeeId = employeeId;
        current.date = payload.date;
        current.startTime = start.toDate();
        current.endTime = end.toDate();
        try {
          await current.save({ session });
        } catch (err) {
          if (isDuplicateKeyError(err)) throw new AppError("Este horario ya no está disponible para el profesional seleccionado", 409);
          throw err;
        }
      });
    } catch (err) {
      throw await this.withConflictSuggestions(err, currentUser, {
        employeeId, date: payload.date, serviceId: service._id, employee, service,
      });
    }
    return this.getById(currentUser, id);
  }

  async cancel(currentUser, id, payload = {}) {
    const appt = await AppointmentRepository.findById(currentUser.tenantId, id);
    if (!appt) throw new AppError("Cita no encontrada", 404);
    if (TERMINAL_STATUSES.includes(appt.status)) {
      throw new AppError("No se puede modificar una cita en estado terminal.", 400);
    }
    AuthorizationPolicy.authorize(currentUser, "appointments:cancel", { employeeId: appt.employeeId, clientId: appt.clientId });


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
    if (TERMINAL_STATUSES.includes(appt.status)) {
      throw new AppError("No se puede modificar una cita en estado terminal.", 400);
    }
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
