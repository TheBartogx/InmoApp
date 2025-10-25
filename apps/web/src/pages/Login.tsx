import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const navigate = useNavigate();
  const { login, user } = useAuth();

  useEffect(() => {
    if (user) {
      if (user.role === "CLIENTE") navigate("/dashboard/cliente");
      else if (user.role === "EMPRESA") navigate("/dashboard/empresa");
      else if (user.role === "SOPORTE") navigate("/dashboard/soporte");
      else if (user.role === "ADMIN") navigate("/dashboard/admin");
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password, otp);
    } catch (err: any) {
      const msg = err.response?.data?.message;
      if (err.response?.data?.code === "MFA_REQUIRED") {
        alert("Tu cuenta requiere código OTP. Ingrésalo y vuelve a intentar.");
      } else {
        alert(msg || "Error al iniciar sesión");
      }
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-lg w-96">
        <h1 className="text-2xl font-bold text-center mb-6">Iniciar Sesión</h1>

        <input
          type="email"
          placeholder="Correo electrónico"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border rounded w-full p-2 mb-3"
          required
        />

        <input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="border rounded w-full p-2 mb-4"
          required
        />

        <input
          type="text"
          inputMode="numeric"
          placeholder="Código OTP (si tu cuenta lo requiere)"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
          className="border rounded w-full p-2 mb-4"
        />

        <button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold p-2 rounded">
          Entrar
        </button>

        <p className="text-sm text-center mt-4">
          ¿No tenés cuenta?{" "}
          <Link to="/register" className="text-blue-600 hover:underline">
            Registrate
          </Link>
        </p>
      </form>
    </div>
  );
}

