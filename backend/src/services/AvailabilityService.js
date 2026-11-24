const dayjs = require("../utils/dayjs");
const AppError = require("../utils/AppError");
const AuthorizationPolicy = require("../../policies/AuthorizationPolicy");
const EmployeeRepository = require("../../repositories/EmployeeRepository");
const ServiceRepository = require("../../repositories/ServiceRepository");
const WorkScheduleRepository = require("../../repositories/WorkScheduleRepository");
const AppointmentRepository = require("../../repositories/AppointmentRepository");

class AvailabilityService {
  async getAvailability(currentUser, { employeeId, date, serviceId }) {
    AuthorizationPolicy.authorize(currentUser, "availability:read");

    const today = dayjs().format("YYYY-MM-DD");
    if (date < today) throw new AppError("No es posible agendar en fechas pasadas", 400);

    const employee = await EmployeeRepository.findById(currentUser.tenantId, employeeId);
    if (!employee || !employee.isActive) throw new AppError("Empleado no encontrado", 404);
    const service = await ServiceRepository.findById(currentUser.tenantId, serviceId);
    if (!service || !service.isActive) throw new AppError("Servicio no encontrado", 404);

    const dayOfWeek = dayjs(date).day();
    const schedule = await WorkScheduleRepository.findOne(currentUser.tenantId, { employeeId, dayOfWeek });
    if (!schedule || !schedule.isWorkingDay) {
      return this.emptyResponse(date, employee, service, await this.suggest(currentUser, { employeeId, date, serviceId, service, employee }));
    }

    const slots = this.buildSlots(date, schedule, service.durationMinutes);
    const taken = await AppointmentRepository.find(currentUser.tenantId, {
      employeeId,
      date,
      status: { $in: ["programada", "confirmada"] },
    });

    const free = slots.filter((s) => !taken.some((a) => this.overlaps(s.start, s.end, a.startTime, a.endTime)));
    const response = {
      date, employeeId, serviceId, durationMinutes: service.durationMinutes,
      availableSlots: free.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString(), label: dayjs(s.start).format("HH:mm") })),
    };

    if (free.length === 0) {
      response.message = "Sin disponibilidad para esta fecha";
      response.suggestions = await this.suggest(currentUser, { employeeId, date, serviceId, service, employee });
    }
    return response;
  }

  buildSlots(date, schedule, durationMinutes) {
    const slots = [];
    let cursor = dayjs(`${date}T${schedule.startTime}:00`);
    const end = dayjs(`${date}T${schedule.endTime}:00`);
    const breakStart = schedule.breakStart ? dayjs(`${date}T${schedule.breakStart}:00`) : null;
    const breakEnd = schedule.breakEnd ? dayjs(`${date}T${schedule.breakEnd}:00`) : null;
    const step = 15;

    while (cursor.add(durationMinutes, "minute").isSame(end) || cursor.add(durationMinutes, "minute").isBefore(end)) {
      const slotEnd = cursor.add(durationMinutes, "minute");
      const inBreak = breakStart && breakEnd && cursor.isBefore(breakEnd) && slotEnd.isAfter(breakStart);
      if (!inBreak) slots.push({ start: cursor.toDate(), end: slotEnd.toDate() });
      cursor = cursor.add(step, "minute");
    }
    return slots;
  }

  overlaps(aStart, aEnd, bStart, bEnd) {
    return aStart < new Date(bEnd) && aEnd > new Date(bStart);
  }

  async suggest(currentUser, { employeeId, date, serviceId, service, employee }) {
    const suggestions = { nearbySlots: [], otherDays: [], otherEmployees: [] };

    // nearby slots on same day (include taken-adjacent by scanning wider) - reuse buildSlots & find next 3
    const dayOfWeek = dayjs(date).day();
    const schedule = await WorkScheduleRepository.findOne(currentUser.tenantId, { employeeId, dayOfWeek });
    if (schedule && schedule.isWorkingDay) {
      const allSlots = this.buildSlots(date, schedule, service.durationMinutes);
      const taken = await AppointmentRepository.find(currentUser.tenantId, { employeeId, date, status: { $in: ["programada", "confirmada"] } });
      const free = allSlots.filter((s) => !taken.some((a) => this.overlaps(s.start, s.end, a.startTime, a.endTime)));
      suggestions.nearbySlots = free.slice(0, 3).map((s) => ({ start: s.start.toISOString(), label: dayjs(s.start).format("HH:mm"), date }));
    }

    // other days (next 7)
    for (let i = 1; i <= 7 && suggestions.otherDays.length < 3; i++) {
      const d = dayjs(date).add(i, "day").format("YYYY-MM-DD");
      const dow = dayjs(d).day();
      const sch = await WorkScheduleRepository.findOne(currentUser.tenantId, { employeeId, dayOfWeek: dow });
      if (!sch || !sch.isWorkingDay) continue;
      const slots = this.buildSlots(d, sch, service.durationMinutes);
      const taken = await AppointmentRepository.find(currentUser.tenantId, { employeeId, date: d, status: { $in: ["programada", "confirmada"] } });
      const free = slots.filter((s) => !taken.some((a) => this.overlaps(s.start, s.end, a.startTime, a.endTime)));
      if (free.length) suggestions.otherDays.push({ date: d, availableCount: free.length, firstSlot: dayjs(free[0].start).format("HH:mm") });
    }

    // other employees offering same service
    const others = await EmployeeRepository.find(currentUser.tenantId, { _id: { $ne: employeeId }, isActive: true, serviceIds: serviceId });
    for (const other of others.slice(0, 5)) {
      const dow = dayjs(date).day();
      const sch = await WorkScheduleRepository.findOne(currentUser.tenantId, { employeeId: other._id, dayOfWeek: dow });
      if (!sch || !sch.isWorkingDay) continue;
      const slots = this.buildSlots(date, sch, service.durationMinutes);
      const taken = await AppointmentRepository.find(currentUser.tenantId, { employeeId: other._id, date, status: { $in: ["programada", "confirmada"] } });
      const free = slots.filter((s) => !taken.some((a) => this.overlaps(s.start, s.end, a.startTime, a.endTime)));
      if (free.length) suggestions.otherEmployees.push({ employeeId: other._id, fullName: other.fullName, firstSlot: dayjs(free[0].start).format("HH:mm") });
      if (suggestions.otherEmployees.length >= 3) break;
    }

    return suggestions;
  }

  emptyResponse(date, employee, service, suggestions) {
    return {
      date, employeeId: employee._id, serviceId: service._id, durationMinutes: service.durationMinutes,
      availableSlots: [], message: "Sin disponibilidad para esta fecha", suggestions,
    };
  }
}

module.exports = new AvailabilityService();
