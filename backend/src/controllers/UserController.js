const UserService = require("../services/UserService");

const list = async (req, res, next) => { try { res.json({ status: "success", data: await UserService.list(req.user) }); } catch (e) { next(e); } };
const create = async (req, res, next) => { try { res.status(201).json({ status: "success", data: await UserService.create(req.user, req.body) }); } catch (e) { next(e); } };
const updateRole = async (req, res, next) => { try { res.json({ status: "success", data: await UserService.updateRole(req.user, req.params.id, req.body.role) }); } catch (e) { next(e); } };
const updateStatus = async (req, res, next) => { try { res.json({ status: "success", data: await UserService.updateStatus(req.user, req.params.id, req.body.isActive) }); } catch (e) { next(e); } };
const remove = async (req, res, next) => { try { res.json({ status: "success", data: await UserService.remove(req.user, req.params.id) }); } catch (e) { next(e); } };

module.exports = { list, create, updateRole, updateStatus, remove };
