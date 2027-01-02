/* DZOFT pricing catalogue — THE single versioned price source (29 Dec 2026, brief-to-quote Phase A).
   Every price the public estimator, the admin calculator, the quote presets, marketing-prepare and the
   brief analyser use comes from here, keyed by a stable `id` (never by label: renaming a label in the
   Catalogue page must not break any flow). The database (settings.price_blocks) only holds owner
   overrides, matched by `id` first and by legacy label second; see mergeOverrides().
   Prices: existing DZOFT prices are anchored as they were. Ranges marked `proposed:true` are the
   marketing catalogue design ranges approved 29 Dec 2026 (internal range; the client only ever sees
   the fixed point price the owner reviews). `surDevis:true` items are detected in a brief and flagged,
   never auto-priced. Monthly items (`unit:'mois'`) are always separate from the one-off total and
   from the deposit. */
(function(root,factory){
 'use strict';
 var api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.DzoftPricingCatalogue=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 var VERSION='2027-01-02.1';
 /* Item shape: id, fr/en labels, desc, family, unit ('forfait'|'mois'), low/high internal range,
    price = default point (mid-range when the brief is vague, per the approved decision),
    words = FR+EN synonyms for the brief analyser ('*' = stem), steps = work breakdown,
    questions = missing-info questions, excl = « non compris » lines, absorbs = pack components. */
 function it(id,fr,en,family,low,high,price,extra){
  var o={id:id,fr:fr,en:en,family:family,unit:'forfait',low:low,high:high,price:price==null?Math.round((low+high)/2):price,
   desc:'',words:[],steps:[],questions:[],excl:[]};
  if(extra)Object.keys(extra).forEach(function(k){o[k]=extra[k];});
  return o;
 }
 var PRINT_EXCL='L’impression des flyers et les frais d’envoi';
 var ADS_EXCL='Le budget publicitaire (payé directement aux plateformes)';
 var ITEMS=[
  /* ---- project bases (public « dès » prices; parts are the quote-editor preset breakdown) ---- */
  it('base.page','Page de présentation','One-page website','base',300,300,300,{care:'care.site',
   desc:'Une page : activité, horaires, tarifs, contacts ; adaptée au téléphone.',
   words:['page de presentation','one page','landing page simple','single page'],
   parts:[['Conception de la page','Structure, textes et mise en forme',90],
          ['Réalisation de la page','Adaptée au téléphone et à l’ordinateur',150],
          ['Mise en ligne et référencement de base','Pour être trouvé sur Google',60]],
   questions:['Quels textes, horaires et tarifs doivent figurer sur la page ?']}),
  it('base.site','Site vitrine','Showcase website','base',600,600,600,{care:'care.site',
   desc:'Trois à cinq pages, formulaire de contact, adapté au téléphone, bases du référencement Google.',
   words:['site vitrine','site web','site internet','website','showcase site','business website'],
   parts:[['Conception et maquette des pages','Organisation du site, style et contenus',120],
          ['Réalisation de 3 à 5 pages','Adaptées au téléphone et à l’ordinateur',330],
          ['Formulaire de contact','Les messages arrivent dans votre boîte e-mail',60],
          ['Référencement de base','Titres, descriptions et fiche pour Google',60],
          ['Mise en ligne','Sur votre nom de domaine',30]],
   questions:['Combien de pages, et les textes/photos sont-ils déjà prêts ?','Avez-vous déjà un nom de domaine et un hébergement ?']}),
  it('base.pwa','Application web installable (PWA)','Installable web app (PWA)','base',1000,1000,1000,{care:'care.app',
   desc:'S’installe depuis le navigateur, sur téléphone et ordinateur, sans passer par les stores.',
   words:['pwa','application web','web app','installable'],
   parts:[['Conception et maquettes des écrans','Parcours de l’utilisateur et style',200],
          ['Développement de l’application web','Fonctionnalités prévues au projet',600],
          ['Installation sur téléphone et ordinateur','Icône sur l’écran d’accueil, fonctionnement hors ligne',130],
          ['Mise en ligne','Sur votre nom de domaine',70]],
   questions:['Qui utilisera l’application, et pour faire quoi en priorité ?']}),
  it('base.mobile','Application mobile iPhone et Android','Mobile app for iPhone and Android','base',2000,2000,2000,{care:'care.app',
   desc:'Publiée sur l’App Store et Google Play, sous votre propre compte.',
   words:['application mobile','mobile app','android et iphone','iphone et android','ios et android','android and ios','ios and android','app android','app iphone'],
   /* Approved mockup decomposition (29 Dec 2026): design + development + tests + publication = 2 000 €.
      Accounts are a separate catalogue line, as on the public estimator (400–900 €). */
   parts:[['Cadrage et design des écrans (UX/UI)','Parcours client, maquettes des écrans principaux',400],
          ['Développement Android et iOS','Base commune aux deux plateformes : navigation, écrans, logique métier',1200],
          ['Tests sur appareils réels','Parcours critiques testés sur Android et iPhone avant publication',250],
          ['Publication App Store et Google Play','Fiches, captures, soumission et suivi de validation (frais des stores non inclus)',150]],
   excl:['Les frais des comptes Apple et Google (payés directement aux stores)'],
   questions:['Android, iPhone, ou les deux ?','Quelle date de lancement visez-vous, et est-elle ferme ?']}),
  /* ---- project options (public ranges anchored) ---- */
  it('opt.booking','Prise de rendez-vous en ligne','Online booking','option',50,150,100,{
   words:['rendez vous en ligne','prise de rendez vous','online booking','booking system'],
   questions:['Un seul agenda, ou un agenda par personne ?']}),
  it('app.booking','Réservation en ligne','Online booking','option',450,900,600,{proposed:true,
   desc:'Créneaux selon horaires et services, confirmation immédiate.',
   words:['reserver un creneau','reservation en ligne','reserver en ligne','book a slot','book an appointment','online reservations'],
   steps:['Modèle des créneaux et des services','Écran de réservation','Confirmation et annulation','Tests du parcours complet'],
   questions:['Un seul agenda pour l’activité, ou un agenda par employé ?','Quelles sont les règles d’annulation ?']}),
  it('opt.lang','Une deuxième langue','A second language','option',100,200,150,{
   words:['deuxieme langue','second language','bilingue','bilingual','en anglais aussi','also in english']}),
  it('opt.content','Aide pour les textes et les photos','Help with texts and photos','option',50,150,100,{
   words:['aide pour les textes','rediger les textes','copywriting','website copy','textes du site'],
   questions:['Quels textes et photos fournissez-vous, et lesquels faut-il produire ?']}),
  it('opt.pages','Six pages ou plus','Six pages or more','option',100,250,175,{
   words:['six pages','plus de pages','many pages','more pages']}),
  it('opt.edit','Modifier vous-même les textes et les photos','Edit texts and photos yourself','option',100,250,175,{
   words:['modifier moi meme','modifier vous meme','edit myself','edit the texts myself','cms']}),
  it('opt.pay','Commande ou paiement en ligne','Online orders or payments','option',300,800,550,{
   words:['paiement en ligne','commande en ligne','payer en ligne','online payment','online orders','pay online','e commerce','boutique en ligne'],
   questions:['Que vendez-vous en ligne, et la livraison est-elle prévue ?']}),
  it('opt.accounts','Comptes utilisateurs','User accounts (sign-up, sign-in)','option',400,900,550,{
   pubFr:'Comptes utilisateurs (inscription, connexion)',desc:'Inscription, connexion, profil client, données hébergées de façon sécurisée.',
   words:['comptes utilisateurs','creer un compte','compte client','user accounts','create an account','sign up','login','connexion','inscription'],
   steps:['Inscription et connexion','Profil et données personnelles','E-mails de confirmation et mot de passe oublié','Sécurité et tests'],
   questions:['Connexion par e-mail, téléphone, ou boutons Apple / Google ?']}),
  it('opt.notif','Notifications','Notifications','option',100,200,150,{
   words:['notifications','push notifications'],
   questions:['Quelles notifications, et à quel moment ?']}),
  it('app.reminders','Notifications et rappels','Notifications and reminders','option',200,400,250,{proposed:true,
   desc:'Rappel automatique avant le rendez-vous, confirmation de réservation.',
   words:['rappel avant','rappels','recevoir un rappel','reminders','reminder before'],
   steps:['Confirmation de réservation','Rappel automatique avant le rendez-vous','Réglages des délais'],
   questions:['Combien de temps avant le rendez-vous le rappel doit-il partir ?']}),
  it('opt.offline','Fonctionnement sans connexion','Works without a connection','option',100,250,175,{
   words:['sans connexion','hors ligne','offline','works offline']}),
  it('opt.device','Appareil photo ou position','Camera or location','option',100,200,150,{
   words:['appareil photo','geolocalisation','camera or location','gps']}),
  it('opt.admin','Espace d’administration','An admin area for you','option',400,1000,500,{
   pubFr:'Espace d’administration pour vous',desc:'Horaires, services, tarifs et rendez-vous, modifiables sans développeur.',
   words:['espace de gestion','espace d administration','gerer mes horaires','admin area','back office','manage my schedule','dashboard'],
   steps:['Connexion propriétaire','Gestion des horaires et services','Vue des rendez-vous du jour','Tests'],
   questions:['Qui d’autre doit avoir accès à la gestion ?']}),
  it('opt.inapp','Paiements ou abonnements dans l’application','In-app payments or subscriptions','option',800,2000,950,{
   desc:'Paiement sécurisé à la réservation, reçu client, gestion des remboursements à confirmer.',
   words:['payer un acompte','paiement par carte','paiement dans l application','acompte par carte','pay a deposit','card payment','in app payment','in-app purchases','abonnement dans l application'],
   steps:['Choix du prestataire de paiement','Paiement et reçu client','Remboursements et annulations','Tests en conditions réelles'],
   questions:['Le montant est-il fixe ou un pourcentage ? Que se passe-t-il en cas d’annulation ?']}),
  /* ---- monthly care: one rule everywhere, 25 € site / 50 € app ---- */
  it('care.site','Suivi mensuel (site)','Monthly care (website)','monthly',25,25,25,{unit:'mois',
   desc:'Gestion de l’hébergement, mises à jour, sécurité et petites modifications. Frais d’hébergement et de nom de domaine non compris. Optionnel, sans engagement.',
   words:['suivi mensuel','maintenance mensuelle','monthly care']}),
  it('care.app','Suivi et maintenance application','App care and maintenance','monthly',50,50,50,{unit:'mois',
   desc:'Mises à jour, compatibilité nouvelles versions Android/iOS, petites corrections. Sans engagement.',
   words:['suivi et maintenance','maintenance application','app maintenance']}),
  /* ---- video ---- */
  /* Video duration ladder (2 Jan 2027, Roland): total price per video, one format included —
     15 s 250 € · 30 s 350 € · 45 s 450 € · 60 s 500 € · 1 min 15 550 € · 1 min 30 600 €.
     Extras: voice-over +150 €, subtitles +50 €, each extra format +100 €. */
  it('video.anim','Vidéo de présentation','Presentation video','video',250,250,250,{
   desc:'Vidéo animée jusqu’à 15 secondes, un format au choix (16:9, 9:16 ou carré), fichier MP4 en haute définition.',
   words:['video de presentation','video animee','animation video','animated video','explainer','motion design','courte video','short video'],
   parts:[['Script','Écrit avec vous et validé avant la production',60],
          ['Animation et montage','Textes, photos et écrans, à vos couleurs, avec votre logo',150],
          ['Musique libre de droits et deux séries de corrections','Corrections demandées avant le fichier final',40]],
   excl:['Toute modification après la remise du fichier final (nouveau devis)'],
   questions:['Quelle durée, et où la vidéo sera-t-elle diffusée ?','Textes, logo et photos : déjà prêts ?']}),
  it('video.len30','Vidéo animée jusqu’à 30 secondes','Animated video up to 30 seconds','video',350,350,350,{desc:'Prix total de la vidéo (script, animation, musique, deux séries de corrections), un format au choix.',words:['30 secondes','30 seconds']}),
  it('video.len45','Vidéo animée jusqu’à 45 secondes','Animated video up to 45 seconds','video',450,450,450,{desc:'Prix total de la vidéo (script, animation, musique, deux séries de corrections), un format au choix.',words:['45 secondes','45 seconds']}),
  it('video.len60','Vidéo animée jusqu’à 60 secondes','Animated video up to 60 seconds','video',500,500,500,{desc:'Prix total de la vidéo (script, animation, musique, deux séries de corrections), un format au choix.',words:['60 secondes','60 seconds']}),
  it('video.len75','Vidéo animée jusqu’à 1 minute 15','Animated video up to 1 minute 15','video',550,550,550,{desc:'Prix total de la vidéo (script, animation, musique, deux séries de corrections), un format au choix.',words:['75 secondes','75 seconds','1 minute 15','une minute quinze']}),
  it('video.len90','Vidéo animée jusqu’à 1 minute 30','Animated video up to 1 minute 30','video',600,600,600,{desc:'Prix total de la vidéo (script, animation, musique, deux séries de corrections), un format au choix.',words:['90 secondes','90 seconds','1 minute 30','une minute trente']}),
  it('video.editing','Montage de vos propres images','Editing of your own footage','video',300,300,300,{
   words:['montage de mes videos','monter mes videos','editing my footage','edit my videos'],
   questions:['Combien d’images ou de rushes, et quelle durée finale ?']}),
  it('video.3d','Vidéo 3D de présentation','3D presentation video','video',900,1500,1480,{proposed:true,
   desc:'Modélisation, animation, éclairage et rendu, montage et exports. Deux séries de corrections sur aperçu avant le rendu final.',
   words:['video 3d','animation 3d','3d video','3d animation','modelisation 3d','rendu 3d','produit en 3d'],
   /* Step point prices of the approved example: 180 + 650 + 350 + 300 = 1 480 € up to 30 s (inside the
      approved 900–1 500 € internal range); each extra 30-second tranche adds 300 € of animation work,
      while the internal range follows the approved +400–700 € per tranche. */
   steps:[['Script et storyboard','Texte de la voix off, découpage plan par plan, validation avant production',180],
          ['Modélisation 3D du produit','Création du modèle depuis photos/plans, matières et couleurs de la marque',650],
          ['Animation 3D','Rotation, ouverture, mise en scène des fonctions, éclairage et rendu',350],
          ['Montage, texte à l’écran et habillage','Rythme, titres, logo et couleurs, export site web',300]],
   tranche:{price:300,low:400,high:700},
   excl:['Toute modification après la remise du fichier final (nouveau devis)'],
   questions:['Pouvez-vous fournir photos, plans ou dimensions du produit ?','Quel niveau de réalisme attendez-vous ?','La durée est-elle ferme, et qui valide le script ?']}),
  it('video.tournage','Tournage personnes réelles','Filming real people','video',600,1200,900,{proposed:true,
   desc:'Demi-journée de tournage et montage d’une vidéo jusqu’à 60 secondes.',
   words:['filmer','tournage','interview','temoignage client','real people','filming','testimonial video'],
   excl:['Déplacements, location de matériel et acteurs (sur devis)'],
   questions:['Où aura lieu le tournage, et qui sera filmé (autorisations d’image) ?']}),
  it('video.vertical','Version verticale (Instagram, TikTok, Stories)','Vertical version (Instagram, TikTok, Stories)','video-option',100,100,100,{
   words:['version verticale','format vertical','vertical version','9 16','pour instagram et tiktok','for instagram and tiktok']}),
  it('video.english','Version anglaise','English version','video-option',100,100,100,{words:['version anglaise','english version']}),
  it('video.voice','Voix off','Voice-over','video-option',150,150,150,{
   words:['voix off','voice over','voiceover'],
   questions:['Voix femme ou homme, quel ton ? Le texte est-il déjà écrit ?']}),
  it('video.subs','Sous-titres','Subtitles','video-option',50,50,50,{words:['sous titres','subtitles','captions']}),
  it('video.square','Format supplémentaire (carré ou autre)','Extra format (square or other)','video-option',100,100,100,{proposed:true,words:['format carre','square format','1 1']}),
  it('video.thumbnail','Miniature','Thumbnail','video-option',50,50,50,{proposed:true,words:['miniature','thumbnail']}),
  it('video.cutdown','Déclinaison courte 15 secondes','15-second cutdown','video-option',120,120,120,{proposed:true,words:['declinaison courte','version courte','cutdown']}),
  /* ---- marketing V1: strategy, identity, print, social, Google, loyalty ---- */
  it('mkt.strategie.plan','Plan marketing','Marketing plan','marketing',300,300,300,{
   pubFr:'Plan marketing écrit (objectifs, public, canaux, calendrier)',pubEn:'Written marketing plan (goals, audience, channels, calendar)',desc:'Document écrit : objectifs, public visé, canaux, messages et calendrier des actions.',
   words:['plan marketing','strategie marketing','marketing plan','marketing strategy','faire connaitre','attirer des clients','get more customers'],
   parts:[['Échange de cadrage','Votre activité, vos objectifs et votre public',50],
          ['Analyse et recommandations','Canaux, messages et concurrence locale',150],
          ['Plan écrit et calendrier des actions','Document PDF remis et présenté',100]],
   questions:['Quel est l’objectif principal, et pour quelle échéance ?']}),
  it('mkt.strategie.audit','Audit présence en ligne','Online presence audit','marketing',150,250,200,{proposed:true,
   words:['audit','bilan en ligne','pourquoi ca ne marche pas','review my online presence']}),
  it('mkt.identite.logo','Logo','Logo','marketing',250,450,350,{proposed:true,
   desc:'2–3 pistes, une retenue finalisée, fichiers PNG/SVG/PDF fond transparent, versions couleur/noir/blanc. Fichiers finaux inclus.',
   words:['logo','identite visuelle','image de marque','visual identity','brand identity'],
   steps:['Brief','Pistes','Choix','Finalisation','Livraison du pack'],
   questions:['Le nom exact est-il définitif ? Quelles couleurs aimez-vous ou détestez-vous ?']}),
  it('mkt.identite.charte','Charte graphique légère','Light brand guidelines','marketing',200,350,275,{proposed:true,
   words:['charte graphique','couleurs de marque','brand guidelines','identite complete']}),
  it('mkt.identite.templates','Déclinaisons et templates','Brand templates','marketing',100,250,175,{proposed:true,
   words:['templates','gabarits','modeles de posts','brand templates']}),
  it('mkt.identite.refonte','Refonte logo existant','Logo refresh','marketing',150,300,225,{proposed:true,
   words:['refaire mon logo','moderniser mon logo','rebrand','logo refresh']}),
  it('mkt.print.flyer-recto','Flyer recto','One-sided flyer','marketing',150,150,150,{
   pubFr:'Flyer recto (fichier prêt à imprimer)',pubEn:'One-sided flyer (print-ready file)',desc:'Une face, format au choix (A5, A6…), à vos couleurs. Fichier prêt à imprimer.',
   words:['flyer recto','flyer','tract','prospectus','leaflet'],
   parts:[['Conception et mise en page','Textes, images et logo, propositions à valider',120],
          ['Fichier prêt à imprimer','PDF haute définition, aux réglages de votre imprimeur',30]],
   excl:[PRINT_EXCL],
   questions:['Quel format, combien d’exemplaires imprimés, et qui distribue ?']}),
  it('mkt.print.flyer-recto-verso','Flyer recto verso','Two-sided flyer','marketing',250,250,250,{
   pubFr:'Flyer recto verso (fichier prêt à imprimer)',pubEn:'Two-sided flyer (print-ready file)',desc:'Deux faces, format au choix (A5, A6…), à vos couleurs. Fichier prêt à imprimer.',
   words:['flyer recto verso','flyers recto verso','recto verso','two sided flyer','double sided flyer'],
   parts:[['Conception et mise en page des deux faces','Textes, images et logo, propositions à valider',220],
          ['Fichier prêt à imprimer','PDF haute définition, aux réglages de votre imprimeur',30]],
   excl:[PRINT_EXCL],
   questions:['Quel format, combien d’exemplaires imprimés, et qui distribue ?']}),
  it('mkt.print.affiche','Affiche','Poster','marketing',150,250,200,{proposed:true,words:['affiche','poster'],excl:[PRINT_EXCL]}),
  it('mkt.print.carte-visite','Carte de visite','Business card','marketing',80,120,100,{proposed:true,words:['carte de visite','business card'],excl:[PRINT_EXCL]}),
  it('mkt.print.menu','Menu / carte des prix','Menu / price list','marketing',200,400,300,{proposed:true,
   words:['menu','carte du restaurant','grille tarifaire','price list'],excl:[PRINT_EXCL],
   questions:['Combien de plats ou produits, et les photos sont-elles prêtes ?']}),
  it('mkt.print.brochure','Brochure / dépliant','Brochure','marketing',300,600,450,{proposed:true,words:['brochure','depliant','plaquette'],excl:[PRINT_EXCL]}),
  it('mkt.print.plv','PLV comptoir','Counter display','marketing',120,250,185,{proposed:true,
   words:['plv','kakemono','roll up','sticker vitrine','chevalet'],excl:[PRINT_EXCL]}),
  it('mkt.print.adaptation','Adaptation d’un visuel existant','Adaptation of an existing visual','marketing',50,100,75,{proposed:true,
   words:['decliner','adapter le visuel','autre format','resize']}),
  it('mkt.social.gestion','Gestion des réseaux sociaux','Social media management','monthly',300,300,300,{unit:'mois',
   desc:'Pack défini : 8 posts + 4 stories + 1 reel par mois + rapport mensuel. Engagement minimum 3 mois, ensuite résiliable chaque mois. Budget publicitaire non compris.',
   words:['gestion des reseaux sociaux','gerer mes reseaux','publications regulieres','community management','social media management','manage my social','gerer instagram','publications chaque mois'],
   excl:[ADS_EXCL],
   questions:['Quelles plateformes, qui fournit photos/vidéos, et qui valide les publications ?']}),
  it('mkt.social.pack-posts','Pack de posts','Social posts pack','marketing',150,250,150,{proposed:true,
   words:['pack de posts','quelques posts','publications pour le lancement','social posts pack']}),
  it('mkt.social.reel','Reel / vidéo courte réseaux','Reel / short social video','marketing',120,200,160,{proposed:true,
   words:['reel','video courte reseaux','short social video']}),
  it('mkt.social.calendrier','Calendrier éditorial','Content calendar','marketing',120,200,160,{proposed:true,
   words:['calendrier editorial','idees de posts','content calendar']}),
  it('mkt.social.profils','Création / optimisation profils réseaux','Social profile setup','marketing',80,150,120,{proposed:true,
   desc:'Instagram/Facebook/TikTok : bio, photo, liens, à la une.',
   words:['page instagram','compte instagram','creer ma page','profils reseaux','set up profiles','instagram page'],
   questions:['Les comptes existent-ils déjà, et avez-vous les accès ?']}),
  it('mkt.seo.google-business','Fiche Google Business','Google Business Profile','marketing',120,200,150,{proposed:true,
   desc:'Création/optimisation, photos, catégories, description, lien avis.',
   words:['fiche google','google business','google maps','apparaitre sur google','google profile'],
   questions:['Adresse et horaires définitifs ? La fiche existe-t-elle déjà ?']}),
  it('mkt.seo.avis','Stratégie avis clients','Customer reviews setup','marketing',100,180,140,{proposed:true,
   words:['avis google','avis clients','google reviews','e reputation']}),
  it('mkt.contenu.textes','Aide textes/photos','Help with texts and photos','marketing',50,150,100,{
   words:['rediger les textes','contenu du site','copywriting','aide textes']}),
  it('mkt.fidelite.setup','Mise en place fidélité YourLoyalty','YourLoyalty loyalty setup','marketing',150,250,190,{proposed:true,
   desc:'Carte wallet aux couleurs du commerce, QR comptoir, récompense habitués, formation 30 minutes. Abonnement YourLoyalty en sus.',
   words:['carte de fidelite','programme de fidelite','fideliser','loyalty card','loyalty programme','loyalty program'],
   excl:['L’abonnement YourLoyalty (essai 30 jours, puis dès 19 €/mois)'],
   questions:['Quelle récompense fidélité (ex. 8 achats = 1 produit offert) ?']}),
  it('mkt.fidelite.campagne','Campagne promo fidélité','Loyalty promo campaign','marketing',100,200,150,{proposed:true,
   words:['promo pour mes clients fideles','campagne fidelite','loyalty campaign']}),
  /* ---- packs (absorb their components: never pack + components together) ---- */
  it('mkt.pack.lancement','Pack lancement commerce','Business launch pack','pack',750,900,890,{proposed:true,
   desc:'Logo + couleurs, flyer recto-verso (fichier prêt à imprimer), fiche Google Business, gabarits réseaux. Remise pack incluse, composants absorbés.',
   words:['pack lancement','lancement commerce','launch pack'],
   absorbs:['mkt.identite.logo','mkt.print.flyer-recto-verso','mkt.print.flyer-recto','mkt.seo.google-business','mkt.social.profils','mkt.strategie.plan'],
   excl:[PRINT_EXCL]}),
  it('mkt.pack.identite','Pack identité complète','Full identity pack','pack',650,900,775,{proposed:true,
   desc:'Logo + charte + carte de visite + templates réseaux. Composants absorbés.',
   words:['pack identite','identite complete pack','identity pack'],
   absorbs:['mkt.identite.logo','mkt.identite.charte','mkt.print.carte-visite','mkt.identite.templates'],
   excl:[PRINT_EXCL]}),
  it('mkt.pack.social-start','Pack réseaux démarrage','Social starter pack','pack',600,850,725,{proposed:true,
   desc:'Profils + 10 posts + 2 reels + calendrier 1 mois. Composants absorbés.',
   words:['pack reseaux demarrage','social starter pack'],
   absorbs:['mkt.social.profils','mkt.social.pack-posts','mkt.social.reel','mkt.social.calendrier']}),
  it('mkt.pack.video','Pack vidéo lancement','Video launch pack','pack',750,900,800,{proposed:true,
   desc:'Vidéo animée 60 s (500 €) + format vertical + sous-titres + miniature + déclinaison 15 s. Composants absorbés.',
   words:['pack video lancement','video launch pack'],
   absorbs:['video.anim','video.len60','video.vertical','video.subs','video.thumbnail','video.cutdown'],
   excl:['Toute modification après la remise du fichier final (nouveau devis)']}),
  it('mkt.pack.print','Pack print commerce','Business print pack','pack',550,750,650,{proposed:true,
   desc:'Flyer recto-verso + affiche + carte de visite + PLV comptoir. Composants absorbés, impression exclue.',
   words:['pack print','print pack'],
   absorbs:['mkt.print.flyer-recto-verso','mkt.print.affiche','mkt.print.carte-visite','mkt.print.plv'],
   excl:[PRINT_EXCL]}),
  it('mkt.pack.fidelite','Pack fidélité + lancement','Loyalty launch pack','pack',300,450,375,{proposed:true,
   desc:'Setup YourLoyalty accompagné + affiche/flyer de lancement + post d’annonce. Abonnement produit séparé.',
   words:['pack fidelite','loyalty pack'],
   absorbs:['mkt.fidelite.setup','mkt.print.affiche'],
   excl:[PRINT_EXCL,'L’abonnement YourLoyalty (essai 30 jours, puis dès 19 €/mois)']}),
  it('mkt.pack.mensuel','Marketing mensuel tout-en-un','All-in-one monthly marketing','monthly',450,550,500,{proposed:true,unit:'mois',
   desc:'Gestion réseaux + 1 campagne e-mail + rapport. Engagement minimum 3 mois.',
   words:['marketing mensuel tout en un','all in one monthly marketing'],
   absorbs:['mkt.social.gestion'],excl:[ADS_EXCL]}),
  /* ---- sur devis: detected and flagged in V1, never auto-priced ---- */
  it('mkt.photo.shooting','Shooting photo','Photo shoot','sur-devis',0,0,0,{surDevis:true,
   words:['photographe','shooting','photos de mon commerce','photos produits','product photography','photo shoot']}),
  it('mkt.photo.retouche','Retouche photo','Photo retouching','sur-devis',0,0,0,{surDevis:true,
   words:['retouche photo','detourage','fond blanc','retouching']}),
  it('mkt.pub.setup','Publicité Meta / Google','Meta / Google advertising','sur-devis',0,0,0,{surDevis:true,
   words:['publicite instagram','publicite facebook','publicite google','meta ads','google ads','campagne publicitaire','sponsored ads','pub instagram','pub facebook'],
   excl:[ADS_EXCL]}),
  it('mkt.event.kit','Événementiel','Event coverage','sur-devis',0,0,0,{surDevis:true,
   words:['evenementiel','couvrir l evenement','inauguration','soiree de lancement','event coverage','live stories']}),
  it('mkt.merch.packaging','Packaging / étiquette','Packaging / label design','sur-devis',0,0,0,{surDevis:true,
   words:['packaging','etiquette produit','emballage','label design']}),
  it('mkt.merch.textile','Textile / goodies','Merch / goodies','sur-devis',0,0,0,{surDevis:true,
   words:['t shirt','merch','goodies','tote bag','casquette']}),
  it('mkt.print.signaletique','Signalétique / enseigne (design)','Signage design','sur-devis',0,0,0,{surDevis:true,
   words:['enseigne','signaletique','devanture','signage']}),
  it('mkt.seo.local','SEO / référencement suivi','SEO follow-up','sur-devis',0,0,0,{surDevis:true,
   words:['referencement','seo','etre premier sur google','rank on google']}),
  it('mkt.email.gestion','Newsletter / e-mailing','Newsletter / email marketing','sur-devis',0,0,0,{surDevis:true,
   words:['newsletter','emailing','mailing','campagne email','emails automatiques']}),
  it('mkt.strategie.naming','Naming / slogan','Naming / tagline','sur-devis',0,0,0,{surDevis:true,
   words:['trouver un nom','nom pour mon','slogan','naming','brand name','tagline']})
 ];
 var BY_ID={},BY_LABEL={};
 function normalize(s){return String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
 ITEMS.forEach(function(x){BY_ID[x.id]=x;BY_LABEL[normalize(x.fr)]=x;BY_LABEL[normalize(x.en)]=x;});
 /* Legacy Catalogue labels (settings.price_blocks seeded before stable ids) → catalogue id. */
 var LEGACY_LABELS={
  'rendez-vous':'opt.booking','deuxieme langue':'opt.lang','textes et photos':'opt.content',
  'six pages ou plus':'opt.pages','modifier soi-meme':'opt.edit','commande ou paiement en ligne':'opt.pay',
  'comptes utilisateurs':'opt.accounts','notifications':'opt.notif','sans connexion':'opt.offline',
  'appareil photo ou position':'opt.device','espace d administration':'opt.admin',
  'paiements dans l application':'opt.inapp','video de presentation':'video.anim',
  'version verticale (instagram, tiktok, stories)':'video.vertical','version anglaise':'video.english',
  'voix off':'video.voice','sous-titres':'video.subs',
  'duree jusqu a 60 secondes (video animee)':'video.len60','duree jusqu a 90 secondes (video animee)':'video.len90',
  'plan marketing':'mkt.strategie.plan','flyer recto':'mkt.print.flyer-recto','flyer recto verso':'mkt.print.flyer-recto-verso',
  'gestion des reseaux sociaux':'mkt.social.gestion','suivi mensuel':'care.site'
 };
 function byId(id){return BY_ID[id]||null;}
 function byLabel(label){
  var n=normalize(label);
  return BY_LABEL[n]||BY_ID[LEGACY_LABELS[n]]||null;
 }
 /* Owner overrides from settings.price_blocks: matched by stable id, else by legacy label.
    Returns a map id → {price, unit, label, description, words, scope} plus the owner-only
    custom items that are not in this catalogue (kept, with their own id when they have one). */
 function mergeOverrides(blocks){
  var overrides={},custom=[];
  (Array.isArray(blocks)?blocks:[]).forEach(function(b){
   if(!b||!String(b.label||'').trim())return;
   var item=(b.id&&BY_ID[b.id])||byLabel(b.label);
   var price=b.price==null||String(b.price).trim()===''?null:Number(String(b.price).replace(',','.'));
   if(item){
    if(!overrides[item.id])overrides[item.id]={id:item.id,label:String(b.label).trim(),
     price:Number.isFinite(price)&&price>=0?price:null,unit:b.unit==='mois'?'mois':item.unit,
     description:String(b.description||''),words:Array.isArray(b.words)?b.words:[],scope:b.scope||'extra'};
   }else custom.push(b);
  });
  return {overrides:overrides,custom:custom};
 }
 /* Effective point price of an item: owner override wins, else the catalogue default point. */
 function priceOf(id,overrides){
  var item=BY_ID[id];if(!item)return null;
  var o=overrides&&overrides[id];
  return o&&o.price!=null?o.price:item.price;
 }
 /* Catalogue as settings.price_blocks rows (seed + Catalogue page): stable id on every row. */
 function seedBlocks(){
  return ITEMS.filter(function(x){return !x.surDevis&&x.family!=='base';}).map(function(x){
   return {id:x.id,label:x.fr,labelFr:x.fr,labelEn:x.en,price:x.price,unit:x.unit,description:x.desc||'',
    scope:x.id==='opt.accounts'||x.id==='opt.notif'?'both':'extra',
    words:x.words.slice(0,12),low:x.low,high:x.high,proposed:!!x.proposed,family:x.family,seeded:true};
  });
 }
 /* Public estimator kinds, built from this catalogue so the public ranges can never drift. */
 function publicKinds(){
  function opt(id,low,high,month){
   var x=BY_ID[id],o={id:id.split('.').pop(),fr:x.pubFr||x.fr,en:x.pubEn||x.en,low:low==null?x.low:low,high:high==null?x.high:high};
   if(id==='opt.booking')o.id='booking';if(id==='opt.lang')o.id='lang';if(id==='opt.content')o.id='content';
   if(id==='opt.pages')o.id='pages';if(id==='opt.edit')o.id='edit';if(id==='opt.pay')o.id='pay';
   if(id==='opt.accounts')o.id='accounts';if(id==='opt.notif')o.id='notif';if(id==='opt.offline')o.id='offline';
   if(id==='opt.device')o.id='device';if(id==='opt.admin')o.id='admin';if(id==='opt.inapp')o.id='inapp';
   if(id==='video.vertical')o.id='vertical';if(id==='video.english')o.id='english';
   if(id==='video.voice')o.id='voice';if(id==='video.subs')o.id='subs';
   if(id==='mkt.strategie.plan')o.id='plan';if(id==='mkt.print.flyer-recto')o.id='flyer1';
   if(id==='mkt.print.flyer-recto-verso')o.id='flyer2';if(id==='mkt.social.gestion')o.id='social';
   o.catalogueId=id;
   if(month||x.unit==='mois')o.month=true;
   return o;
  }
  var kinds={
   'Page de présentation':{from:BY_ID['base.page'].price,care:BY_ID['care.site'].price,en:'One-page website',
    options:[opt('opt.booking',50,100),opt('opt.lang',50,100),opt('opt.content')]},
   'Site vitrine':{from:BY_ID['base.site'].price,care:BY_ID['care.site'].price,en:'Showcase website',
    options:[opt('opt.pages'),opt('opt.booking'),opt('opt.lang'),opt('opt.edit'),opt('opt.pay'),opt('opt.content')]},
   'Application web installable (PWA)':{from:BY_ID['base.pwa'].price,care:BY_ID['care.app'].price,en:'Installable web app (PWA)',
    options:[opt('opt.accounts'),opt('opt.notif'),opt('opt.offline'),opt('opt.device'),opt('opt.pay'),opt('opt.admin'),opt('opt.lang',100,250)]},
   'Application mobile':{from:BY_ID['base.mobile'].price,care:BY_ID['care.app'].price,en:'Mobile app',
    options:[opt('opt.accounts'),opt('opt.notif'),opt('opt.offline'),opt('opt.device'),opt('opt.inapp'),opt('opt.admin'),opt('opt.lang',100,250)]},
   'Vidéo de présentation':{from:BY_ID['video.anim'].price,care:0,en:'Presentation video',
    options:[opt('video.vertical'),opt('video.english'),opt('video.voice'),opt('video.subs')]},
   'Marketing':{from:BY_ID['mkt.print.flyer-recto'].price,care:0,en:'Marketing',
    options:[opt('mkt.strategie.plan'),opt('mkt.print.flyer-recto'),opt('mkt.print.flyer-recto-verso'),opt('mkt.social.gestion')]}
  };
  return kinds;
 }
 /* Quote-editor presets, built from this catalogue (parts keep their stable line ids). */
 function presets(){
  function base(id){var x=BY_ID[id];return {id:id,l:x.fr,s:x.desc,
   parts:x.parts.map(function(p,i){return {id:id+'.part'+(i+1),l:p[0],s:p[1],p:p[2]};})};}
  var mobile=base('base.mobile');mobile.pf='both';
  var care=BY_ID['care.site'],social=BY_ID['mkt.social.gestion'];
  return [base('base.page'),base('base.site'),base('base.pwa'),mobile,
   {id:'care.site',l:'Suivi mensuel',s:care.desc,u:'mois',p:care.price},
   {id:'free',l:'',s:'',u:'forfait',p:0},
   Object.assign(base('video.anim'),{excl:'video'}),
   Object.assign(base('mkt.strategie.plan'),{}),
   Object.assign(base('mkt.print.flyer-recto'),{excl:'print'}),
   Object.assign(base('mkt.print.flyer-recto-verso'),{excl:'print'}),
   {id:social.id,l:social.fr,s:social.desc,u:'mois',p:social.price,excl:'ads'}];
 }
 return {VERSION:VERSION,ITEMS:ITEMS,byId:byId,byLabel:byLabel,normalize:normalize,
  mergeOverrides:mergeOverrides,priceOf:priceOf,seedBlocks:seedBlocks,publicKinds:publicKinds,presets:presets,
  PRINT_EXCL:PRINT_EXCL,ADS_EXCL:ADS_EXCL,
  SOCIAL_PACK:'8 posts + 4 stories + 1 reel + rapport mensuel, engagement minimum 3 mois',
  OPTIONS:{printManagementPct:15,sourceFilesPct:30}};
});
