# APECOV · plateforme de l'Association du Personnel du Collège Vogt

Site vitrine et application de gestion de l'APECOV (Collège François-Xavier Vogt, Yaoundé) : statuts et règlement intérieur en ligne, fichier des membres, cotisations, mains levées, assistances sous 48 heures ouvrables, ordres de paiement à double signature, réunions, élections à bulletin secret, archives, patrimoine et rapports.

Adresse en service : <https://apecov-ux.onrender.com> (nom de domaine prévu : `apecov-ux.cm`).

Une application AI721 · « Per ardua, ad astra ».

## Pile technique

| Couche | Choix |
| --- | --- |
| Interface et serveur | Next.js 16 (App Router, Server Actions), React 19, TypeScript strict |
| Styles | Tailwind CSS 4, polices Inter et Plus Jakarta Sans auto-hébergées, mode sombre |
| Base de données | PostgreSQL (Neon en production), Drizzle ORM, migrations SQL versionnées |
| Authentification | Sessions en base, mots de passe Argon2id, double authentification TOTP |
| Hébergement | Render (service web Node.js, région Francfort) + base Neon, décrits dans `render.yaml` |
| Qualité | axe-core (accessibilité), Lighthouse, vérificateur de liens, scanner de secrets |

## Démarrer en local

Prérequis : Node.js 22 ou plus, PostgreSQL 14 ou plus.

```bash
cp .env.example .env          # puis renseigner DATABASE_URL et APP_SECRET
npm install
npm run db:migrate            # crée les tables
SEED_DEMO=true npm run db:seed  # paramètres, textes officiels, administrateur, données de démonstration
npm run dev                   # http://localhost:3000
```

Comptes de démonstration (uniquement avec `SEED_DEMO=true`), mot de passe commun `Demo-Apecov-2026!` :
`president@`, `vice-president@`, `sg@`, `sga@`, `tresorier@`, `commissaire@`, `controle@`, `membre@` suivis de `demo.apecov-ux.cm`.
Administrateur : `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`, changement de mot de passe imposé à la première connexion.

## Tests

```bash
npm run typecheck && npm run lint
npm test                                        # règles métier (ancienneté, membre en règle, 48 h ouvrables, barèmes…)
npm run build && npm start -- -p 3100 &
BASE_URL=http://localhost:3100 npm run test:e2e  # 37 parcours Playwright sur une base de démonstration neuve
```

Pour reproduire un démarrage Render en local :

```bash
RENDER=true npm run render-build && PORT=10000 RENDER=true npm run render-start
```

`scripts/reset-dev-db.sh` remet une base locale à zéro (refuse toute base distante).

## Mise en ligne sur Render

Le fichier `render.yaml` (Blueprint) décrit le service web et sa base : Node.js 22, région Francfort, offre gratuite, build `npm run render-build` (compilation et contrôle des secrets, sans accès à la base), démarrage `npm run render-start` (migrations, données initiales, puis serveur), contrôle de santé `/api/sante`, domaines `apecov-ux.cm` et `www.apecov-ux.cm`.

1. **Blueprint.** Sur dashboard.render.com : **New → Blueprint**, connecter GitHub, choisir `andje30/ai721-apecov-management` et la branche à suivre. Render crée la base PostgreSQL `apecov-db` et la relie au site (`DATABASE_URL`). Il génère aussi `APP_SECRET` et le mot de passe initial de l'administrateur `SEED_ADMIN_PASSWORD`, lisible dans **apecov-ux → Environment**. La base n'accepte que les connexions venant du réseau privé de Render. Pour une démonstration, passer `SEED_DEMO` à `true`.
2. **Durée de la base.** Une base Render gratuite expire 30 jours après sa création, puis reste 14 jours en délai de grâce. Pour garder les données, passer `apecov-db` en offre payante (**Upgrade**, données conservées), ou exporter la base vers Neon et coller l'adresse Neon dans `DATABASE_URL`.
3. **Apply.** Au premier démarrage, le serveur crée les tables, les textes officiels et le compte administrateur `admin@apecov-ux.cm`, puis publie l'application à l'adresse `https://apecov-ux.onrender.com`. À la première connexion, l'administrateur choisit un nouveau mot de passe et configure la double authentification.
4. **Domaine.** Chez le bureau d'enregistrement du `.cm` :
   - enregistrement `A` pour `apecov-ux.cm` vers `216.24.57.1` ;
   - enregistrement `CNAME` pour `www` vers `apecov-ux.onrender.com` ;
   - supprimer tout enregistrement `AAAA`.
   Render émet le certificat HTTPS. Ajouter ensuite les variables `APP_URL=https://apecov-ux.cm` et `CANONICAL_HOST=apecov-ux.cm` (onglet Environment) : les QR codes, les liens et le plan du site utilisent alors le domaine définitif, et `www` comme l'adresse `*.onrender.com` y sont redirigés.

Le nom de domaine `.cm` est payant : il s'achète auprès d'un bureau d'enregistrement agréé par l'ANTIC.

**Déploiement en échec (« Failed deploy »).** Ouvrir le déploiement dans l'onglet **Events** et lire les dernières lignes du journal. Une ligne `[migrate] ÉCHEC :` donne la cause en clair : adresse mal recopiée, mot de passe refusé, hôte introuvable, base inexistante. Les espaces, les guillemets et la forme `psql '…'` sont acceptés dans `DATABASE_URL`. Si `DATABASE_URL` est vide, le site démarre en mode « mise en service » : chaque page explique ce qu'il faut renseigner, et le site normal reprend au déploiement suivant.

**Offre gratuite de Render.** Le service s'endort après 15 minutes sans visite ; la visite suivante attend environ une minute. Deux solutions : passer le service en offre Starter (payante, toujours éveillée), ou faire interroger `/api/sante` toutes les 10 minutes par un service de surveillance, ce qui consomme la quasi-totalité des 750 heures d'instance gratuites mensuelles de l'espace de travail Render.

**Adresse IP des visiteurs.** Le proxy Render ajoute l'adresse du client en fin de `X-Forwarded-For` sans effacer la valeur envoyée par le client ; `CLIENT_IP_STRATEGY=xff-last` (déjà dans `render.yaml`) fait lire la bonne entrée pour la limitation de débit et le journal d'audit.

## Qualité, conformité et référencement

| Exigence | Mise en œuvre | Vérification |
| --- | --- | --- |
| Politique de confidentialité | `/confidentialite` : données, finalités, durées, cookies, droits | test de bout en bout |
| Conditions générales | `/conditions-generales` (éditeur, hébergeur, comptes, droit camerounais) | test de bout en bout |
| Secrets hors du navigateur | `server-only`, aucune variable `NEXT_PUBLIC_` sensible | `npm run check:secrets` après chaque build |
| HTTPS forcé | redirection 308 (proxy), HSTS 2 ans, domaine canonique `CANONICAL_HOST` | test de bout en bout |
| Consentement aux cookies | bandeau Refuser / Accepter, sans JavaScript, valable 6 mois, « Gérer les cookies » en pied de page | test de bout en bout |
| Titres et descriptions | `metadata` par page, URL canoniques | Lighthouse SEO 100 |
| Aperçu réseaux sociaux | `opengraph-image.png` et `twitter-image.png` 1200 × 630 | test de bout en bout |
| Favicon | `favicon.ico`, `icon.png`, `apple-icon.png`, manifeste PWA | vérificateur de liens |
| Sitemap et robots.txt | plan du site dynamique (actualités comprises), espace exclu | test de bout en bout |
| Texte alternatif | images décoratives `alt=""`, images informatives décrites | axe-core |
| Images compressées | logos réduits de 70 à 87 %, AVIF/WebP servis par `next/image` | Lighthouse |
| Vitesse | polices préchargées (`next/font`), pages rendues côté serveur | Lighthouse mobile 91 à 97 |
| Contraste | orange de texte #c2410c (5,2:1), variantes claires en mode sombre | axe-core : 0 violation, 52 pages |
| Mobile | mise en page adaptative, aucun débordement à 360 px | `npm run check:a11y` |
| Page 404 | page personnalisée avec raccourcis | test de bout en bout |
| Liens cassés | parcours complet vitrine et espace | `npm run check:links` (420 liens, 0 cassé) |
| Validation des formulaires | messages français dans le navigateur + Zod côté serveur | test de bout en bout |
| Anti-spam | champ piège, délai, limitation de débit, filtre de contenu, doublons | test de bout en bout |
| Mesure d'audience | statistiques internes sans cookie ni IP, après consentement, purge à 13 mois | test de bout en bout |
| Un seul appel à l'action | « Demander mon adhésion » sur l'accueil | revue |

Commandes : `npm run check:a11y`, `npm run check:links`, `npm run check:secrets` (serveur lancé sur `BASE_URL`).

**Conservation des données.** Les migrations sont additives ; `scripts/migrate.ts` refuse toute migration contenant `DROP`, `TRUNCATE` ou `DELETE FROM` sans `ALLOW_DESTRUCTIVE_MIGRATION=true`. L'initialisation ne remplace jamais une donnée existante.

## Sécurité

- Mots de passe hachés en Argon2id (paramètres OWASP), politique de complexité, mot de passe provisoire à changer à la première connexion.
- Mots interdits dans un nouveau mot de passe : nom de l'association, du collège, suites de clavier.
- Double authentification TOTP avec 8 codes de secours ; secret chiffré en AES-256-GCM. **Obligatoire** pour les fonctions choisies dans Paramètres → Sécurité des comptes (par défaut : administrateur, Président, Vice-président, Trésorier) : enrôlement imposé à la connexion suivante, désactivation impossible par le titulaire.
- Anti-rejeu : un code TOTP accepté est refusé s'il est présenté à nouveau ; un code de secours est consommé de façon atomique. 10 codes faux en 15 minutes verrouillent le compte.
- Sessions stockées hachées (SHA-256) en base, cookie `__Host-` HttpOnly, Secure, SameSite=Lax ; nouveau jeton après le second facteur (anti-fixation) ; autres sessions fermées à l'activation de la 2FA ; expiration après 3 h d'inactivité et 24 h au maximum ; liste des sessions et révocation.
- Verrouillage 15 minutes après 5 échecs, compté par adresse : le message est le même que le compte existe ou non (pas d'énumération). Limitation de débit en base (connexion, formulaires publics, vérification de carte).
- Contrôle d'accès par rôle vérifié côté serveur à chaque page, action et téléchargement (9 rôles, 30 permissions).
- Content-Security-Policy avec nonce par requête et rapports de violation (`/api/securite/csp`), HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy (`no-referrer` sur les pages à jeton), Permissions-Policy, COOP/CORP, Origin-Agent-Cluster.
- Redirections HTTPS limitées aux hôtes reconnus (un en-tête `Host` forgé ne détourne rien) ; redirection après connexion limitée à `/espace`.
- Démarrage refusé en production sans `APP_SECRET` (32 caractères) ni `DATABASE_URL` (`src/instrumentation.ts`).
- `/.well-known/security.txt` (RFC 9116) et page publique `/securite` de signalement des failles.
- Validation Zod de toutes les entrées, requêtes paramétrées (Drizzle), protection CSRF native des Server Actions (contrôle d'origine).
- Fichiers : type réel vérifié par signature binaire, 3 Mo maximum, empreinte SHA-256 ; PDF à JavaScript, lancement d'application ou fichier incorporé refusés, documents Word à macros refusés ; téléchargement sous CSP `sandbox`, nom de fichier encodé (RFC 6266), accès journalisé.
- Exports CSV protégés contre l'injection de formules.
- Séparation des tâches : un ordre de paiement exige la signature du Trésorier et celle du Président ou du Vice-président ; personne ne valide sa propre déclaration de paiement.
- Vote à bulletin secret : registre des votants et urne dans deux tables sans lien.
- Journal d'audit de toutes les opérations sensibles (horodatage, utilisateur, adresse IP), **scellé** : chaque entrée porte un HMAC-SHA256 chaîné à la précédente ; le bouton « Vérifier l'intégrité » détecte toute modification ou suppression faite directement en base.
- Dépendances : `npm audit` sans vulnérabilité (esbuild de drizzle-kit forcé en 0.25 par `overrides`).

## Structure

```
src/app/(public)     vitrine : accueil, statuts, règlement, actualités, adhésion, contact, vérification de carte
src/app/(auth)       connexion, double authentification, réinitialisation
src/app/espace       application de gestion (un dossier par module)
src/db               schéma Drizzle (39 tables)
src/lib              sécurité, règles métier, paramètres, formats
src/content/legal.ts texte des statuts et du règlement intérieur
drizzle/             migrations SQL
scripts/             migration, initialisation, remise à zéro locale
tests/               tests unitaires et de bout en bout
docs/livrables/      cahier des charges et manuel d'utilisation (Word et PDF)
docs/diagrammes/     diagrammes UML (PNG) et leurs sources Mermaid
docs/captures/       captures d'écran utilisées dans le manuel
docs/build/          générateurs des documents (node docs/build/cahier.cjs, manuel.cjs, to-pdf.py)
```

## Textes officiels

La version numérique de la brochure ne contient que les pages paires (12 pages sur 24). Les articles manquants sont créés « à compléter » et se saisissent depuis **Espace → Textes officiels**. Le barème de l'article 13 du règlement intérieur (montants des assistances selon l'ancienneté) figure sur une page manquante : les montants livrés sont provisoires et se corrigent dans **Paramètres**.
