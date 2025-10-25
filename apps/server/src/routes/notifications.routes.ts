import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { listTemplates, createTemplate, updateTemplate, deleteTemplate, getPreferences, updatePreferences, listInApp, markRead } from "../controllers/notifications.controller";

const router = Router();

router.use(requireAuth);

router.get("/templates", requireRole(["ADMIN","EMPRESA"]), listTemplates);
router.post("/templates", requireRole(["ADMIN","EMPRESA"]), createTemplate);
router.put("/templates/:id", requireRole(["ADMIN","EMPRESA"]), updateTemplate);
router.delete("/templates/:id", requireRole(["ADMIN","EMPRESA"]), deleteTemplate);

router.get("/preferences", getPreferences);
router.put("/preferences", updatePreferences);

router.get("/inapp", listInApp);
router.post("/inapp/:id/read", markRead);

export default router;

