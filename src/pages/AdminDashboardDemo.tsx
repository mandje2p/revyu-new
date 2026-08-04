import { Dashboard } from "../components/dashboard";

export const AdminDashboardDemo = () => {
  return (
    <Dashboard
      logo="/nina-logo.png"
      appName="NINA"
      userEmail="paul@revyu.co"
      userName="paul"
      onLogout={() => console.log("Logout")}
    />
  );
};
