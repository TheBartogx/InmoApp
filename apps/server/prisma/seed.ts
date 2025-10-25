import dotenv from "dotenv";
dotenv.config();

import { prisma } from "../src/db";
import { hashPassword } from "../src/utils/passwords";

async function main() {
  console.log("🌱 Creando usuarios...");

  // contraseñas
  const adminPass = await hashPassword("admin123");
  const soportePass = await hashPassword("soporte123");
  const empresaPass = await hashPassword("empresa123");
  const clientePass = await hashPassword("cliente123");

  // 1️⃣ Admin
  const admin = await prisma.user.upsert({
    where: { email: "admin@inmo.com" },
    update: {},
    create: {
      email: "admin@inmo.com",
      password: adminPass,
      name: "Administrador",
      role: "ADMIN",
    },
  });

  // 2️⃣ Soporte
  const soporte = await prisma.user.upsert({
    where: { email: "soporte@inmo.com" },
    update: {},
    create: {
      email: "soporte@inmo.com",
      password: soportePass,
      name: "Soporte General",
      role: "SOPORTE",
    },
  });

  // 3️⃣ Empresa
  const empresa = await prisma.user.upsert({
    where: { email: "empresa@inmo.com" },
    update: {},
    create: {
      email: "empresa@inmo.com",
      password: empresaPass,
      name: "Inmobiliaria Alfa",
      role: "EMPRESA",
    },
  });

  // 4️⃣ Cliente asignado a empresa recién creada
  await prisma.user.upsert({
    where: { email: "cliente@inmo.com" },
    update: {},
    create: {
      email: "cliente@inmo.com",
      password: clientePass,
      name: "Juan Cliente",
      role: "CLIENTE",
      assignedToId: empresa.id, // ✅ ahora el ID existe
    },
  });

  console.log("✅ Usuarios creados con contraseñas hasheadas:");
  console.log({
    admin: admin.email,
    soporte: soporte.email,
    empresa: empresa.email,
    cliente: "cliente@inmo.com",
  });
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("❌ Error al crear usuarios:", e);
    process.exit(1);
  });
