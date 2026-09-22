# Translation Audit & Refactoring Plan

## Date: 2026-09-22

### Overview
This document tracks the complete translation coverage audit for the Revyu SaaS application. The app currently has a LanguageContext with translations for EN/FR/ES, but many critical pages contain hardcoded French text.

## Files Analyzed

1. ✅ src/pages/LoyaltyCustomization.tsx
2. ✅ src/pages/Settings.tsx
3. ✅ src/pages/GoogleReviews.tsx
4. ✅ src/components/Layout/Topbar.tsx
5. ✅ src/components/ui/custom-login.tsx
6. 🔄 src/pages/FAQ.tsx (pending)
7. 🔄 src/pages/Account.tsx (pending)
8. 🔄 src/pages/LoyaltyActions.tsx (pending)

## Hardcoded French Text Found

### LoyaltyCustomization.tsx (7 strings)
- "ROUE DE LA FORTUNE" → game.wheel.name
- "Jeu & personnalisation" (title) → customization.title
- "Retouchez le branding du jeu pour prolonger l'impact visuel du premium onboarding jusque dans l'expérience client finale." → customization.description
- "Sélectionnez votre jeu et personnalisez votre roue avec votre logo." → customization.instructions
- "Roue de la fortune" (game name) → already in context
- "Format actuellement diffusé à vos clients." → customization.previewDesc
- "Personnalisez votre roue" → customization.personalizeTitle
- "Ajoutez votre logo au centre de la roue." → customization.personalizeDesc
- "REMPLACER LE LOGO" → customization.replaceLogo
- "SÉLECTIONNEZ VOTRE LOGO" → customization.selectLogo
- "PNG, JPG, WebP ou GIF · 2 Mo max" → customization.logoRequirements
- "Retirer le logo" → customization.removeLogo
- "Paramètres enregistrés avec succès." → customization.savedSuccess
- "Erreur lors de l'enregistrement des paramètres." → customization.savedError
- "Enregistrer" → customization.save

### Settings.tsx (50+ strings)
Authentication & Profile:
- "le mot de passe actuel" → settings.password.current
- "le nouveau mot de passe" → settings.password.new
- "la confirmation du nouveau mot de passe" → settings.password.confirm
- "Masquer" → common.hide
- "Afficher" → common.show
- "Paramètres du compte" → settings.title (already exists, but used in JSX)
- "Gérez votre profil, votre sécurité et la facturation Stripe synchronisée dans Supabase." → settings.description

Profile Section:
- "Profil administrateur" → settings.profileSection.title
- "Identité du compte et coordonnées visibles dans votre espace premium." → settings.profileSection.description
- "Enregistrer les modifications" → settings.profileSection.save
- "Compte premium" → settings.profileSection.defaultName
- "Premium" → settings.profileSection.badge
- "Téléverser" → settings.profileSection.upload
- "Retirer" → settings.profileSection.remove

Profile Information:
- "Informations du profil" → settings.profile.title
- "Conservez un compte à jour sans alourdir la navigation sur cette page." → settings.profile.description
- "Nom complet" → settings.profile.fullName
- "Adresse e-mail" → settings.profile.email

Email Change:
- "Changer d'adresse e-mail" → settings.email.title
- "Saisissez une nouvelle adresse : Supabase enverra un lien de confirmation à cette adresse pour valider le changement." → settings.email.description
- "nouvelle@adresse.fr" → settings.email.placeholder
- "Mettre à jour" → settings.email.update
- "Envoi..." → settings.email.updating

Subscription Section:
- "Abonnement Stripe" → settings.billing.title
- "Statut de l'abonnement et changement de plan en un coup d'œil." → settings.billing.description
- "Période d'essai expirée" → settings.billing.trialExpired
- "Offre actuelle" → settings.billing.currentOffer
- "Votre essai gratuit de 7 jours est terminé. Souscrivez à un abonnement pour relancer votre jeu." → settings.billing.trialEndedMessage
- "Résiliation prévue en fin de période." → settings.billing.cancelledAtPeriodEnd
- "Renouvellement automatique selon le plan choisi." → settings.billing.autoRenewal
- "Changer d'abonnement via Stripe" → settings.billing.changeSubscription
- "Gérer l'abonnement" → settings.billing.manageSubscription
- "Ouverture du portail..." → settings.billing.openingPortal

Password Section:
- "Sécurité du mot de passe" → settings.passwordSecurity.title
- "Renforcez la sécurité du compte avec un mot de passe renouvelé et conforme." → settings.passwordSecurity.description
- "Mot de passe actuel" → settings.passwordSecurity.current
- "Nouveau mot de passe" → settings.passwordSecurity.new
- "Confirmer le nouveau mot de passe" → settings.passwordSecurity.confirm
- "Saisissez le mot de passe actuel" → settings.passwordSecurity.currentPlaceholder
- "Saisissez le nouveau mot de passe" → settings.passwordSecurity.newPlaceholder
- "Confirmez le nouveau mot de passe" → settings.passwordSecurity.confirmPlaceholder
- "Exigences du mot de passe :" → settings.passwordSecurity.requirements
- "8 caractères minimum" → settings.passwordSecurity.req1
- "Au moins une majuscule et une minuscule" → settings.passwordSecurity.req2
- "Au moins un chiffre" → settings.passwordSecurity.req3
- "Mettre à jour le mot de passe" → settings.passwordSecurity.update

Validation Messages (in handlePasswordChange):
- "Le mot de passe actuel est requis" → settings.passwordSecurity.errors.currentRequired
- "Le mot de passe doit contenir au moins 8 caractères" → settings.passwordSecurity.errors.tooShort
- "Le mot de passe doit contenir au moins une minuscule" → settings.passwordSecurity.errors.needsLowercase
- "Le mot de passe doit contenir au moins une majuscule" → settings.passwordSecurity.errors.needsUppercase
- "Le mot de passe doit contenir au moins un chiffre" → settings.passwordSecurity.errors.needsDigit
- "Les mots de passe ne correspondent pas" → settings.passwordSecurity.errors.mismatch
- "Mot de passe mis à jour avec succès." → settings.passwordSecurity.success

Social Password:
- "Définir un mot de passe" → settings.socialPassword.title
- "Votre compte a été créé via un service tiers (Google, Apple, etc.). Définissez un mot de passe pour pouvoir aussi vous connecter avec votre e-mail." → settings.socialPassword.description
- "Nouveau mot de passe" → settings.socialPassword.newPassword
- "Confirmer le mot de passe" → settings.socialPassword.confirm
- "Saisissez le nouveau mot de passe" → settings.socialPassword.newPlaceholder
- "Confirmez le nouveau mot de passe" → settings.socialPassword.confirmPlaceholder
- "Enregistrement..." → settings.socialPassword.saving
- "Enregistrer le mot de passe" → settings.socialPassword.save
- "Annuler" → common.cancel

Plan Modal:
- "Choisir un forfait" → settings.planModal.title
- "Sélectionnez le forfait qui vous convient:" → settings.planModal.description
- "Annuler" → common.cancel

Toast Messages:
- "Veuillez saisir une adresse e-mail." → validation.emailRequired
- "Adresse e-mail invalide." → validation.emailInvalid
- "Cette adresse est identique à votre e-mail actuel." → validation.emailSameAsCurrent
- "Supabase n'est pas configuré." → error.supabaseNotConfigured
- "Trop de tentatives. Supabase bloque les changements d'e-mail pendant ~1 heure. Réessaie plus tard ou utilise un autre navigateur." → error.emailRateLimit
- "Impossible de mettre à jour l'e-mail." → error.emailUpdateFailed
- "E-mail de confirmation envoyé à {email}." → success.emailConfirmationSent
- "Erreur inattendue." → error.unexpected

Password Validation Toasts:
- "Le mot de passe doit contenir au moins 8 caractères." → validation.passwordTooShort
- "Le mot de passe doit contenir majuscule, minuscule et chiffre." → validation.passwordWeak
- "Les mots de passe ne correspondent pas." → validation.passwordMismatch

Social Password Toasts:
- "Mot de passe défini. Vous pouvez maintenant vous connecter avec votre e-mail." → settings.socialPassword.setSuccess
- "Photo de profil prête à être enregistrée." → settings.avatar.readyToSave
- "Photo de profil supprimée. Enregistrez pour confirmer." → settings.avatar.removed

Billing Error Messages:
- "Supabase n'est pas configuré pour charger la facturation." → error.billingNotConfigured
- "Impossible de charger la facturation." → error.billingLoadFailed
- "Session invalide ou expirée." → error.sessionInvalid
- "Impossible d'ouvrir le portail Stripe." → error.stripPortalFailed
- "Impossible d'ouvrir Stripe." → error.stripeCheckoutFailed

### GoogleReviews.tsx (15+ strings)
- "Merci {name} pour votre avis ! Nous sommes ravis que votre expérience ait été positive. À très bientôt." → googleReviews.defaultTemplate
- "Synchronisez la note, les avis récents et votre stratégie de réponse automatique dans une expérience alignée avec l'onboarding premium." → googleReviews.description
- "Rechercher un établissement" → googleReviews.searchLabel
- "Tapez un nom, une adresse…" → googleReviews.searchPlaceholder
- "Établissement configuré dans Business" → googleReviews.lockedPlaceLabel
- "Pour changer le Google Place ID, modifiez la fiche Business." → googleReviews.changeInBusiness
- "Ouvrir Business" → googleReviews.openBusiness
- "Synchronisation…" → googleReviews.syncing
- "Synchroniser" → googleReviews.sync
- "Impossible de synchroniser Google Places" → error.googlePlacesSyncFailed
- "Erreur lors de la synchronisation Google Places (HTTP {status})" → error.googlePlacesSyncHttp
- "Impossible de sauvegarder le Google Place ID" → error.googlePlaceIdSaveFailed
- "Cliquez sur Synchroniser pour récupérer la note et les derniers avis Google." → googleReviews.emptyState
- "Note Google" → googleReviews.ratingLabel
- "{count} avis" → googleReviews.reviewCount
- "Nombre d'avis indisponible" → googleReviews.reviewCountUnavailable

### Topbar.tsx (11 strings)
- "À faire maintenant" → nav.topbar.todoNow
- "Tableau de bord" → nav.topbar.dashboard
- "Accueil & performance" → nav.topbar.loyaltyPerformance
- "Configuration du jeu" → nav.topbar.gameConfig
- "Actions à réaliser" → nav.topbar.loyaltyActions
- "Jeu & personnalisation" → nav.topbar.customization
- "Gains & Conditions" → nav.topbar.gains
- "Aperçu & test" → nav.topbar.preview
- "Gérer les avis" → nav.topbar.googleReviews
- "Communications clients" → nav.topbar.communications
- "Mes utilisateurs" → nav.topbar.users
- "Business" → nav.topbar.business
- "Compte" → nav.topbar.account
- "FAQ" → nav.topbar.faq
- "Paramètres" → nav.topbar.settings
- "Contactez-nous" → nav.topbar.contactUs
- "QR Code" → nav.topbar.qrCode
- "Mon Code PIN" → nav.topbar.myPin

### custom-login.tsx (40+ strings)
Authentication Steps:
- "Veuillez renseigner votre adresse e-mail." → auth.emailRequired
- "Veuillez renseigner votre mot de passe." → auth.passwordRequired
- "Veuillez renseigner votre nom complet." → auth.fullNameRequired
- "Veuillez renseigner votre numéro de téléphone." → auth.phoneRequired
- "Le numéro de téléphone renseigné est invalide." → auth.phoneInvalid
- "Les mots de passe saisis ne correspondent pas." → auth.passwordMismatch
- "Compte créé avec succès. Confirmez maintenant votre numéro pour finaliser l'accès à l'espace admin." → auth.signupSuccess
- "Impossible de finaliser votre connexion pour le moment." → error.signinFailed
- "Impossible de créer votre compte pour le moment." → error.signupFailed
- "Erreur de connexion Google" → error.googleSigninFailed
- "Impossible d'envoyer le lien de réinitialisation pour le moment." → error.resetPasswordFailed
- "Nous venons de vous envoyer un lien de réinitialisation à cette adresse." → auth.resetPasswordSent

UI Labels:
- "Fermer" → common.close
- "Connexion" → auth.signin
- "Inscription" → auth.signup
- "Adresse e-mail" → auth.email
- "Mot de passe" → auth.password
- "Nom complet" → auth.fullName
- "Téléphone" → auth.phone
- "Confirmer le mot de passe" → auth.confirmPassword
- "Rester connecté" → auth.rememberMe
- "Mot de passe oublié ?" → auth.forgotPassword
- "Votre mot de passe" → auth.passwordPlaceholder
- "Créez un mot de passe" → auth.createPasswordPlaceholder
- "Confirmez le mot de passe" → auth.confirmPasswordPlaceholder
- "vous@exemple.com" → auth.emailPlaceholder
- "Camille Martin" → auth.namePlaceholder
- "+33 6 12 34 56 78" → auth.phonePlaceholder
- "Continuer" → auth.continue
- "Se connecter" → auth.signin
- "Créer mon compte" → auth.createAccount
- "Connexion..." → auth.signingIn
- "Création..." → auth.creating
- "Continuer avec Google" → auth.continueWithGoogle
- "Créer avec Google" → auth.createWithGoogle
- "Pas encore de compte ? " → auth.noAccount
- "S'inscrire" → auth.signup
- "Vous avez déjà un compte ? " → auth.hasAccount
- "Accédez à votre espace" → auth.accessYourSpace
- "Créez votre compte" → auth.createYourAccount
- "Oublié ?" → auth.forgotPasswordShort
- "Google" → brand.google
- "ou" → common.or

## Translation Keys to Add

### Common Keys (Reusable)
- common.show
- common.hide
- common.cancel
- common.close
- common.or
- common.save

### Validation Keys
- validation.emailRequired
- validation.emailInvalid
- validation.emailSameAsCurrent
- validation.passwordTooShort
- validation.passwordWeak
- validation.passwordMismatch
- validation.phoneRequired
- validation.phoneInvalid
- validation.fullNameRequired

### Error Keys
- error.unexpected
- error.supabaseNotConfigured
- error.billingNotConfigured
- error.billingLoadFailed
- error.sessionInvalid
- error.stripPortalFailed
- error.stripeCheckoutFailed
- error.emailUpdateFailed
- error.emailRateLimit
- error.googlePlacesSyncFailed
- error.googlePlacesSyncHttp
- error.googlePlaceIdSaveFailed
- error.signinFailed
- error.signupFailed
- error.googleSigninFailed
- error.resetPasswordFailed

### Success/Info Keys
- success.emailConfirmationSent

### Authentication Keys
- auth.signin
- auth.signup
- auth.email
- auth.password
- auth.fullName
- auth.phone
- auth.confirmPassword
- auth.rememberMe
- auth.forgotPassword
- auth.forgotPasswordShort
- auth.passwordPlaceholder
- auth.createPasswordPlaceholder
- auth.confirmPasswordPlaceholder
- auth.emailPlaceholder
- auth.namePlaceholder
- auth.phonePlaceholder
- auth.continue
- auth.createAccount
- auth.signingIn
- auth.creating
- auth.continueWithGoogle
- auth.createWithGoogle
- auth.noAccount
- auth.hasAccount
- auth.accessYourSpace
- auth.createYourAccount
- auth.emailRequired
- auth.passwordRequired
- auth.fullNameRequired
- auth.phoneRequired
- auth.phoneInvalid
- auth.passwordMismatch
- auth.signupSuccess
- auth.resetPasswordSent

### Brand Keys
- brand.google

### Navigation Keys (Topbar)
- nav.topbar.todoNow
- nav.topbar.dashboard
- nav.topbar.loyaltyPerformance
- nav.topbar.gameConfig
- nav.topbar.loyaltyActions
- nav.topbar.customization
- nav.topbar.gains
- nav.topbar.preview
- nav.topbar.googleReviews
- nav.topbar.communications
- nav.topbar.users
- nav.topbar.business
- nav.topbar.account
- nav.topbar.faq
- nav.topbar.settings
- nav.topbar.contactUs
- nav.topbar.qrCode
- nav.topbar.myPin

### Customization Keys
- customization.title
- customization.description
- customization.instructions
- customization.previewDesc
- customization.personalizeTitle
- customization.personalizeDesc
- customization.replaceLogo
- customization.selectLogo
- customization.logoRequirements
- customization.removeLogo
- customization.save
- customization.savedSuccess
- customization.savedError

### Settings Keys
- settings.title (verify existing)
- settings.description
- settings.profileSection.title
- settings.profileSection.description
- settings.profileSection.save
- settings.profileSection.defaultName
- settings.profileSection.badge
- settings.profileSection.upload
- settings.profileSection.remove
- settings.profile.title
- settings.profile.description
- settings.profile.fullName
- settings.profile.email
- settings.email.title
- settings.email.description
- settings.email.placeholder
- settings.email.update
- settings.email.updating
- settings.billing.title
- settings.billing.description
- settings.billing.trialExpired
- settings.billing.currentOffer
- settings.billing.trialEndedMessage
- settings.billing.cancelledAtPeriodEnd
- settings.billing.autoRenewal
- settings.billing.changeSubscription
- settings.billing.manageSubscription
- settings.billing.openingPortal
- settings.passwordSecurity.title
- settings.passwordSecurity.description
- settings.passwordSecurity.current
- settings.passwordSecurity.new
- settings.passwordSecurity.confirm
- settings.passwordSecurity.currentPlaceholder
- settings.passwordSecurity.newPlaceholder
- settings.passwordSecurity.confirmPlaceholder
- settings.passwordSecurity.requirements
- settings.passwordSecurity.req1
- settings.passwordSecurity.req2
- settings.passwordSecurity.req3
- settings.passwordSecurity.update
- settings.passwordSecurity.errors.currentRequired
- settings.passwordSecurity.errors.tooShort
- settings.passwordSecurity.errors.needsLowercase
- settings.passwordSecurity.errors.needsUppercase
- settings.passwordSecurity.errors.needsDigit
- settings.passwordSecurity.errors.mismatch
- settings.passwordSecurity.success
- settings.socialPassword.title
- settings.socialPassword.description
- settings.socialPassword.newPassword
- settings.socialPassword.confirm
- settings.socialPassword.newPlaceholder
- settings.socialPassword.confirmPlaceholder
- settings.socialPassword.saving
- settings.socialPassword.save
- settings.socialPassword.setSuccess
- settings.avatar.readyToSave
- settings.avatar.removed
- settings.planModal.title
- settings.planModal.description
- settings.password.current
- settings.password.new
- settings.password.confirm

### Google Reviews Keys
- googleReviews.defaultTemplate
- googleReviews.description
- googleReviews.searchLabel
- googleReviews.searchPlaceholder
- googleReviews.lockedPlaceLabel
- googleReviews.changeInBusiness
- googleReviews.openBusiness
- googleReviews.syncing
- googleReviews.sync
- googleReviews.emptyState
- googleReviews.ratingLabel
- googleReviews.reviewCount
- googleReviews.reviewCountUnavailable

## Refactoring Priority

### High Priority (Complete Coverage Required)
1. ✅ Settings.tsx - 50+ strings
2. ✅ LoyaltyCustomization.tsx - 15 strings
3. ✅ GoogleReviews.tsx - 15+ strings
4. ✅ custom-login.tsx - 40+ strings
5. ✅ Topbar.tsx - 18 strings

### Medium Priority (Additional Pages)
6. FAQ.tsx
7. Account.tsx
8. LoyaltyActions.tsx

## Status Summary
- Total Hardcoded French Strings Found: 140+
- Translation Keys to Add: 130+
- Files to Refactor: 5 (high priority)
- Estimated Coverage Gain: 100% for critical pages

## Next Steps
1. Add all new translation keys to LanguageContext.tsx
2. Refactor Settings.tsx to use translation system
3. Refactor LoyaltyCustomization.tsx
4. Refactor GoogleReviews.tsx
5. Refactor custom-login.tsx
6. Refactor Topbar.tsx
7. Audit remaining pages (FAQ, Account, LoyaltyActions)
8. Verify 100% coverage with language switcher testing
