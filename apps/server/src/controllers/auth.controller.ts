import { Request, Response } from "express";
import { prisma } from "../db";
import { hashPassword, comparePassword } from "../utils/passwords";
import { generateToken, verifyToken } from "../utils/jwt";
import { v4 as uuidv4 } from "uuid";
import speakeasy from "speakeasy";

export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, name, role } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ message: "El usuario ya existe" });

    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, password: hashed, name, role: role || "CLIENTE" },
    });

    const jti = uuidv4();
    await prisma.session.create({ data: { jti, userId: user.id, userAgent: req.headers["user-agent"] as string | undefined, ip: req.ip } });
    const token = generateToken(user.id, jti);
    res.cookie("token", token, { httpOnly: true });
    res.json({ message: "Usuario registrado", user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password, otp } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ message: "Usuario no encontrado" });
    if (!user.isActive) return res.status(403).json({ message: "Cuenta bloqueada" });

    const valid = await comparePassword(password, user.password);
    if (!valid) return res.status(400).json({ message: "Contraseña incorrecta" });

    const profile = await prisma.companyProfile.findUnique({ where: { userId: user.id } });
    if (user.role === "EMPRESA" && profile?.allowedEmailDomain) {
      const domain = (email.split("@")[1] || "").toLowerCase();
      if (domain !== profile.allowedEmailDomain.toLowerCase()) {
        return res.status(401).json({ message: "Acceso restringido al dominio corporativo" });
      }
    }

    if (user.mfaEnabled) {
      if (!otp) return res.status(401).json({ code: "MFA_REQUIRED", message: "Se requiere código OTP" });
      const ok = speakeasy.totp.verify({ secret: user.mfaSecret || "", encoding: "base32", token: otp, window: 1 });
      if (!ok) return res.status(401).json({ message: "Código OTP inválido" });
    }

    const jti = uuidv4();
    await prisma.session.create({ data: { jti, userId: user.id, userAgent: req.headers["user-agent"] as string | undefined, ip: req.ip } });
    const token = generateToken(user.id, jti);
    res.cookie("token", token, { httpOnly: true });
    res.json({ message: "Login exitoso", user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.token;
    if (token) {
      const decoded = verifyToken(token);
      if (decoded.jti) await prisma.session.update({ where: { jti: decoded.jti }, data: { revoked: true } });
    }
  } catch {}
  res.clearCookie("token");
  res.json({ message: "Logout exitoso" });
};

export const me = async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: "No autorizado" });
    const decoded = verifyToken(token);
    if (decoded.jti) {
      const sess = await prisma.session.findUnique({ where: { jti: decoded.jti } });
      if (!sess || sess.revoked) return res.status(401).json({ message: "Sesión inválida" });
    }
    const user = await prisma.user.findUnique({ where: { id: decoded.id }, select: { id: true, email: true, name: true, role: true } });
    if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
    res.json({ user });
  } catch {
    res.status(401).json({ message: "Token inválido" });
  }
};

export const mfaInit = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
  const secret = speakeasy.generateSecret({ name: `InmoAPI (${user.email})` });
  await prisma.user.update({ where: { id: user.id }, data: { mfaTempSecret: secret.base32 } });
  res.json({ secret: secret.base32, otpauthUrl: secret.otpauth_url });
};

export const mfaConfirm = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
  const { code } = req.body as { code: string };
  if (!user.mfaTempSecret) return res.status(400).json({ message: "No hay secreto temporal" });
  const ok = speakeasy.totp.verify({ secret: user.mfaTempSecret, encoding: "base32", token: code, window: 1 });
  if (!ok) return res.status(400).json({ message: "Código inválido" });
  await prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: true, mfaSecret: user.mfaTempSecret, mfaTempSecret: null } });
  res.json({ message: "MFA habilitado" });
};

export const mfaDisable = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) return res.status(404).json({ message: "Usuario no encontrado" });
  const { code } = req.body as { code: string };
  if (user.mfaEnabled) {
    const ok = speakeasy.totp.verify({ secret: user.mfaSecret || "", encoding: "base32", token: code, window: 1 });
    if (!ok) return res.status(400).json({ message: "Código inválido" });
  }
  await prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecret: null, mfaTempSecret: null } });
  res.json({ message: "MFA deshabilitado" });
};

export const listSessions = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  const sessions = await prisma.session.findMany({ where: { userId: decoded.id }, orderBy: { createdAt: "desc" } });
  res.json({ sessions });
};

export const revokeSession = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  const { jti } = req.params as any;
  const sess = await prisma.session.findUnique({ where: { jti } });
  if (!sess || sess.userId !== decoded.id) return res.status(404).json({ message: "Sesión no encontrada" });
  await prisma.session.update({ where: { jti }, data: { revoked: true } });
  res.json({ message: "Sesión revocada" });
};

export const revokeAllSessions = async (req: Request, res: Response) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: "No autorizado" });
  const decoded = verifyToken(token);
  await prisma.session.updateMany({ where: { userId: decoded.id }, data: { revoked: true } });
  res.json({ message: "Sesiones revocadas" });
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.json({ message: "Si el email existe, enviaremos instrucciones" });
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 15); // 15m
  await prisma.passwordResetToken.create({ data: { token, userId: user.id, expiresAt } });
  // TODO: enviar email. Por ahora, devolver token para ambiente de desarrollo
  res.json({ message: "Token de reseteo generado", token });
};

export const confirmPasswordReset = async (req: Request, res: Response) => {
  const { token, password } = req.body as { token: string; password: string };
  const rec = await prisma.passwordResetToken.findUnique({ where: { token } });
  if (!rec || rec.used || rec.expiresAt < new Date()) {
    return res.status(400).json({ message: "Token inválido o expirado" });
  }
  const hashed = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: rec.userId }, data: { password: hashed } }),
    prisma.passwordResetToken.update({ where: { token }, data: { used: true } }),
  ]);
  res.json({ message: "Contraseña actualizada" });
};
