import { Router } from "express";
import { assignLead, closeLead } from "../controllers/leads.controller";
import { listLeads } from "../controllers/leads.list.controller";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

router.use(requireAuth);
router.get("/", requireRole(["ADMIN","SOPORTE","EMPRESA"]), listLeads);
router.put("/:id/assign", requireRole(["ADMIN","SOPORTE","EMPRESA"]), assignLead);
router.post("/:id/close", requireRole(["ADMIN","SOPORTE","EMPRESA"]), closeLead);

export default router;
