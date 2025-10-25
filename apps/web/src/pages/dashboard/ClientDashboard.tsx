import DashboardLayout from "../../components/DashboardLayout";

export default function ClientDashboard() {
  return (
    <DashboardLayout title="Inicio">
      <div className="bg-white shadow rounded-xl p-6">
        <h2 className="text-xl font-semibold text-blue-600 mb-3">
          Bienvenido al portal inmobiliario
        </h2>
        <p className="text-gray-600 mb-6">
          Desde aquí podés comunicarte con tu agente o soporte técnico, consultar
          tus propiedades o tus pagos pendientes.
        </p>
        <button className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow hover:bg-blue-700 transition">
          Ver mis propiedades
        </button>
      </div>
    </DashboardLayout>
  );
}

