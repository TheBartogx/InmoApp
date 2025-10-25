import { User } from "@prisma/client";

// extendemos el tipo con los campos opcionales
type ExtendedUser = User & {
  assignedToId?: number | null;
  clients?: ExtendedUser[];
};

// define reglas de chat
export function canChat(sender: ExtendedUser, receiver: ExtendedUser | null): boolean {
  if (!receiver) return sender.role === "SOPORTE"; // invitados → solo soporte

  // Admin solo con soporte
  if (sender.role === "ADMIN") return receiver.role === "SOPORTE";
  if (receiver.role === "ADMIN") return sender.role === "SOPORTE";

  // Soporte puede hablar con todos
  if (sender.role === "SOPORTE" || receiver.role === "SOPORTE") return true;

  // Cliente <-> Empresa asignada
  if (
    (sender.role === "CLIENTE" && receiver.id === sender.assignedToId) ||
    (sender.role === "EMPRESA" && receiver.clients?.some((c) => c.id === sender.id))
  ) {
    return true;
  }

  return false;
}
