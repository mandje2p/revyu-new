import { SuperAdminWorkspace } from "./SuperAdminDashboard";

/**
 * Affiche la page dédiée à la prospection et aux imports CSV du cockpit super-admin.
 *
 * @returns {JSX.Element} Vue CRM séparée pour les prospects et les rapprochements.
 * @throws {Error} Si utilisée hors des providers requis.
 * @example
 * <SuperAdminProspection />
 */
export const SuperAdminProspection = (): JSX.Element => {
  return <SuperAdminWorkspace section="prospects" />;
};
