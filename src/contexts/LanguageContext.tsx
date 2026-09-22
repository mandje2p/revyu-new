import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';

type LanguageCode = "en" | "fr" | "es";

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  getLanguageInfo: (code: LanguageCode) => { name: string; flag: string; code: string };
  availableLanguages: Array<{ code: LanguageCode; name: string; flag: string }>;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);
const LANGUAGE_STORAGE_KEY = "revyu.language";

const availableLanguages = [
  { code: 'fr' as const, name: 'Français', flag: '🇫🇷' },
  { code: 'en' as const, name: 'English', flag: '🇺🇸' },
  { code: 'es' as const, name: 'Español', flag: '🇪🇸' },
];

type Translations = Record<LanguageCode, Record<string, string>>;

const translations: Translations = {
  en: {
    // Dashboard
    'dashboard.title': 'Dashboard',
    'dashboard.welcome': 'Hello Lingkan, welcome to task management!',
    
    // Metrics
    'dashboard.metrics.activeGames': '2 Games',
    'dashboard.metrics.totalActiveGames': 'Total active games',
    'dashboard.metrics.endedGames': '10 Games',
    'dashboard.metrics.totalEndedGames': 'Total ended games',
    'dashboard.metrics.totalScans': '1250 Scans',
    'dashboard.metrics.qrCodeScans': 'Total QR Code Scans',
    'dashboard.metrics.totalReviews': '890 Reviews',
    'dashboard.metrics.googleReviews': 'Google reviews generated',
    
    // Analytics
    'dashboard.analytics.title': 'Game Analytics Overview',
    'dashboard.analytics.subtitle': 'Performance metrics for the last 30 days',
    'dashboard.analytics.totalScans': 'Total Scans',
    'dashboard.analytics.reviews': 'Reviews',
    'dashboard.analytics.conversion': 'Conversion',
    'dashboard.analytics.avgRating': 'Avg Rating',
    'dashboard.analytics.weeklyPerformance': 'Weekly Performance',
    'dashboard.analytics.scans': 'Scans',
    
    // Reviews
    'dashboard.reviews.title': 'Google Reviews Progress',
    'dashboard.reviews.updated': 'Updated 1 day ago',
    'dashboard.reviews.totalReviews': 'Total reviews',
    
    // Stats
    'dashboard.stats.repliedVsNotReplied': 'Replied vs Not Replied',
    'dashboard.stats.replied': 'Replied',
    'dashboard.stats.notReplied': 'Not Replied',
    'dashboard.stats.textVsNoText': 'Text vs No Text',
    'dashboard.stats.text': 'Text',
    'dashboard.stats.noText': 'No Text',
    
    // Articles
    'dashboard.articles.ourArticles': 'Our Articles',
    'dashboard.articles.readMore': 'Read More',
    'dashboard.articles.title': 'Expertise at the service of your heritage',
    'dashboard.articles.description': 'Many companies invest heavily in advertising, but neglect a free and powerful lever: Google reviews. Not only do they directly influence a customer\'s choice...',
    
    // Help
    'dashboard.help.title': 'Need Help?',
    'dashboard.help.description': 'Check our FAQ to find answers to your most frequently asked questions.',
    'dashboard.help.viewFAQ': 'View FAQ',
    
    // Sidebar Navigation
    'nav.dashboard': 'Dashboard',
    'nav.googleReviews': 'Google Reviews',
    'nav.games': 'Games',
    'nav.business': 'Business',
    'nav.faq': 'FAQ',
    'nav.language': 'Language',
    'nav.logout': 'Log out',
    'nav.users': 'Users',
    'nav.account': 'Account',
    'nav.loyaltyPerformance': 'Loyalty & Games',
    'nav.loyaltyActions': 'Actions',
    'nav.loyaltyCustomization': 'Customization',
    'nav.loyaltyGains': 'Gains',
    'nav.loyaltyPreview': 'Preview & Test',
    'nav.settings': 'Settings',
    'nav.manageReviews': 'Manage Reviews',
    'nav.prospection': 'Prospection',
    'nav.dashboard': 'Dashboard',

    // Topbar
    'topbar.subtitle': 'Quick access and key actions',
    'topbar.actions.createGame': 'Create a game',
    'topbar.actions.googleReviews': 'Google Reviews',
    'topbar.actions.settings': 'Settings',

    // Google Reviews (UI stub)
    'googleReviews.inbox.title': 'Google Reviews',
    'googleReviews.inbox.subtitle': 'Track your rating and latest Google reviews',
    'googleReviews.inbox.sync': 'Sync',
    'googleReviews.inbox.replied': 'Replied',
    'googleReviews.inbox.toReply': 'To Reply',
    'googleReviews.inbox.reply': 'Reply',
    'googleReviews.inbox.openOnGoogle': 'Open on Google',
    'googleReviews.autoReply.title': 'Auto Reply',
    'googleReviews.autoReply.subtitle': 'Set up a standard response to save time',
    'googleReviews.autoReply.enable': 'Enable auto reply',
    'googleReviews.autoReply.enableHint': 'Automatically replies to new eligible reviews (API to be wired)',
    'googleReviews.autoReply.minRating': 'Minimum threshold',
    'googleReviews.autoReply.minRatingValue': 'Reviews ≥ {rating}★',
    'googleReviews.autoReply.template': 'Reply template',
    'googleReviews.autoReply.variablesHint': 'Available variables: {name}',
    'googleReviews.autoReply.save': 'Save',
    'googleReviews.autoReply.saved': 'Saved',

    // Games Page
    'games.title': 'My Games',
    'games.subtitle': 'Create and manage your spinning wheel games',
    'games.createGame': 'Create Game',
    'games.customizePage': 'Customize Page',
    'games.viewArchived': 'View Archived',
    'games.archivedGames': 'Archived Games',
    'games.reactivate': 'Reactivate',
    'games.edit': 'Edit',
    'games.players': 'Players',
    'games.view': 'View',
    'games.flyer': 'Flyer',
    'games.analytics': 'Analytics',
    
    // Business Page
    'business.title': 'Business Information',
    'business.subtitle': 'Manage your business details and Google My Business integration',
    
    // FAQ Page
    'faq.title': 'FAQ & Tutorials',
    'faq.subtitle': 'Find answers to common questions and learn with our video guides',
    
    // Analytics Page
    'analytics.title': 'Analytics Dashboard',
    'analytics.subtitle': 'Track your game performance and review collection metrics',
    
    // Settings Page
    'settings.title': 'Account Settings',
    'settings.subtitle': 'Manage your account preferences and security settings',
    
    // Enterprise/Business
    'business.defaultLanguage': 'Default Game Language',
    'business.defaultLanguageDesc': 'This language will be used by default for all new games',
    'business.logoRequirements': 'Logo Requirements',
    'business.logoRequirementsDesc': 'PNG logos must have transparent backgrounds for best results',
    'business.logoFormatNote': 'PNG format with transparent background recommended',
    
    // Game Editor
    'gameEditor.pageLanguage': 'Page Language',
    'gameEditor.pageLanguageDesc': 'Language for this game page (overrides default)',
    'gameEditor.useDefault': 'Use Default',
    'gameEditor.customLanguage': 'Custom Language',
    
    // Dashboard Motivational Message
    'dashboard.motivational.message': '🎯 Only {count} more 5⭐ reviews to reach perfect 5.0 rating! Keep up the amazing work! 🚀',
    
    // Dashboard Analysis Period
    'dashboard.period.label': 'Analysis Period:',
    'dashboard.period.day': 'Day',
    'dashboard.period.week': 'Week',
    'dashboard.period.month': 'Month',
    'dashboard.period.year': 'Year',

    // Game Form
    'game.form.firstName': 'First Name',
    'game.form.phone': 'Phone Number',
    'game.form.email': 'Email',
    'game.form.firstNamePlaceholder': 'Your first name',
    'game.form.phonePlaceholder': '+1 555 123 4567',
    'game.form.emailPlaceholder': 'your.email@example.com',
    'game.form.marketingConsent': 'I want to receive commercial offers from the company',
    'game.form.emailLanguage': 'I want to receive my confirmation email in:',
    'game.form.launchGame': 'LAUNCH THE GAME',
    'game.form.spinning': 'The wheel is spinning...',
    'game.welcome.title': 'Welcome to the Game!',
    'game.welcome.subtitle': 'Spin the wheel and win incredible prizes!',
    'game.welcome.playNow': 'PLAY NOW!',
    'game.welcome.infoTitle': 'Your Information',
    'game.wheel.lost': 'LOST',
    'game.result.congrats': 'Congratulations!',
    'game.result.youWon': 'You won:',
    'game.result.qrSent': 'QR Code sent!',
    'game.result.qrSentTo': 'Your QR code has been sent to',
    'game.result.presentCode': 'Present this code to claim your prize within 30 days.',
    'game.result.generating': 'Generating QR Code...',
    'game.result.generatingDesc': 'Your QR code is being generated.',
    'game.result.close': 'Close',
    'game.popup.beforePlaying': 'Before playing...',
    'game.popup.step1': 'Click on the "Leave a review" button',
    'game.popup.step2': 'Leave your Google review',
    'game.popup.step3': 'Come back to this page and enjoy your gift',
    'game.popup.leaveReview': 'Leave a review',

    // Additional missing translations for pages and components
    'pages.dashboard.title': 'Loyalty & Games',
    'pages.googleReviews.title': 'Manage Reviews',
    'pages.users.title': 'My Users',
    'pages.business.title': 'Business',
    'pages.account.title': 'Account',
    'pages.communications.title': 'Client Communications',
    'pages.loyaltyGameConfig.title': 'Game Configuration',
    'pages.loyaltyActions.title': 'Actions to Perform',
    'pages.loyaltyCustomization.title': 'Game & Customization',
    'pages.loyaltyGains.title': 'Gains & Conditions',
    'pages.loyaltyPreview.title': 'Preview & Test',

    // Users Page
    'users.title': 'My Users',
    'users.subtitle': 'Search, filter and follow gains synced from Supabase.',
    'users.filterAll': 'All users',
    'users.filterWithGains': 'With gains',
    'users.filterWithoutGains': 'Without gain',
    'users.filterRedeemed': 'Redeemed gains',
    'users.periodCurrent': 'Current month',
    'users.periodPrevious': 'Previous month',
    'users.periodCustom': 'Custom',
    'users.refresh': 'Refresh',
    'users.export': 'Export CSV',
    'users.name': 'Name',
    'users.email': 'Email',
    'users.phone': 'Phone',
    'users.lastGain': 'Last Gain (Latest)',
    'users.recoveryStatus': 'Recovery Status',
    'users.actions': 'Actions',
    'users.delete': 'Delete',
    'users.joinedAt': 'Joined:',
  },
  fr: {
    // Dashboard
    'dashboard.title': 'Tableau de bord',
    'dashboard.welcome': 'Bonjour Lingkan, bienvenue dans la gestion des tâches !',
    
    // Metrics
    'dashboard.metrics.activeGames': '2 Jeux',
    'dashboard.metrics.totalActiveGames': 'Total jeux actifs',
    'dashboard.metrics.endedGames': '10 Jeux',
    'dashboard.metrics.totalEndedGames': 'Total jeux terminés',
    'dashboard.metrics.totalScans': '1250 Scans',
    'dashboard.metrics.qrCodeScans': 'Total scans QR Code',
    'dashboard.metrics.totalReviews': '890 Avis',
    'dashboard.metrics.googleReviews': 'Avis Google générés',
    
    // Analytics
    'dashboard.analytics.title': 'Aperçu des analyses de jeu',
    'dashboard.analytics.subtitle': 'Métriques de performance des 30 derniers jours',
    'dashboard.analytics.totalScans': 'Scans Totaux',
    'dashboard.analytics.reviews': 'Avis',
    'dashboard.analytics.conversion': 'Conversion',
    'dashboard.analytics.avgRating': 'Note Moy.',
    'dashboard.analytics.weeklyPerformance': 'Performance Hebdomadaire',
    'dashboard.analytics.scans': 'Scans',
    
    // Reviews
    'dashboard.reviews.title': 'Progression des avis Google',
    'dashboard.reviews.updated': 'Mis à jour il y a 1 jour',
    'dashboard.reviews.totalReviews': 'Total avis',
    
    // Stats
    'dashboard.stats.repliedVsNotReplied': 'Répondu vs Non répondu',
    'dashboard.stats.replied': 'Répondu',
    'dashboard.stats.notReplied': 'Non répondu',
    'dashboard.stats.textVsNoText': 'Texte vs Pas de texte',
    'dashboard.stats.text': 'Texte',
    'dashboard.stats.noText': 'Pas de texte',
    
    // Articles
    'dashboard.articles.ourArticles': 'Nos articles',
    'dashboard.articles.readMore': 'Lire plus',
    'dashboard.articles.title': 'L\'expertise au service de votre patrimoine',
    'dashboard.articles.description': 'Beaucoup d\'entreprises investissent massivement en publicité, mais négligent un levier gratuit et puissant : les avis Google. Non seulement ils influencent directement le choix d\'un client...',
    
    // Help
    'dashboard.help.title': 'Besoin d\'aide ?',
    'dashboard.help.description': 'Consultez notre FAQ pour trouver des réponses à vos questions les plus fréquentes.',
    'dashboard.help.viewFAQ': 'Voir la FAQ',
    
    // Sidebar Navigation
    'nav.dashboard': 'Tableau de bord',
    'nav.googleReviews': 'Avis Google',
    'nav.games': 'Jeux',
    'nav.business': 'Entreprise',
    'nav.faq': 'FAQ',
    'nav.language': 'Langue',
    'nav.logout': 'Se déconnecter',
    'nav.users': 'Utilisateurs',
    'nav.account': 'Compte',
    'nav.loyaltyPerformance': 'Fidélité & Jeux',
    'nav.loyaltyActions': 'Actions à réaliser',
    'nav.loyaltyCustomization': 'Jeu & personnalisation',
    'nav.loyaltyGains': 'Gains & Conditions',
    'nav.loyaltyPreview': 'Aperçu & test',
    'nav.settings': 'Paramètres',
    'nav.manageReviews': 'Gérer les avis (réputation)',
    'nav.prospection': 'Prospection',
    'nav.dashboard': 'Tableau de bord',

    // Topbar
    'topbar.subtitle': 'Accès rapide et actions clés',
    'topbar.actions.createGame': 'Créer un jeu',
    'topbar.actions.googleReviews': 'Avis Google',
    'topbar.actions.settings': 'Paramètres',

    // Google Reviews (UI stub)
    'googleReviews.inbox.title': 'Avis Google',
    'googleReviews.inbox.subtitle': 'Suivez votre note et vos derniers avis Google',
    'googleReviews.inbox.sync': 'Synchroniser',
    'googleReviews.inbox.replied': 'Répondu',
    'googleReviews.inbox.toReply': 'À répondre',
    'googleReviews.inbox.reply': 'Répondre',
    'googleReviews.inbox.openOnGoogle': 'Ouvrir sur Google',
    'googleReviews.autoReply.title': 'Réponse automatique',
    'googleReviews.autoReply.subtitle': 'Configurez une réponse standard pour gagner du temps',
    'googleReviews.autoReply.enable': 'Activer la réponse auto',
    'googleReviews.autoReply.enableHint': 'Répond automatiquement aux nouveaux avis éligibles (à brancher côté API)',
    'googleReviews.autoReply.minRating': 'Seuil minimum',
    'googleReviews.autoReply.minRatingValue': 'Avis ≥ {rating}★',
    'googleReviews.autoReply.template': 'Modèle de réponse',
    'googleReviews.autoReply.variablesHint': 'Variables disponibles : {name}',
    'googleReviews.autoReply.save': 'Enregistrer',
    'googleReviews.autoReply.saved': 'Enregistré',
    
    // Games Page
    'games.title': 'Mes jeux',
    'games.subtitle': 'Créez et gérez vos jeux de roue tournante',
    'games.createGame': 'Créer un jeu',
    'games.customizePage': 'Personnaliser la page',
    'games.viewArchived': 'Voir les archivés',
    'games.archivedGames': 'Jeux archivés',
    'games.reactivate': 'Réactiver',
    'games.edit': 'Modifier',
    'games.players': 'Joueurs',
    'games.view': 'Voir',
    'games.flyer': 'Flyer',
    'games.analytics': 'Analyses',
    
    // Business Page
    'business.title': 'Informations sur l\'entreprise',
    'business.subtitle': 'Gérez les détails de votre entreprise et l\'intégration Google My Business',
    
    // FAQ Page
    'faq.title': 'FAQ et Tutoriels',
    'faq.subtitle': 'Trouvez des réponses aux questions courantes et apprenez avec nos guides vidéo',
    
    // Analytics Page
    'analytics.title': 'Tableau de bord analytique',
    'analytics.subtitle': 'Suivez les performances de vos jeux et les métriques de collecte d\'avis',
    
    // Settings Page
    'settings.title': 'Paramètres du compte',
    'settings.subtitle': 'Gérez vos préférences de compte et paramètres de sécurité',
    
    // Enterprise/Business
    'business.defaultLanguage': 'Langue par Défaut des Jeux',
    'business.defaultLanguageDesc': 'Cette langue sera utilisée par défaut pour tous les nouveaux jeux',
    'business.logoRequirements': 'Exigences du Logo',
    'business.logoRequirementsDesc': 'Les logos PNG doivent avoir un arrière-plan transparent pour de meilleurs résultats',
    'business.logoFormatNote': 'Format PNG avec arrière-plan transparent recommandé',
    
    // Game Editor
    'gameEditor.pageLanguage': 'Langue de la Page',
    'gameEditor.pageLanguageDesc': 'Langue pour cette page de jeu (remplace la valeur par défaut)',
    'gameEditor.useDefault': 'Utiliser par Défaut',
    'gameEditor.customLanguage': 'Langue Personnalisée',
    
    // Dashboard Motivational Message
    'dashboard.motivational.message': '🎯 Plus que {count} avis 5⭐ pour atteindre la note parfaite de 5.0 ! Continuez comme ça ! 🚀',
    
    // Dashboard Analysis Period
    'dashboard.period.label': 'Période d\'analyse :',
    'dashboard.period.day': 'Jour',
    'dashboard.period.week': 'Semaine',
    'dashboard.period.month': 'Mois',
    'dashboard.period.year': 'Année',

    // Game Form
    'game.form.firstName': 'Prénom',
    'game.form.phone': 'Numéro de téléphone',
    'game.form.email': 'Email',
    'game.form.firstNamePlaceholder': 'Votre prénom',
    'game.form.phonePlaceholder': '+33 6 12 34 56 78',
    'game.form.emailPlaceholder': 'votre.email@exemple.com',
    'game.form.marketingConsent': 'Je souhaite recevoir des offres commerciales de l\'entreprise',
    'game.form.emailLanguage': 'Je veux recevoir mon mail de confirmation en :',
    'game.form.launchGame': 'LANCER LE JEU',
    'game.form.spinning': 'La roue tourne...',
    'game.welcome.title': 'Bienvenue au Jeu !',
    'game.welcome.subtitle': 'Tournez la roue et gagnez des prix incroyables !',
    'game.welcome.playNow': 'JOUER MAINTENANT !',
    'game.welcome.infoTitle': 'Vos informations',
    'game.wheel.lost': 'PERDU',
    'game.result.congrats': 'Félicitations !',
    'game.result.youWon': 'Vous avez gagné :',
    'game.result.qrSent': 'QR Code envoyé !',
    'game.result.qrSentTo': 'Votre code QR a été envoyé à',
    'game.result.presentCode': 'Présentez ce code pour récupérer votre prix dans les 30 jours.',
    'game.result.generating': 'Génération du QR Code...',
    'game.result.generatingDesc': 'Votre code QR est en cours de génération.',
    'game.result.close': 'Fermer',
    'game.popup.beforePlaying': 'Avant de jouer...',
    'game.popup.step1': 'Cliquez sur le bouton "Laisser un avis"',
    'game.popup.step2': 'Laissez votre avis Google',
    'game.popup.step3': 'Revenez sur cette page et profitez de votre cadeau',
    'game.popup.leaveReview': 'Laisser un avis',

    // Additional missing translations for pages and components
    'pages.dashboard.title': 'Fidélité & Jeux',
    'pages.googleReviews.title': 'Gérer les avis',
    'pages.users.title': 'Mes utilisateurs',
    'pages.business.title': 'Entreprise',
    'pages.account.title': 'Compte',
    'pages.communications.title': 'Communications clients',
    'pages.loyaltyGameConfig.title': 'Configuration du jeu',
    'pages.loyaltyActions.title': 'Actions à réaliser',
    'pages.loyaltyCustomization.title': 'Jeu & personnalisation',
    'pages.loyaltyGains.title': 'Gains & Conditions',
    'pages.loyaltyPreview.title': 'Aperçu & test',

    // Users Page
    'users.title': 'Mes utilisateurs',
    'users.subtitle': 'Recherche, segmentation et export de la base joueurs connectée à Supabase, sans casser la pagination ni les filtres métier.',
    'users.filterAll': 'Tous les utilisateurs',
    'users.filterWithGains': 'Avec gains',
    'users.filterWithoutGains': 'Sans gain',
    'users.filterRedeemed': 'Gains remis',
    'users.periodCurrent': 'Mois courant',
    'users.periodPrevious': 'Mois précédent',
    'users.periodCustom': 'Personnalisé',
    'users.refresh': 'Actualiser',
    'users.export': 'Exporter CSV',
    'users.name': 'Nom',
    'users.email': 'Email',
    'users.phone': 'Téléphone',
    'users.lastGain': 'Gain (dernier)',
    'users.recoveryStatus': 'Statut récupéré',
    'users.actions': 'Actions',
    'users.delete': 'Supprimer',
    'users.joinedAt': 'Inscription :',
  },
  es: {
    'dashboard.title': 'Panel de Control',
    'dashboard.welcome': '¡Hola Lingkan, bienvenido a la gestión de tareas!',
    'dashboard.metrics.activeGames': '2 Juegos',
    'dashboard.metrics.totalActiveGames': 'Total juegos activos',
    'dashboard.metrics.endedGames': '10 Juegos',
    'dashboard.metrics.totalEndedGames': 'Total juegos terminados',
    'dashboard.metrics.totalScans': '1250 Escaneos',
    'dashboard.metrics.qrCodeScans': 'Total escaneos código QR',
    'dashboard.metrics.totalReviews': '890 Reseñas',
    'dashboard.metrics.googleReviews': 'Reseñas de Google generadas',
    'dashboard.analytics.title': 'Resumen de Análisis de Juegos',
    'dashboard.analytics.subtitle': 'Métricas de rendimiento de los últimos 30 días',
    'dashboard.analytics.totalScans': 'Total Escaneos',
    'dashboard.analytics.reviews': 'Reseñas',
    'dashboard.analytics.conversion': 'Conversión',
    'dashboard.analytics.avgRating': 'Calificación Prom.',
    'dashboard.analytics.weeklyPerformance': 'Rendimiento Semanal',
    'dashboard.analytics.scans': 'Escaneos',
    'dashboard.reviews.title': 'Progreso de Reseñas de Google',
    'dashboard.reviews.updated': 'Actualizado hace 1 día',
    'dashboard.reviews.totalReviews': 'Total reseñas',
    'dashboard.stats.repliedVsNotReplied': 'Respondido vs No Respondido',
    'dashboard.stats.replied': 'Respondido',
    'dashboard.stats.notReplied': 'No Respondido',
    'dashboard.stats.textVsNoText': 'Texto vs Sin Texto',
    'dashboard.stats.text': 'Texto',
    'dashboard.stats.noText': 'Sin Texto',
    'dashboard.articles.ourArticles': 'Nuestros Artículos',
    'dashboard.articles.readMore': 'Leer Más',
    'dashboard.articles.title': 'Experiencia al servicio de tu patrimonio',
    'dashboard.articles.description': 'Muchas empresas invierten mucho en publicidad, pero descuidan una palanca gratuita y poderosa: las reseñas de Google. No solo influyen directamente en la elección del cliente...',
    'dashboard.help.title': '¿Necesitas Ayuda?',
    'dashboard.help.description': 'Consulta nuestras FAQ para encontrar respuestas a tus preguntas más frecuentes.',
    'dashboard.help.viewFAQ': 'Ver FAQ',
    'nav.dashboard': 'Panel',
    'nav.googleReviews': 'Reseñas Google',
    'nav.games': 'Juegos',
    'nav.business': 'Empresa',
    'nav.faq': 'FAQ',
    'nav.language': 'Idioma',
    'nav.logout': 'Cerrar sesión',
    'nav.users': 'Usuarios',
    'nav.account': 'Cuenta',
    'nav.loyaltyPerformance': 'Lealtad y Juegos',
    'nav.loyaltyActions': 'Acciones a Realizar',
    'nav.loyaltyCustomization': 'Juego y Personalización',
    'nav.loyaltyGains': 'Ganancias y Condiciones',
    'nav.loyaltyPreview': 'Vista Previa y Prueba',
    'nav.settings': 'Configuración',
    'nav.manageReviews': 'Gestionar Reseñas',
    'nav.prospection': 'Prospección',
    'nav.dashboard': 'Panel',
    'topbar.subtitle': 'Accesos rápidos y acciones',
    'topbar.actions.createGame': 'Crear juego',
    'topbar.actions.googleReviews': 'Reseñas Google',
    'topbar.actions.settings': 'Ajustes',
    'googleReviews.inbox.title': 'Reseñas Google',
    'googleReviews.inbox.subtitle': 'Sigue tu calificación y tus últimas reseñas de Google',
    'googleReviews.inbox.sync': 'Sincronizar',
    'googleReviews.inbox.replied': 'Respondido',
    'googleReviews.inbox.toReply': 'Por responder',
    'googleReviews.inbox.reply': 'Responder',
    'googleReviews.inbox.openOnGoogle': 'Abrir en Google',
    'googleReviews.autoReply.title': 'Respuesta automática',
    'googleReviews.autoReply.subtitle': 'Configura una respuesta estándar para ahorrar tiempo',
    'googleReviews.autoReply.enable': 'Activar auto respuesta',
    'googleReviews.autoReply.enableHint': 'Responde automáticamente a nuevas reseñas elegibles (pendiente de API)',
    'googleReviews.autoReply.minRating': 'Valoración mínima',
    'googleReviews.autoReply.minRatingValue': 'Reseñas ≥ {rating}★',
    'googleReviews.autoReply.template': 'Plantilla de respuesta',
    'googleReviews.autoReply.variablesHint': 'Variables disponibles: {name}',
    'googleReviews.autoReply.save': 'Guardar',
    'googleReviews.autoReply.saved': 'Guardado',
    'games.title': 'Mis Juegos',
    'games.subtitle': 'Crea y gestiona tus juegos de ruleta',
    'games.createGame': 'Crear Juego',
    'games.customizePage': 'Personalizar Página',
    'games.viewArchived': 'Ver Archivados',
    'games.archivedGames': 'Juegos Archivados',
    'games.reactivate': 'Reactivar',
    'games.edit': 'Editar',
    'games.players': 'Jugadores',
    'games.view': 'Ver',
    'games.flyer': 'Volante',
    'games.analytics': 'Análisis',
    'business.title': 'Información de la Empresa',
    'business.subtitle': 'Gestiona los detalles de tu empresa y la integración con Google My Business',
    'faq.title': 'FAQ y Tutoriales',
    'faq.subtitle': 'Encuentra respuestas a preguntas comunes y aprende con nuestras guías de video',
    'analytics.title': 'Panel de Análisis',
    'analytics.subtitle': 'Rastrea el rendimiento de tus juegos y las métricas de recolección de reseñas',
    'settings.title': 'Configuración de Cuenta',
    'settings.subtitle': 'Gestiona las preferencias de tu cuenta y configuración de seguridad',
    'business.defaultLanguage': 'Idioma Predeterminado de Juegos',
    'business.defaultLanguageDesc': 'Este idioma se usará por defecto para todos los juegos nuevos',
    'business.logoRequirements': 'Requisitos del Logo',
    'business.logoRequirementsDesc': 'Los logos PNG deben tener fondos transparentes para mejores resultados',
    'business.logoFormatNote': 'Formato PNG con fondo transparente recomendado',
    'gameEditor.pageLanguage': 'Idioma de la Página',
    'gameEditor.pageLanguageDesc': 'Idioma para esta página de juego (anula el predeterminado)',
    'gameEditor.useDefault': 'Usar Predeterminado',
    'gameEditor.customLanguage': 'Idioma Personalizado',
    'dashboard.motivational.message': '🎯 ¡Solo {count} reseñas 5⭐ más para alcanzar la calificación perfecta de 5.0! ¡Sigue así! 🚀',
    'dashboard.period.label': 'Período de Análisis:',
    'dashboard.period.day': 'Día',
    'dashboard.period.week': 'Semana',
    'dashboard.period.month': 'Mes',
    'dashboard.period.year': 'Año',
    'game.form.firstName': 'Nombre',
    'game.form.phone': 'Número de teléfono',
    'game.form.email': 'Email',
    'game.form.firstNamePlaceholder': 'Tu nombre',
    'game.form.phonePlaceholder': '+34 612 34 56 78',
    'game.form.emailPlaceholder': 'tu.email@ejemplo.com',
    'game.form.marketingConsent': 'Quiero recibir ofertas comerciales de la empresa',
    'game.form.emailLanguage': 'Quiero recibir mi correo de confirmación en:',
    'game.form.launchGame': 'INICIAR EL JUEGO',
    'game.form.spinning': 'La ruleta está girando...',
    'game.welcome.title': '¡Bienvenido al Juego!',
    'game.welcome.subtitle': '¡Gira la ruleta y gana premios increíbles!',
    'game.welcome.playNow': '¡JUGAR AHORA!',
    'game.welcome.infoTitle': 'Tu información',
    'game.wheel.lost': 'PERDIDO',
    'game.result.congrats': '¡Felicidades!',
    'game.result.youWon': 'Has ganado:',
    'game.result.qrSent': '¡Código QR enviado!',
    'game.result.qrSentTo': 'Tu código QR ha sido enviado a',
    'game.result.presentCode': 'Presenta este código para reclamar tu premio en 30 días.',
    'game.result.generating': 'Generando Código QR...',
    'game.result.generatingDesc': 'Tu código QR se está generando.',
    'game.result.close': 'Cerrar',
    'game.popup.beforePlaying': 'Antes de jugar...',
    'game.popup.step1': 'Haz clic en el botón "Dejar una reseña"',
    'game.popup.step2': 'Deja tu reseña de Google',
    'game.popup.step3': 'Vuelve a esta página y disfruta de tu regalo',
    'game.popup.leaveReview': 'Dejar una reseña',

    // Additional missing translations for pages and components
    'pages.dashboard.title': 'Lealtad y Juegos',
    'pages.googleReviews.title': 'Gestionar Reseñas',
    'pages.users.title': 'Mis Usuarios',
    'pages.business.title': 'Empresa',
    'pages.account.title': 'Cuenta',
    'pages.communications.title': 'Comunicaciones con Clientes',
    'pages.loyaltyGameConfig.title': 'Configuración del Juego',
    'pages.loyaltyActions.title': 'Acciones a Realizar',
    'pages.loyaltyCustomization.title': 'Juego y Personalización',
    'pages.loyaltyGains.title': 'Ganancias y Condiciones',
    'pages.loyaltyPreview.title': 'Vista Previa y Prueba',

    // Users Page
    'users.title': 'Mis Usuarios',
    'users.subtitle': 'Búsqueda, segmentación y exportación de la base de jugadores conectada a Supabase.',
    'users.filterAll': 'Todos los usuarios',
    'users.filterWithGains': 'Con ganancias',
    'users.filterWithoutGains': 'Sin ganancia',
    'users.filterRedeemed': 'Ganancias canjeadas',
    'users.periodCurrent': 'Mes actual',
    'users.periodPrevious': 'Mes anterior',
    'users.periodCustom': 'Personalizado',
    'users.refresh': 'Actualizar',
    'users.export': 'Exportar CSV',
    'users.name': 'Nombre',
    'users.email': 'Email',
    'users.phone': 'Teléfono',
    'users.lastGain': 'Ganancia (Últimas)',
    'users.recoveryStatus': 'Estado de Recuperación',
    'users.actions': 'Acciones',
    'users.delete': 'Eliminar',
    'users.joinedAt': 'Registrado:',
  }
};

/**
 * Fournit la langue active de l'application avec persistance locale et fallback FR.
 *
 * @param {{ children: ReactNode }} props Propriétés du provider.
 * @param {ReactNode} props.children Arbre React à envelopper.
 * @returns {JSX.Element} Provider React exposant langue, traducteur et helpers.
 * @throws {never} Ne lève pas d'erreur ; retombe sur `fr` si le storage est absent ou invalide.
 * @example
 * <LanguageProvider>
 *   <App />
 * </LanguageProvider>
 */
export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return stored === "en" || stored === "fr" || stored === "es" ? stored : "fr";
    } catch {
      return "fr";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {}
  }, [language]);

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  const getLanguageInfo = (code: 'en' | 'fr' | 'es') => {
    return availableLanguages.find(lang => lang.code === code) || availableLanguages[0];
  };
  return (
    <LanguageContext.Provider value={{ 
      language, 
      setLanguage, 
      t, 
      getLanguageInfo, 
      availableLanguages 
    }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
