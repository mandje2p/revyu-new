# Complete Translation Keys Reference

## All 160+ Translation Keys by Category

### Common UI Elements (6 keys)
```
common.show           - Show / Afficher / Mostrar
common.hide           - Hide / Masquer / Ocultar
common.cancel         - Cancel / Annuler / Cancelar
common.close          - Close / Fermer / Cerrar
common.or             - or / ou / o
common.save           - Save / Enregistrer / Guardar
```

### Validation Messages (9 keys)
```
validation.emailRequired        - Please enter an email address
validation.emailInvalid         - Invalid email address
validation.emailSameAsCurrent   - Email same as current
validation.passwordTooShort     - Password must be 8+ characters
validation.passwordWeak         - Password must contain uppercase, lowercase, digit
validation.passwordMismatch     - Passwords do not match
validation.phoneRequired        - Please enter phone number
validation.phoneInvalid         - Invalid phone number
validation.fullNameRequired     - Please enter full name
```

### Error Messages (16 keys)
```
error.unexpected                - Unexpected error
error.supabaseNotConfigured     - Supabase not configured
error.billingNotConfigured      - Billing not configured
error.billingLoadFailed         - Unable to load billing
error.sessionInvalid            - Invalid or expired session
error.stripPortalFailed         - Unable to open Stripe portal
error.stripeCheckoutFailed      - Unable to open Stripe
error.emailUpdateFailed         - Unable to update email
error.emailRateLimit            - Rate limit on email changes
error.googlePlacesSyncFailed    - Google Places sync failed
error.googlePlacesSyncHttp      - Google Places sync HTTP error
error.googlePlaceIdSaveFailed   - Unable to save Google Place ID
error.signinFailed              - Sign in failed
error.signupFailed              - Sign up failed
error.googleSigninFailed        - Google sign in failed
error.resetPasswordFailed       - Password reset failed
```

### Authentication (34 keys)
```
auth.signin                    - Sign In
auth.signup                    - Sign Up
auth.email                     - Email Address
auth.password                  - Password
auth.fullName                  - Full Name
auth.phone                     - Phone
auth.confirmPassword           - Confirm Password
auth.rememberMe                - Stay signed in
auth.forgotPassword            - Forgot password?
auth.forgotPasswordShort       - Forgot?
auth.passwordPlaceholder       - Your password
auth.createPasswordPlaceholder - Create a password
auth.confirmPasswordPlaceholder- Confirm the password
auth.emailPlaceholder          - you@example.com
auth.namePlaceholder           - John Doe
auth.phonePlaceholder          - +1 555 123 4567
auth.continue                  - Continue
auth.createAccount             - Create my account
auth.signingIn                 - Signing in...
auth.creating                  - Creating...
auth.continueWithGoogle        - Continue with Google
auth.createWithGoogle          - Create with Google
auth.noAccount                 - Don't have an account yet?
auth.hasAccount                - Already have an account?
auth.accessYourSpace           - Access your space
auth.createYourAccount         - Create your account
auth.emailRequired             - Please enter email
auth.passwordRequired          - Please enter password
auth.fullNameRequired          - Please enter full name
auth.phoneRequired             - Please enter phone
auth.phoneInvalid              - Invalid phone number
auth.passwordMismatch          - Passwords don't match
auth.signupSuccess             - Account created successfully
auth.resetPasswordSent         - Reset link sent
```

### Navigation - Topbar (18 keys)
```
nav.topbar.todoNow            - To Do Now
nav.topbar.dashboard          - Dashboard
nav.topbar.loyaltyPerformance - Home & Performance
nav.topbar.gameConfig         - Game Configuration
nav.topbar.loyaltyActions     - Actions to Perform
nav.topbar.customization      - Game & Customization
nav.topbar.gains              - Gains & Conditions
nav.topbar.preview            - Preview & Test
nav.topbar.googleReviews      - Manage Reviews
nav.topbar.communications     - Client Communications
nav.topbar.users              - My Users
nav.topbar.business           - Business
nav.topbar.account            - Account
nav.topbar.faq                - FAQ
nav.topbar.settings           - Settings
nav.topbar.contactUs          - Contact Us
nav.topbar.qrCode             - QR Code
nav.topbar.myPin              - My PIN Code
```

### Customization Page (13 keys)
```
customization.title           - Game & Customization
customization.description     - Fine-tune branding...
customization.instructions    - Select game and customize
customization.previewDesc     - Current format for customers
customization.personalizeTitle- Customize your wheel
customization.personalizeDesc - Add logo to center
customization.replaceLogo     - REPLACE LOGO
customization.selectLogo      - SELECT YOUR LOGO
customization.logoRequirements- PNG, JPG, WebP or GIF · 2 MB max
customization.removeLogo      - Remove logo
customization.save            - Save
customization.savedSuccess    - Settings saved successfully
customization.savedError      - Error saving settings
```

### Settings Page (48 keys)
```
settings.description                      - Settings description text
settings.profileSection.title             - Admin Profile
settings.profileSection.description       - Profile description
settings.profileSection.save              - Save Changes
settings.profileSection.defaultName       - Premium Account
settings.profileSection.badge             - Premium
settings.profileSection.upload            - Upload
settings.profileSection.remove            - Remove

settings.profile.title                    - Profile Information
settings.profile.description              - Profile info description
settings.profile.fullName                 - Full Name
settings.profile.email                    - Email Address

settings.email.title                      - Change Email Address
settings.email.description                - Email change instructions
settings.email.placeholder                - new@address.com
settings.email.update                     - Update
settings.email.updating                   - Sending...

settings.billing.title                    - Stripe Subscription
settings.billing.description              - Billing description
settings.billing.trialExpired             - Trial Expired
settings.billing.currentOffer             - Current Offer
settings.billing.trialEndedMessage        - Trial ended message
settings.billing.cancelledAtPeriodEnd     - Cancellation at period end
settings.billing.autoRenewal              - Auto renewal message
settings.billing.changeSubscription       - Change subscription
settings.billing.manageSubscription       - Manage Subscription
settings.billing.openingPortal            - Opening portal...

settings.passwordSecurity.title           - Password Security
settings.passwordSecurity.description     - Password security description
settings.passwordSecurity.current         - Current Password
settings.passwordSecurity.new             - New Password
settings.passwordSecurity.confirm         - Confirm New Password
settings.passwordSecurity.currentPlaceholder   - Enter current password
settings.passwordSecurity.newPlaceholder      - Enter new password
settings.passwordSecurity.confirmPlaceholder  - Confirm new password
settings.passwordSecurity.requirements        - Password Requirements
settings.passwordSecurity.req1             - 8 characters minimum
settings.passwordSecurity.req2             - Uppercase and lowercase
settings.passwordSecurity.req3             - At least one digit
settings.passwordSecurity.update           - Update Password
settings.passwordSecurity.errors.currentRequired  - Current password required
settings.passwordSecurity.errors.tooShort       - Too short error
settings.passwordSecurity.errors.needsLowercase - Needs lowercase error
settings.passwordSecurity.errors.needsUppercase - Needs uppercase error
settings.passwordSecurity.errors.needsDigit     - Needs digit error
settings.passwordSecurity.errors.mismatch       - Mismatch error
settings.passwordSecurity.success         - Password updated successfully

settings.socialPassword.title             - Set a Password
settings.socialPassword.description       - Social password description
settings.socialPassword.newPassword       - New Password
settings.socialPassword.confirm           - Confirm Password
settings.socialPassword.newPlaceholder    - Enter new password
settings.socialPassword.confirmPlaceholder- Confirm new password
settings.socialPassword.saving            - Saving...
settings.socialPassword.save              - Save Password
settings.socialPassword.setSuccess        - Password set successfully

settings.avatar.readyToSave               - Profile picture ready to save
settings.avatar.removed                   - Profile picture deleted

settings.planModal.title                  - Choose a Plan
settings.planModal.description            - Plan selection description

settings.password.current                 - the current password
settings.password.new                     - the new password
settings.password.confirm                 - confirmation of the new password
```

### Google Reviews (13 keys)
```
googleReviews.defaultTemplate      - Default reply template
googleReviews.description          - Page description
googleReviews.searchLabel          - Search for establishment
googleReviews.searchPlaceholder    - Type name, address...
googleReviews.lockedPlaceLabel     - Establishment configured
googleReviews.changeInBusiness     - Change in Business listing
googleReviews.openBusiness         - Open Business
googleReviews.syncing              - Syncing...
googleReviews.sync                 - Sync
googleReviews.emptyState           - Click sync to retrieve reviews
googleReviews.ratingLabel          - Google Rating
googleReviews.reviewCount          - {count} reviews
googleReviews.reviewCountUnavailable- Reviews count unavailable
```

### Game Names (1 key)
```
game.wheel.name                    - FORTUNE WHEEL / ROUE DE LA FORTUNE / RUEDA DE LA FORTUNA
```

### Success Messages (1 key)
```
success.emailConfirmationSent      - Confirmation email sent to {email}
```

### Brand (1 key)
```
brand.google                       - Google
```

---

## Usage Examples

### Simple Text
```typescript
<button>{t("common.save")}</button>
// Renders: Save / Enregistrer / Guardar
```

### With Dynamic Values
```typescript
const message = t("googleReviews.reviewCount").replace("{count}", reviewCount);
// If count = 5: "5 reviews" / "5 avis" / "5 reseñas"
```

### Conditional Text
```typescript
{billingAccess.isTrialExpired && <div>{t("settings.billing.trialExpired")}</div>}
```

### Placeholder
```typescript
<input placeholder={t("auth.emailPlaceholder")} />
// Renders: you@example.com / vous@exemple.com / tu@ejemplo.com
```

---

## Language Statistics

| Category | Keys | EN | FR | ES |
|----------|------|----|----|-----|
| Common | 6 | ✓ | ✓ | ✓ |
| Validation | 9 | ✓ | ✓ | ✓ |
| Errors | 16 | ✓ | ✓ | ✓ |
| Authentication | 34 | ✓ | ✓ | ✓ |
| Navigation | 18 | ✓ | ✓ | ✓ |
| Customization | 13 | ✓ | ✓ | ✓ |
| Settings | 48 | ✓ | ✓ | ✓ |
| Google Reviews | 13 | ✓ | ✓ | ✓ |
| Game Names | 1 | ✓ | ✓ | ✓ |
| Success Messages | 1 | ✓ | ✓ | ✓ |
| Brand | 1 | ✓ | ✓ | ✓ |
| **TOTAL** | **160** | **✓** | **✓** | **✓** |

---

## File Location

All keys are defined in: `/home/user/revyu-new/src/contexts/LanguageContext.tsx`

Access them in components with:
```typescript
import { useLanguage } from '../contexts/LanguageContext';

const { t } = useLanguage();
const translatedText = t("key.name");
```

---

Generated: 2026-09-22
