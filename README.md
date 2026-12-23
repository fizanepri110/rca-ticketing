# 🎟️ BilletRCA — Plateforme de Billetterie Digitale pour la RCA

Plateforme de billetterie digitale moderne pour la République Centrafricaine.
**Next.js 15 · TypeScript · Prisma · PostgreSQL · Orange Money · Moov Money · CinetPay**

---

## 📋 Table des matières

1. [Architecture du projet](#architecture)
2. [Installation](#installation)
3. [Lancer en local](#lancer-en-local)
4. [Connexion à la base PostgreSQL](#connexion-base-de-données)
5. [Commandes Prisma](#commandes-prisma)
6. [Déployer sur Vercel](#déploiement-vercel)
7. [Variables d'environnement](#variables-denvironnement)
8. [API Reference](#api-reference)
9. [Choix techniques – Schéma Prisma](#choix-techniques)

---

## 🏗️ Architecture

```
rca-billetterie/
├── app/
│   ├── page.tsx                        # Page d'accueil (liste événements)
│   ├── layout.tsx                      # Layout racine
│   ├── globals.css
│   │
│   ├── events/
│   │   └── [id]/
│   │       ├── page.tsx                # Détail d'un événement
│   │       └── checkout/page.tsx       # Tunnel de paiement
│   │
│   ├── auth/
│   │   ├── login/page.tsx              # Connexion
│   │   └── register/page.tsx          # Inscription
│   │
│   ├── dashboard/                      # 🔒 ORGANIZER uniquement
│   │   ├── layout.tsx                  # Sidebar
│   │   ├── page.tsx                    # Vue d'ensemble
│   │   ├── events/new/page.tsx         # Créer un événement
│   │   ├── tickets/page.tsx            # Gestion des billets
│   │   └── stats/page.tsx             # Statistiques
│   │
│   ├── scanner/page.tsx                # 🔒 CONTROLLER – Scan QR
│   │
│   └── api/
│       ├── auth/login/route.ts         # POST – Connexion JWT
│       ├── auth/register/route.ts      # POST – Inscription
│       ├── auth/logout/route.ts        # GET – Déconnexion
│       ├── events/route.ts             # GET (public) / POST (organizer)
│       ├── events/[id]/route.ts        # GET / PATCH / DELETE
│       ├── tickets/route.ts            # GET – Mes billets
│       ├── payments/route.ts           # POST – Initier un paiement
│       ├── payments/webhook/route.ts   # POST – Callback opérateur
│       └── scan/route.ts              # POST – Valider un QR code
│
├── lib/
│   ├── prisma.ts                       # Singleton Prisma Client
│   ├── auth.ts                         # JWT (jose) + cookies
│   ├── qr.ts                           # Génération & vérification QR
│   └── payments/
│       ├── orange-money.ts
│       └── moov-money.ts
│
├── prisma/
│   ├── schema.prisma                   # Schéma de base de données
│   └── seed.ts                         # Données de test
│
├── types/index.ts                      # Types TypeScript partagés
├── middleware.ts                       # Protection des routes par rôle
└── .env.example                        # Variables d'environnement
```

---

## ⚙️ Installation

### Prérequis

- **Node.js** ≥ 20.x
- **npm** ≥ 10.x (ou pnpm/yarn)
- Une base **PostgreSQL** externe (voir section [Base de données](#connexion-base-de-données))

### Étapes

```bash
# 1. Cloner le projet
git clone https://github.com/votre-compte/rca-billetterie.git
cd rca-billetterie

# 2. Installer les dépendances
npm install

# 3. Copier le fichier d'environnement
cp .env.example .env.local

# 4. Éditer .env.local avec vos vraies valeurs (voir section Variables)
```

---

## 🚀 Lancer en local

```bash
# Générer le client Prisma
npm run prisma:generate

# Appliquer les migrations (crée les tables)
npm run prisma:migrate

# (Optionnel) Injecter les données de test
npm run prisma:seed

# Démarrer le serveur de développement
npm run dev
```

L'application sera disponible sur **http://localhost:3000**

**Comptes de test (après seed) :**
| Rôle | Téléphone | Mot de passe |
|------|-----------|--------------|
| Organisateur | +23672000001 | password123 |
| Client | +23675000002 | password123 |
| Contrôleur | +23677000003 | password123 |

---

## 🗄️ Connexion Base de données

### Option A – Supabase (recommandé)

1. Créer un projet sur [supabase.com](https://supabase.com)
2. Aller dans **Settings → Database → Connection string → URI**
3. Copier l'URL et la coller dans `.env.local` :

```env
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
```

> **Note :** Avec Supabase, décommentez `directUrl` dans `prisma/schema.prisma` pour les migrations.

### Option B – Neon

1. Créer un projet sur [neon.tech](https://neon.tech)
2. Copier l'URL de connexion :

```env
DATABASE_URL="postgresql://[USER]:[PASSWORD]@[HOST]/[DBNAME]?sslmode=require"
```

---

## 🔧 Commandes Prisma

```bash
# Générer le client TypeScript Prisma
npm run prisma:generate
# ou : npx prisma generate

# Créer et appliquer une migration (développement)
npm run prisma:migrate
# ou : npx prisma migrate dev --name nom_de_la_migration

# Appliquer les migrations en production (sans créer de fichier)
npm run prisma:migrate:prod
# ou : npx prisma migrate deploy

# Ouvrir Prisma Studio (interface visuelle DB)
npm run prisma:studio
# ou : npx prisma studio

# Réinitialiser la DB (⚠️ supprime toutes les données)
npx prisma migrate reset

# Injecter les données de test
npm run prisma:seed
```

---

## ☁️ Déploiement Vercel

### Étape 1 – Préparer le dépôt

```bash
git init
git add .
git commit -m "feat: initial commit BilletRCA"
git remote add origin https://github.com/votre-compte/rca-billetterie.git
git push -u origin main
```

### Étape 2 – Créer le projet sur Vercel

1. Aller sur [vercel.com](https://vercel.com) → **New Project**
2. Importer votre dépôt GitHub
3. Framework Preset : **Next.js** (détecté automatiquement)

### Étape 3 – Configurer les variables d'environnement

Dans Vercel → **Settings → Environment Variables**, ajouter :

| Variable | Valeur |
|----------|--------|
| `DATABASE_URL` | Votre URL PostgreSQL |
| `JWT_SECRET` | Chaîne aléatoire longue (≥ 64 chars) |
| `QR_SIGNING_SECRET` | Chaîne aléatoire (≥ 32 chars) |
| `WEBHOOK_API_KEY` | Chaîne aléatoire (≥ 32 chars) |
| `NEXT_PUBLIC_APP_URL` | `https://votre-projet.vercel.app` |
| `ORANGE_MONEY_MERCHANT_KEY` | Votre clé Orange Money |
| `MOOV_MONEY_MERCHANT_ID` | Votre ID Moov Money |
| `MOOV_MONEY_API_KEY` | Votre clé API Moov |

### Étape 4 – Configurer la commande de build

Dans Vercel → **Settings → Build & Output** :
```
Build Command : prisma migrate deploy && next build
```

Ou ajouter dans `package.json` (déjà configuré) :
```json
"build": "prisma generate && next build"
```

> La migration en production (`migrate deploy`) doit être lancée séparément ou via un script de release Vercel.

### Étape 5 – Déployer

```bash
# Via CLI Vercel
npm i -g vercel
vercel --prod
```

Ou simplement pousser sur `main` – Vercel déploie automatiquement.

---

## 🔑 Variables d'environnement

| Variable | Obligatoire | Description |
|----------|-------------|-------------|
| `DATABASE_URL` | ✅ | URL de connexion PostgreSQL |
| `JWT_SECRET` | ✅ | Clé secrète pour signer les tokens JWT |
| `QR_SIGNING_SECRET` | ✅ | Clé HMAC pour signer les QR codes (ancien nom accepté : `QR_SECRET`) |
| `WEBHOOK_API_KEY` | ✅ | Jeton secret de l'URL de rappel des opérateurs |
| `PAYMENT_SIMULATOR` | ❌ | `on` pour activer le simulateur de paiement en production (phase de test uniquement) |
| `NEXT_PUBLIC_APP_URL` | ✅ | URL publique de l'application |
| `ORANGE_MONEY_API_URL` | ⚠️ | URL API Orange Money RCA |
| `ORANGE_MONEY_MERCHANT_KEY` | ⚠️ | Clé marchande Orange Money |
| `MOOV_MONEY_API_URL` | ⚠️ | URL API Moov Money RCA |
| `MOOV_MONEY_MERCHANT_ID` | ⚠️ | ID marchand Moov Money |
| `MOOV_MONEY_API_KEY` | ⚠️ | Clé API Moov Money |
| `CINETPAY_API_KEY` | ⚠️ | Clé API CinetPay (back-office CinetPay → Intégrations) |
| `CINETPAY_SITE_ID` | ⚠️ | Identifiant du site CinetPay |
| `CINETPAY_CHANNELS` | ❌ | `ALL` (défaut), `MOBILE_MONEY`, `CREDIT_CARD` ou `WALLET` |

> Seuls les moyens de paiement dont les clés sont présentes sont proposés aux clients.
> Le prix d'un billet ou d'un don payé par CinetPay doit être un multiple de 5 F CFA.
> Dans le back-office CinetPay, aucune URL de notification n'est à saisir : le site
> l'envoie lui-même à chaque paiement (`/api/payments/webhook?method=cinetpay&token=…`).

> ⚠️ = Requis en production seulement. En développement, des stubs sont utilisés.

---

## 📡 API Reference

### Authentification
| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/auth/register` | Créer un compte |
| `POST` | `/api/auth/login` | Connexion (retourne cookie JWT) |
| `GET` | `/api/auth/logout` | Déconnexion |

### Événements
| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| `GET` | `/api/events` | Public | Liste paginée des événements |
| `GET` | `/api/events/[id]` | Public | Détail d'un événement |
| `POST` | `/api/events` | Organizer | Créer un événement |
| `PATCH` | `/api/events/[id]` | Organizer | Modifier un événement |
| `DELETE` | `/api/events/[id]` | Organizer | Annuler un événement |

### Paiements & Billets
| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| `POST` | `/api/payments` | Connecté | Réserver une place et initier un paiement |
| `POST` | `/api/payments/webhook` | Opérateur | Webhook confirmation paiement |
| `GET` | `/api/tickets` | Client/Organizer | Liste des billets |

### Cagnottes
| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| `POST` | `/api/cagnottes` | Organizer | Créer une cagnotte (brouillon) |
| `PATCH` | `/api/cagnottes/[id]` | Organizer (propriétaire) | Modifier, publier, clôturer |
| `POST` | `/api/cagnottes/[id]/contributions` | Public | Faire un don (nom + téléphone, min. 500 F CFA) |
| `GET` | `/api/contributions/[id]` | Public | État d'un don (page Merci) |
| `POST` | `/api/cagnottes/[id]/withdrawals` | Organizer (propriétaire) | Demander un retrait justifié |
| `POST` | `/api/organizer-applications` | Connecté (client) | Demander à devenir organisateur |
| `PATCH` | `/api/admin/applications/[id]` | Admin | Accepter / refuser un organisateur |
| `PATCH` | `/api/admin/cagnottes/[id]` | Admin | Suspendre / réactiver une cagnotte |
| `PATCH` | `/api/admin/withdrawals/[id]` | Admin | Valider / refuser / marquer versé |
| `PUT` | `/api/admin/settings` | Admin | Régler les commissions |

### Validation
| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| `POST` | `/api/tickets/verify` | Controller/Organizer | Valider un QR code |

---

## 👤 Comptes et rôles

- **Client** : créé par l'inscription publique (`/auth/register`). Aucun autre rôle ne peut être choisi à l'inscription.
- **Admin** (l'équipe BilletRCA) : créé avec
  `npm run user:create -- ADMIN "+23672000000" "Nom" "motdepasse"`
  (avec `DATABASE_URL` pointant vers la base voulue). Accès à `/admin`.
- **Organisateur** : un client envoie une demande sur `/devenir-organisateur`, l'équipe l'accepte dans `/admin/organisateurs`
  (il doit ensuite se reconnecter). On peut aussi le créer directement :
  `npm run organizer:create -- "+23672000001" "Nom" "motdepasse"`.
- **Contrôleur** : créé par un organisateur depuis `/dashboard/controllers`. Il ne peut scanner que les billets de cet organisateur ; le retirer coupe l'accès immédiatement.

## 💳 Parcours d'achat

1. Le client connecté choisit une catégorie → `POST /api/payments` réserve une place pendant **15 minutes**.
2. Il paie chez l'opérateur (ou sur `/dev/payment-simulator` en mode test).
3. L'opérateur appelle `/api/payments/webhook?method=…&token=WEBHOOK_API_KEY`. Le site **revérifie le statut auprès de l'opérateur** avant de valider le billet.
4. Le billet et son QR code apparaissent sur `/tickets/confirmation` et `/tickets`.

Les réservations non payées sont libérées automatiquement au bout de 15 minutes.

## 🤝 Cagnottes

1. Un organisateur validé crée une cagnotte (objectif, date de fin, événement lié facultatif) puis la publie.
2. N'importe qui donne sur `/cagnottes/CAG-XXXXXX` **sans compte** : nom, téléphone, montant (min. 500 F CFA), anonymat possible.
3. L'argent arrive sur le compte marchand BilletRCA. La commission (réglable dans `/admin/reglages`) est retenue.
4. L'organisateur demande un retrait avec une justification (affichée publiquement).
5. L'équipe valide dans `/admin/retraits`, envoie l'argent, puis marque le retrait « versé ».

---

## 🏛️ Choix techniques – Schéma Prisma

### Pourquoi ces choix ?

**`cuid()` comme identifiant primaire**
Préféré à `uuid` pour les URL (plus court) et `autoincrement` (sécurité : pas d'énumération possible).

**Prix en entier (`Int`) en Francs CFA**
Le XAF n'a pas de centimes (parité fixe avec l'Euro). Stocker en entier évite les erreurs d'arrondi des flottants.

**Champ `signature` sur les tickets**
HMAC-SHA256 calculé côté serveur au moment de la création. Même si un attaquant copie le QR code visuellement, il ne peut pas forger une nouvelle signature sans connaître `QR_SECRET`.

**`availableSeats` dénormalisé dans `TicketCategory`**
Permet une lecture ultra-rapide de la disponibilité sans `COUNT()`. Maintenu via transactions atomiques Prisma lors des achats.

**Index sur `qrCode`**
Critique pour la performance au scan : chaque validation fait une recherche par QR code, cet index garantit O(log n).

**`webhookData Json?` dans `Payment`**
Stocke le payload brut des webhooks opérateurs pour l'audit et la réconciliation bancaire sans perdre d'informations.

**Relation `Controller` séparée**
Un contrôleur est un utilisateur avec rôle `CONTROLLER` + une ligne dans la table `controllers` qui le lie à un organisateur spécifique. Cela permet la révocation instantanée (supprimer la ligne) sans désactiver le compte utilisateur.

---

## 🛡️ Sécurité

- **JWT HttpOnly cookies** : impossible d'accéder au token via JavaScript (XSS protection)
- **QR codes à usage unique** : marqués `USED` au premier scan via transaction atomique
- **Middleware de rôles** : vérification côté serveur avant chaque requête protégée
- **Transactions Prisma** : évitent les race conditions lors de la vente de billets (overselling impossible)
- **Hachage bcrypt** : mots de passe jamais stockés en clair

---

*Projet développé pour la République Centrafricaine 🇨🇫*
