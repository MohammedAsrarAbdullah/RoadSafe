const express = require("express");
const router = express.Router();

const hotspotsController = require("../controllers/hotspots.controller");
router.get("/", hotspotsController.getHotspots);
router.get("/frequency", hotspotsController.getHotspotsByFrequency);
router.get("/severity", hotspotsController.getHotspotsBySeverity);
router.get("/casualties", hotspotsController.getHotspotsByCasualties);

module.exports = router;