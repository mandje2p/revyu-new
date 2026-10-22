/**
 * Contenu des pages légales (Mentions légales, Confidentialité, CGV).
 *
 * ⚠️ Les informations de la société marquées « À compléter » doivent être renseignées ci-dessous
 * (un seul endroit), et l'ensemble des textes relu par un professionnel du droit avant mise en ligne
 * définitive.
 */

import type { LegalPageKey } from "../lib/routes";

/** Informations légales de l'éditeur : à compléter une fois pour toutes les pages. */
export const company = {
  brand: "Nina",
  legalName: "[À compléter : raison sociale]",
  legalForm: "[À compléter : forme juridique et capital social]",
  address: "[À compléter : adresse du siège social]",
  registration: "[À compléter : RCS / SIREN]",
  vat: "[À compléter : n° de TVA intracommunautaire]",
  publicationDirector: "[À compléter : nom du directeur de la publication]",
  email: "contact@ninaapp.co",
  website: "https://ninaapp.co",
};

export const LEGAL_UPDATED_AT = "29 septembre 2026";

export type LegalSection = { title: string; paragraphs: string[]; list?: string[] };
export type LegalDocument = { eyebrow: string; title: string; intro: string; sections: LegalSection[] };

export const mentionsLegales: LegalDocument = {
  eyebrow: "Informations légales",
  title: "Mentions légales",
  intro:
    "Conformément à l'article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique (LCEN), voici l'identité des différents intervenants du site et du service Nina.",
  sections: [
    {
      title: "Éditeur du site",
      paragraphs: [
        `${company.legalName}, ${company.legalForm}.`,
        `Siège social : ${company.address}.`,
        `Immatriculation : ${company.registration}. TVA intracommunautaire : ${company.vat}.`,
        `Contact : ${company.email}.`,
      ],
    },
    { title: "Directeur de la publication", paragraphs: [company.publicationDirector] },
    {
      title: "Hébergement",
      paragraphs: [
        "Le site et l'application sont hébergés par Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (vercel.com).",
        "Les données de l'application sont stockées dans une base de données hébergée par Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Chypre (hostinger.fr).",
      ],
    },
    {
      title: "Propriété intellectuelle",
      paragraphs: [
        `L'ensemble des éléments du site et de l'application ${company.brand} (textes, logo, illustrations, interface, code) est protégé par le droit de la propriété intellectuelle. Toute reproduction ou représentation, totale ou partielle, sans autorisation préalable écrite est interdite.`,
        "Les marques et logos de tiers (Google, Instagram, TikTok, Facebook, Tripadvisor…) cités dans le service appartiennent à leurs propriétaires respectifs.",
      ],
    },
    {
      title: "Données personnelles",
      paragraphs: [
        "Le traitement de vos données personnelles est décrit dans notre politique de confidentialité, accessible depuis le pied de page.",
      ],
    },
    {
      title: "Contact",
      paragraphs: [`Pour toute question relative au site ou au service, écrivez-nous à ${company.email}.`],
    },
  ],
};

export const confidentialite: LegalDocument = {
  eyebrow: "Données personnelles",
  title: "Politique de confidentialité",
  intro: `${company.brand} accorde une grande importance à la protection de vos données. Cette politique explique quelles données nous traitons, pourquoi, combien de temps, et comment exercer vos droits, conformément au Règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés.`,
  sections: [
    {
      title: "Qui est responsable du traitement ?",
      paragraphs: [
        `Pour les comptes des établissements (nos clients), le responsable du traitement est ${company.legalName}, ${company.address}.`,
        `Pour les joueurs qui participent au jeu d'un établissement, l'établissement est responsable du traitement des données de ses clients ; ${company.brand} agit alors en qualité de sous-traitant, pour le compte de l'établissement et selon ses instructions.`,
      ],
    },
    {
      title: "Quelles données collectons-nous ?",
      paragraphs: ["Nous collectons uniquement les données nécessaires au fonctionnement du service :"],
      list: [
        "Comptes établissements : adresse e-mail, mot de passe (chiffré), nom, téléphone, informations de l'établissement (nom, adresse, téléphone, liens Google et réseaux sociaux), paramètres du jeu.",
        "Paiement : les informations bancaires sont saisies directement chez Stripe ; nous ne conservons que l'identifiant client, la formule et le statut de l'abonnement.",
        "Joueurs : nom, adresse e-mail et, le cas échéant, téléphone saisis pour recevoir le gain ; parties jouées, gains obtenus et leur récupération en caisse.",
        "Données techniques : journaux de connexion nécessaires à la sécurité du service.",
      ],
    },
    {
      title: "Pourquoi ? (finalités et bases légales)",
      paragraphs: [],
      list: [
        "Fournir le service (création et gestion du compte, du jeu, envoi des e-mails de gain, validation des gains) : exécution du contrat.",
        "Facturation et abonnements : exécution du contrat et obligations légales comptables.",
        "Sécurité, prévention de la fraude (un gain par joueur, bon utilisable une seule fois) : intérêt légitime.",
        "E-mails de service (confirmation d'adresse, réinitialisation du mot de passe) : exécution du contrat.",
      ],
    },
    {
      title: "Combien de temps ?",
      paragraphs: [],
      list: [
        "Comptes établissements : pendant toute la durée du compte, puis 3 ans après la dernière activité à des fins de prospection B2B, sauf opposition.",
        "Données des joueurs : pendant la durée d'utilisation du service par l'établissement, qui peut les supprimer à tout moment depuis son espace.",
        "Pièces comptables : 10 ans (obligation légale).",
        "Journaux techniques : 12 mois au plus.",
      ],
    },
    {
      title: "Avec qui les partageons-nous ?",
      paragraphs: ["Vos données ne sont jamais vendues. Elles sont accessibles uniquement à nos prestataires techniques, dans la limite de leurs missions :"],
      list: [
        "Vercel Inc. (hébergement de l'application, États-Unis).",
        "Hostinger International Ltd. (hébergement de la base de données).",
        "Stripe Payments Europe Ltd. (paiement des abonnements).",
        "IONOS SE (envoi des e-mails).",
        "Sendwo et Meta Platforms (WhatsApp) : envoi des gains et rappels sur WhatsApp, uniquement aux joueurs qui l'ont accepté.",
        "Google LLC (recherche et synchronisation de la fiche Google de l'établissement).",
      ],
    },
    {
      title: "Transferts hors de l'Union européenne",
      paragraphs: [
        "Certains prestataires (notamment Vercel et Google) sont établis aux États-Unis. Ces transferts sont encadrés par le Data Privacy Framework UE–États-Unis ou, à défaut, par les clauses contractuelles types de la Commission européenne.",
      ],
    },
    {
      title: "Cookies et stockage local",
      paragraphs: [
        `${company.brand} n'utilise aucun cookie publicitaire ni outil de mesure d'audience tiers. Le navigateur stocke uniquement les informations nécessaires au fonctionnement du service (session de connexion, langue, jeu sélectionné) ; ce stockage est exempté de consentement.`,
      ],
    },
    {
      title: "Vos droits",
      paragraphs: [
        `Vous disposez d'un droit d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité de vos données, ainsi que du droit de définir des directives relatives à leur sort après votre décès. Pour les exercer, écrivez à ${company.email}.`,
        `Nous n'avons pas désigné de délégué à la protection des données (DPO) : pour toute question relative à vos données personnelles, le contact est ${company.email}.`,
        "Si vous êtes joueur, vous pouvez aussi vous adresser directement à l'établissement chez qui vous avez joué.",
        "Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr).",
      ],
    },
    {
      title: "Sécurité",
      paragraphs: [
        "Les mots de passe sont chiffrés, les échanges sont protégés par HTTPS et l'accès aux données d'un établissement est strictement limité à ses membres.",
      ],
    },
  ],
};

export const cgv: LegalDocument = {
  eyebrow: "Conditions",
  title: "Conditions générales de vente",
  intro: `Les présentes conditions générales de vente (CGV) régissent la souscription et l'utilisation du service ${company.brand} par des professionnels (restaurants, bars, commerces, lieux de loisirs). Toute souscription implique leur acceptation sans réserve.`,
  sections: [
    {
      title: "1. Objet",
      paragraphs: [
        `${company.brand} est un logiciel en ligne (SaaS) permettant à un établissement de proposer à ses clients un jeu (roue de la fortune) accessible par QR code, conditionné à des actions (avis Google, abonnement à des réseaux sociaux…), et de gérer les gains, les joueurs et sa réputation en ligne.`,
      ],
    },
    {
      title: "2. Prestataire",
      paragraphs: [`${company.legalName}, ${company.legalForm}, ${company.address}, ${company.registration}. Contact : ${company.email}.`],
    },
    {
      title: "3. Clients",
      paragraphs: [
        "Le service est réservé aux professionnels agissant dans le cadre de leur activité. Le client garantit l'exactitude des informations fournies lors de son inscription.",
      ],
    },
    {
      title: "4. Formules et prix",
      paragraphs: ["Les formules proposées à la date des présentes sont :"],
      list: [
        "Essai gratuit : 7 jours offerts. Sauf résiliation avant la fin de l'essai, l'abonnement se poursuit automatiquement sur la formule Starter mensuelle (399 AED par mois, sans engagement).",
        "Starter : 399 AED par mois sans engagement, ou 3 990 AED par an. Comprend l'accès à la plateforme et au QR code, la roue interactive, la collecte d'avis Google illimitée, le tableau de bord et les statistiques, et jusqu'à 50 réponses automatiques aux avis par mois.",
        "Pro : 499 AED par mois sans engagement, ou 4 990 AED par an. Comprend tout Starter et le support prioritaire via WhatsApp. Les réponses automatiques aux avis illimitées et le kit physique de 30 supports offert pour tout abonnement annuel seront disponibles prochainement.",
      ],
    },
    {
      title: "",
      paragraphs: [
        "Les prix sont indiqués en dirhams des Émirats arabes unis (AED), toutes taxes comprises (TTC), tels qu'affichés dans la grille tarifaire du site, en mensuel comme en annuel. Le prestataire peut faire évoluer ses tarifs ; toute modification est communiquée au client au moins 30 jours avant son application et ne s'applique qu'à la période suivante.",
      ],
    },
    {
      title: "5. Souscription et paiement",
      paragraphs: [
        "L'abonnement est souscrit en ligne depuis l'espace client. Le paiement s'effectue par carte bancaire via Stripe, prestataire de paiement sécurisé, à la souscription puis à chaque échéance. Une facture est disponible depuis le portail de gestion de l'abonnement.",
        "En cas d'échec de paiement, l'accès à certaines fonctionnalités peut être suspendu jusqu'à régularisation.",
      ],
    },
    {
      title: "6. Durée, renouvellement et résiliation",
      paragraphs: [
        "Les abonnements mensuels et annuels sont reconduits tacitement pour une durée identique. Le client peut résilier à tout moment depuis le portail de gestion de l'abonnement ; la résiliation prend effet à la fin de la période en cours, sans remboursement prorata temporis.",
        "À l'expiration de l'essai Bronze, le jeu passe en accès limité tant qu'aucune formule payante n'est souscrite.",
      ],
    },
    {
      title: "7. Obligations du client",
      paragraphs: ["Le client s'engage à :"],
      list: [
        "utiliser le service conformément aux lois en vigueur et aux conditions des plateformes tierces (Google, Instagram, TikTok…), notamment en ne conditionnant jamais un gain au contenu ou à la note d'un avis ;",
        "remettre effectivement les gains annoncés aux joueurs qui les ont remportés, dans les conditions affichées ;",
        "informer ses clients du traitement de leurs données et respecter la réglementation applicable en tant que responsable de traitement ;",
        "préserver la confidentialité de ses identifiants.",
      ],
    },
    {
      title: "8. Disponibilité et responsabilité",
      paragraphs: [
        "Le prestataire met en œuvre les moyens raisonnables pour assurer l'accès au service 24h/24 et 7j/7, sous réserve des opérations de maintenance et des interruptions indépendantes de sa volonté. Il est tenu d'une obligation de moyens.",
        "Le prestataire n'est pas responsable des décisions prises par les plateformes tierces (suppression d'avis, modification d'API…) ni des gains promis par le client. Sa responsabilité est limitée, tous préjudices confondus, au montant payé par le client au cours des 12 derniers mois.",
      ],
    },
    {
      title: "9. Données personnelles",
      paragraphs: [
        "Le traitement des données est décrit dans la politique de confidentialité. Pour les données des joueurs, le prestataire agit en qualité de sous-traitant du client au sens de l'article 28 du RGPD.",
      ],
    },
    {
      title: "10. Propriété intellectuelle",
      paragraphs: [
        "Le prestataire reste titulaire de tous les droits sur le service. Le client conserve la propriété de ses contenus (logo, textes, données) et concède au prestataire le droit de les utiliser pour les besoins exclusifs du service.",
      ],
    },
    {
      title: "11. Droit applicable et litiges",
      paragraphs: [
        "Les présentes CGV sont soumises au droit français. Le service étant réservé aux professionnels, les dispositions relatives à la médiation de la consommation ne s'appliquent pas. En cas de litige, les parties rechercheront une solution amiable ; à défaut, compétence est attribuée aux tribunaux [À compléter : ville du siège].",
      ],
    },
  ],
};

export const legalDocuments: Record<LegalPageKey, LegalDocument> = { mentionsLegales, confidentialite, cgv };
