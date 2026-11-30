# APECOV · plateforme de l'Association du Personnel du Collège Vogt

Site vitrine et application de gestion de l'APECOV (Collège François-Xavier Vogt, Yaoundé) : statuts et règlement intérieur en ligne, fichier des membres, cotisations, mains levées, assistances sous 48 heures ouvrables, ordres de paiement à double signature, réunions, élections à bulletin secret, archives, patrimoine et rapports.

Nom de domaine prévu : `apecov-ux.cm`.

## Pile technique

| Couche | Choix |
| --- | --- |
| Interface et serveur | Next.js 16 (App Router, Server Actions), React 19, TypeScript strict |
| Styles | Tailwind CSS 4, polices Inter et Plus Jakarta Sans auto-hébergées, mode sombre |
| Base de données | PostgreSQL (Neon en production), Drizzle ORM, migrations SQL versionnées |
| Authentification | Sessions en base, mots de passe Argon2id, double authentification TOTP |
| Hébergement | Vercel (offre gratuite Hobby), région `cdg1` (Paris, la plus proche de Yaoundé) |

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
BASE_URL=http://localhost:3100 npm run test:e2e  # 22 parcours Playwright sur une base de démonstration neuve
```

`scripts/reset-dev-db.sh` remet une base locale à zéro (refuse toute base distante).

## Mise en ligne sur Vercel avec Neon (gratuit)

1. Sur vercel.com, **Add New → Project**, importer le dépôt GitHub `andje30/ai721-apecov-management` (branche `claude/modest-fermat-t84ihr` ou `main` après fusion). Le fichier `vercel.json` règle la commande de build et la région.
2. Dans le projet, onglet **Storage → Create Database → Neon (Serverless Postgres)**, région Europe (Francfort). Vercel ajoute `DATABASE_URL` aux variables d'environnement.
3. **Settings → Environment Variables**, ajouter :
   - `APP_SECRET` : 64 caractères aléatoires (`openssl rand -base64 48`) ;
   - `APP_URL` : `https://apecov-ux.cm` ;
   - `SEED_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD` (12 caractères minimum, à changer dès la première connexion) ;
   - `SEED_DEMO` : `false` en production réelle, `true` pour une démonstration.
4. **Deploy**. À chaque déploiement, `npm run vercel-build` applique les migrations, initialise les données manquantes (sans jamais écraser l'existant) puis construit l'application.
5. Domaine : **Settings → Domains → Add** `apecov-ux.cm` et `www.apecov-ux.cm`. Chez le bureau d'enregistrement du `.cm`, créer :
   - un enregistrement `A` pour `apecov-ux.cm` vers `76.76.21.21` ;
   - un enregistrement `CNAME` pour `www` vers `cname.vercel-dns.com`.
   Le certificat HTTPS est émis automatiquement par Vercel.

Le nom de domaine `.cm` est payant : il s'achète auprès d'un bureau d'enregistrement agréé par l'ANTIC. En attendant, l'application est accessible à l'adresse `https://<nom-du-projet>.vercel.app`.

## Sécurité

- Mots de passe hachés en Argon2id (paramètres OWASP), politique de complexité, mot de passe provisoire à changer à la première connexion.
- Double authentification TOTP avec 8 codes de secours ; secret chiffré en AES-256-GCM.
- Sessions stockées hachées (SHA-256) en base, cookie `__Host-` HttpOnly, Secure, SameSite=Lax ; expiration après 3 h d'inactivité et 24 h au maximum ; liste des sessions et révocation.
- Verrouillage du compte 15 minutes après 5 échecs, limitation de débit en base (connexion, formulaires publics, vérification de carte), réponse identique que le compte existe ou non.
- Contrôle d'accès par rôle vérifié côté serveur à chaque page, action et téléchargement (9 rôles, 30 permissions).
- Content-Security-Policy avec nonce par requête, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP.
- Validation Zod de toutes les entrées, requêtes paramétrées (Drizzle), protection CSRF native des Server Actions (contrôle d'origine).
- Fichiers : type réel vérifié par signature binaire, 3 Mo maximum, empreinte SHA-256, téléchargement en pièce jointe sous CSP `sandbox`.
- Exports CSV protégés contre l'injection de formules.
- Séparation des tâches : un ordre de paiement exige la signature du Trésorier et celle du Président ou du Vice-président ; personne ne valide sa propre déclaration de paiement.
- Vote à bulletin secret : registre des votants et urne dans deux tables sans lien.
- Journal d'audit de toutes les opérations sensibles (horodatage, utilisateur, adresse IP).

## Structure

```
src/app/(public)     vitrine : accueil, statuts, règlement, actualités, adhésion, contact, vérification de carte
src/app/(auth)       connexion, double authentification, réinitialisation
src/app/espace       application de gestion (un dossier par module)
src/db               schéma Drizzle (35 tables)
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
