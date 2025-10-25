import { Router } from "express";
import { summary, publicationMetrics, companyMetrics, exportCSV } from "../controllers/reports.controller";

const router = Router();

router.get("/summary", summary);
router.get("/publication/:id/metrics", publicationMetrics);
router.get("/company/metrics", companyMetrics);
router.get("/export.csv", exportCSV);

export default router;
