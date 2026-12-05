const ranking = require("../services/ranking.service");
const {positiveInt, readFilters} = require("../middleware/validation.middleware");

module.exports = {
    list: async (req, res) => {
        const {district} = readFilters(req.query);
        res.json({success: true, data: await ranking.list({...req.query, district})});
    },
    detail: async (req, res) =>
        res.json({success: true, data: await ranking.detail(positiveInt(req.params.id))}),
    compare: async (req, res) => {
        const ids = [positiveInt(req.query.a, "first location"), positiveInt(req.query.b, "second location")];
        res.json({success: true, data: await Promise.all(ids.map(ranking.detail))});
    }
};
