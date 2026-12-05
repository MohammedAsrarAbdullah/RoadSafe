const dashboard = require("../services/dashboard.service");
const {readFilters} = require("../middleware/validation.middleware");
const {HttpError} = require("../utils/sql");

const send = (res, data) => res.json({success: true, data});

module.exports = {
    filters: async (req, res) => send(res, await dashboard.filterOptions()),

    eda: async (req, res) => send(res, await dashboard.eda(readFilters(req.query))),

    map: async (req, res) => {
        const {year} = readFilters(req.query);
        const mode = req.query.mode === "predicted" ? "predicted" : "actual";
        send(res, await dashboard.mapData({year, mode}));
    },

    boundaries: async (req, res) => res.json(await dashboard.loadBoundaries()),

    district: async (req, res) => send(res, await dashboard.districtDetail(req.params.name)),

    compare: async (req, res) => {
        const q = req.query;
        const a = readFilters({district: q.districtA, year: q.yearA, yearFrom: q.yearFrom, yearTo: q.yearTo});
        const b = readFilters({district: q.districtB, year: q.yearB, yearFrom: q.yearFrom, yearTo: q.yearTo});
        if (!a.district || !b.district) throw new HttpError(400, "Choose both selections.");
        send(res, await dashboard.compare(a, b));
    }
};
