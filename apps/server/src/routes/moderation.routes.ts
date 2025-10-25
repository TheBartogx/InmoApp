import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { createReport, listReviewQueue, bulkModerate } from "../controllers/moderation.controller";

const router = Router();

router.post("/report", requireAuth, createReport);
router.get("/queue", requireAuth, requireRole(["ADMIN","SOPORTE"]), listReviewQueue);
router.post("/queue/bulk", requireAuth, requireRole(["ADMIN","SOPORTE"]), bulkModerate);

export default router;

