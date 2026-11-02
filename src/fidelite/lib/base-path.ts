// Nina Fidélité est servie par l'app Nina sous /fidelite (page fidelite.html, même domaine).
// Les liens du routeur (<Link>, router.push) ajoutent /fidelite d'eux-mêmes ; les adresses
// brutes (images, liens partagés hors de l'app) passent par withBase.
export const BASE_PATH = "/fidelite";
export const withBase = (path: string) => `${BASE_PATH}${path}`;

/** Adresse complète d'une page de Nina Fidélité, pour les liens partagés (QR codes, SMS…). */
export const publicUrl = (path: string) => `${typeof window === "undefined" ? "" : window.location.origin}${BASE_PATH}${path}`;
