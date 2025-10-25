import { Router } from "express";
import { register, login, logout, me, mfaInit, mfaConfirm, mfaDisable, listSessions, revokeSession, revokeAllSessions, requestPasswordReset, confirmPasswordReset } from "../controllers/auth.controller";

const router = Router();

router.get("/me", me);
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.post("/mfa/init", mfaInit);
router.post("/mfa/confirm", mfaConfirm);
router.post("/mfa/disable", mfaDisable);
router.get("/sessions", listSessions);
router.post("/sessions/revoke/:jti", revokeSession);
router.post("/sessions/revoke_all", revokeAllSessions);
router.post("/password/reset/request", requestPasswordReset);
router.post("/password/reset/confirm", confirmPasswordReset);

export default router;
