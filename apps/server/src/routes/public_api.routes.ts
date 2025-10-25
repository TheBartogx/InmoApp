import { Router } from "express";
import { v1ListPublications, v1GetPublication, v1CreateLead, v1FeedJson, v1FeedXml } from "../controllers/public_api.controller";

const router = Router();

router.get("/publications", v1ListPublications);
router.get("/publications/:id", v1GetPublication);
router.post("/leads", v1CreateLead);
router.get("/feeds/:companyId.json", v1FeedJson);
router.get("/feeds/:companyId.xml", v1FeedXml);

export default router;
