const express = require("express");
const router = express.Router();

const c = require("../controllers/investigations.controller");
const {requireUser, requireRole} = require("../middleware/activeRole.middleware");

const photoBody = express.raw({type: ["image/jpeg", "image/png", "image/webp"], limit: "8mb"});

router.use(requireUser);
router.post("/", c.createInvestigation);
router.get("/", c.getInvestigations);
router.get("/:id", c.getInvestigationById);
router.get("/:id/photos/:photoId", c.getPhoto);
router.put("/:id", c.updateInvestigation);
router.delete("/:id", c.deleteInvestigation);
router.patch("/:id/submit", c.submitInvestigation);
router.patch("/:id/review", requireRole("admin"), c.reviewInvestigation);
router.post("/:id/photos", photoBody, c.addPhoto);
router.delete("/:id/photos/:photoId", c.deletePhoto);

module.exports = router;
