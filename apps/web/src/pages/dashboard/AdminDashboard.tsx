import DashboardLayout from "../../components/DashboardLayout";
import UsersList from "../users/UsersList";

export default function AdminDashboard() {
  return (
    <DashboardLayout title="Inicio">
      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Administración del Sistema</h2>
        <p className="text-gray-600 mb-4">Usuarios de soporte activos:</p>
        <UsersList />
      </div>
    </DashboardLayout>
  );
}

