# DZOFT : site, espace client et outil de gestion

Roland Dzoagbe a demandé (10 nov. 2026) des réponses en anglais, simples et sans jargon ; le site et l’admin restent en français.
Fusion (18 nov. 2026, choix de Roland) : quand tout est vert (CI, revue traitée, tests locaux), fusionner sans attendre son accord
et le prévenir ensuite ; demander d’abord pour ce qui touche ses comptes, les règles d’argent ou les textes juridiques. Il valide ce qui touche
à ses comptes (Google, Supabase, Revolut, OVH…) ; toi, tu fais le code et tu le guides pas à pas.

## L'entreprise
- **DZOFT** est le nom commercial de **Roland Dzoagbe, entrepreneur individuel** (micro-entreprise),
  93140 Bondy. SIREN 104 838 727, SIRET 104 838 727 00014. TVA non applicable, art. 293 B du CGI.
- Contact public : contact@dzoft.com · 07 82 88 46 46 (WhatsApp), la même adresse partout (site, mentions, CGV, PDF, carte, fiche de remise) depuis le
  28 déc. 2026 (boîte Zimbra Starter offerte par OVH, créée et testée par Roland) ; avant, dzoft.pro@outlook.com (à garder ouverte : CGV archivées 2026-12, anciens
  documents, contact des services de notification dans `owner-push`) ; les CGV archivées 2026-10 et 2026-11 gardent la leur. Jamais d’adresse personnelle dans un fichier
  public, images et PDF compris (`tests/public-contact-address.test.cjs`). roland.dzoagbe@hotmail.com reste l’identifiant admin
  (second facteur indispensable), la boîte des boutons « Mon e-mail » et celle qui reçoit les alertes de Roland. Expéditeur des e-mails automatiques depuis le
  28 déc. 2026 : contact@dzoft.com (`SENDER_EMAIL`, domaine authentifié dans Brevo : DKIM et DMARC dans la zone OVH, envoi vérifié) ; même adresse saisie par Roland
  dans Supabase Auth › SMTP. Réponses des clients et copie cachée des factures arrivent donc dans la boîte OVH.
- Offres (prix relevés le 13 déc. 2026, choix de Roland) : page de présentation dès 300 €, site vitrine dès 600 €, PWA dès 1 000 €,
  application mobile dès 2 000 €, suivi mensuel dès 25 €/mois pour un site et dès 50 €/mois pour une application.
- Paiement des nouveaux devis (13 déc. 2026, choix de Roland) : moins de 500 €, tout est réglé avant le démarrage ; à partir de 500 €,
  50 % avant le démarrage et le solde à la livraison. L’éditeur de devis l’applique seul aux nouveaux devis (`DzoftPaymentRule`, case cachée
  `depauto`, coupée dès que Roland saisit un pourcentage) ; un devis signé garde son pourcentage. Test `tests/payment-rule.test.cjs`.
- TVA (23 déc. 2026, demande de Roland après un brouillon à 540 € au lieu de 450 €) : dans l’éditeur de devis, décocher « Franchise de TVA » demande
  confirmation, et « Nouveau devis » recoche toujours la case. E2e « VAT box ».
- « Supprimer ce brouillon » (23 déc. 2026, demande de Roland) : dans l’éditeur, seulement pour un devis jamais envoyé, partagé ni signé (état relu juste avant) ;
  confirmation, puis corbeille (restaurable). E2e « a draft can be deleted ».
  Même bouton « Supprimer » sur chaque brouillon de la liste Marketing (même règle, relue juste avant, corbeille), jamais sur un supplément. E2e « its own delete button ».
- Ligne contact du devis « e-mail · téléphone » (23 déc. 2026, WhatsApp ouvrait une page 404) : `DzoftQuoteContact` (`admin/devis.html`) donne l’e-mail à « Préparer
  l’e-mail » et le numéro seul à WhatsApp, jamais les chiffres d’une adresse. Test `tests/quote-contact-line.test.cjs`.
- Ancien nom : RD Créations (abandonné en octobre 2026, ne plus l'utiliser).

## Le site
- HTML/CSS/JS sans framework ni build, servi par **GitHub Pages** depuis `main` (racine) :
  https://dzoft.com/ (fichier `CNAME`, depuis le 17 déc. 2026 ; domaine acheté par Roland chez OVH, vérifié dans son compte GitHub ;
  zone : 4 A + 4 AAAA GitHub Pages sur `@`, `www` CNAME `rdzoagbe.github.io.`, MX/SPF OVH gardés). L’ancienne adresse
  rdzoagbe.github.io/dzoft/ redirige. Le site est à la racine : jamais de chemin absolu « /dzoft/ ». On pousse directement sur `main`.
- `index.html` accueil court : héros, 2 réalisations, CTA. Les anciennes ancres `#services`,
  `#methode`, `#faq`, `#devis` redirigent chacune vers sa page (petit script dans le `<head>`).
- Une page par onglet : `services.html` (forfaits complets), `realisations.html`, `methode.html`,
  `faq.html` (JSON-LD FAQPage) ; même modèle : bandeau héros, section CTA, nav avec `aria-current`.
- `devis.html` (et `en/quote.html`) : formulaire de devis avec brief adapté au type de projet ;
  le brief part dans `leads.message` en lignes « Libellé : valeur », que l'admin regroupe par rubriques.
  Un seul chemin (18 nov. 2026) : bouton principal « Envoyer ma demande », WhatsApp en second, « ou par e-mail » en simple lien ;
  colonne de droite = rendez-vous, téléphone, WhatsApp, e-mail. Carte de visite (recto/verso), contact .vcf et carte PDF sont sur
  « À propos » (`a-propos.html`, `en/a-propos.html`) ; la fiche de remise reste liée dans le brief et sur Méthode.
  Accueil : réalisations = Ahenora en avant, puis StackLens et UPZONE (15 déc. 2026, demande de Roland : UPZONE remplace la carte de la
  démonstration Le Fournil, qui reste dans les réalisations et dans l’image du haut de l’accueil).
  Réalisations (13 déc. 2026, demande de Roland, après la sortie publique sur les deux stores) : UPZONE en tête de `realisations.html`,
  page `projet-upzone.html` (+ `en/`), images `assets/realisations/upzone*.{webp,jpg}` (captures de présentation, données inventées).
  Le nom du produit n’apparaît que sur ces pages et sur l’accueil (`index.html`, `en/index.html`, depuis le 15 déc. 2026) (clause de référence des CGV signées, sauf refus écrit du client) ; jamais le nom du
  client, ni un chiffre du devis, ni le nom ailleurs dans le dépôt : `tests/public-repo-no-client-names.test.cjs`, `tests/upzone-showcase.test.cjs`.
  Accueil (21 nov. 2026, demande de Roland) : bloc « Une nouvelle idée en cours de route ? » sous les prix (3 étapes : le devis dit tout,
  le prix d’abord par écrit, rien sans votre « oui » écrit — 100 € / devis complémentaire, oral sans effet), lien CGV article 3 ;
  même règle dans Services, Méthode et FAQ (FR/EN). À garder aligné sur l’article 3 des CGV. Test `tests/extras-explained.test.cjs`.
  Page de devis en trois étapes (13 déc. 2026, demande de Roland) : `devis.html` et `en/quote.html` = 1) type de projet (cartes avec le prix
  de départ, qui règlent la liste `#projet`), 2) options et fourchette de prix (`assets/dzoft-estimate.js`, seul endroit où changer les prix
  des options), idée du projet, brief détaillé replié (jamais ouvert d’office), 3) coordonnées, rappel du paiement, envoi. La fourchette =
  prix « à partir de » + options cochées ; mention « ce n’est pas un devis » ; barème des demandes en cours de route (CGV article 3).
  Rien n’est enregistré par l’estimation ; une ligne « Estimation vue sur le site » part avec la demande (affichée dans l’admin).
  Prix de départ, suivi mensuel, barème et règle de paiement doivent rester égaux à Services et aux CGV : `tests/public-estimate.test.cjs`.
- Vidéo de présentation (2 janv. 2027, échelle de durées de Roland : 15 s 250 €, 30 s 350 €, 45 s 450 €, 60 s 500 €, 1 min 15 550 €, 1 min 30 600 €, un format compris ; format en plus + 100 €, voix off + 150 €, sous-titres + 50 €) : `video.html` et
  `en/video.html` (modèle de Services), carte « Vidéo de présentation » dans Services (FR/EN), sitemap. Exemple : `assets/videos/demo-fournil.mp4`
  (20 s, muet, entreprise fictive, ~1 Mo) et son affiche, faits depuis `tools/demo-video/fournil.html` par `make-video.cjs` (Playwright + ffmpeg).
  Jamais une vidéo de client sur cette page sans son accord. Voix de synthèse annoncée comme telle. Test `tests/video-page.test.cjs`.
  Estimation vidéo (2 janv. 2027, échelle de durées ci-dessus, prix total par durée) : sixième type de projet « Vidéo de présentation » sur `devis.html` / `en/quote.html`
  (`VIDEO_GROUPS` dans `assets/dzoft-estimate.js`) : objectif, style (animée dès 250 €, montage des images du client dès 300 €, personnes filmées et 3D
  « sur devis »), durée (15 s 250 € … 1 min 30 600 €, au-delà sur devis ; la durée ne compte que pour l’animée), options (format en plus + 100 €,
  anglaise + 100 €, voix off + 150 €, sous-titres + 50 €). Toujours « À partir de », jamais de plafond ; script validé, deux séries de corrections et
  musique libre de droits compris. La voix off n’est plus comprise d’office (elle l’était avant). `video.html` : mêmes prix, bouton « Estimer ma vidéo »
  (`devis.html#type=video`). Éditeur de devis : « + Vidéo de présentation » (base 15 s 250 €, `PRESETS[6]`). Test dans `tests/public-estimate.test.cjs`.
  Rien après la livraison (21 déc. 2026, Roland : « une fois envoyée, c’est fini ») : pour une vidéo, deux séries de corrections AVANT le fichier
  final, aucune après sa remise. « + Vidéo de présentation » remplace la phrase par défaut des corrections (« Gratuites pendant 1 mois… », jamais un texte
  saisi par Roland) et ajoute « Toute modification après la remise du fichier final (nouveau devis) » à « Ce devis ne comprend pas » ; même règle
  sur `video.html` (FR/EN) et dans l’estimation. E2e « Vidéo de présentation ».
  Livrables (17 déc. 2026, étape 3 du plan validé par Roland) : carte « Livrables (vidéos) » dans l’onglet Documents de la fiche projet
  (`admin/deliverables.js`) : titre, facture qui débloque le téléchargement (ou « tout de suite »), aperçu MP4 marqué « APERÇU » et fichier final,
  50 Mo au plus. Fichiers sous `u/livrables/<projet>/` (aucun client ne peut les lire) ; `quotes.deliverables` (migration
  `20261217100000_deliverables.sql`, chemins vérifiés par la base ; bucket : MP4 accepté, 50 Mo). Espace client, onglet Documents du projet :
  « Vos livrables », l’aperçu se regarde tout de suite, « Télécharger » seulement après le règlement de la facture choisie, sinon « Voir et payer ».
  Liens signés par la fonction Edge `deliverable-link` (Verify JWT coupé : compte client, lien privé sans compte ou propriétaire ; vérifie le projet
  et le paiement), appelée par `sb.fnAny` (session si elle existe, sinon clé publique). `portal_data` ne renvoie jamais un chemin
  (`private.client_deliverables`). Tests `tests/deliverables.{test.cjs,sql}`, e2e `client-deliverables.spec.mjs` et « Livrables ».
- Marketing (21 déc. 2026, demande de Roland, prix choisis par lui : plan marketing 300 €, flyer recto 150 €, recto verso 250 €, gestion des réseaux
  sociaux dès 300 €/mois) : septième type de projet « Marketing » sur `devis.html` / `en/quote.html` (`MARKETING_GROUPS` dans `assets/dzoft-estimate.js` :
  objectif et projet concerné, qui ne changent aucun prix ; options cochées ; le mensuel est affiché à part, jamais ajouté au total). La zone d’idée
  demande « Votre vision du projet » ; précisions `#marketing-brief` (public visé, canaux, budget publicitaire payé aux plateformes, pages actuelles),
  lignes regroupées sous « Marketing » dans l’admin. Carte Marketing dans Services (FR/EN, `devis.html#type=marketing`). Flyer = fichier prêt à imprimer :
  impression et budget publicitaire jamais compris. Admin : 8e entrée de menu « Marketing » (`#/marketing`, vue `marketing`, lecture seule) = « Comment
  procéder », « Mes tarifs marketing et vidéo » (entrées du Catalogue, lecture seule, lien « Modifier dans le Catalogue »), demandes Marketing et Vidéo avec leur brief et « Créer le devis », devis qui contiennent une ligne marketing ou vidéo. Éditeur de devis :
  « + Plan marketing », « + Flyer recto », « + Flyer recto verso », « + Réseaux sociaux (mois) » (`PRESETS[7–10]`), qui ajoutent aussi l’impression ou le
  budget publicitaire à « Ce devis ne comprend pas ». CGV 2027-01 complétées le 21 déc. 2026 (demande de Roland, même version : aucun devis signé sous la 2027-01) : article 2 (marketing, aucun résultat
  garanti, contenus validés par le client, comptes à son nom, budget publicitaire et impression non compris, décisions des plateformes) et article 11
  (flyers, plans marketing, publications), puis article 12 (même jour, choix de Roland : la gestion des réseaux sociaux suit les règles du
  suivi mensuel, sans engagement, arrêt en fin de mois), FR/EN, test `tests/cgv-marketing.test.cjs`.
  Tests `tests/marketing.test.cjs`, e2e « Marketing ».
  « Préparer depuis un projet existant » (23 déc. 2026, demande de Roland) : seul bouton en haut de la page Marketing (`admin/marketing-prepare.js`) : un projet signé
  (même terminé), les prestations, un résumé modifiable → UN devis en brouillon aux prix du Catalogue, lié au projet (`quotes.source_quote_id`, migration
  `20261223180000_quote_source_link.sql`, jamais renvoyé au client) ; le devis d’origine n’est jamais écrit et rien n’est envoyé. Ensuite (ou « Idées et message »
  dans la liste) : message au client à envoyer soi-même et direction de la vidéo, privée, proposée avec des phrases fixes
  (aucun texte ni donnée du client). Vidéo (même jour, Roland : « je dois pouvoir choisir les options ») : chaque partie des 250 € et chaque option du Catalogue a sa
  case ; seules les parties sont cochées d’office, jamais une option, et seul ce qui est coché va dans le devis. Ne jamais remettre une ligne qu’il a retirée. « Enregistrer la direction » (même jour, demande de Roland)
  garde son texte avec le devis dans `quotes.video_direction` (8 000 caractères, migration `20261223200000_quote_video_direction.sql`), privé : jamais dans le devis, le PDF ni
  l’espace client ; fermer avec des modifications non enregistrées demande confirmation ; vide = la proposition automatique revient. Test `tests/quote-video-direction.sql`. Lien affiché des deux côtés par `admin/linked-quotes.js`. La liste reconnaît aussi un devis vidéo sans sa ligne de titre
  et les suppléments. Catalogue : `unit:'mois'` = prix mensuel (jamais dans un total unique ni dans un supplément) ; la vidéo de base n’est pas reproposée en
  plus du même forfait. Tests `tests/marketing-prepare.test.cjs`, `tests/quote-source-link.sql`, e2e « prepare from a project ». Analyse de projet (31 déc. 2026, défauts recommandés) : bouton « Analyser le projet » dans la même fenêtre — sources cochées d'office lues seulement au clic (dépôt GitHub public via le scan BK2 prérempli depuis `quotes.github_repo` + thèmes de commits sans texte, page d'accueil du site en https hôte public seulement avec plafonds, marque & assets avec droits BK4, historique DZOFT) → faits cochables avec provenance (`assets/project-context.js`), puis brouillon composé (`assets/quote-composer.js`) : famille Vidéos IA (storyboard/histoire/lieu connecté/génération/montage/musique/déclinaisons 9:16+16:9/mention IA/retouches, prix à fixer ligne par ligne ou au temps, jamais de prix inventé), négations respectées, exclusions + conditions dans les notes du devis, questions, alerte entité de facturation personne ≠ organisation (brouillon permis, choix avant envoi), provenance/questions dans `brief_snapshot` privé (repli sans la colonne). Détail `docs/prepare-from-project.md`, tests `tests/prepare-from-project.test.cjs`, e2e « prepare with analysis ».
- Phase 3 dossier + shell + Brand Kit BK1 (29 déc. 2026, plan approuvé) : hub client `#/dossier/<id>` depuis Clients (Aperçu/Demandes/Devis/Projets/Documents/Messages/Fidélité/Marque & assets, agrégation lecture seule par client_id puis e-mail/entreprise, prochaine action), boîte « Aujourd’hui » classée échéance puis montant (demandes, messages, devis à relancer, paiements, échéances projet, alertes fidélité), menu admin 5 + Plus (Aujourd’hui, Dossiers, Devis, Projets, Messages ; Plus = Marketing, Fidélité, Comptabilité, Catalogue, Paramètres, Corbeille), espace client Accueil/Mon projet/Paiements/Messages/Mon compte + Plus (Paiements visible sur mobile, Ma marque, Ma fidélité). BK1 : identité, logos/photos validés par signature de fichier (logo 2 Mo, photo 10 Mo, SVG scripté refusé), couleurs, polices en nom seulement, réseaux, textes, jauge x/10, préremplissage du rail de l’éditeur de devis, dépôt par le client dans son espace. Logique pure `assets/phase3-shell.js`, détail `docs/phase3-dossier-brandkit.md`, tests `tests/phase3-dossier-brandkit.test.cjs`. Migration additive `20261229190000_brand_kit.sql` (brand_kits/brand_assets, RLS propriétaire, RPC client, fichiers sous `u/<uid>/brand/…`) : à appliquer par Roland après le restore drill ; avant, kit gardé sur l’appareil (étiqueté) et envois dans le bucket privé, aucune page cassée.
- Phase 4 collaboration (29 déc. 2026, plan approuvé) : conception + aperçu derrière drapeau (?collab=1, éteint par défaut, rien envoyé ni enregistré en base), rôles propriétaire/chef de projet/lecture seule + périmètre tous/assignés, invitation e-mail 7 jours à usage unique, assignation (file Aujourd'hui à moi + non assigné), commentaires internes par défaut, journal d'activité append-only, step-up 10 min pour équipe/argent/sauvegarde/tarifs (connexion quotidienne sans code inchangée). Logique pure `assets/collaboration.js`, UI `admin/collaboration.js`, détail et étapes 4.0→4.4 `docs/phase4-collaboration.md`, tests `tests/collaboration.test.cjs`. Migration additive `20261229200000_collaboration.sql` (team_members/invitations, assignments, comments, activity_log, `team_can()`) : NON appliquée, et l'appliquer seule ne donne aucun accès — les politiques existantes `is_owner()` passent à `team_can()` écran par écran, après le restore drill #72.
- Refonte Devis (29 déc. 2026, maquette approuvée par Roland) : liste workspace (statistiques, filtres, statuts dérivés brouillon/envoyé/vu/accepté/refusé/expiré, prochaine action par devis), création Depuis un brief / Depuis un modèle / Manuel vers le même éditeur, éditeur 3 zones (client+brief+questions | devis éditable | aperçu client en direct, barre collante total/acompte/mensuel séparé), « Relire & envoyer » (relecture, validité, espace/e-mail/WhatsApp préparés, aucun envoi automatique), version envoyée verrouillée (anciens devis envoyés compris) et révision par duplication en v+1 (même numéro, « version révisée » côté client), question posée depuis la page du devis dans l’espace client, et après acceptation « Créer projet + suivi + préparer l’acompte » en un clic (étapes reprises des lignes acceptées, facture d’acompte toujours émise à réception du paiement). Logique pure `assets/quote-workspace.js`, détail `docs/quote-workspace.md`, tests `tests/quote-workspace.test.cjs`. Migration additive `20261229120000_quote_workspace.sql` (viewed_at « vu », version, supersedes_id, sent_snapshot, brief_snapshot privé, RPC mark-viewed) : à appliquer par Roland, les pages fonctionnent sans elle sauf l’horodatage « vu ». Relance automatique si non vu : reportée (la liste signale « à relancer »).
- Calculateur brief → devis (29 déc. 2026, décisions approuvées par Roland) : `assets/pricing-catalogue.js` = source unique versionnée des prix (identifiants stables, jamais le libellé) pour l'estimation publique, les presets, le calculateur admin, marketing-prepare et le Catalogue (la base ne garde que les surcharges du propriétaire, par `id`). Devis = onglets Liste / Nouveau devis / Catalogue ; « Nouveau devis » demande « Calculer depuis un brief » ou manuel ; action rapide tableau de bord « Nouveau devis depuis un brief » ; pas d'entrée de menu en plus. Analyse déterministe FR/EN (`assets/brief-analyser.js`, `admin/brief-quote.js`) : citations, négations (« pas de paiement », « pas pour le lancement »), texte non chiffré visible, questions copiables, lignes modifiables, fourchette interne + confiance, total client fixe, mensuel toujours séparé de l'acompte, relecture obligatoire, envoi par le chemin habituel seulement. 3D : 900–1 500 € ≤ 30 s en interne, +400–700 €/tranche, jamais de prix fixe publié. Réseaux : pack défini 300 €/mois (8 posts + 4 stories + 1 reel + rapport), minimum 3 mois. Impression exclue (gestion +15 %), sources éditables +30 %, fichiers finaux inclus. Marketing V1 identité/print/réseaux/vidéo/Google Business/fidélité ; photo/pub/événementiel/merch en « sur devis » signalé, jamais chiffrés automatiquement. Brief vague : milieu de fourchette + questions. Détail : `docs/pricing-catalogue.md`. Tests `tests/brief-to-quote.test.cjs`.
- Calculateur, Catalogue et espace client (21 déc. 2026, demande de Roland) : « Calculateur du devis initial » (`admin/devis.html`) propose aussi
  « Vidéo de présentation » (250 €, `PRESETS[6]`, règle « rien après le fichier final ») et « Marketing » (0 €, simple titre, prestations prises dans
  le Catalogue ; un flyer ajoute « impression non comprise »). Catalogue (`settings.price_blocks`, vide jusque-là) rempli dans la base avec les seuls
  prix validés par Roland : options vidéo (verticale 100, anglaise 100, voix off 150, sous-titres 50, 60 s + 300, 90 s + 550), plan marketing 300,
  flyer recto 150, recto verso 250 ; puis (même jour, choix de Roland : le prix le plus bas de chaque fourchette de `assets/dzoft-estimate.js`)
  les 13 options site et application : rendez-vous 50, deuxième langue 50 (page) ou 100 (site ou application), textes et photos 50, six pages ou
  plus 100, modifier soi-même 100, commande ou paiement en ligne 300, comptes utilisateurs 400, notifications 100, sans connexion 100, appareil photo
  ou position 100, espace d’administration 400, paiements dans l’application 800 (22 entrées) ; modifiable dans Devis › Catalogue. Espace client, accueil : carte « Ce que je peux faire pour vous » (ou « Un nouveau
  besoin ? ») avec les six types et leur prix de départ lu dans `assets/dzoft-estimate.js`, chacun ouvre la page de devis sur ce type (`#type=…`).
  E2e « Quote calculator » et « Client home: what the client can ask for ».
  Livrables des flyers (21 déc. 2026, demande de Roland) : la carte « Livrables (vidéos, flyers) » accepte MP4, PDF, PNG et JPG (aperçu en image marqué
  « APERÇU », final en PDF), même verrou jusqu’au paiement de la facture choisie. Migration `20261221120000_deliverable_kinds.sql` (extensions vérifiées
  par la base ; `portal_data` renvoie seulement `preview_kind` / `final_kind` = video | image | pdf, jamais un chemin) ; le bucket acceptait déjà PDF et
  images. Espace client : image affichée, aperçu PDF ouvert dans un nouvel onglet, vidéo lue sur place. `deliverable-link` (v3) garde l’extension du
  fichier au téléchargement. Tests `tests/deliverables.{test.cjs,sql}`, e2e « Flyer » et « Livrables ». Tests `tests/marketing.test.cjs`, e2e « Marketing ».
- Page publique Marketing (21 déc. 2026, demande de Roland) : `marketing.html` et `en/marketing.html` (modèle de la page vidéo) : ce que je fais
  (plan, flyers, réseaux sociaux), comment ça se passe, tarifs (mêmes prix que `assets/dzoft-estimate.js`), non compris (impression, distribution,
  budget publicitaire, photos et licences), aucun résultat garanti, renvois aux articles 2, 4, 11 et 12 des CGV ; bouton « Estimer mon projet »
  (`devis.html#type=marketing`) ; liée depuis la carte Marketing de Services et le sitemap. Test `tests/marketing-page.test.cjs`.
- Services, « Les options » (21 déc. 2026, demande de Roland : mêmes fourchettes que la page de devis, choix « Keep the ranges ») : section
  générée par `node tools/services-options.cjs` depuis `assets/dzoft-estimate.js` entre `<!-- options:start -->` et `<!-- options:end -->`
  (`services.html`, `en/services.html`) ; à relancer après tout changement de prix, sinon `tests/services-options.test.cjs` échoue.
- CGV 2027-01, articles 2 et 11 complétés le 17 déc. 2026 (demande de Roland) : « vidéos de présentation » ajoutées au champ d’application,
  « vidéos » aux créations cédées après paiement intégral, musiques et voix de synthèse aux éléments de tiers non cédés (FR/EN, date indiquée en tête) ; même version, car aucun devis n’avait encore été signé sous la 2027-01. Test dans `tests/video-page.test.cjs`.
- Mentions légales et rétractation en ligne (23 déc. 2026, demande de Roland) : adresse complète partout (mentions, CGV article 1, confidentialité, espace client),
  directeur de la publication, page de contact de l’hébergeur (GitHub ne publie pas de numéro : ne jamais en inventer). Code de la consommation L221-21 et D221-5
  (depuis le 19 juin 2026) : bouton « Renoncer au contrat ici » pendant tout le délai (accueil de l’espace client, page du projet et du devis, pied de page), page
  `#/renoncer` (nom, contrat, e-mail au choix, « Confirmer la rétractation »), devis et suppléments signés. Table `contract_withdrawals` (migration
  `20261223210000_contract_withdrawals.sql`, conservée même si le devis est supprimé, dans la sauvegarde) ; dernier jour calculé par la base (14 jours, reporté après un
  week-end ou un jour férié, L221-19) ; événement `contract_withdrawn` = accusé de réception à l’adresse donnée (jamais le lien secret) + copie et notification à Roland.
  Admin : premier de « À faire », avis rouge sur la fiche (`admin/withdrawal-notice.js`), « Marquer comme traitée ». Rien d’autre n’est écrit : remboursement, arrêt et avoir
  restent à Roland. CGV 2027-01 complétées (articles 1 et 6, annexe ; aucun devis signé sous cette version). Tests `tests/contract-withdrawals.{test.cjs,sql}`,
  e2e `client-withdrawal.spec.mjs` et « Online withdrawal in the admin ». Restent : médiateur (article 16), résiliation en ligne du suivi mensuel (L215-1-1, avis du juriste).
- Site plus clair (23 déc. 2026, demande de Roland après la revue) : Vidéo et Marketing liés depuis le pied de toutes les pages et les prix de l’accueil (six prix) ; aucun texte
  sous 12 px sur les pages publiques ; page vidéo et fin de l’exemple « en 30 secondes » (durée comprise dans les 450 €) ; Services : options repliées par type de projet
  (`<details>`, `tools/services-options.cjs`), points compris en liste.
- Avis clients sur l’accueil (23 déc. 2026, demande de Roland) : section `#avis-clients` de `index.html` et `en/index.html`, remplie par `assets/rd-reviews.js` et cachée
  tant qu’aucun avis réel n’est publié (jamais d’avis inventé ni de note dans le JSON-LD). Code de la consommation L111-7-2, D111-10 à D111-12 : contrôle, date de publication,
  de modification et de mise en ligne du projet, ordre chronologique, aucune contrepartie, publication sous 14 jours, affichage 5 ans au plus (appliqué par `public_reviews()`,
  migration `20261223230000_public_reviews_dates.sql`), raison donnée en cas de refus. La case « J’accepte que cet avis soit publié » n’est jamais cochée d’avance (CNIL).
  Tests `tests/client-reviews.test.cjs`, `tests/public-reviews.sql`, e2e `public-reviews.spec.mjs`.
- CGV version 2027-01 (13 déc. 2026) : reprend la 2026-12 et change seulement le paiement (article 4 : 100 % à la commande sous 500 €, 50 % à partir
  de 500 € ; articles 7, 10 et 14 accordés : « paiement à la commande », « sommes déjà versées »). Version 2026-12 archivée (`cgv-2026-12.html`).
- CGV version 2026-12 (21 nov. 2026, demande de Roland après un supplément contesté) : le devis liste ce qui est compris, accord écrit
  avant tout supplément (simple réponse écrite jusqu’à 100 €, devis complémentaire signé au-delà), demandes orales sans effet tant
  qu’elles ne sont pas confirmées par écrit, barème indicatif, livraison = version finale remise pour vérification (14 jours), sans
  attendre Apple ou Google. Versions archivées : `cgv-2026-10.html`, `cgv-2026-11.html`, `cgv-2026-12.html` (+ `en/`) ; un devis signé garde sa version
  (`accepted_terms`). Nouvelle version = archiver l’actuelle, changer `TERMS` dans `espace/index.html`, compléter `OLD_TERMS` et les
  tests `tests/scope-change-terms.test.cjs`. Texte à faire relire par un juriste. Formulaire de devis : fonctions indispensables,
  comptes utilisateurs, mise en ligne, qui valide.
  Éditeur de devis (21 nov. 2026) : bloc « Ce devis ne comprend pas » (`f.excl`, une ligne par élément, boutons d’ajout rapide
  `EXCL_PRESETS`), repris dans la vue du client et le PDF du devis signé (version figée à la signature) ; vide = non imprimé.
- `cgv.html` · `confidentialite.html` · `404.html` ·
  `demos/{boulangerie,coiffure,plombier}/` (sites fictifs, `noindex`, bandeau `.demo`).
- `en/` : version anglaise page à page (index, services, methode, faq, realisations, cgv,
  confidentialite ; sélecteur « FR | EN » en haut à droite, balises hreflang, sitemap).
  **Toute modification de texte sur une page du site doit être reportée dans `en/`.** Dans le formulaire anglais, les valeurs envoyées restent en français (admin) ;
  seuls les libellés sont traduits. `en/cgv.html` : traduction des CGV, pour information (bandeau :
  la version française fait foi), idem `en/confidentialite.html` ; **toute modification de `cgv.html` ou
  `confidentialite.html` doit être reportée dans `en/`**. Toutes les pages ont un sélecteur FR/EN (31 déc. 2026, demande de Roland) : démos et `tools/demo-video/fournil.html` traduits sur place par `assets/dzoft-page-language.js` + dictionnaire `window.DzoftPageEnglish` dans la page (tout nouveau texte visible doit y avoir sa ligne), `404.html` et `admin/offline.html` bilingues en dur, sélecteur visible aussi sur `admin/devis.html` et `admin/suivi.html` ; choix partagé `dzoft-ui-locale`. Exceptions : fichier de vérification Google (aucun texte) et `admin/projet.html` (redirection immédiate, repli bilingue). Test `tests/i18n-all-pages.test.cjs` (parité FR/EN, aucune fuite de français dans les démos, mention « la version française fait foi »).
- `espace/` espace client (connexion par compte ou par lien secret `#<portal_token>`) :
  devis signé avec un code e-mail, avancement, validation des étapes, factures, documents,
  messages, suivi mensuel, avis (+ renvoi vers l'avis Google, proposé quelle que soit la note).
  Bilingue FR/EN (17 nov. 2026) : les phrases avec nom, montant ou date s’écrivent `L('français', 'English')`, l’écran
  est redessiné au changement de langue ; les libellés fixes passent par `assets/dzoft-language.js`. Le devis lui-même
  (`quoteView`) reste en français (fait foi) ; en anglais, les textes de signature montrent la traduction et le texte
  français « fait foi ». Les contenus saisis (noms de projet, notes, messages) restent tels quels (`data-no-translate`).
  Accueil : prochaine action, projet en cours (dernière avancée, « À régler maintenant »), accueil pas à pas pour un
  nouveau client. Fiche projet en onglets `#/projets/<id>[/avancement|/paiements|/documents]` (Vue d’ensemble ·
  Avancement et demandes · Paiements · Documents) ; Paiements : convenu, reçu, reste, à régler maintenant (factures
  ouvertes moins paiements confirmés). Mon compte : coordonnées, facturation du dernier devis, demande de correction,
  langue. Test `tests/client-portal-language.test.cjs`.
  Langue du client enregistrée sur sa fiche (`clients.lang` fr|en, `my_set_language` / `portal_set_language`) : les
  e-mails envoyés plus tard la suivent (projet : `eventCopyEn` dans `process-notification-outbox` ; relance de paiement :
  langue du client par défaut ; codes de signature : langue envoyée par la page). Les copies de Roland restent en français,
  les e-mails de paiement restent bilingues. Lien privé (sans compte) : chiffres et avancées via `portal_project_tracking`.
  Tout texte saisi s’affiche avec `raw()` (jamais réécrit par le dictionnaire). Tests `tests/client-email-language.test.cjs`,
  `tests/client-language-portal.sql`.
  Documents (17 nov. 2026) : d’abord « Documents officiels » par projet signé = contrat (devis signé en PDF + CGV acceptées),
  compléments signés, factures, paiements reçus (reçu PDF par paiement) ; puis fichiers du projet, puis fichiers envoyés par le client.
  PDF dessinés dans le navigateur depuis les enregistrements (`assets/dzoft-documents.js`, en français, rien n’est écrit) ;
  un reçu ne remplace jamais la facture. Même onglet dans l’admin (`suivi.html#documents`). Test `tests/official-documents.test.cjs`.
- `admin/` espace privé : `index.html` tableau de bord, `suivi.html` fiche projet,
  `devis.html` éditeur de devis ; `admin/sb.js` client Supabase partagé (`window.RDsb`).
  Une seule page par projet (17 nov. 2026) : `suivi.html`, cinq onglets Vue d’ensemble · Travail · Argent (factures, paiements,
  suppléments, suivi mensuel) · Documents · Messages ; au-dessus, des actions (Enregistrer un paiement, Publier une avancée,
  Écrire au client, Ajouter un supplément). Vue d’ensemble et documents officiels : `admin/project-summary.js` (lecture seule,
  chiffres du serveur ; suivi.html lui passe ses données par `window.DzoftProjectData`). `projet.html` ne fait plus que rediriger
  les anciens liens vers le bon onglet. Même menu partout (`editor-navigation.js` reprend `workspace-nav-v6.js`).
  Test `tests/admin-one-project-page.test.cjs`.
  Fiche projet simplifiée, étape 1 (14 déc. 2026, maquette fournie par Roland) : onglets renommés Vue d’ensemble · Travaux et demandes ·
  Paiements · Documents · Messages (identifiants `work` / `billing` inchangés, anciens liens valables) ; en-tête sans slogan ni trois
  tuiles ; Vue d’ensemble = « Prochaine action » (facture impayée, supplément chez le client, brouillon à envoyer, demande à chiffrer,
  sinon prochaine étape : le bouton ouvre seulement le bon onglet), puis Travaux et demandes (3 étapes, progression), Paiements (montant
  convenu, reçu, reste) et Dernières mises à jour (Partagé / Privé). Toutes les fonctions restent dans leurs onglets. Étapes suivantes
  de la maquette, pas encore faites : liste unique des suivis avec filtres, brouillon de message avec « Informations à inclure ».
  Étape 2 (14 déc. 2026, maquette validée par Roland) : une seule action en haut, « Créer un message ↗ » ; les trois autres boutons sont
  déplacés (jamais copiés) dans l’en-tête de leur onglet : « ＋ Mise à jour » dans Travaux et demandes, « € Enregistrer un paiement » et
  « ＋ Ajouter un supplément » dans Paiements (`placeAction` dans `project-workspace-tabs.js`). Menu : 7 entrées gardées tant que Roland
  n’a pas choisi les 4 de la maquette.
  Étape 3 (14 déc. 2026) : `admin/project-follow.js`, liste unique « Suivis du projet » en haut de Travaux et demandes = étapes et
  validations (`quotes.steps`, `ask` = retour client), tâches privées (`DzoftWorkItems.list()`) et demandes / suppléments
  (`DzoftProjectSummary.changes()`, propositions closes exclues : elles restent dans les Archives) ; filtres Tout · À faire · En cours ·
  Retour client · Terminé ; bandeau « À suivre ». Lecture seule : une ligne ouvre seulement l’endroit où l’élément se gère (étape, tâche,
  Paiements) ; « ＋ Ajouter un suivi » ouvre un des trois formulaires existants. Tests `tests/project-follow.test.cjs`, e2e « follow-ups ».
  Étape 4 (14 déc. 2026) : `admin/message-draft.js`, « Informations à inclure » au-dessus de la réponse (onglet Messages) : factures à régler
  (hors paiement annoncé par le client), étapes à valider, suppléments envoyés à signer (jamais un brouillon), documents partagés ;
  « Préparer le brouillon » écrit le texte dans la zone de réponse, dans la langue du client (`clients.lang`), sans jamais dire qu’un paiement
  est reçu ; rien ne part avant « Envoyer la réponse ». Tests `tests/message-draft.test.cjs`, e2e « Informations à inclure ».
  Menu de la fiche projet et de l’éditeur sur téléphone (≤ 950 px, 18 nov. 2026) : fermé = `inert` (ni clavier ni lecteur d’écran),
  ouvert = focus dans le menu, Tab y reste, Échap le ferme et rend le focus au bouton ☰ ; jamais `inert` sur ordinateur (e2e).
  Fiche projet : carte « Journal du projet » (13 nov. 2026), privée : entrées datées {d, k, t} (fait, demande du client,
  décision, en attente) dans `quotes.journal`, collage de plusieurs lignes « date | type | texte », jamais renvoyée au client
  (test `tests/project-journal.test.cjs`). Ne jamais y mettre de journal dans le dépôt : il vit dans la base.
  Vue par défaut : frise par jour avec étiquettes de couleur et filtres (tout, fait, demandes du client, décisions, en attente) ;
  « Modifier » ouvre l’édition. L’assistant peut ajouter des entrées directement dans `quotes.journal` (SQL, à la fin d’un travail) ;
  la fiche relit le journal quand la fenêtre revient au premier plan, pour ne pas écraser ces ajouts.
  Brouillon de publication (14 nov. 2026) : `quotes.progress_draft` (privé, jamais renvoyé au client) = `{prepared, updates:[{category,status,summary≤220}], steps:[{t,s,done,d}]}`.
  L’assistant le prépare à la fin d’un travail, à partir du journal ; la fiche pré-remplit « Publier une avancée » et propose les étapes.
  Rien ne part au client sans le bouton « Publier et notifier » ni « Ajouter ces étapes » (test `tests/project-journal.test.cjs`).
  Admin installable sur téléphone (PWA, 10 nov. 2026) : `admin/manifest.webmanifest`, `admin/icons/`,
  `admin/sw.js` (portée `/admin/`, ne met AUCUNE donnée Supabase en cache, seulement `admin/offline.html`).
  Installation (22 déc. 2026, Roland ne pouvait plus installer) : Paramètres › « Installer l’app » (`admin/install-app.js`) : bouton quand le
  navigateur propose l’installation, sinon les étapes de son menu. Ne jamais remettre `preventDefault()` sur `beforeinstallprompt` : avec un
  bouton masqué, il coupait toute proposition depuis le 17 nov. L’app installée à l’ancienne adresse est à désinstaller. Test `tests/install-app.test.cjs`, e2e.
  Boutons rapides du tableau de bord (17 nov. 2026) : Enregistrer un paiement (`suivi.html?q=…#billing/pay`),
  Publier une avancée (`suivi.html?q=…#work/publish`) ; un supplément (`suivi.html?q=…#billing/new-extra`) se lance uniquement par
  « + Nouveau devis ou supplément » (pas de bouton en double, 18 nov. 2026) ; ils demandent le projet s’il y en a plusieurs
  et ouvrent seulement le formulaire, sans rien enregistrer (test `tests/admin-prices-quick-actions.test.cjs`).
  « + Nouveau devis ou supplément » (18 nov. 2026, demande de Roland) : demande d’abord « Nouveau projet » (devis habituel) ou
  « Supplément sur un projet en cours » (choix du projet puis calculateur : calcul depuis le suivi, remise au choix, brouillon à relire,
  « Envoyer au client », signature par code avant toute facture) ; ce choix ne crée ni n’envoie rien (e2e « asks first »).
  Une seule entrée par endroit (choix de Roland) : tableau de bord = ce bouton ; fiche projet = « ＋ Ajouter un supplément » des actions
  du haut (plus de second bouton dans la Vue d’ensemble). Ne pas ajouter de bouton qui refait une action déjà présente sur la même page.
  Nettoyage (18 nov. 2026) : fichiers admin jamais chargés supprimés (`workspace-home.js`, `workspace-panels-v6.js` remplacé par v7),
  redirection désactivée `routeToPrimaryWorkspace` retirée, règles CSS visant des éléments disparus supprimées (rendu identique au pixel
  sur 14 écrans, ordinateur et téléphone). `tests/no-dead-admin-files.test.cjs` : tout script ou style de `admin/` doit être chargé.
  Gardés exprès : logos et icônes de la marque.
  Pas de photo de Roland sur le site (choix de Roland, 18 nov. 2026) : le logo DZOFT (`dzoft-mark.svg`) tient lieu de visage dans
  « Votre développeur, en direct » ; `assets/profile.jpg` supprimé (test `tests/no-personal-photo.test.cjs`).
  Tableau de bord (17 nov. 2026) : chiffres (déjà encaissé dont ce mois-ci, reste à encaisser dont annoncé par le client,
  prêt à facturer = suppléments signés terminés sans facture, total des contrats, projets en cours), « Projets en cours » et « À faire » ;
  plus de « Dossier sélectionné » ni de « Raccourcis » (les outils d’un projet sont dans le projet).
  Menu à 7 entrées (17 nov. 2026, choix de Roland ; 8 depuis le 21 déc. 2026 avec Marketing, après Projets) : Tableau de bord, Clients, Devis, Projets, Comptabilité, Messages, Paramètres,
  identique partout (`workspace-nav-v6.js`, `editor-navigation.js`, menu de l’app installée) ; dans un projet, « Projets » est l’entrée active
  et les rubriques du projet sont ses onglets. Catalogue s’ouvre depuis Devis (« Catalogue et tarifs »). Anciennes adresses redirigées
  (`OLD_ROUTES` : paiements et factures → comptabilite, rapports → tableau-de-bord, journal et documents → projets).
  Comptabilité (`#/comptabilite`, vue `finance`) : chiffres, livre des recettes (paiements confirmés par date : date, client, devis, mode,
  référence, facture ; année, export CSV ; base du livre exigé par l’art. L123-28 du Code de commerce, sans prétendre être le livre officiel),
  soldes par projet, registre des factures. Test `tests/page-navigation-v6.test.cjs`.
  Finitions (17 nov. 2026) : admin au bleu de la charte (anciens violets convertis), barre du téléphone = 4 entrées + « Plus »,
  compteur de corbeille gris.
  Le « À faire » du tableau de bord rappelle : nouvelles demandes, relances (`next_at`), devis
  sans réponse (≥ 5 j) ou expirés, brouillons, acomptes, étapes validées par le client,
  factures de suivi dues, avis à publier, messages non lus.
- Messages (15 déc. 2026, première étape de la revue de l’admin, maquettes validées par Roland) : `#/messages` montre la liste des
  conversations et, à côté, la conversation ouverte avec la zone de réponse ; sur téléphone, un volet à la fois (« ← Messages »). Plus aucune
  fenêtre : la conversation a son adresse `#/messages/<id du client>` et toutes les portes y mènent (fiche client, demande, « À faire »).
  Recherche par client ou par texte, séparateurs par jour, brouillon de réponse gardé par conversation et jamais reconstruit, pas de double
  envoi. Les non-lus se mettent à jour seuls (`refreshMessages` : chaque minute et au retour sur la page, seuls les messages sont relus,
  rien d’autre n’est redessiné ; compteur du menu et pastille de l’icône de l’app). Rien de l’ancien écran n’est perdu : même insertion,
  même e-mail de notification, lecture marquée à l’ouverture. Le traducteur de page ne touche plus aucune zone de saisie (`textarea`) ni
  le texte des clients (`data-no-translate`). Tests `tests/messages-screen.test.cjs`, e2e « Messages: list and conversation ».
  Règle de la revue : pour tout ce qui envoie quelque chose à un client, essayer aussi avec l’admin en anglais et de vrais clics.
- Un seul en-tête et un seul menu (15 déc. 2026, étape 2 de la revue de l’admin) : sur téléphone, la fiche projet et l’éditeur de devis ont
  la même barre sombre en haut (logo, « Gestion », bouton ☰) et la même barre du bas que le tableau de bord (Tableau de bord, Clients,
  Projets, Messages + « Plus », qui ouvre le menu complet, le même volet que ☰ ; Échap rend le focus au bouton qui l’a ouvert). La barre
  d’outils de l’éditeur de devis ne suit plus l’écran sur téléphone. Sur ordinateur, le menu latéral de ces pages est aligné au pixel sur
  celui du tableau de bord (logo, première entrée, couleurs). Tout est dans `admin/editor-navigation.{js,css}` ; rien n’est imprimé.
  Tests `tests/one-menu-everywhere.test.cjs`, e2e « Same phone header and bottom bar ».
- Tableau de bord, l’essentiel d’abord (15 déc. 2026, étape 3 de la revue de l’admin) : sous le titre, une ligne dit combien de choses
  attendent (« 2 choses à faire. », « Rien d’urgent : tout est à jour. », FR/EN ; la Vue globale garde sa phrase) ; puis « À faire » et
  « Projets en cours », puis les deux raccourcis, puis les chiffres. Mêmes blocs qu’avant, rien n’est retiré ; l’ordre de lecture est celui
  de l’écran (plus de réordonnancement CSS). Test `tests/dashboard-first-things-first.test.cjs`.
- Onglet Paiements, un sujet à la fois (15 déc. 2026, étape 4 de la revue de l’admin) : trois pastilles en haut de l’onglet,
  « Factures et paiements » (ouverte d’office), « Suppléments » (avec le nombre de propositions) et « Suivi mensuel » ; chacune montre
  son bloc et cache les deux autres. Ce sont les mêmes blocs qu’avant (`#c-inv`, `#c-changes`, `#c-care`) : une pastille ne fait que
  montrer ou cacher, rien n’est déplacé, reconstruit ni enregistré. Tout ce qui vise un bloc le montre d’abord (« Enregistrer un
  paiement », « Ajouter un supplément », une ligne des suivis, `#billing/c-changes`, `#billing/pay` ; `DzoftProjectWorkspace.money()`).
  Tests `tests/payments-tab-sections.test.cjs`, e2e « Payments tab: three chips ».
- Clients et Devis, une seule recherche (15 déc. 2026, étape 5 de la revue de l’admin) : la case du haut (« Trouver un client, un devis,
  un projet… ») est la seule visible ; elle remplit les cases de Clients et Devis (`#c-search`, `#q-search`), gardées dans la page mais cachées.
  Une date manquante s’affiche « — », jamais « Invalid Date ». Test `tests/one-search-box.test.cjs`.
- Espace client, barre du téléphone (15 déc. 2026, étape 6 de la revue, maquette client validée par Roland) : sur téléphone (≤ 950 px),
  la barre du bas a quatre entrées qui tiennent sur une ligne, Accueil · Projets · Messages · Compte (`PHONE_NAV`, libellés courts, nom
  complet pour les lecteurs d’écran), et « Plus », qui ouvre les autres pages (Mes demandes, Mes devis, Environnement, Documents ; pastille
  des devis en attente). Mêmes pages et mêmes adresses qu’avant ; sur ordinateur, le menu latéral ne change pas. Échap ferme « Plus ».
  Données fictives des tests : `e2e/client-fixture.mjs`. Tests `tests/simplified-workspace.test.cjs`, e2e `client-phone-menu.spec.mjs`.
- Espace client, accueil (15 déc. 2026, étape 6, maquette client validée) : toutes les actions en haut (« Votre prochaine action », puis
  « Ensuite · n autres choses à faire »), puis la carte du projet, qui affiche « En cours » au lieu de répéter l’étape à valider ; une facture
  ouverte se lit « Facture à régler : <nom> n° <numéro> » avec « Voir et payer » (avant : « Facture à vérifier »). Le bloc du solde et sa
  phrase (« n’est pas forcément exigible aujourd’hui ») ne changent pas. Test `tests/client-home-first-things.test.cjs`, e2e « Client home ».
- Espace client, fiche projet (15 déc. 2026, étape 6) : les titres de cartes sont en ligne (`.card>h2` en flex) ; un titre fait d’un texte et
  d’un nom (validation attendue, documents officiels, factures, fichiers du projet) est enveloppé dans un seul `<span>` pour se lire d’une
  traite. L’en-tête du projet affiche « En cours » quand l’étape en cours attend la validation du client (elle a sa carte juste dessous).
  Test `tests/client-titles-one-piece.test.cjs`, e2e « Client project page ».
- Espace client, numéros entiers (15 déc. 2026, étape 6) : dans les listes de factures et le contrat, « n° F-2026-0903 » ne se coupe
  jamais (classe `.nb`, `white-space:nowrap`, « n° » compris). Onglets Paiements et Documents relus : rien d’autre à changer.
  Test `tests/client-numbers-whole.test.cjs`, e2e « invoice numbers stay on one line ».
- Notifications du propriétaire (15 déc. 2026, demande de Roland ; écran verrouillé = ce qui s’est passé + prénom du client, son choix) :
  Paramètres › Notifications (`admin/owner-push.js`) active ou coupe les notifications de CET appareil (« Envoyer un test ») ; `admin/sw.js`
  les affiche et ouvre la bonne page. Envoyées quand un client écrit, signe un devis ou un supplément, valide une étape, annonce un paiement,
  refuse un supplément, envoie un fichier ou un avis, et pour chaque nouvelle demande de devis ; jamais le texte d’un message ni un montant.
  Migration `20261215160000_owner_push.sql` (tables privées, déclencheurs, file avec nouvel essai toutes les 10 min `dzoft_owner_push_retry`,
  secret Vault `dzoft_owner_push_token`) ; fonction Edge `owner-push` (Verify JWT coupé : propriétaire + second facteur, ou base avec le
  secret) qui crée une seule fois la paire de clés et la garde dans le schéma privé (jamais dans Git). Sur iPhone : app installée seulement
  (iOS 16.4+). Tests `tests/owner-push.{test.cjs,sql}`, e2e « Notifications in Paramètres ».
- Coordonnées saisies une fois (16 déc. 2026, demande de Roland) : téléphone à part sur la fiche client (`clients.phone`, « Téléphone (WhatsApp) »)
  et dans la demande de devis (`leads.phone`, champ facultatif de `devis.html` / `en/quote.html`, envoyé seulement si c’est un numéro ; format
  vérifié par la base), migration `20261216090000_client_phone.sql`. Toutes les fenêtres WhatsApp de la fiche projet (facture, relance, supplément,
  invitation) lisent `clientPhone()` = téléphone de la fiche, sinon un « contact » qui n’est qu’un numéro ; un numéro tapé est gardé sur la fiche
  si elle n’en a pas (`rememberPhone`, fonction Edge `payment-reminder`), jamais écrasé. Nouveau devis : ligne contact = e-mail · téléphone.
  Tests `tests/client-phone.{test.cjs,sql}`, e2e « Client phone ».
  « Prévenir aussi par WhatsApp » (16 déc. 2026, choix de Roland : un geste, l’e-mail part seul, WhatsApp prêt) : après « Publier et notifier »
  ou un paiement enregistré avec e-mail au client, `admin/client-whatsapp.js` (événement `dzoft:client-notified` de `project-tracking.js`)
  propose le même message court dans la langue du client, avec le lien vers sa fiche projet (`espace/?projet=…` avec compte, sinon son lien
  privé, avec confirmation) et le numéro de la fiche ; il ouvre seulement WhatsApp, Roland appuie sur Envoyer. Rien d’enregistré, sauf un
  numéro tapé quand la fiche n’en a pas. SMS automatique (payant, Brevo) : pas fait, à décider. Tests `tests/client-whatsapp.test.cjs`, e2e « Prévenir aussi ».
- « Envoyer le formulaire de projet » (17 déc. 2026, demande de Roland) : bouton du tableau de bord (`admin/project-form-link.js`), fenêtre comme
  l’envoi de facture : prénom, langue, type de projet facultatif, e-mail et/ou téléphone, message modifiable → « Ouvrir dans WhatsApp », « Préparer
  l’e-mail » (Hotmail) ou « Copier le lien ». Le lien (`devis.html` ou `en/quote.html`) porte ces détails après le « # » (jamais envoyés au serveur) ;
  `assets/quote-prefill.js` ne remplit que les champs vides, comme simples valeurs. Rien n’est enregistré : la demande arrive dans « Demandes » quand
  la personne envoie le formulaire. Tests `tests/project-form-link.test.cjs`, e2e « Envoyer le formulaire de projet ».
- « Préparer l’e-mail » (`devis.html`) et « Mon e-mail » (`suivi.html`) ouvrent la boîte Hotmail de Roland (Outlook.com, page de rédaction
  pré-remplie), jamais l’application de messagerie par défaut de l’ordinateur (18 nov. 2026). Test `tests/email-buttons-hotmail.test.cjs`, e2e.
- Boutons Annuler / Retour (18 nov. 2026, choix de Roland : seulement les formulaires qui enregistrent sur un bouton, pas ceux qui
  enregistrent en direct) : activation du code (Annuler supprime le facteur inachevé), Moyens de paiement (Annuler les modifications),
  nouveau mot de passe (Retour à la connexion), tâches (Modifier / Relire et publier), demande de modification du client, signature
  d’une proposition (« Plus tard »), calculateur de supplément et motif de refus (`data-form-cancel` dans `assets/change-requests.js`,
  jamais d’appel au serveur), confirmation avant « + Facture du suivi ». Test `tests/cancel-back-buttons.test.cjs`.
  21 nov. 2026 : « Retirer cette proposition… » / « Ne pas retenir cette demande… » s’ouvre dans son propre volet ; boutons « Retirer la proposition »
  (ou « Ne pas retenir la demande ») et « Fermer sans rien changer » (« Annuler » était compris comme « annuler la proposition ») ;
  la fenêtre « Coller une demande » a son propre id (`m-paste-request`, `m-paste` = bouton du code de connexion) ; le calculateur du devis
  initial ne passe plus sous le menu latéral. Tests `tests/unique-page-ids.test.cjs` (aucun id en double), e2e « Cancel buttons close what they opened ».
- Panneau yourloyalty du tableau de bord (18 déc. 2026, demande de Roland : se connecter une fois chez DZOFT et tout voir) : yourloyalty est
  l’autre produit de Roland (cartes de fidélité pour les commerces, https://fidelite.dzoft.com, autre dépôt privé, autre base, autre connexion).
  `admin/yourloyalty-panel.js` dessine une carte sous les chiffres (`#sd-yourloyalty`) : commerces, abonnés, en essai, clients, passages sur
  30 jours, puis chaque commerce et les dernières lignes du journal. Jamais la fiche d’un client d’un commerce. Pas d’entrée de menu en plus.
  Tout ce que fait la console yourloyalty est ici (même jour, Roland : « c’est ma console d’administration, tout doit y être ») : adresse du
  gérant, clients qui acceptent les offres, dernier passage, offres du mois, et « Suspendre… » (motif obligatoire, 3 à 200 caractères, gardé
  dans le journal de yourloyalty ; « Fermer sans rien changer » n’envoie rien) / « Rétablir » (confirmation). Le lien « Ouvrir yourloyalty »
  s’ouvre dans le même onglet. Fonction Edge `yourloyalty-summary` (propriétaire + second facteur, comme `owner-push` ; actions `summary`,
  `suspend`, `restore`, puis `shop` et `extend_trial`), qui appelle `/api/dzoft/summary` et `/api/dzoft/suspend` de yourloyalty avec le secret `YOURLOYALTY_PANEL_SECRET`
  (secrets de la fonction ; le même que `DZOFT_PANEL_SECRET` dans Vercel côté yourloyalty ; jamais dans Git ni dans la page ; qui le détient
  peut suspendre un commerce). La session DZOFT ne quitte jamais DZOFT. Sans secret : « pas encore relié ».
  Console yourloyalty en page entière (19 déc. 2026, Roland : « Build admin console ») : la carte du tableau de bord est maintenant courte
  (six chiffres, « n choses à regarder », un seul bouton « Gérer les commerces ») et toute la console est la page `#/yourloyalty`
  (`#v-loyalty` / `#yl-console`, vue `loyalty` du routeur ; pas d’entrée de menu : le menu garde ses 7 entrées et « Tableau de bord » reste
  l’entrée active). La page : six chiffres dont « Revenu mensuel » (prix des abonnements en cours, pas les encaissements ; champ
  `monthly_cents` envoyé par yourloyalty, tiret tant qu’il manque : jamais de montant deviné), « À regarder » (paiement échoué, essai terminé
  ou qui se termine sous 3 jours, aucun passage depuis 14 jours ; « Écrire au gérant » = lien mailto), nouveaux commerces sur 8 semaines,
  tableau des commerces avec filtre et recherche (faits dans la page, aucun appel de plus), « Suspendre… » / « Rétablir », journal,
  « Copier le lien d’inscription » (Roland partage le lien, le commerçant crée son espace lui-même). Suspendre et rétablir ne sont plus
  que sur cette page.
  Page d’un commerce (19 déc. 2026, choix de Roland : fiche, paiements, essai, alertes) : le nom d’un commerce ouvre `#/yourloyalty/<id>`
  (même vue `loyalty`). Fiche (ville, adresse, horaires, carte), activité, abonnement et prix par mois, « Paiements reçus » (ce que Stripe
  a enregistré pour ce commerce, 24 au plus, avant les frais de Stripe ; « n’ont pas pu être lus » si yourloyalty envoie `null`, jamais de
  montant deviné), journal du commerce, « Actualiser » (relit ce commerce), « Voir la page publique » (même onglet), « Prolonger l’essai… » (7 à 90 jours au choix, seulement
  pour un commerce en essai ; gardé dans le journal de yourloyalty ; « Fermer sans rien changer » n’envoie rien). Actions `shop` et
  `extend_trial` de `yourloyalty-summary` (→ `/api/dzoft/shop`, `/api/dzoft/trial`). Offrir des mois à un commerce déjà abonné n’existe
  pas : cela change ce que Stripe prélève, règle d’argent à décider par Roland.
  Alertes sur le téléphone : yourloyalty prévient la fonction Edge `yourloyalty-alert` (sans jeton de session, mais le même secret partagé
  est exigé) quand un commerce s’inscrit, s’abonne, a un paiement échoué ou voit son abonnement se terminer ; elle appelle
  `public.yourloyalty_alert` (rôle service seulement), qui met une notification propriétaire en file (`owner_push_enqueue`) : ce qui s’est
  passé et le nom du commerce, jamais un montant.
  Fiche d’un commerce (20 déc. 2026) : elle affiche aussi ce que le gérant a indiqué à l’inscription — son nom, le type de commerce
  (liste fixe ; avec « Autre », ses propres mots), le SIRET (14 chiffres) et le code postal ; la fonction ne laisse passer que ces formes. Le téléphone du commerce n’est
  pas affiché.
  Tests `tests/yourloyalty-panel.test.cjs`, e2e « yourloyalty: a short card… » et « yourloyalty: one shop’s page… ».
- Admin entièrement en anglais (23 déc. 2026, Roland : des textes restaient en français) : `admin/english.js` = textes exacts et phrases avec `{}` (nom,
  date, montant), lu par `assets/dzoft-language.js` (admin seulement), qui traduit aussi dates, montants et questions du navigateur (`confirm`).
  Tout nouveau libellé français de l’admin doit y avoir sa ligne (ou son `tr('français','English')`). Un choix sans `value` garde sa valeur française
  à l’enregistrement. `data-no-translate` protège un bloc, `data-translate` y rouvre un contrôle : dans l’éditeur, le devis reste en français (signé par le
  client), les boutons sont traduits. Langue posée dès le `<head>` (sinon des blocs se dessinaient en français). Tests `tests/admin-english.test.cjs`,
  e2e « Admin in English » (tous les écrans).
- Assistant (2 janv. 2027, demande de Roland) : page `#/assistant` (`admin/assistant.js`, ouverte depuis Paramètres, pas d’entrée de menu tant qu’il est éteint) et fonction Edge
  `admin-assistant` (propriétaire, lecture seule avec sa propre session, noms et coordonnées masqués, aucune question enregistrée, `claude-opus-5-5`). ÉTEINT : fonction non déployée,
  migration `20270102090000_assistant_usage.sql` non appliquée. Texte de confidentialité (articles 3 et 5) et CGV 2027-01 article 15 publiés le 2 janv. 2027 avec son accord ; ne jamais l’allumer avant qu’il ait prévenu ses clients : ordre dans `docs/admin-assistant.md`. Ne jamais lui donner d’outil qui écrit ou envoie. Tests `tests/admin-assistant.test.cjs`, `tests/assistant-usage.sql`, e2e « Assistant ».
- `assets/rd-booking.js` (lien Google Agenda), `assets/rd-reviews.js` (avis publiés),
  `assets/rd-steps.js`, `assets/dzoft-experience.css` (charte de l’espace client et de l’admin),
  `assets/dzoft-studio-pages.css` (style studio de Services, Méthode, FAQ, Devis et leurs versions `en/`), `assets/dzoft-motion.js` (apparitions au défilement, désactivées
  si l’utilisateur réduit les animations), logos `dzoft-*`, polices Sora auto-hébergées dans `assets/fonts`.
- SEO : JSON-LD dans `index.html` et `realisations.html`, `sitemap.xml`, `robots.txt`,
  balise de validation Search Console + `googlefe80f3bfe6ca8091.html`.

## Charte
- Marine `#0B1020`, marine 2 `#16204A`, bleu `#4361EE`, cyan `#22D3EE`, liens `#3448D6`.
- Boutons principaux : `linear-gradient(135deg,#4361EE,#3A4FE0)`, texte blanc.
- Titres Sora 600/700, texte system-ui. Signature : « Digital solutions, built for growth. »
- Textes en français soigné : apostrophe typographique ’, guillemets « », espaces avant : ; ? !

## Supabase (projet `rzghbvmszbjlqkdjzpxc`, Paris)
- Tables : leads, clients, quotes (steps, docs, env, invoices, care, ext_link…), messages,
  notifications, sign_codes, settings, reviews, project_receipts, project_updates. RLS partout.
- Suivi des demandes (`leads.status`) : nouvelle → contactée → devis envoyé → gagnée / perdue,
  plus archivée (« traitée » hérité) ; `leads.next_at` = date de relance, rappelée sur le tableau
  de bord. Côté client, « perdue » s'affiche « Close », jamais le statut interne.
- Conservation des prospects : le filtre « À revoir (3 ans+) » repère les demandes non converties
  arrivées à échéance ; l'archivage est manuel et réversible (`archived_at`, `archive_previous_status`).
  Aucune suppression automatique : examen puis suppression définitive manuels si approprié.
- Modèle des fonctions SQL `SECURITY DEFINER` : `client_*` internes (aucun droit),
  `my_*` pour le client connecté (authenticated), `portal_*` pour le lien secret (anon).
  L'admin est reconnu par son e-mail propriétaire.
- Fonctions Edge (`supabase/functions`) : `notify-client` (compatibilité historique), `sign-code`
  (code de signature) et `process-notification-outbox` (notifications importantes planifiées).
  Envoi par l'API Brevo ; secrets `BREVO_API_KEY`, `SENDER_EMAIL`, URL + clé de projet côté Vault.
  Le worker d'e-mails est déclenché chaque minute par pg_cron, possède son secret dans Vault et
  valide le rôle propriétaire depuis `app_metadata`. Redéployer une fonction après modification.
- Notifications projet : migration `20261030131831_project_email_outbox.sql`. Les actions
  importantes créent un événement et un e-mail dans la même transaction ; le contenu complet
  reste dans le portail. Les messages reçus sont regroupés pour éviter le bruit. Le journal est
  conservé 24 mois. Seul un PDF de facture choisi explicitement peut être joint.
- Paiements reçus et avancement (13 nov. 2026, `assets/project-tracking.js`, fiche projet + espace client) :
  `record_project_payment` enregistre un paiement vérifié sur le compte, en créant si besoin sa facture dans le même geste
  (paiements partiels, pas de doublon, pas de dépassement ; la facture passe « réglée » au solde ; e-mail au client
  facultatif pour ressaisir un paiement ancien) ; `record_project_receipt` (ancien appel) passe par la même fonction ;
  la carte se traduit elle-même (FR/EN, `data-no-translate`) ; `project_tracking` donne total, reçu, reste.
  Avancement : la fiche publie 1 à 6 groupes (Design, Comptes, Lieux, Conversations, Sécurité, Autres travaux ;
  état Prévu / En cours / Construit / Testé) d’un coup via `publish_project_updates` (`batch_id`) :
  une seule mise à jour dans le portail et UN seul e-mail (`progress_digest`), pour ne pas noyer le client.
  « Testé » = vérifié par DZOFT, jamais « validé par le client ». Test : `tests/project-tracking.sql`.
- Factures créées depuis ce que le client a accepté (15 nov. 2026, `docs/accepted-invoices.md`) : `issue_accepted_invoice` émet la
  facture de solde du devis accepté (à la livraison) ou la facture complémentaire d’une demande de modification approuvée dont les
  travaux sont terminés ; le serveur calcule montant et numéro (série F-AAAA-NNNN), la page archive le PDF puis propose l’envoi.
  Les factures d’acompte restent émises à réception du paiement (CGI art. 289).
  Envoi d’une facture (18 nov. 2026) : à la création, puis via « Envoyer (e-mail ou WhatsApp) » visible sur chaque facture, une fenêtre
  propose l’e-mail (PDF archivé + copie de Roland, file d’envoi habituelle) et/ou WhatsApp (message prêt, FR/EN, lien vers la facture
  dans l’espace client, Roland appuie sur Envoyer) ; rien ne part sans « Envoyer ». « Relancer le paiement (e-mail ou WhatsApp) » est
  aussi visible sur chaque facture impayée. Test e2e « Invoice send window ».
  Facture en PDF avec le message (23 déc. 2026, demande de Roland ; remplace les brouillons sans pièce jointe du 18 nov.) : « Envoyer la facture (PDF) »,
  un seul message modifiable (« en pièce jointe (PDF) », puis « Vous pouvez aussi la retrouver dans votre espace client » et le lien). E-mail :
  « Envoyer l’e-mail avec le PDF » = fonction Edge `send-invoice` (Verify JWT, propriétaire + second facteur ; PDF archivé vérifié avant tout envoi, copie
  cachée à Roland, une clé par appui = jamais deux envois, journal `notifications` kind `invoice_email`, état sous la facture et « Fil du projet ») ;
  « Ouvrir dans Hotmail » reste en second (PDF à joindre à la main). Téléphone : menu de partage avec le PDF (WhatsApp, SMS…), Roland choisit le client,
  message aussi copié. Ordinateur : PDF téléchargé + discussion WhatsApp ouverte. Tests `tests/send-invoice.test.cjs`, e2e « Invoice e-mail », « Invoice on a phone ».
  Relances avec le PDF (23 déc. 2026, demande de Roland) : même règle pour `payment-reminder` ; le PDF archivé part toujours (plus de case à cocher), le texte dit
  « en pièce jointe (PDF) » et « aussi dans votre espace client » seulement si un PDF valide existe (`invoicePdf`, `whereInvoice`) ; WhatsApp ou SMS : bouton de
  partage sur téléphone, PDF téléchargé + discussion sur ordinateur ; PDF illisible = rien n’est préparé. Acompte sans facture : lien seul. E2e « Payment reminder: the PDF ».
  « Copie à » (14 déc. 2026, demande de Roland : garder une trace sur les deux adresses d’un client) : champ facultatif de la fenêtre de
  relance, une seule adresse, envoyée en copie du même e-mail (`cc` Brevo), jamais l’adresse principale une seconde fois ; les deux
  adresses sont notées dans `notifications.recipient` et affichées dans « Dernières relances ». La fiche client ne change pas.
  Tests `tests/payment-reminder.test.cjs`, `tests/reminder-result.test.cjs`.
  Texte de la relance du solde (15 déc. 2026, rédigé avec Roland) : pour la facture de solde (`basis: 'final'`), la fonction Edge
  `payment-reminder` propose un message complet (`balanceMessage`, FR/EN) rempli depuis la fiche du client : nom, devis, facture, montant ou
  reste, « solde à la livraison » si le devis le dit (`f.pay`), remise des identifiants, du code source et des droits au paiement, corrections
  gratuites selon le devis (`f.fix`, avec la date de fin quand l’étape « Mise en ligne » est cochée et datée), nouvelles demandes sur devis
  complémentaire réglé avant les travaux. Jamais « maintenance » : le suivi mensuel est une autre prestation. Le texte reste modifiable dans la
  fenêtre avant l’envoi ; les autres factures gardent le rappel court. Test `tests/payment-reminder.test.cjs`.
  Date de livraison (15 déc. 2026, demande de Roland : la date de fin des corrections doit toujours figurer) : la fenêtre de relance du solde
  a un champ « Date de livraison (mise en ligne) », rempli par l’étape « Mise en ligne » du projet quand elle est cochée et datée ; sinon Roland
  la saisit, le message est recalculé (`delivered` envoyé à la fonction, jamais enregistré sur le projet). La fin = livraison + durée du devis :
  le contrat compte à partir de la livraison, pas de la date de la facture (souvent émise avant).
  Envoi jamais bloqué (15 déc. 2026, Roland ne pouvait plus envoyer) : changer la date ne reconstruit plus la fenêtre (seul le message est
  mis à jour) et « Envoyer » attend la mise à jour en cours au lieu d’ignorer le clic (`pendingPreview`). Ne pas remettre de drapeau qui
  désactive le bouton.
  Retours à la ligne (15 déc. 2026, la relance arrivait en un seul bloc) : le traducteur de page (`dzoft-language.js`) réécrit les nœuds de
  texte et en écrase les retours à la ligne, y compris dans une zone de saisie pré-remplie ; la zone du message porte `data-no-translate`.
  Corrigé à la racine (15 déc. 2026) : un texte que le traducteur ne connaît pas est rendu exactement tel quel (retours à la ligne et
  espaces gardés) ; seul un texte du dictionnaire est remplacé ; zones de saisie (`textarea`, `[contenteditable]`) jamais touchées.
  Tests `tests/reminder-result.test.cjs`, `tests/dynamic-language-reactivity.test.cjs`, e2e « Page translator keeps line breaks ».
  Suivi des relances (15 déc. 2026, demande de Roland, 7 jours choisis par lui) : sous chaque facture impayée, « Dernière relance : par e-mail
  le … » (ou WhatsApp préparé), nombre de relances et « prochaine relance proposée le … » ; chaque relance dans le « Fil du projet » ; le
  « À faire » du tableau de bord ne propose de relancer qu’après 7 jours sans relance (« jamais relancée » / « dernière relance il y a n jours »,
  `REMIND_AFTER_DAYS`). Source : `notifications` (kind payment_email / payment_whatsapp, ref `payment:<devis>:<facture>:<canal>`), lecture seule ;
  la fenêtre de relance prévient la page (`dzoft:reminder-sent`). Tests `tests/payment-reminder-tracking.test.cjs`, e2e « Payment reminders are tracked ».
  Raccourci (14 déc. 2026, Roland ne trouvait pas le bouton, deux écrans plus bas) : en haut de l’onglet, sous les encaissements, « Relancer le
  paiement (e-mail ou WhatsApp) » avec le numéro et le reste dû ; il appuie sur le bouton de la facture (mêmes contrôles), affiché seulement
  tant qu’une facture impayée propose une relance. E2e « reminder shortcut ».
  Factures non renvoyées (14 déc. 2026, la relance affichait « An invoice with recorded receipts cannot be removed or changed ») : le
  serveur garde les montants « 350.00 », le navigateur renverrait « 350 », et la garde `guard_receipt_invoices` compare le texte. La fiche
  ne renvoie donc plus les factures quand elles n’ont pas changé (`invoicesLoaded` dans `save()`), ce qui débloque la relance et les
  enregistrements d’étapes. Côté base (14 déc. 2026, accord de Roland, migration `20261214210000_…`) : la garde compare désormais les montants
  en nombres (350 = 350.00) ; retirer la facture, changer son numéro, son montant ou son état « réglée » à la main reste refusé. Test `tests/unchanged-invoices-not-resaved.test.cjs`.
  Associer un paiement à sa facture (21 déc. 2026, Roland voyait « Le total des factures dépasserait le montant convenu ») : la liste propose
  d’abord la facture impayée existante qui couvre le paiement, choisie d’office ; « Générer automatiquement » vient après. Test dans
  `tests/unchanged-invoices-not-resaved.test.cjs`.
  Avoirs (18 nov. 2026, migration `20261118120000_credit_notes.sql`) : une facture émise ne se modifie ni ne se supprime ;
  « Annuler ou réduire (avoir) » sur chaque facture émise par DZOFT (reste à payer > 0) émet un avoir `issue_credit_note`
  (série A-AAAA-NNNN, cite numéro et date de la facture, motif obligatoire, total ou partiel, jamais plus que le reste impayé,
  immuable). Deux effets : « le client doit moins » (`reduce`, baisse le montant du projet) ou « erreur sur la facture »
  (`reissue`, facture entière sans paiement, libère la place pour la facture corrigée). `project_tracking` renvoie
  `credits` et `credit_notes` ; paiements et soldes en tiennent compte. PDF `DzoftDocuments.creditNote`, listé dans
  Documents (admin et client) et « Registre des avoirs » (Comptabilité). Tests `tests/credit-notes.{sql,test.cjs}`, e2e. `owner_create_change_proposal` : DZOFT ouvre
  lui-même une proposition, que seul le client peut approuver. Tests `tests/issue-accepted-invoices.{test.cjs,sql}`.
- Compléments chiffrés (17 nov. 2026, `docs/accepted-invoices.md`) : calculateur dans « Créer un supplément » (lignes ×
  prix, liste de prix `settings.price_blocks`), numéro `<devis>-C<n>` et total calculés par le serveur, « Envoyer au client »
  (e-mail `change_proposed`), signature du client par code e-mail (fonction Edge `change-sign-code`, aucune approbation sans
  code), puis facture complémentaire du montant signé. Test `tests/priced-change-proposals.sql`.
  Brouillon jusqu’à l’envoi (17 nov. 2026, migration `20261117200000_change_proposal_draft_until_sent.sql`) : une proposition
  chiffrée reste un brouillon visible par Roland seul (`sent_at` vide) ; le client ne la voit pas (sa propre demande reste
  « à l’étude », sans prix), ne peut ni recevoir de code ni la signer avant « Envoyer au client » ; la rechiffrer en refait un
  brouillon. Reste privé même retiré ou refusé sans avoir été envoyé (migration `20261117210000_…`).
  Tests `tests/change-proposal-draft.test.cjs`, `tests/change-draft-private-after-close.sql`.
  Archives (21 nov. 2026, demande de Roland) : une proposition retirée, non retenue ou refusée par le client n’est jamais supprimée ;
  elle passe sous « Archives (n) », section fermée en bas de la liste (admin et client), avec numéro, motif et historique. E2e « archived ».
  « ✎ Modifier ce brouillon » (18 nov. 2026) : un brouillon non envoyé se modifie sur place (lignes, prix, remise ; même numéro,
  reste brouillon, `owner_price_change_request`) ; Annuler remet ses lignes enregistrées. E2e « edited in place ».
  Textes envoyés au client toujours en français, quelle que soit la langue de l’admin (« Remise commerciale », titre par défaut).
  « ⚡ Calculer depuis le suivi » reprend les « demande » du journal réalisées depuis le dernier supplément en cours ou signé
  (sinon depuis la signature ; les plus anciennes sont listées à part, jamais ajoutées) ; « Du … Au … » (18 nov. 2026) permet de choisir la période (Au vide = aujourd’hui) ; les demandes déjà dans une autre proposition, brouillon compris, sont nommées avec cette proposition ; « Remise commerciale » en pourcentage des lignes (montant en euros calculé et envoyé, libellé « (10 %) ») ; niveaux de prix
  `settings.price_tiers` (retouche 10, petite 25, moyenne 50, importante 100, offert 0 ; « inclus » jamais facturé).
  En ajoutant une demande réalisée au journal, renseigner `lvl`, `qty` et `why` (commits, base, tests) d’après ces règles.
  Origine du prix (17 nov. 2026) : niveau noté au journal, sinon prestation de la liste dont les mots sont dans la demande, sinon prix par défaut ;
  une note privée sous chaque ligne le dit (jamais envoyée). Prix et quantités acceptent la virgule ; « Prix libre » vide le prix ; sur téléphone,
  chaque ligne tient dans l’écran (test `tests/calculator-free-price.test.cjs`).
  « Mes tarifs » (niveaux, prestations connues, prix par défaut) se modifie uniquement dans Catalogue (Prestations)
  (`admin/#/catalogue`, `DzoftChanges.prices`) ; le calculateur du projet les lit et renvoie vers cette page (17 nov. 2026).
- Sécurité client : la liaison d'un compte révoque le jeton d'accès secret ; les RPC publiques
  n'acceptent ces jetons que pour les fiches sans compte. Les codes de signature sont réservés
  sous verrou SQL avant l'envoi, afin que les quotas résistent aux appels simultanés.
- L'administrateur doit porter le marqueur Auth `app_metadata.dzoft_owner=true` (jamais
  `user_metadata`). L'interface et les fonctions vérifient ce rôle et le MFA (code TOTP ou clé d’accès
  WebAuthn, au choix, redemandé tous les 7 jours sur le même navigateur, choix de Roland du 18 nov. 2026 (auparavant 12 h) ; test `tests/owner-mfa-window.test.cjs` : `is_owner()`, `admin/sb.js` `mfaFresh`, `notify-client`).
  Clés d’accès en second facteur : code prêt mais masqué (`PASSKEY_MFA = false` dans `admin/index.html`),
  car Supabase hébergé ne permet pas encore le facteur MFA `webauthn` (nov. 2026 : Multi-Factor = TOTP et SMS
  seulement). Passer à `true` quand Supabase l’ouvrira ; RP ID `dzoft.com` depuis le passage au domaine (17 déc. 2026).
- `supabase/schema.sql` : copie de référence du schéma (tables, index, RLS, fonctions SQL,
  stockage, déclencheurs, droits), régénérée depuis la base réelle le 2026-11-17 ; à régénérer après toute migration.
- Sauvegardes : le schéma est dans Git, pas les données. Conserver les exports JSON chiffrés
  hors du dépôt public et les mettre à jour après chaque signature ou changement important.
  Sauvegarde rapide (18 nov. 2026) : Paramètres › Sauvegardes et données › « Télécharger la sauvegarde chiffrée »
  (`admin/backup.js`) : `owner_backup_export()` (propriétaire + second facteur ; sans `portal_token` ni `sign_codes`), chiffrement
  dans le navigateur (PBKDF2-SHA-256 310 000 tours → AES-256-GCM, mot de passe jamais envoyé), fichier `.dzoftbak` ;
  « Vérifier une sauvegarde » l’ouvre localement. L’export lit tout en une seule requête (instantané cohérent) et n’enregistre rien ;
  la page appelle `owner_backup_confirm()` une fois le fichier chiffré et téléchargé (migration `20261118170000_…`). Journal privé `private.owner_backup_log` ; `owner_backup_status()` alimente le
  rappel « Sauvegarde » de « À faire » (aucune, plus vieille qu’une signature / un paiement / une facture / un avoir, ou > 30 jours).
  Google Drive (18 nov. 2026, demande de Roland) : « Sauvegarder sur Google Drive » envoie le même fichier chiffré dans le dossier
  « DZOFT – Sauvegardes » de son Drive (Google Identity Services, portée `drive.file` : seulement les fichiers créés par DZOFT) ;
  réglage unique « Relier Google Drive » = ID client OAuth (public, colonne `settings.google_client_id`, migration `20261118180000_…`),
  à créer dans son compte Google Cloud : guide `docs/google-drive-backup.md` (origine `https://dzoft.com`, plus `https://rdzoagbe.github.io`
  pour un ID client créé avant le changement de domaine). Jamais de « client secret ». « Télécharger le fichier chiffré » reste possible. E2e « Google Drive backup ».
  Pas de restauration depuis le site (volontaire). La sauvegarde complète Windows (`tools/backup-dzoft-windows.ps1`, PDF et comptes
  de connexion compris) reste à part. Tests `tests/owner-backup.sql`, e2e « Quick backup ».
  Après une sauvegarde (17 déc. 2026, Roland voyait encore le rappel) : `backup.js` annonce l’état (`dzoft:backup-status`), le tableau de bord
  redessine « À faire » sans recharger, et la pastille de la rubrique dit « À jour » ou « À refaire » (avant : « À vérifier » en dur).
- Modèles d'e-mails d'authentification : `docs/emails-supabase.md` (à recoller à la main dans
  Supabase, Authentication → Emails).

## Liens externes
- Réservation d'appel : https://calendar.app.google/6VXsMWzwNMWer3de8
- Avis Google : https://g.page/r/CYguS5Uj8gxpECE/review
- Paiement Revolut Pro : revolut.me/rolandgoug (les devis et factures officiels se font aussi
  dans Revolut Pro ; le lien du devis Revolut se colle dans la fiche projet).
- Portfolio personnel : https://rdzoagbe.github.io/Portfolio.RDzoagbe/

## Vérifier
- `python3 -m http.server` à la racine, puis Playwright (déjà installé, `NODE_PATH=/opt/node22/lib/node_modules`).
- Pour l'espace client et l'admin, intercepter `*.supabase.co` avec `context.route` et renvoyer
  des données fictives (session dans localStorage : `rd-client-session` / `rd-admin-session`).
- Toujours regarder le rendu (ordinateur et téléphone 390 px) avant de pousser.

## Prévu
- Fil d’activité de la fiche projet : plan dans `docs/activity-feed-plan.md`. Étape 1, première partie, faite le 15 déc. 2026 (demande de
  Roland) : `admin/project-activity.js`, carte « Fil du projet » sous « Suivis du projet » (Travaux et demandes), du plus récent au plus ancien,
  séparateurs par jour, filtres Tout · Client · Argent · Travail · Journal privé, 20 éléments puis « Afficher les plus anciens ». Sources déjà
  chargées par la fiche (`DzoftProjectData` : `events` + « Client informé par e-mail » si un e-mail au client est parti, `msgs`, paiements de
  `TRK.receipts` sans événement, `Q.journal` marqué « Journal · … »). Lecture seule, propriétaire seul, jamais dans l’espace client.
  Tests `tests/project-activity-feed.test.cjs`, e2e « Project timeline ».
  Adresse GitHub par projet (15 déc. 2026, accord de Roland, migration `20261215120000_project_github_repo.sql`) : `quotes.github_repo`
  (« propriétaire/nom », privé, jamais renvoyé au client), champ « Dépôt GitHub du projet » dans le journal privé de `suivi.html` ;
  l’activité GitHub (jours et thèmes, jamais le texte des modifications) est lue pour chaque projet qui en a une : journal, brouillon
  d’avancement, fonction planifiée `sync-project-github` (10 projets au plus par passage) et « Fil du projet » (ligne « GitHub »).
  Plus aucun numéro de projet ni dépôt de client dans le code (seules les anciennes migrations en gardent la trace) : l’adresse du projet
  en cours est saisie dans la base. Tests `tests/project-github-repo.sql`, `tests/public-repo-no-client-names.test.cjs`, e2e « Project GitHub address ».
  Étape 2, première partie (15 déc. 2026, choix de Roland : liste reprise du devis signé, champ privé accepté, migration
  `20261215140000_feature_progress.sql`) : `admin/feature-progress.js`, carte « Avancement par fonction » dans Travaux et demandes
  (au-dessus du fil) ; `quotes.feature_progress` = `{items:[{id,t,s,d,h}]}`, s = planned | working | built | tested | validated
  (Prévu → En cours → Construit → Testé → Validé par le client), 40 au plus, vérifié par la base. La liste part des lignes du devis signé
  et n’est enregistrée qu’à la première modification. Publier du code ne vaut jamais validation : « Validé par le client » est posé par
  Roland seul, après une validation écrite, avec confirmation. Chaque changement apparaît dans le fil (« Fonction »). « Préparer un résumé
  pour le client » ouvre Messages avec les fonctions cochées (`message-draft.js`, « Voici où en est votre projet : », « Prévu » jamais
  annoncé, langue du client) ; rien ne part avant « Envoyer la réponse ». Tests `tests/feature-progress.{test.cjs,sql}`, e2e « Progress by feature ».
  Étape 2, seconde partie (15 déc. 2026, « Go 1 & 2 » de Roland, migration `20261215180000_feature_approval.sql`) : sur une fonction
  « Testé », « Demander la validation au client » (`askAt`, confirmation) ; un déclencheur à part (`quotes_feature_events`, colonne
  feature_progress seulement) crée l’événement `feature_validation_requested` (e-mail au client) puis `client_feature_validated`
  (e-mail + notification à Roland). Le client ne voit QUE les fonctions demandées (`my_/portal_feature_approvals`, jamais les autres
  statuts) et valide avec son nom (`my_/portal_validate_feature`, même modèle que `client_validate`) : carte « Votre validation est
  attendue », « À faire » de l’accueil, liste « Fonctions validées ». Repasser une fonction en cours retire la demande. « Client informé »
  sous chaque fonction : demande de validation ou message envoyé depuis la fiche qui la nomme (« • Nom : … », `told`, événement
  `dzoft:message-sent`), sinon « Statut actuel pas encore annoncé au client ».
  Même règle depuis l’écran Messages (15 déc. 2026) : `admin/feature-told.js` (`DzoftFeatureTold`, partagé avec la fiche projet) relit les projets
  du client qui ont une liste enregistrée et marque « informé » les fonctions nommées dans la réponse envoyée (jamais « Prévu »). Textes des e-mails dans `process-notification-outbox`.
  Tests `tests/feature-approval.sql`, `tests/feature-progress.test.cjs`, e2e `client-feature-approval.spec.mjs` et « ask the client to approve ».
  Restent : mises en ligne par projet.

## En attente côté Roland
- Domaine dzoft.com (acheté le 17 déc. 2026, seul ; dzoft.fr non pris) : restent côté Roland l’adresse dans Supabase Auth
  (Site URL + redirections, avant la mise en ligne), « Enforce HTTPS » dans GitHub, l’origine Google Drive, Search Console
  (boîte contact@dzoft.com et expéditeur Brevo faits le 28 déc. 2026).
- Médiateur de la consommation (CM2C) : adhésion, puis compléter l'article 16 de `cgv.html`
  (nom, site et adresse du médiateur, actuellement « à compléter »).
- Prospection locale : kit + liste de départ (Bondy : boulangeries, coiffeurs, plombiers,
  sans site d'après PagesJaunes) livrés le 2026-10-28 en privé, volontairement HORS du dépôt
  (public). À lui de contacter ; vérifier chaque fiche sur Google avant contact.
- Le dépôt GitHub est public : ne jamais y inscrire de nom de client, contenu de devis,
  export de données, adresse de compte privé ou identifiant secret. Garder les notes commerciales
  et les sauvegardes hors Git.

