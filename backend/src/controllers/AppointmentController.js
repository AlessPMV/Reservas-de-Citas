const AvailabilityService = require("../services/AvailabilityService");
const AppointmentService = require("../services/AppointmentService");
const { validateAvailabilityQuery, validateCreateAppointment, validateReschedule, validateStatus, validateCancelAppointment, validateAppointmentFilters } = require("../validators/appointmentValidator");

const availability = async (req, res, next) => {
  try { validateAvailabilityQuery(req.query); res.json({ status: "success", data: await AvailabilityService.getAvailability(req.user, req.query) }); }
  catch (e) { next(e); }
};
const list = async (req, res, next) => {
  try { validateAppointmentFilters(req.query); res.json({ status: "success", data: await AppointmentService.list(req.user, req.query) }); }
  catch (e) { next(e); }
};
const getById = async (req, res, next) => { try { res.json({ status: "success", data: await AppointmentService.getById(req.user, req.params.id) }); } catch (e) { next(e); } };
const create = async (req, res, next) => {
  try { validateCreateAppointment(req.body); res.status(201).json({ status: "success", data: await AppointmentService.create(req.user, req.body) }); }
  catch (e) { next(e); }
};
const reschedule = async (req, res, next) => {
  try { validateReschedule(req.body); res.json({ status: "success", data: await AppointmentService.reschedule(req.user, req.params.id, req.body) }); }
  catch (e) { next(e); }
};
const cancel = async (req, res, next) => { try { validateCancelAppointment(req.body); res.json({ status: "success", data: await AppointmentService.cancel(req.user, req.params.id, req.body) }); } catch (e) { next(e); } };
const changeStatus = async (req, res, next) => {
  try { validateStatus(req.body); res.json({ status: "success", data: await AppointmentService.changeStatus(req.user, req.params.id, req.body.status) }); }
  catch (e) { next(e); }
};

module.exports = { availability, list, getById, create, reschedule, cancel, changeStatus };
