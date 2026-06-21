import React from "react";
import { AuthLanding } from "./AuthLanding";

/**
 * Alias historique de l'écran d'authentification, pré-ouvert en mode inscription.
 *
 * @returns {JSX.Element} Carte d'auth unifiée, ouverte directement sur le formulaire de création de compte.
 * @throws {never} Ne lève pas d'erreur ; les échecs métier sont affichés dans l'interface.
 * @example
 * <AuthSignup />
 */
export const AuthSignup = (): JSX.Element => {
  return <AuthLanding initialMode="signup" />;
};
