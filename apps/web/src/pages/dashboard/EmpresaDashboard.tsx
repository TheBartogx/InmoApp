import DashboardLayout from "../../components/DashboardLayout";
import UsersList from "../users/UsersList";

export default function EmpresaDashboard() {
  return (
    <DashboardLayout title="Inicio">
      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Panel de Empresa</h2>
        <UsersList />
      </div>
    </DashboardLayout>
  );
}

