import DashboardLayout from "../components/DashboardLayout";
import { useAuth } from "../hooks/useAuth";
import { useEffect, useState } from "react";
import api from "../lib/api";

export default function Profile() {
  const { user } = useAuth();
  const [mfa, setMfa] = useState<{ secret?: string; otpauthUrl?: string } | null>(null);
  const [code, setCode] = useState("");
  const [sessions, setSessions] = useState<any[]>([]);

  const loadSessions = async () => {
    try {
      const res = await api.get("/auth/sessions");
      setSessions(res.data.sessions || []);
    } catch {}
  };

  useEffect(() => { loadSessions(); }, []);

  return (
    <DashboardLayout title="Mi Perfil">
      {user ? (
        <div className="bg-white rounded-xl shadow p-6 max-w-xl">
          <div className="space-y-3">
            <div>
              <div className="text-sm text-gray-500">Nombre</div>
              <div className="font-medium">{user.name}</div>
            </div>
            <div>
              <div className="text-sm text-gray-500">Email</div>
              <div className="font-medium">{user.email}</div>
            </div>
            <div>
              <div className="text-sm text-gray-500">Rol</div>
              <div className="inline-block px-2 py-1 rounded bg-gray-100 text-gray-700 text-sm">
                {user.role}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-gray-600">No hay datos de usuario.</div>
      )}

      {/* MFA */}
      <div className="bg-white rounded-xl shadow p-6 max-w-xl mt-6">
        <h2 className="text-lg font-semibold mb-3">Seguridad (2FA)</h2>
        {!mfa && (
          <div className="flex gap-2">
            <button
              className="px-3 py-2 rounded bg-blue-600 text-white"
              onClick={async ()=>{
                const res = await api.post("/auth/mfa/init");
                setMfa(res.data);
              }}
            >
              Iniciar configuración 2FA
            </button>
            <button
              className="px-3 py-2 rounded bg-red-500 text-white"
              onClick={async ()=>{
                const c = prompt("Código OTP actual para deshabilitar 2FA") || "";
                if (!c) return;
                await api.post("/auth/mfa/disable", { code: c });
                alert("2FA deshabilitado");
              }}
            >
              Deshabilitar 2FA
            </button>
          </div>
        )}
        {mfa && (
          <div className="mt-3 space-y-2">
            <div className="text-sm text-gray-600">Agregá esta cuenta en tu app de autenticación (Google Authenticator, Authy, etc.)</div>
            <div className="break-all text-xs bg-gray-50 p-2 rounded">{mfa.otpauthUrl}</div>
            <div className="flex gap-2 items-center">
              <input className="border rounded px-3 py-2" placeholder="Código OTP" value={code} onChange={(e)=>setCode(e.target.value)} />
              <button className="px-3 py-2 rounded bg-blue-600 text-white" onClick={async ()=>{
                await api.post("/auth/mfa/confirm", { code });
                alert("2FA habilitado");
                setMfa(null);
                setCode("");
              }}>Confirmar</button>
              <button className="px-3 py-2 rounded bg-gray-200" onClick={()=>{ setMfa(null); setCode(""); }}>Cancelar</button>
            </div>
          </div>
        )}
      </div>

      {/* Sesiones */}
      <div className="bg-white rounded-xl shadow p-6 max-w-3xl mt-6">
        <h2 className="text-lg font-semibold mb-3">Sesiones activas</h2>
        <table className="min-w-full">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left text-xs font-semibold text-gray-500 px-3 py-2">JTI</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-3 py-2">Agente</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-3 py-2">IP</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-3 py-2">Creada</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-3 py-2">Revocada</th>
              <th className="text-right text-xs font-semibold text-gray-500 px-3 py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s)=> (
              <tr key={s.jti} className="border-b">
                <td className="px-3 py-2 text-xs">{s.jti}</td>
                <td className="px-3 py-2 text-xs">{s.userAgent || '-'}</td>
                <td className="px-3 py-2 text-xs">{s.ip || '-'}</td>
                <td className="px-3 py-2 text-xs">{new Date(s.createdAt).toLocaleString()}</td>
                <td className="px-3 py-2 text-xs">{s.revoked ? 'Sí' : 'No'}</td>
                <td className="px-3 py-2 text-right">
                  {!s.revoked && (
                    <button className="px-3 py-1 rounded bg-red-500 text-white" onClick={async ()=>{ await api.post(`/auth/sessions/revoke/${s.jti}`); await loadSessions(); }}>Revocar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-right mt-3">
          <button className="px-3 py-2 rounded bg-red-600 text-white" onClick={async ()=>{ await api.post('/auth/sessions/revoke_all'); await loadSessions(); }}>Revocar todas</button>
        </div>
      </div>
    </DashboardLayout>
  );
}
