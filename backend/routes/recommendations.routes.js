const router = require("express").Router();
const c = require("../controllers/recommendations.controller");
const {requireUser} = require("../middleware/activeRole.middleware");

router.get("/location/:id", c.location);
router.post("/investigation/:id/generate", requireUser, c.generate);
router.patch("/:suggestionId", requireUser, c.review);

module.exports = router;
