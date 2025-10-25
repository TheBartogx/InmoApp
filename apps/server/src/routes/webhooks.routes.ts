import { Router } from "express";
import { listEndpoints, createEndpoint, updateEndpoint, deleteEndpoint, testDeliver, listEvents, getEventDetail, retryEvent } from "../controllers/webhooks.controller";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

router.use(requireAuth);
router.get("/endpoints", requireRole(["ADMIN","EMPRESA"]), listEndpoints);
router.post("/endpoints", requireRole(["ADMIN","EMPRESA"]), createEndpoint);
router.put("/endpoints/:id", requireRole(["ADMIN","EMPRESA"]), updateEndpoint);
router.delete("/endpoints/:id", requireRole(["ADMIN","EMPRESA"]), deleteEndpoint);
router.post("/endpoints/:id/test", requireRole(["ADMIN","EMPRESA"]), testDeliver);
router.get("/events", requireRole(["ADMIN","EMPRESA","SOPORTE"]), listEvents);
router.get("/events/:id", requireRole(["ADMIN","EMPRESA","SOPORTE"]), getEventDetail);
router.post("/events/:id/retry", requireRole(["ADMIN","EMPRESA"]) , retryEvent);

export default router;
