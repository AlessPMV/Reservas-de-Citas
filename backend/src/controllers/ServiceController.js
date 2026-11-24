const ServiceService = require("../services/ServiceService");

const list = async (req, res, next) => { try { res.json({ status: "success", data: await ServiceService.list(req.user) }); } catch (e) { next(e); } };
const getById = async (req, res, next) => { try { res.json({ status: "success", data: await ServiceService.getById(req.user, req.params.id) }); } catch (e) { next(e); } };
const create = async (req, res, next) => { try { res.status(201).json({ status: "success", data: await ServiceService.create(req.user, req.body) }); } catch (e) { next(e); } };
const update = async (req, res, next) => { try { res.json({ status: "success", data: await ServiceService.update(req.user, req.params.id, req.body) }); } catch (e) { next(e); } };
const remove = async (req, res, next) => { try { res.json({ status: "success", data: await ServiceService.remove(req.user, req.params.id) }); } catch (e) { next(e); } };
const deactivate = async (req, res, next) => { try { res.json({ status: "success", data: await ServiceService.deactivate(req.user, req.params.id) }); } catch (e) { next(e); } };

module.exports = { list, getById, create, update, remove, deactivate };
