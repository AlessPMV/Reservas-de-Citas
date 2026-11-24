const ClientService = require("../services/ClientService");

const list = async (req, res, next) => { try { res.json({ status: "success", data: await ClientService.list(req.user) }); } catch (e) { next(e); } };
const getById = async (req, res, next) => { try { res.json({ status: "success", data: await ClientService.getById(req.user, req.params.id) }); } catch (e) { next(e); } };
const create = async (req, res, next) => { try { res.status(201).json({ status: "success", data: await ClientService.create(req.user, req.body) }); } catch (e) { next(e); } };
const update = async (req, res, next) => { try { res.json({ status: "success", data: await ClientService.update(req.user, req.params.id, req.body) }); } catch (e) { next(e); } };
const remove = async (req, res, next) => { try { res.json({ status: "success", data: await ClientService.remove(req.user, req.params.id) }); } catch (e) { next(e); } };
const deactivate = async (req, res, next) => { try { res.json({ status: "success", data: await ClientService.deactivate(req.user, req.params.id) }); } catch (e) { next(e); } };

module.exports = { list, getById, create, update, remove, deactivate };
