import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../components/DashboardLayout";
import api from "../../lib/api";
import { useAuth } from "../../hooks/useAuth";

type Role = "CLIENTE" | "EMPRESA" | "SOPORTE" | "ADMIN";

interface MiniUser { id: number; name: string }
interface U {
  id: number;
  name: string;
  email: string;
  role: Role;
  assignedTo?: MiniUser | null;
  clients?: MiniUser[];
}

export default function UserManager() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");
  const [orderByRole, setOrderByRole] = useState(true);

  // Create form state (admin only)
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPassword, setCPassword] = useState("");
  const [cRole, setCRole] = useState<Role>("CLIENTE");

  // Edit form state
  const [editId, setEditId] = useState<number | null>(null);
  const [eName, setEName] = useState("");
  const [eEmail, setEEmail] = useState("");
  const [ePassword, setEPassword] = useState("");
  const [eRole, setERole] = useState<Role>("CLIENTE");

  const isAdmin = me?.role === "ADMIN";
  const isSupport = me?.role === "SOPORTE";
  const canCreate = isAdmin;
  const canDelete = isAdmin;
  const editableRoles: Role[] = useMemo(() => {
    if (isAdmin) return ["CLIENTE", "EMPRESA", "SOPORTE", "ADMIN"];
    if (isSupport) return ["CLIENTE", "SOPORTE"];
    return [];
  }, [isAdmin, isSupport]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/users");
      setUsers(res.data.users);
    } catch (e: any) {
      setError(e.response?.data?.message || "Error al cargar usuarios");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const companies = useMemo(() => users.filter((u) => u.role === "EMPRESA"), [users]);
  const clients = useMemo(() => users.filter((u) => u.role === "CLIENTE"), [users]);

  const roleOrder: Record<Role, number> = { CLIENTE: 1, EMPRESA: 2, SOPORTE: 3, ADMIN: 4 };
  const filtered = useMemo(() => {
    let list = users;
    if (roleFilter !== "ALL") list = list.filter((u) => u.role === roleFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    if (orderByRole) {
      list = [...list].sort((a, b) => {
        const d = roleOrder[a.role] - roleOrder[b.role];
        if (d !== 0) return d;
        return a.id - b.id;
      });
    }
    return list;
  }, [users, roleFilter, search, orderByRole]);

  const startEdit = (u: U) => {
    setEditId(u.id);
    setEName(u.name);
    setEEmail(u.email);
    setERole(u.role);
    setEPassword("");
  };

  const cancelEdit = () => {
    setEditId(null);
    setEName("");
    setEEmail("");
    setERole("CLIENTE");
    setEPassword("");
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/users", {
        name: cName,
        email: cEmail,
        password: cPassword,
        role: cRole,
      });
      setCName("");
      setCEmail("");
      setCPassword("");
      setCRole("CLIENTE");
      await load();
    } catch (err: any) {
      alert(err.response?.data?.message || "Error al crear usuario");
    }
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editId) return;
    try {
      const payload: any = { name: eName, email: eEmail, role: eRole };
      if (ePassword) payload.password = ePassword;
      await api.put(`/users/${editId}`, payload);
      cancelEdit();
      await load();
    } catch (err: any) {
      alert(err.response?.data?.message || "Error al actualizar usuario");
    }
  };

  const remove = async (id: number) => {
    if (!confirm("¿Eliminar usuario?")) return;
    try {
      await api.delete(`/users/${id}`);
      await load();
    } catch (err: any) {
      alert(err.response?.data?.message || "Error al eliminar usuario");
    }
  };

  return (
    <DashboardLayout title="Usuarios">
      <div className="bg-white rounded-xl shadow p-4 mb-4 grid gap-3 md:grid-cols-4 items-center">
        <input
          className="border rounded px-3 py-2 md:col-span-2"
          placeholder="Buscar por nombre o email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="border rounded px-3 py-2"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as any)}
        >
          <option value="ALL">Todos los roles</option>
          <option value="CLIENTE">Clientes</option>
          <option value="EMPRESA">Empresas</option>
          <option value="SOPORTE">Soporte</option>
          <option value="ADMIN">Admin</option>
        </select>
        <label className="flex items-center gap-2 justify-end">
          <input type="checkbox" checked={orderByRole} onChange={(e)=>setOrderByRole(e.target.checked)} />
          <span className="text-sm text-gray-700">Ordenar por categoría</span>
        </label>
      </div>
      {loading && <div>Cargando...</div>}
      {error && <div className="text-red-600 mb-4">{error}</div>}

      {canCreate && (
        <form onSubmit={submitCreate} className="bg-white rounded-xl shadow p-4 mb-6 grid gap-3 md:grid-cols-4">
          <input
            className="border rounded px-3 py-2"
            placeholder="Nombre"
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            required
          />
          <input
            className="border rounded px-3 py-2"
            type="email"
            placeholder="Email"
            value={cEmail}
            onChange={(e) => setCEmail(e.target.value)}
            required
          />
          <input
            className="border rounded px-3 py-2"
            type="password"
            placeholder="Contraseña"
            value={cPassword}
            onChange={(e) => setCPassword(e.target.value)}
            required
          />
          <select
            className="border rounded px-3 py-2"
            value={cRole}
            onChange={(e) => setCRole(e.target.value as Role)}
          >
            <option>CLIENTE</option>
            <option>EMPRESA</option>
            <option>SOPORTE</option>
            <option>ADMIN</option>
          </select>
          <div className="md:col-span-4 text-right">
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded">Crear Usuario</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">ID</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Nombre</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Email</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Rol</th>
              <th className="text-left text-xs font-semibold text-gray-500 px-4 py-2">Asignación</th>
              <th className="text-right text-xs font-semibold text-gray-500 px-4 py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-b">
                <td className="px-4 py-2 text-sm text-gray-600">{u.id}</td>
                <td className="px-4 py-2">
                  {editId === u.id ? (
                    <input className="border rounded px-2 py-1 w-full" value={eName} onChange={(e)=>setEName(e.target.value)} />
                  ) : (
                    <span className="text-sm font-medium">{u.name}</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  {editId === u.id ? (
                    <input className="border rounded px-2 py-1 w-full" type="email" value={eEmail} onChange={(e)=>setEEmail(e.target.value)} />
                  ) : (
                    <span className="text-sm text-gray-700">{u.email}</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  {editId === u.id ? (
                    <select className="border rounded px-2 py-1" value={eRole} onChange={(e)=>setERole(e.target.value as Role)}>
                      {editableRoles.map((r)=> (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs inline-block px-2 py-1 rounded bg-gray-100 text-gray-700">{u.role}</span>
                  )}
                </td>
                <td className="px-4 py-2 text-sm text-gray-700">
                  {u.role === "CLIENTE" ? (
                    (isAdmin || isSupport) ? (
                      <select
                        className="border rounded px-2 py-1"
                        value={u.assignedTo?.id ?? ""}
                        onChange={async (e)=>{
                          const val = e.target.value;
                          try {
                            await api.put(`/users/${u.id}/assign/company`, { companyId: val ? Number(val) : null });
                            await load();
                          } catch (err: any) {
                            alert(err.response?.data?.message || "Error al asignar empresa");
                          }
                        }}
                      >
                        <option value="">Sin empresa</option>
                        {companies.map((c)=> (
                          <option key={c.id} value={c.id}>{c.name} (#{c.id})</option>
                        ))}
                      </select>
                    ) : (
                      u.assignedTo ? (
                        <span>Empresa: {u.assignedTo.name} (#{u.assignedTo.id})</span>
                      ) : (
                        <span className="text-gray-400">Sin empresa</span>
                      )
                    )
                  ) : u.role === "EMPRESA" ? (
                    u.clients && u.clients.length > 0 ? (
                      <span>
                        Clientes ({u.clients.length}): {u.clients.slice(0,3).map(c=>c.name).join(", ")}
                        {u.clients.length > 3 ? "…" : ""}
                      </span>
                    ) : (
                      <span className="text-gray-400">Sin clientes</span>
                    )
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="px-4 py-2 text-right space-x-2">
                  {editId === u.id ? (
                    <>
                      <input
                        className="border rounded px-2 py-1 mr-2"
                        type="password"
                        placeholder="Nueva contraseña (opcional)"
                        value={ePassword}
                        onChange={(e)=>setEPassword(e.target.value)}
                      />
                      <button className="bg-blue-600 text-white px-3 py-1 rounded" onClick={submitEdit as any}>Guardar</button>
                      <button className="bg-gray-200 px-3 py-1 rounded" onClick={cancelEdit}>Cancelar</button>
                    </>
                  ) : (
                    <>
                      {(isAdmin || isSupport) && (
                        <button className="bg-blue-600 text-white px-3 py-1 rounded" onClick={() => startEdit(u)}>Editar</button>
                      )}
                      {canDelete && (
                        <button className="bg-red-500 text-white px-3 py-1 rounded" onClick={() => remove(u.id)}>Eliminar</button>
                      )}
                      {(isAdmin || isSupport) && u.role === "EMPRESA" && (
                        <AssignClientsInline
                          company={u}
                          allClients={clients}
                          onSave={async (ids) => {
                            try {
                              await api.put(`/users/${u.id}/assign/clients`, { clientIds: ids });
                              await load();
                            } catch (err: any) {
                              alert(err.response?.data?.message || "Error al asignar clientes");
                            }
                          }}
                        />
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

function AssignClientsInline({ company, allClients, onSave }: { company: U; allClients: U[]; onSave: (ids: number[]) => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const currentIds = new Set((company.clients || []).map((c) => c.id));
  const [selected, setSelected] = useState<Set<number>>(new Set(currentIds));

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  return (
    <div className="inline-block relative">
      <button className="bg-gray-200 px-3 py-1 rounded" onClick={() => setOpen((v) => !v)}>
        {open ? "Cerrar asignación" : "Asignar clientes"}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white border rounded shadow p-3 z-10 text-left">
          <div className="max-h-64 overflow-auto space-y-1">
            {allClients.length === 0 && (
              <div className="text-sm text-gray-500">No hay clientes disponibles</div>
            )}
            {allClients.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selected.has(c.id)}
                  onChange={() => toggle(c.id)}
                />
                <span>{c.name} (#{c.id})</span>
              </label>
            ))}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button className="px-3 py-1 rounded bg-gray-200" onClick={() => setOpen(false)}>Cancelar</button>
            <button
              className="px-3 py-1 rounded bg-blue-600 text-white"
              onClick={async () => {
                await onSave(Array.from(selected));
                setOpen(false);
              }}
            >
              Guardar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
