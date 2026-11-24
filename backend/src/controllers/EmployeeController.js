const EmployeeService = require("../services/EmployeeService");

const list = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.list(req.user) }); } catch (e) { next(e); } };
const getById = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.getById(req.user, req.params.id) }); } catch (e) { next(e); } };
const create = async (req, res, next) => { try { res.status(201).json({ status: "success", data: await EmployeeService.create(req.user, req.body) }); } catch (e) { next(e); } };
const update = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.update(req.user, req.params.id, req.body) }); } catch (e) { next(e); } };
const remove = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.remove(req.user, req.params.id) }); } catch (e) { next(e); } };
const deactivate = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.deactivate(req.user, req.params.id) }); } catch (e) { next(e); } };
const getSchedules = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.getSchedules(req.user, req.params.id) }); } catch (e) { next(e); } };
const putSchedules = async (req, res, next) => { try { res.json({ status: "success", data: await EmployeeService.replaceSchedules(req.user, req.params.id, req.body.schedules || req.body) }); } catch (e) { next(e); } };

module.exports = { list, getById, create, update, remove, deactivate, getSchedules, putSchedules };
