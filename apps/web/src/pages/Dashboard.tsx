import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useEffect, useState } from "react";

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);

  const logout = async () => {
    await api.post("/auth/logout");
    navigate("/login");
  };

  useEffect(() => {
    // ejemplo: obtener usuario del token (cuando lo agreguemos al backend)
    setUser({ name: "Usuario Demo", email: "demo@demo.com" });
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="bg-white p-6 rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold mb-4">Bienvenido, {user?.name}</h1>
        <p className="text-gray-700 mb-4">Este es el panel principal de la inmobiliaria.</p>
        <button
          onClick={logout}
          className="bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
