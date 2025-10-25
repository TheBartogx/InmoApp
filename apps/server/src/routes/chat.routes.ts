import { Router } from "express";
import { upsertRoomSmart, getMessages } from "../controllers/chat.controller";
import { authOptional } from "../middleware/authOptional";

const router = Router();
router.post("/room-smart", authOptional, upsertRoomSmart);
router.get("/room/:roomId/messages", getMessages);
export default router;
