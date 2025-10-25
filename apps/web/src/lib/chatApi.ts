import api from "./api";

export async function upsertRoomSmart(payload: {
  topic?: string;
  guestName?: string;
  guestEmail?: string;
  target?: { role?: "SOPORTE"; userId?: number };
}) {
  const res = await api.post("/chat/room-smart", payload);
  return res.data;
}

export async function fetchMessages(roomId: string, limit = 100) {
  const res = await api.get(`/chat/room/${roomId}/messages`, { params: { limit } });
  return res.data.messages as Array<any>;
}
