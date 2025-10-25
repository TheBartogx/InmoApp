import { useEffect, useState } from "react";
import api from "../../lib/api";

export default function UsersList() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    api.get("/users/visible").then((res) => setUsers(res.data.visibleUsers));
  }, []);

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Usuarios disponibles</h2>
      <ul className="space-y-2">
        {users.map((u: any) => (
          <li
            key={u.id}
            className="p-3 bg-gray-100 rounded-lg hover:bg-gray-200 cursor-pointer flex justify-between"
          >
            <span>{u.name}</span>
            <span className="text-sm text-gray-600">{u.role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
