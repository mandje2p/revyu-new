import { Navigate } from "react-router-dom";
import { SUPER_ADMIN_USERS_PATH } from "../lib/routes";

/** L'ancienne page de prospection (données de démonstration) renvoie vers la liste des clients. */
export function SuperAdminProspection(): JSX.Element {
  return <Navigate to={SUPER_ADMIN_USERS_PATH} replace />;
}
