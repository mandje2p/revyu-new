import { Dashboard } from "../components/dashboard";
import { useAuth } from "../hooks/useAuth";
import { useNavigate } from "react-router-dom";

export function SuperAdminProspection() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/auth/login");
  };

  return (
    <Dashboard
      logo="/revyulogo.png"
      appName="REVYU"
      userEmail={user?.email || "admin@revyu.co"}
      userName={user?.email?.split("@")[0] || "admin"}
      onLogout={handleLogout}
    />
  );
}
