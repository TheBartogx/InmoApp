import React, { createContext, useContext, useEffect, useState } from "react";
import api from "../lib/api";
interface User {
  id: number;
  email: string;
  name: string;
  role: "CLIENTE" | "EMPRESA" | "SOPORTE" | "ADMIN";
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, otp?: string) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: async () => {},
  logout: async () => {},
  loading: true,
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // verificar si hay sesión activa
    api.get("/auth/me").then(res => {
      setUser(res.data.user);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string, otp?: string) => {
    const res = await api.post("/auth/login", { email, password, otp });
    setUser(res.data.user);
  };

  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
