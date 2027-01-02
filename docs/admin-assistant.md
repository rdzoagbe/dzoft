# Assistant de l’admin (2 janv. 2027)

Page `#/assistant` (entrée « Assistant » de la navigation, comme les autres) : Roland écrit la demande d’un client, l’assistant lit le projet et ses tarifs, puis propose comment la traiter.
**Éteint** : ni la fonction ni la migration ne sont installées dans Supabase, et aucune clé n’existe.

## Ce qu’il peut faire
- Lire seulement : liste des projets, un projet (devis signé, exclusions, étapes, demandes, paiements, 20 derniers messages, journal), demandes reçues, tarifs.
- Aucun outil ne modifie, n’envoie, ne signe ou ne facture. Ses réponses ne sont enregistrées nulle part.

## Ce qui part chez Anthropic
- Noms, entreprises et adresses connus, e-mails, téléphones, liens et comptes bancaires sont remplacés avant l’envoi. Un texte libre peut encore contenir
  une information personnelle : données réduites, **pas anonymes**.
- Jamais envoyés : notes et coordonnées de la fiche client, mots de passe du projet, documents, dépôt GitHub, adresse IP de signature.
- Modèle `claude-opus-5-5` : conversations non conservées par défaut ; `claude-opus-5-6` impose 30 jours
  (https://platform.claude.com/docs/en/manage-claude/api-and-data-retention, lu le 2 janv. 2027). Ne pas changer de modèle sans revoir le texte ci-dessous.
- Contrat : https://www.anthropic.com/legal/commercial-terms (pas d’entraînement sur les contenus, accord de traitement des données inclus, clauses contractuelles types).

## Pour l’allumer, dans cet ordre
1. Texte approuvé par Roland et publié en français et en anglais le 2 janv. 2027 (relecture du juriste conseillée). **Reste : prévenir les clients actuels.**
2. Roland crée son compte sur https://platform.claude.com, y fixe une limite de dépense mensuelle, et saisit la clé dans Supabase › Edge Functions › Secrets :
   `ANTHROPIC_API_KEY`. Jamais dans le chat ni dans Git.
3. Appliquer `20270102090000_assistant_usage.sql` (test `tests/assistant-usage.sql`), déployer `admin-assistant` (Verify JWT activé).
4. Secret `ASSISTANT_ENABLED` = `yes` ; `ASSISTANT_DAILY_LIMIT` au choix (20 par défaut).
5. Une vraie question avec Roland, vérifier le coût, puis ajouter l’entrée au menu s’il le souhaite.

Pour éteindre : retirer `ASSISTANT_ENABLED`.

## Texte publié le 2 janv. 2027
Confidentialité, article 3 : « Analyser une demande avec un outil d’intelligence artificielle, pour préparer ma réponse ou un devis : intérêt légitime, organiser et
préparer le travail. Aucune décision n’est prise automatiquement : je relis et je décide. »

Confidentialité, article 5 : « Anthropic Ireland, Limited · Assistant d’intelligence artificielle réservé à DZOFT : contenu utile du projet (devis, demandes,
messages, étapes, montants). Les noms et coordonnées connus sont masqués avant l’envoi ; un texte libre peut encore contenir une information personnelle. Anthropic
s’engage à ne pas entraîner ses modèles avec ces contenus. · Traitement possible hors de l’Union européenne, notamment aux États-Unis, encadré par les clauses
contractuelles types. »

CGV, article 15 : « Elles sont hébergées en France (Supabase, région Paris). Certains prestataires, dont un outil d’intelligence artificielle, peuvent en traiter une
partie hors de l’Union européenne : voir la politique de confidentialité. »
