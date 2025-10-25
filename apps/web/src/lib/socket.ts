import { io } from "socket.io-client";

// ✅ Muy importante: habilitar envío de cookies
export const socket = io("http://localhost:4000", {
  withCredentials: true,
  transports: ["websocket"], // evita polling y problemas de headers
  autoConnect: false,
});
