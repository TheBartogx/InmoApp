import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dayjs from "dayjs";
import { socket } from "../lib/socket";
import { fetchMessages, upsertRoomSmart } from "../lib/chatApi";
import api from "../lib/api";
import { useAuth } from "../hooks/useAuth";

type Role = "CLIENTE" | "EMPRESA" | "SOPORTE" | "ADMIN";

interface OnlineUser {
  id: number;
  name: string;
  role: Role;
  online?: boolean;
}

export default function ChatWidget() {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<OnlineUser | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [visibleUsers, setVisibleUsers] = useState<OnlineUser[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // 🔌 Mantener socket conectado
  useEffect(() => {
    if (!socket.connected) socket.connect();
    const handleDisconnect = () => setTimeout(() => socket.connect(), 1000);
    socket.on("disconnect", handleDisconnect);
    return () => {
      socket.off("disconnect", handleDisconnect);
    };
  }, []);

  // 👥 Presencia en tiempo real (actualiza online instantáneo)
useEffect(() => {
  const handlePresence = (users: OnlineUser[]) => {
    setVisibleUsers((prev) => {
      const map = new Map(prev.map((u) => [u.id, u]));
      users.forEach((u) => {
        map.set(u.id, { ...map.get(u.id), ...u });
      });
      return Array.from(map.values());
    });
  };

  socket.on("presence:update", handlePresence);

  // 👇 importante: no devolver el socket
  return () => {
    socket.off("presence:update", handlePresence);
  };
}, []);

  // 📜 Cargar contactos visibles
  useEffect(() => {
    if (!user) return;
    api.get("/users/visible").then((res) => {
      let filtered = res.data.visibleUsers || [];
      switch (user.role) {
        case "CLIENTE":
          filtered = filtered.filter((u: any) => ["EMPRESA", "SOPORTE"].includes(u.role));
          break;
        case "EMPRESA":
          filtered = filtered.filter((u: any) => ["CLIENTE", "SOPORTE"].includes(u.role));
          break;
        case "SOPORTE":
          filtered = filtered.filter((u: any) => u.role !== "SOPORTE");
          break;
        case "ADMIN":
          filtered = filtered.filter((u: any) => u.role === "SOPORTE");
          break;
      }

      // Asegurar soporte visible para empresa y cliente
      if ((user.role === "CLIENTE" || user.role === "EMPRESA") &&
          !filtered.some((u: any) => u.role === "SOPORTE")) {
        filtered.push({
          id: 0,
          name: "Soporte General",
          role: "SOPORTE",
          online: false,
        });
      }

      setVisibleUsers(filtered);
    });
  }, [user]);

  // 🧠 Abrir chat con contacto
const openChat = async (target: OnlineUser) => {
  setSelectedUser(target);
  const data = await upsertRoomSmart({
    target: {
      userId: target.id === 0 ? undefined : target.id,
      role: target.role === "SOPORTE" ? "SOPORTE" : undefined, // ✅
    },
  });
  setRoomId(data.room.id);
  const initial = await fetchMessages(data.room.id);
  setMessages(initial);
  socket.emit("chat:join", { roomId: data.room.id });
};

  // 💬 Mensajes en tiempo real
useEffect(() => {
  const handleMessage = (msg: any) => {
    if (msg.roomId === roomId) setMessages((prev) => [...prev, msg]);
  };

  socket.on("chat:message", handleMessage);

  // ✅ sin devolver socket
  return () => {
    socket.off("chat:message", handleMessage);
  };
}, [roomId]);


  const send = () => {
    if (!roomId || !input.trim()) return;
    socket.emit("chat:message", { roomId, content: input.trim() });
    setInput("");
  };

  // === UI ===
  if (!user) return null; // 🚫 No mostrar nada si no está logueado

  const widget = (
    <div className="fixed bottom-6 right-6 z-99999">
      {/* Botón flotante */}
      {!contactsOpen && (
        <button
          onClick={() => setContactsOpen(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-3 rounded-full shadow-lg hover:bg-blue-700 transition"
        >
          💬 <span className="font-semibold text-sm">Contactos</span>
        </button>
      )}

      {/* Panel lateral */}
      {contactsOpen && (
        <div className="flex fixed bottom-6 right-6 h-[480px] rounded-xl shadow-2xl overflow-hidden border border-gray-200 bg-white animate-fade-in">
          {/* 💬 Chat */}
          {selectedUser && (
            <div className="w-[350px] flex flex-col bg-gray-50 animate-slide-in-left">
              {/* Header */}
              <div className="flex justify-between items-center px-3 py-2 bg-blue-600 text-white">
                <div>
                  <h3 className="font-semibold text-sm">{selectedUser.name}</h3>
                  <p className="text-xs opacity-80">
                    {selectedUser.online ? "🟢 En línea" : "⚪ Desconectado"}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedUser(null)}
                  className="bg-white/20 hover:bg-white/30 px-2 py-1 rounded text-xs"
                >
                  →
                </button>
              </div>

              {/* Mensajes */}
              <div className="flex-1 p-3 overflow-y-auto space-y-3">
                {messages.map((m, i) => {
                  const isMine = user && m.userId === user.id;
                  return (
                    <div
                      key={m.id || i}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`text-[11px] mb-0.5 ${
                          isMine ? "text-blue-600" : "text-green-700"
                        }`}
                      >
                        {isMine ? "Vos" : m.senderName || "Otro"}
                      </div>
                      <div
                        className={
                          isMine
                            ? "bg-blue-600 text-white px-3 py-2 rounded-2xl shadow-sm max-w-[80%]"
                            : "bg-green-500 text-white px-3 py-2 rounded-2xl shadow-sm max-w-[80%]"
                        }
                      >
                        <p className="text-sm wrap-break-words">{m.content}</p>
                      </div>
                      <div
                        className={`text-[10px] mt-1 ${
                          isMine ? "text-blue-400 text-right" : "text-green-700"
                        }`}
                      >
                        {dayjs(m.createdAt).format("HH:mm")}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Input */}
              <div className="p-3 border-t flex gap-2 bg-white">
                <input
                  className="flex-1 border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Escribí tu mensaje..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                />
                <button onClick={send} className="bg-blue-600 text-white px-3 py-2 rounded-xl">
                  Enviar
                </button>
              </div>
            </div>
          )}

          {/* 📇 Contactos */}
          {!selectedUser && (
            <div className="w-64 border-l bg-white flex flex-col animate-slide-in-left">
              <div className="flex justify-between items-center p-3 bg-blue-600 text-white">
                <span className="font-semibold">Contactos</span>
                <button
                  onClick={() => {
                    setContactsOpen(false);
                    setSelectedUser(null);
                  }}
                  className="bg-white/20 hover:bg-white/30 px-2 py-1 rounded text-xs"
                >
                  ✖
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {visibleUsers.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => openChat(u)}
                    className={`flex items-center justify-between p-3 cursor-pointer hover:bg-gray-100 transition`}
                  >
                    <div>
                      <div className="font-medium text-gray-800">{u.name}</div>
                      <div className="text-xs text-gray-500">{u.role}</div>
                    </div>
                    <div
                      className={`w-3 h-3 rounded-full transition-all duration-200 ${
                        u.online ? "bg-green-500 shadow-green-400 shadow-sm" : "bg-gray-400"
                      }`}
                    ></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return mounted ? createPortal(widget, document.body) : null;
}
