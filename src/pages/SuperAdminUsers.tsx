import { SuperAdminWorkspace } from "./SuperAdminDashboard";

/**
 * Affiche la page dédiée au portefeuille utilisateurs SaaS du cockpit super-admin.
 *
 * @returns {JSX.Element} Vue listant les comptes clients, le billing et les accès directs.
 * @throws {Error} Si utilisée hors des providers requis.
 * @example
 * <SuperAdminUsers />
 */
export const SuperAdminUsers = (): JSX.Element => {
  return <SuperAdminWorkspace section="saas" />;
};
