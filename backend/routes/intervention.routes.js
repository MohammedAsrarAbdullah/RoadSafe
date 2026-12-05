const express = require("express");
const router = express.Router();

const interventionController = require("../controllers/intervention.controller");
const {requireUser, requireRole} = require("../middleware/activeRole.middleware");

router.use(requireUser);

// Create action
router.post("/", requireRole("admin"), interventionController.createAction);

// Get actions for an investigation
router.get("/investigation/:investigationId", interventionController.getActionsByInvestigation);

// Update action status
router.patch("/:actionId/status", requireRole("admin"), interventionController.updateActionStatus);

module.exports = router;