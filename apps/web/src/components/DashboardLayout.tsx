import { Link, useLocation } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import NotificationsBell from "./NotificationsBell";
import { useAuth } from "../hooks/useAuth";
import logo from "../assets/react.svg";

interface Props {
  children: React.ReactNode;
  title?: string;
}

function homePathForRole(role?: string) {
  switch (role) {
    case "CLIENTE":
      return "/dashboard/cliente";
    case "EMPRESA":
      return "/dashboard/empresa";
    case "SOPORTE":
      return "/dashboard/soporte";
    case "ADMIN":
      return "/dashboard/admin";
    default:
      return "/";
  }
}

export default function DashboardLayout({ children, title }: Props) {
  const { user } = useAuth();
  const location = useLocation();
  const homePath = homePathForRole(user?.role);

  const navItems = [
    { label: "Inicio", to: homePath },
    { label: "Catálogo Público", to: "/public" },
    { label: "Publicaciones", to: "/publications" },
    { label: "Perfil", to: "/profile" },
  ];

  const canManageUsers = user?.role === "ADMIN" || user?.role === "SOPORTE";
  if (canManageUsers) {
    navItems.push({ label: "Usuarios", to: "/users" });
  }
  if (user?.role === 'ADMIN' || user?.role === 'EMPRESA') {
    navItems.push({ label: "Webhooks", to: "/webhooks" });
    navItems.push({ label: "Leads", to: "/leads" });
    navItems.push({ label: "Analítica", to: "/analytics" });
    navItems.push({ label: "API Keys", to: "/apikeys" });
  }
  if (user?.role === 'ADMIN' || user?.role === 'SOPORTE') {
    navItems.push({ label: "Moderación", to: "/moderation" });
    navItems.push({ label: "Incidencias", to: "/incidents" });
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Top navbar */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-white/90 backdrop-blur border-b border-gray-200 z-40">
        <div className="h-full max-w-7xl mx-auto px-4 flex items-center justify-between">
          <Link to={homePath} className="flex items-center gap-3">
            <img src={logo} alt="InmoAPI" className="h-8 w-8" />
            <span className="text-xl font-semibold">InmoAPI</span>
          </Link>
          <div className="flex items-center gap-3">
            <NotificationsBell />
            <Link
              to="/profile"
              className="p-2 rounded-full hover:bg-gray-100 transition"
              title="Perfil"
            >
              {/* Simple user/person icon */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-6 h-6 text-gray-700"
              >
                <path d="M12 12c2.761 0 5-2.686 5-6s-2.239-6-5-6-5 2.686-5 6 2.239 6 5 6zm0 2c-4.418 0-8 3.134-8 7v1h16v-1c0-3.866-3.582-7-8-7z" />
              </svg>
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Sidebar */}
      <aside className="fixed top-16 left-0 bottom-0 w-60 bg-white border-r border-gray-200 z-30">
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`block px-3 py-2 rounded-md text-sm font-medium transition ${
                  active
                    ? "bg-blue-600 text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main content */}
      <main className="pt-16 pl-60">
        <div className="p-6">
          {title ? (
            <h1 className="text-2xl font-semibold mb-4">{title}</h1>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
