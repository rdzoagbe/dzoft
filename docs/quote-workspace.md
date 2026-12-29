# DZOFT : refonte Devis (workspace, éditeur 3 zones, versions)

Maquette approuvée le 29 décembre 2026. Le devis reste **une ligne `quotes`** (et, une fois
accepté, le projet, comme aujourd'hui) : aucune donnée existante n'est réécrite.

## Ce qui change

1. **Liste workspace** (Admin › Devis) : statistiques (en attente de réponse, à relancer,
   accepté ce mois, brouillons), filtres par statut, recherche, et par devis : client,
   statut, montant, **prochaine action**. Statuts : brouillon / envoyé / vu / accepté /
   refusé / expiré, **dérivés** de l'existant (`status`, `shared`, `sent_at`,
   `accepted_at`, date de validité) — les anciens devis s'affichent correctement sans
   migration.
2. **Créer** : trois entrées vers le même éditeur — *Depuis un brief* (analyseur
   déterministe existant), *Depuis un modèle* (site, app, lancement commerce, vidéo 3D,
   réseaux sociaux, fidélité ; lignes aux prix du Catalogue unique, packs absorbants,
   mensuel séparé), *Manuel* (page blanche). Annuler ne crée rien.
3. **Éditeur 3 zones** : zone 1 client + brief + questions avant envoi (+ sur-devis non
   chiffré), zone 2 le devis éditable habituel, zone 3 aperçu client en direct ; barre
   collante total unique / acompte / mensuel séparé. Sur petit écran, les zones se
   replient et la barre collante reste.
4. **Envoi** : « Relire & envoyer » ouvre une relecture (total, acompte/solde, mensuel,
   validité 15/30/60 jours, questions restantes signalées), puis envoie par les chemins
   existants seulement : espace client (notification habituelle), e-mail préparé
   (Hotmail, Roland appuie sur Envoyer), WhatsApp préparé. **Aucun envoi automatique.**
5. **Version verrouillée** : confirmer l'envoi verrouille la version (`data.qw.lockedAt`) ;
   un devis déjà envoyé/partagé (y compris avant cette refonte) est verrouillé aussi.
   Réviser = **Dupliquer en version N+1** : même numéro, copie modifiable en brouillon,
   validité fraîche ; la version envoyée ne change jamais sous les yeux du client.
   Le client voit « version révisée » sur la v2.
6. **Vue client** (espace) : accepter (signature par code existante), poser une question
   directement sur la page du devis (message lié au devis, réponse dans Messages),
   questions de finalisation affichées, et après acceptation le bouton « Payer
   l'acompte » vers les paiements existants (lien de paiement / RIB, déclaration de
   paiement). Ouvrir le devis le marque « vu » côté admin (voir migration).
7. **Après acceptation** (fiche projet) : « Créer projet + suivi + préparer l'acompte »
   en un clic — étapes reprises des lignes acceptées (sans rien retirer ni décocher),
   suivi mensuel démarré seulement pour une ligne de suivi (jamais pour les réseaux
   sociaux, qui sont un engagement de service), mot de bienvenue si vide, puis la
   fenêtre de demande d'acompte existante. **La facture d'acompte reste émise à
   réception du paiement** (règle existante, CGI art. 289 — voir
   `docs/accepted-invoices.md`) : le clic prépare la demande, il n'émet pas de facture
   et n'envoie rien tout seul.
8. **Catalogue** : source unique inchangée (`assets/pricing-catalogue.js`) ; les modèles
   et l'éditeur puisent dedans, identifiants stables, surcharges du propriétaire par id.

Règles d'argent inchangées et testées : mensuel toujours séparé de l'acompte, pack
absorbe ses composants (jamais de double comptage), flyer recto XOR recto-verso,
3D 900–1 500 € ≤ 30 s + 400–700 €/tranche en fourchette interne, réseaux sociaux pack
défini 300 €/mois (8 posts + 4 stories + 1 reel + rapport, minimum 3 mois), impression
exclue (gestion +15 % en option), fichiers sources éditables +30 % en option, photo /
pub / événementiel / merch détectés « sur devis », jamais chiffrés automatiquement,
brief vague = milieu de fourchette + questions.

## Migration (additive, à appliquer par Roland — pas appliquée depuis le code)

`supabase/migrations/20261229120000_quote_workspace.sql` ajoute seulement :
`quotes.viewed_at`, `version` (défaut 1), `supersedes_id`, `sent_snapshot`,
`brief_snapshot` (privé, jamais renvoyé au client), et les RPC
`my_mark_quote_viewed` / `portal_mark_quote_viewed` (le client ne peut horodater que
son propre devis partagé, une fois).

Sans la migration, tout fonctionne sauf l'horodatage « vu » (l'appel échoue en silence
côté client, les statuts restent dérivés) et les colonnes d'audit. Ordre de mise en
service recommandé : appliquer la migration → vérifier → fusionner/déployer les pages.
Aucune migration destructive, aucun devis existant modifié.

## Reporté (phases suivantes)

- Relance automatique douce si non vu sous 3 jours (maquette écran 4) : aujourd'hui la
  liste signale « à relancer », l'envoi reste un geste de Roland.
- Instantané privé du brief en colonne (`brief_snapshot` prévu par la migration, pas
  encore écrit par les pages ; les questions vivent dans `data.qw.questions`).
- Assist IA du brief (Phase D) et polish du calculateur public (Phase E), inchangés.

## Tests

`tests/quote-workspace.test.cjs` : statuts dérivés (dont anciens devis), prochaine
action, statistiques, filtres/recherche, modèles aux prix du Catalogue (lancement =
1 530 € + 300 €/mois), verrouillage et duplication v2, plan d'acceptation idempotent,
câblage des pages (liste, 3 entrées, éditeur 3 zones, relecture avant envoi, question
client, un-clic après acceptation) et migration additive.
