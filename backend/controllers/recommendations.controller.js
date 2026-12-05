const recommendations = require("../services/recommendation.service");
const ranking = require("../services/ranking.service");
const {positiveInt, text} = require("../middleware/validation.middleware");

const send = (res, data) => res.json({success: true, data});

module.exports = {
    location: async (req, res) => {
        const location = await ranking.byId(positiveInt(req.params.id));
        send(res, await recommendations.preview(location.location_type, location.location_key));
    },
    generate: async (req, res) =>
        send(res, await recommendations.generate(positiveInt(req.params.id), req.user)),
    review: async (req, res) => send(res, await recommendations.review(
        positiveInt(req.params.suggestionId), req.user, req.body?.decision,
        text(req.body?.officer_text, "Suggestion text", 2000)))
};
