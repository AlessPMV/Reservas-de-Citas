const AppError = require("../utils/AppError");
const { isHHMM } = require("./employeeValidator");

const validateSchedules = (schedules) => {
  if (!Array.isArray(schedules) || schedules.length === 0) throw new AppError("Debes enviar horarios", 400);
  schedules.forEach((s) => {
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
};
module.exports = { validateSchedules };
