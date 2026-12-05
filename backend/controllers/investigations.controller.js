const service = require("../services/investigation.service");
const recommendations = require("../services/recommendation.service");
const reports = require("../services/report.service");
const {positiveInt, text, date, readFilters} = require("../middleware/validation.middleware");
const {HttpError} = require("../utils/sql");

const send = (res, data, status = 200) => res.status(status).json({success: true, data});
const STATUSES = ["draft", "submitted", "returned", "approved"];

module.exports = {
    createInvestigation: async (req, res) =>
        send(res, await service.create(req.user, req.body || {}), 201),

    getInvestigations: async (req, res) => {
        const {status} = req.query;
        if (status && !STATUSES.includes(status)) throw new HttpError(400, "Invalid investigation status.");
        const rows = await service.list(req.user, {status, district: readFilters(req.query).district});
        res.json({success: true, count: rows.length, data: rows});
    },

    getInvestigationById: async (req, res) => {
        const id = positiveInt(req.params.id, "investigation id");
        const investigation = await service.find(id, req.user);
        investigation.photos = await service.photos(id);
        investigation.recommendations = await recommendations.list(id);
        send(res, investigation);
    },

    updateInvestigation: async (req, res) => {
        const body = req.body || {};
        send(res, await service.update(positiveInt(req.params.id), req.user, {
            visit_date: date(body.visit_date, "Visit date"),
            observations: text(body.observations, "Observations"),
            proposed_actions: text(body.proposed_actions, "Proposed actions")
        }));
    },

    submitInvestigation: async (req, res) =>
        send(res, await service.submit(positiveInt(req.params.id), req.user, reports.build)),

    deleteInvestigation: async (req, res) => send(res, await service.remove(positiveInt(req.params.id), req.user)),

    getPhoto: async (req, res) => {
        const result = await service.photo(positiveInt(req.params.id), positiveInt(req.params.photoId), req.user);
        res.setHeader("Content-Type", result.mime_type || "application/octet-stream");
        res.setHeader("Cache-Control", "private, max-age=3600");
        res.send(result.photo_data);
    },

    reviewInvestigation: async (req, res) => send(res, await service.review(
        positiveInt(req.params.id), req.user, req.body?.decision,
        text(req.body?.admin_comments, "Comments", 2000))),

    addPhoto: async (req, res) => send(res, await service.addPhoto(
        positiveInt(req.params.id), req.user, req.body, text(req.query.caption, "Caption", 250)), 201),

    deletePhoto: async (req, res) => {
        await service.deletePhoto(positiveInt(req.params.id), positiveInt(req.params.photoId), req.user);
        send(res, {deleted: true});
    }
};
