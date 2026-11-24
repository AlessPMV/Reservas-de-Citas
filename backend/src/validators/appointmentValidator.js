const AppError = require("../utils/AppError");

const parseDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) throw new AppError("Fecha inválida (YYYY-MM-DD)", 400);
  return String(s);
};

const validateAvailabilityQuery = (q) => {
  if (!q.employeeId) throw new AppError("employeeId es obligatorio", 400);
  if (!q.serviceId) throw new AppError("serviceId es obligatorio", 400);
  if (!q.date) throw new AppError("date es obligatorio", 400);
  parseDate(q.date);
};

const validateCreateAppointment = (body) => {
  if (!body.employeeId) throw new AppError("Selecciona un empleado y un servicio para continuar", 400);
  if (!body.serviceId) throw new AppError("Selecciona un empleado y un servicio para continuar", 400);
  if (!body.date) throw new AppError("La fecha es obligatoria", 400);
  if (!body.startTime) throw new AppError("La hora de inicio es obligatoria", 400);
  parseDate(body.date);
  if (!body.clientId && !body.newClient) throw new AppError("Debes seleccionar o registrar un cliente", 400);
  if (body.newClient) {
    if (!body.newClient.fullName || !body.newClient.email || !body.newClient.phone) {
      throw new AppError("Datos mínimos del cliente incompletos", 400);
    }
  }
};

const validateReschedule = (body) => {
  if (!body.date || !body.startTime) throw new AppError("Fecha y hora son obligatorias", 400);
  parseDate(body.date);
};

const validateStatus = (body) => {
  const allowed = ["programada", "confirmada", "completada", "cancelada", "no_asistio"];
  if (!allowed.includes(body.status)) throw new AppError("Estado inválido", 400);
};

const validateAppointmentFilters = (q) => {
  if (q.startDate) parseDate(q.startDate);
  if (q.endDate) parseDate(q.endDate);
  if (q.startDate && q.endDate && q.startDate > q.endDate) {
    throw new AppError("La fecha de inicio no puede ser posterior a la fecha de fin", 400);
  }
};

module.exports = { validateAvailabilityQuery, validateCreateAppointment, validateReschedule, validateStatus, validateAppointmentFilters };
