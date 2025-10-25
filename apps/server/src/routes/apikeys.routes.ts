import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { listApiKeys, createApiKey, updateApiKey, deleteApiKey } from "../controllers/apikeys.controller";

const router = Router();

router.use(requireAuth);
router.get("/", requireRole(["ADMIN","EMPRESA"]), listApiKeys);
router.post("/", requireRole(["ADMIN","EMPRESA"]), createApiKey);
router.put("/:id", requireRole(["ADMIN","EMPRESA"]), updateApiKey);
router.delete("/:id", requireRole(["ADMIN","EMPRESA"]), deleteApiKey);

export default router;

