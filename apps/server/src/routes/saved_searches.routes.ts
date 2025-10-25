import { Router } from "express";
import { listSavedSearches, createSavedSearch, deleteSavedSearch, runSavedSearch } from "../controllers/saved_searches.controller";

const router = Router();

router.get("/", listSavedSearches);
router.post("/", createSavedSearch);
router.delete("/:id", deleteSavedSearch);
router.post("/:id/run", runSavedSearch);

export default router;

