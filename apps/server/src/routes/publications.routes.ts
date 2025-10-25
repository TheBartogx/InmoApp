import { Router } from "express";
import { listPublications, getPublication, createPublication, updatePublication, deletePublication, transitionPublication, duplicatePublication, schedulePublication, mediaUploader, uploadMedia, reorderMedia, toggleWatermark, deleteMedia, getShareInfo, trackPublication, attachMediaLink } from "../controllers/publications.controller";

const router = Router();

router.get("/", listPublications);
router.get("/:id", getPublication);
router.post("/", createPublication);
router.put("/:id", updatePublication);
router.delete("/:id", deletePublication);
router.post("/:id/transition", transitionPublication);
router.post("/:id/duplicate", duplicatePublication);
router.post("/:id/schedule", schedulePublication);

// Media
router.post("/:id/media", mediaUploader.array("files", 20), uploadMedia);
router.post("/:id/media/link", attachMediaLink);
router.put("/:id/media/reorder", reorderMedia);
router.put("/media/:mediaId/watermark", toggleWatermark);
router.delete("/media/:mediaId", deleteMedia);

// Sharing
router.get("/:id/share", getShareInfo);
router.post("/:id/track", trackPublication);

export default router;
