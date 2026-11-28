const AppError = require("../utils/AppError");
const { requireFields, isEmail, isValidPhone } = require("./common");

const isHHMM = (v) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(v || ""));

const normalizeServiceIds = (value) => {
  if (value === undefined || value === null) return undefined;
  const values = Array.isArray(value) ? value : [value];
  return values
    .map((id) => (id && id._id ? id._id : id))
    .filter((id) => id !== undefined && id !== null && id !== "");
};

const validateEmployee = (body, partial = false) => {
  if (!partial) requireFields(body, ["fullName", "specialty"]);
  if (body.email && !isEmail(body.email)) throw new AppError("Correo inválido", 400);
  if (body.phone !== undefined && String(body.phone).trim() !== "" && !isValidPhone(body.phone)) throw new AppError("Teléfono inválido", 400);
  if (Object.prototype.hasOwnProperty.call(body, "serviceIds")) {
    body.serviceIds = normalizeServiceIds(body.serviceIds);
  }
  if (!partial) {
    if (!Array.isArray(body.schedules) || body.schedules.length === 0) {
      throw new AppError("Debes definir al menos un horario de disponibilidad", 400);
    }
  }
  if (Array.isArray(body.schedules)) {
    body.schedules.forEach((s) => {
      if (typeof s.dayOfWeek !== "number" || s.dayOfWeek < 0 || s.dayOfWeek > 6) throw new AppError("dayOfWeek inválido", 400);
      if (s.isWorkingDay !== false) {
        if (!isHHMM(s.startTime) || !isHHMM(s.endTime)) throw new AppError("Horario inválido (HH:mm)", 400);
        if (s.startTime >= s.endTime) throw new AppError("startTime debe ser menor a endTime", 400);
        if (s.breakStart || s.breakEnd) {
          if (!isHHMM(s.breakStart) || !isHHMM(s.breakEnd)) throw new AppError("Descanso inválido (HH:mm)", 400);
          if (!(s.startTime <= s.breakStart && s.breakStart < s.breakEnd && s.breakEnd <= s.endTime)) {
            throw new AppError("El descanso debe estar contenido dentro de la jornada", 400);
          }
        }
      }
    });
  }
};
module.exports = { validateEmployee, isHHMM, normalizeServiceIds };
