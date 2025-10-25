import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { listIncidents, createIncident, updateIncident } from "../controllers/incidents.controller";

const router = Router();

router.use(requireAuth);
router.get("/", requireRole(["ADMIN","SOPORTE","EMPRESA"]), listIncidents);
router.post("/", requireRole(["ADMIN","SOPORTE","EMPRESA"]), createIncident);
router.put("/:id", requireRole(["ADMIN","SOPORTE","EMPRESA"]), updateIncident);

export default router;

