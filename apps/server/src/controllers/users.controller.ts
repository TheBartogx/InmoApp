import { Request, Response } from "express";
import { prisma } from "../db";
import jwt from "jsonwebtoken";
import { ENV } from "../env";
import { hashPassword } from "../utils/passwords";

export const getVisibleUsers = async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: "No autorizado" });

    const { id } = jwt.verify(token, ENV.JWT_SECRET) as { id: number };
    const user = await prisma.user.findUnique({
      where: { id },
      include: { clients: true, assignedTo: true },
    });

    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });

    // 🔧 definimos tipo explícito
    let visibleUsers: any[] = [];

    switch (user.role) {
      case "ADMIN":
        visibleUsers = await prisma.user.findMany({ where: { role: "SOPORTE" } });
        break;

      case "SOPORTE":
        visibleUsers = await prisma.user.findMany();
        break;

      case "EMPRESA":
        visibleUsers = await prisma.user.findMany({
          where: { assignedToId: user.id ?? undefined },
        });
        break;

      case "CLIENTE":
        if (user.assignedToId) {
          visibleUsers = await prisma.user.findMany({
            where: { id: user.assignedToId },
          });
        }
        break;

      default:
        visibleUsers = [];
    }

    res.json({ visibleUsers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al obtener usuarios" });
  }
};

function getAuthUser(req: Request) {
  const token = req.cookies?.token;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as { id: number };
    return decoded.id;
  } catch {
    return null;
  }
}

export const listUsers = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });

    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });

    if (me.role !== "ADMIN" && me.role !== "SOPORTE") {
      return res.status(403).json({ message: "Prohibido" });
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        assignedTo: { select: { id: true, name: true } },
        clients: { select: { id: true, name: true } },
      },
      orderBy: { id: "asc" },
    });
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al listar usuarios" });
  }
};

export const createUser = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    if (me.role !== "ADMIN") return res.status(403).json({ message: "Prohibido" });

    const { email, password, name, role } = req.body as {
      email: string; password: string; name: string; role: "CLIENTE"|"EMPRESA"|"SOPORTE"|"ADMIN";
    };

    if (!email || !password || !name) {
      return res.status(400).json({ message: "Faltan campos obligatorios" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ message: "El usuario ya existe" });

    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, password: hashed, name, role: role || "CLIENTE" },
      select: { id: true, email: true, name: true, role: true },
    });
    res.status(201).json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al crear usuario" });
  }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    const { email, name, password, role } = req.body as Partial<{ email: string; name: string; password: string; role: "CLIENTE"|"EMPRESA"|"SOPORTE"|"ADMIN"; }>;

    // Soporte no puede borrar ni ascender a EMPRESA/ADMIN
    if (me.role === "SOPORTE") {
      if (role && (role === "ADMIN" || role === "EMPRESA")) {
        return res.status(403).json({ message: "Soporte no puede asignar ese rol" });
      }
    } else if (me.role !== "ADMIN") {
      return res.status(403).json({ message: "Prohibido" });
    }

    const data: any = {};
    if (email !== undefined) data.email = email;
    if (name !== undefined) data.name = name;
    if (role !== undefined) data.role = role;
    if (password) data.password = await hashPassword(password);

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, name: true, role: true },
    });
    res.json({ user: updated });
  } catch (err) {
    console.error(err);
    if ((err as any).code === "P2002") {
      return res.status(400).json({ message: "Email ya en uso" });
    }
    res.status(500).json({ message: "Error al actualizar usuario" });
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    if (me.role !== "ADMIN") return res.status(403).json({ message: "Prohibido" });

    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: "ID inválido" });

    await prisma.user.delete({ where: { id } });
    res.json({ message: "Usuario eliminado" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al eliminar usuario" });
  }
};

export const assignCompanyToClient = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    if (me.role !== "ADMIN" && me.role !== "SOPORTE") {
      return res.status(403).json({ message: "Prohibido" });
    }

    const id = Number(req.params.id); // client id
    const { companyId } = req.body as { companyId: number | null };
    if (!id && id !== 0) return res.status(400).json({ message: "ID inválido" });

    const client = await prisma.user.findUnique({ where: { id } });
    if (!client) return res.status(404).json({ message: "Cliente no encontrado" });
    if (client.role !== "CLIENTE") return res.status(400).json({ message: "El usuario no es CLIENTE" });

    if (companyId !== null && companyId !== undefined) {
      const company = await prisma.user.findUnique({ where: { id: companyId } });
      if (!company) return res.status(404).json({ message: "Empresa no encontrada" });
      if (company.role !== "EMPRESA") return res.status(400).json({ message: "El destino no es EMPRESA" });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { assignedToId: companyId ?? null },
      select: { id: true, name: true, email: true, role: true, assignedToId: true },
    });
    res.json({ user: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al asignar empresa a cliente" });
  }
};

export const assignClientsToCompany = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me) return res.status(404).json({ message: "Usuario no encontrado" });
    if (me.role !== "ADMIN" && me.role !== "SOPORTE") {
      return res.status(403).json({ message: "Prohibido" });
    }

    const id = Number(req.params.id); // company id
    const { clientIds } = req.body as { clientIds: number[] };
    if (!id && id !== 0) return res.status(400).json({ message: "ID inválido" });
    if (!Array.isArray(clientIds)) return res.status(400).json({ message: "clientIds inválido" });

    const company = await prisma.user.findUnique({ where: { id } });
    if (!company) return res.status(404).json({ message: "Empresa no encontrada" });
    if (company.role !== "EMPRESA") return res.status(400).json({ message: "El usuario no es EMPRESA" });

    // Obtener actuales clientes asignados a esta empresa
    const currentClients = await prisma.user.findMany({
      where: { assignedToId: id },
      select: { id: true },
    });
    const currentIds = new Set(currentClients.map((c) => c.id));
    const targetIds = new Set(clientIds);

    // Validar que todos los target sean CLIENTE
    if (clientIds.length) {
      const targets = await prisma.user.findMany({ where: { id: { in: clientIds } } });
      for (const t of targets) {
        if (t.role !== "CLIENTE") {
          return res.status(400).json({ message: `El usuario ${t.id} no es CLIENTE` });
        }
      }
    }

    // Calcular a asignar y a quitar
    const toAssign = clientIds.filter((cid) => !currentIds.has(cid));
    const toUnassign = Array.from(currentIds).filter((cid) => !targetIds.has(cid));

    await prisma.$transaction([
      ...(toAssign.length
        ? [
            prisma.user.updateMany({ where: { id: { in: toAssign } }, data: { assignedToId: id } }),
          ]
        : []),
      ...(toUnassign.length
        ? [
            prisma.user.updateMany({ where: { id: { in: toUnassign } }, data: { assignedToId: null } }),
          ]
        : []),
    ]);

    const refreshed = await prisma.user.findMany({
      where: { assignedToId: id },
      select: { id: true, name: true },
      orderBy: { id: "asc" },
    });

    res.json({ clients: refreshed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al asignar clientes a empresa" });
  }
};

export const setUserActive = async (req: Request, res: Response) => {
  try {
    const authId = getAuthUser(req);
    if (!authId) return res.status(401).json({ message: "No autorizado" });
    const me = await prisma.user.findUnique({ where: { id: authId } });
    if (!me || me.role !== "ADMIN") return res.status(403).json({ message: "Prohibido" });
    const id = Number(req.params.id);
    const { active } = req.body as { active: boolean };
    const updated = await prisma.user.update({ where: { id }, data: { isActive: !!active }, select: { id: true, isActive: true } });
    res.json({ user: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al actualizar estado" });
  }
};
