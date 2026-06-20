# Debug Session: send-phone-otp-500
- **Status**: [OPEN]
- **Issue**: `api/send-phone-otp` renvoie `500` pendant la verification SMS.
- **Debug Server**: pending
- **Log File**: .dbg/trae-debug-log-send-phone-otp-500.ndjson

## Reproduction Steps
1. Se connecter avec un compte non verifie.
2. Aller sur `/verify-phone`.
3. Saisir un numero.
4. Cliquer sur `Envoyer le code`.
5. Observer la reponse `500` sur `api/send-phone-otp`.

## Hypotheses & Verification
| ID | Hypothesis | Likelihood | Effort | Evidence |
|----|------------|------------|--------|----------|
| A | La requete Vercel vers `phone_otps` echoue car la table/migration n'est pas disponible sur le projet Supabase cible. | High | Low | Pending |
| B | Les variables d'environnement serveur Supabase sur Vercel pointent vers un autre projet que celui migre. | High | Low | Pending |
| C | La lecture RLS de `phone_otps` ou la lecture du profil echoue avec le token du user connecte. | Med | Med | Pending |
| D | L'API Vercel n'a pas la configuration serveur attendue (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SMSPARTNER_API_KEY`). | Med | Low | Pending |

## Log Evidence
- Pending instrumentation.

## Verification Conclusion
- Pending.
