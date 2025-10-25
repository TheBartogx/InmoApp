import { Router } from "express";
import { listFavorites, addFavorite, removeFavorite } from "../controllers/favorites.controller";

const router = Router();

router.get("/", listFavorites);
router.post("/:pubId", addFavorite);
router.delete("/:pubId", removeFavorite);

export default router;

