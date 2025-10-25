import { Router } from "express";
import { getVisibleUsers, listUsers, createUser, updateUser, deleteUser, assignCompanyToClient, assignClientsToCompany, setUserActive } from "../controllers/users.controller";

const router = Router();

router.get("/visible", getVisibleUsers);
router.get("/", listUsers);
router.post("/", createUser);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);
router.put("/:id/assign/company", assignCompanyToClient);
router.put("/:id/assign/clients", assignClientsToCompany);
router.put("/:id/active", setUserActive);

export default router;
