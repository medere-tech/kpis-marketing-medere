# 📊 Médéré — Marketing Board v2

> Dashboard KPI marketing avec synchronisation temps réel et système de rôles

## 📋 Table des matières

- [Contexte du projet](#-contexte-du-projet)
- [Technologies utilisées](#-technologies-utilisées)
- [Architecture](#-architecture)
- [Installation et configuration](#-installation-et-configuration)
- [Fonctionnalités](#-fonctionnalités)
- [Déploiement](#-déploiement)
- [Troubleshooting](#-troubleshooting)
- [Maintenance](#-maintenance)

---

## 🎯 Contexte du projet

### Problématique initiale

Avant ce projet, l'équipe marketing de Médéré utilisait **Google Sheets** pour suivre les KPI mensuels. Cette approche présentait plusieurs limitations :

- ❌ **Pas de visualisation dynamique** : Graphiques statiques, difficiles à mettre à jour
- ❌ **Manipulation accidentelle** : Risque de modification ou suppression de formules importantes
- ❌ **Pas de synthèse automatique** : Analyse manuelle chronophage chaque mois
- ❌ **Partage limité** : Difficile de présenter les données au board ou au DG
- ❌ **Pas de contrôle d'accès** : Tout le monde peut tout modifier

### Objectifs du projet

Créer un **dashboard marketing centralisé** qui permet de :

1. ✅ **Structurer les efforts marketing** autour d'indicateurs communs
2. ✅ **Instaurer une logique d'objectifs croisés** (marketing et sales)
3. ✅ **Éviter les actions sans mesure d'impact**
4. ✅ **Ajuster les KPI** au fil du temps selon leur pertinence
5. ✅ **Identifier les leviers** les plus efficaces pour la performance globale

### Solution développée

Un dashboard React moderne avec :

- 📊 **4 KPI principaux** : Visites, Conversion, Leads, Email
- 💯 **Score de santé marketing** (0-100) avec 4 dimensions
- 📈 **Graphiques d'évolution** sur 3, 6, 12 mois ou tout l'historique
- ✍️ **Synthèse automatique** en français copyable
- 🔐 **Système de rôles** Viewer (lecture seule) / Editor (accès complet)
- 📤 **Import CSV** automatique depuis Google Sheets
- 🔄 **Synchronisation temps réel** via Firebase
- 📄 **Export PDF** pour les présentations

---

## 🛠️ Technologies utilisées

### Frontend

| Technologie | Version | Utilisation |
|-------------|---------|-------------|
| **React** | 18.2.0 | Framework UI principal |
| **Recharts** | 2.12.0 | Graphiques d'évolution interactifs |
| **CSS-in-JS** | Native | Styling avec variables CSS personnalisées |

**Pourquoi React 18 ?**
- Compatible avec react-scripts 5.0.1
- React 19 causait des erreurs `insertBefore` avec react-scripts
- Écosystème stable et mature

### Backend & Base de données

| Technologie | Version | Utilisation |
|-------------|---------|-------------|
| **Firebase Realtime Database** | 11.1.0 | Stockage et synchronisation temps réel |
| **Firebase SDK** | 11.1.0 | Authentification et accès base de données |

**Pourquoi Firebase ?**
- ✅ **Gratuit** jusqu'à 1GB stockage + 10GB transfert/mois (largement suffisant)
- ✅ **Temps réel** : Synchronisation instantanée entre tous les utilisateurs
- ✅ **Pas de backend** : Pas besoin de serveur Node.js/Express
- ✅ **Sécurisé** : Règles de sécurité configurables
- ✅ **Scalable** : Peut supporter la croissance future

### Build & Déploiement

| Technologie | Utilisation |
|-------------|-------------|
| **Yarn** | Gestionnaire de dépendances (plus stable que npm avec react-scripts) |
| **react-scripts** 5.0.1 | Configuration webpack/babel zero-config |
| **Vercel** | Hébergement et déploiement continu |
| **GitHub** | Versioning et CI/CD |
| **GitHub Desktop** | Interface Git pour l'équipe non-technique |

### Dépendances critiques

```json
{
  "ajv": "^8.12.0",
  "ajv-keywords": "^5.1.0"
}
```

**Pourquoi ces dépendances ?**
- Résout un conflit entre `react-scripts 5.0.1` et les versions récentes de `ajv`
- Sans ça : erreur `Cannot find module 'ajv/dist/compile/codegen'`

---

## 🏗️ Architecture

### Structure de données (Firebase)

```
medere-marketing-board/
└── months/
    ├── 0: {
    │   id: "2024-09",
    │   label: "Septembre 2024",
    │   visits: 10200,
    │   targetVisits: 11000,
    │   sessions: 8100,
    │   conversionRate: 2.8,
    │   targetConversion: 3,
    │   leads: 142,
    │   targetLeads: 160,
    │   openRate: 22,
    │   targetOpenRate: 22,
    │   clickRate: 4.5,
    │   note: "Rentrée difficile...",
    │   campaigns: [
    │     { name: "Newsletter", sent: 2500, openRate: 23, clickRate: 5 },
    │     ...
    │   ]
    │ }
    ├── 1: { ... }
    └── ...
```

**Logique du tri :**
- Le tableau `months` est trié chronologiquement
- L'index le plus élevé = **mois le plus récent**
- Le dashboard affiche automatiquement `months[months.length - 1]`

### Composants principaux

```
App.jsx (racine - 2200 lignes)
├── DashboardView
│   ├── HealthScoreCard (Score 0-100 avec 4 sous-barres)
│   ├── KPICard (5x : Visites, Conversion, Leads, Email Ouvertures, Email Clics)
│   ├── EvolutionChart (Recharts avec toggle multi-périodes)
│   ├── SynthesisCard (Texte auto-généré + copy button)
│   └── CampaignsTable (Tableau des campagnes email)
│
├── FormView (Ajout/Modification de mois)
│   ├── Champs métriques (visits, sessions, conversionRate, leads)
│   ├── Champs objectifs (targetVisits, targetConversion, targetLeads, targetOpenRate)
│   ├── Campagnes dynamiques (ajout/suppression inline)
│   └── Note éditoriale (textarea)
│
├── ImportModal (Import CSV)
│   ├── Drag & drop zone
│   ├── Auto-détection séparateur (virgule ou point-virgule)
│   ├── Parser format français (espaces, virgules décimales, pourcentages)
│   └── Preview avant import
│
├── RoleBadge (Dropdown pour switch Viewer/Editor)
│   └── Affichage icône Eye (Viewer) / Unlock (Editor)
│
└── PinModal (Authentification mode Editor)
    └── Input password + validation PIN
```

### Flux de données

```
1. CHARGEMENT INITIAL
   ↓
   Firebase onValue() → Écoute "months"
   ↓
   setMonths(data) → State React
   ↓
   setSelectedId(data[data.length - 1].id) → Sélection auto du dernier mois
   ↓
   Render DashboardView avec données du mois sélectionné

2. AJOUT/MODIFICATION
   ↓
   User action (FormView ou ImportModal)
   ↓
   setMonths([...months, newMonth]) → State React
   ↓
   useEffect détecte changement → Firebase set()
   ↓
   Firebase propage à tous les clients connectés
   ↓
   Tous les dashboards se mettent à jour en temps réel

3. SWITCH ROLE
   ↓
   User clique RoleBadge
   ↓
   Si Editor demandé → PinModal
   ↓
   Validation PIN → setRole(ROLES.EDITOR)
   ↓
   Conditional rendering des boutons (Nouveau mois, Modifier, Importer CSV)
```

### Algorithme du Score de Santé

Le score de santé est calculé sur **100 points** avec **4 dimensions de 25 points chacune** :

```javascript
// 1. TRAFFIC (0-25 points)
if (visits >= targetVisits) → 25 pts
else if (visits >= targetVisits * 0.9) → 20 pts (90%+)
else if (visits >= targetVisits * 0.7) → 15 pts (70%+)
else → 10 pts

// 2. CONVERSION (0-25 points)
if (conversionRate >= targetConversion) → 25 pts
else if (conversionRate >= targetConversion * 0.9) → 20 pts
else if (conversionRate >= targetConversion * 0.7) → 15 pts
else → 10 pts

// 3. EMAIL (0-25 points)
if (openRate >= targetOpenRate) → 25 pts
else if (openRate >= targetOpenRate * 0.9) → 20 pts
else if (openRate >= targetOpenRate * 0.7) → 15 pts
else → 10 pts

// 4. LEADS (0-25 points)
if (targetLeads défini) {
  // Basé sur l'objectif
  if (leads >= targetLeads) → 25 pts
  else if (leads >= targetLeads * 0.9) → 20 pts
  else if (leads >= targetLeads * 0.7) → 15 pts
  else → 10 pts
} else if (prevMonth existe) {
  // Basé sur la tendance
  if (leads >= prevMonth.leads * 1.1) → 25 pts (croissance 10%+)
  else if (leads >= prevMonth.leads) → 20 pts (croissance)
  else if (leads >= prevMonth.leads * 0.9) → 15 pts (baisse <10%)
  else → 10 pts
} else {
  // Baseline si pas d'objectif ni d'historique
  15 pts si leads > 0, sinon 0 pts
}

TOTAL = Traffic + Conversion + Email + Leads (plafonné à 100)

STATUS:
- Score ≥ 75 → Vert (Bonne dynamique)
- Score 50-74 → Orange (Mitigée)
- Score < 50 → Rouge (Difficile)
```

### Génération de la synthèse automatique

La synthèse est générée en **français naturel** avec :

1. **Phrase d'introduction** avec visites + tendance vs mois précédent
2. **Taux de conversion** avec évolution
3. **Leads marketing** (si > 0) avec tendance
4. **Campagnes email** avec nombre d'envois et taux moyen
5. **Meilleure campagne** (si plusieurs campagnes)

```javascript
// Exemple de sortie :
"En janvier 2025, le site Médéré a enregistré 11 200 visites, en baisse de 10.0% 
vs mois précédent. Le taux de conversion s'établit à 2.9% (−9.4% vs N-1). 
163 leads marketing ont été générés, en baisse de 17.7% par rapport au mois précédent. 
2 campagnes email ont été envoyées, avec un taux d'ouverture moyen de 25.4%. 
La meilleure performance revient à « Campagne formation DPC – Janvier » avec 28.7% 
d'ouvertures et 4.5% de clics."
```

---

## 📦 Installation et configuration

### Prérequis

- **Node.js** 16.x ou supérieur
- **Yarn** 1.22.x
- **Compte GitHub** (pour versioning)
- **Compte Firebase** (gratuit)
- **Compte Vercel** (gratuit)

### Étape 1 : Cloner le repository

```bash
git clone https://github.com/dethiefaye/medere-marketing-board.git
cd medere-marketing-board
```

### Étape 2 : Installer les dépendances

```bash
yarn install
```

**⚠️ Important : Utiliser `yarn` et pas `npm`**

Avec `npm install --legacy-peer-deps`, les dépendances ajv ne se résolvent pas correctement.

### Étape 3 : Configuration Firebase

#### 3.1 Créer un projet Firebase

1. Aller sur https://console.firebase.google.com
2. Cliquer sur "Ajouter un projet"
3. Nom : `medere-marketing-board`
4. Désactiver Google Analytics
5. Créer le projet

#### 3.2 Activer Realtime Database

1. Menu gauche : **Build** → **Realtime Database**
2. Cliquer "Créer une base de données"
3. **Localisation** : `europe-west1` (Belgique)
4. **Mode** : Mode test (pour commencer)
5. Activer

#### 3.3 Sécuriser la base de données (IMPORTANT)

Par défaut, les règles sont en "mode test" = **lecture/écriture publique pendant 30 jours**.

**Pour sécuriser :**

1. Onglet **Règles** dans Realtime Database
2. Remplacer par :

```json
{
  "rules": {
    "months": {
      ".read": true,
      ".write": true
    }
  }
}
```

**Note :** Pour un usage interne Médéré, ces règles suffisent. Pour une sécurité renforcée :
- Activer Firebase Authentication
- Restreindre `.write` aux utilisateurs authentifiés

#### 3.4 Récupérer les clés Firebase

1. Icône **⚙️** → **Paramètres du projet**
2. Scrollez jusqu'à "Vos applications"
3. Cliquer sur l'icône **Web** `</>`
4. Nom : `Marketing Board`
5. **NE PAS** cocher Firebase Hosting
6. Copier l'objet `firebaseConfig`

#### 3.5 Créer le fichier `.env`

À la racine du projet, créer `.env` :

```env
REACT_APP_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
REACT_APP_FIREBASE_AUTH_DOMAIN=medere-marketing-board.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL=https://medere-marketing-board-default-rtdb.europe-west1.firebasedatabase.app
REACT_APP_FIREBASE_PROJECT_ID=medere-marketing-board
REACT_APP_FIREBASE_STORAGE_BUCKET=medere-marketing-board.firebasestorage.app
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=577475788835
REACT_APP_FIREBASE_APP_ID=1:577475788835:web:0ec53d61e5744706df5926
REACT_APP_EDITOR_PIN=medere2025
```

**⚠️ Sécurité :**
- Ne JAMAIS commit le `.env` sur GitHub
- Ajouter `.env` dans `.gitignore`
- Utiliser les Environment Variables de Vercel pour la production

### Étape 4 : Lancer en développement

```bash
yarn start
```

L'app s'ouvre sur http://localhost:3000

**Test initial :**
1. L'app devrait afficher 5 mois de données de démo
2. Passer en mode Editor (badge en haut à droite)
3. Entrer le PIN : `medere2025`
4. Ajouter un nouveau mois
5. Les données doivent apparaître dans Firebase Console

### Étape 5 : Build de production

```bash
yarn build
```

Génère le dossier `build/` optimisé pour production.

---

## 🎨 Fonctionnalités

### 1. Dashboard principal (Mode Viewer)

**Accessible à tous sans PIN**

- **Sélecteur de mois** : Dropdown pour naviguer entre les mois
- **Score de santé** : 0-100 avec 4 barres (Traffic/Conversion/Email/Leads)
- **5 KPI cards** :
  - Visites site (avec objectif et barre de progression)
  - Taux de conversion (avec delta vs mois précédent)
  - Leads marketing (avec objectif)
  - Ouvertures email (avec objectif)
  - Clics email
- **Graphique d'évolution** :
  - Toggle entre Visites / Conversion / Ouvertures email / Clics email / Leads
  - Périodes : 3 mois / 6 mois / 1 an / Tout
  - Courbe verte avec points interactifs
  - Ligne pointillée pour l'objectif
- **Synthèse automatique** :
  - Paragraphe généré en français
  - Bouton copy pour copier dans clipboard
  - Note éditoriale en italique (si renseignée)
- **Tableau des campagnes** :
  - Nom, Envois, Ouvertures %, Clics %
  - Tri par taux d'ouverture décroissant
- **Export PDF** : Bouton en haut à droite

### 2. Ajout / Modification de mois (Mode Editor uniquement)

**Nécessite le PIN `medere2025`**

#### Formulaire structuré en 4 sections :

**Section 1 : Identification**
- Nom du mois (ex: "Janvier 2025")

**Section 2 : Métriques**
- Visites totales
- Nouveaux utilisateurs (sessions)
- Taux de conversion (%)
- Leads marketing

**Section 3 : Objectifs**
- Objectif visites
- Objectif conversion (%)
- Objectif leads
- Objectif ouvertures email (%)

**Section 4 : Campagnes email**
- Ajout/Suppression dynamique de campagnes
- Pour chaque campagne :
  - Nom
  - Nombre d'envois
  - Taux d'ouverture (%)
  - Taux de clic (%)

**Section 5 : Note éditoriale**
- Textarea libre pour contexte/commentaires

**Validation :**
- Tous les champs numériques ≥ 0
- Nom du mois obligatoire
- Au moins 1 campagne recommandée

### 3. Import CSV automatique (Mode Editor uniquement)

**Format supporté : Export Google Sheets (virgule ou point-virgule)**

#### Fonctionnement :

1. **Drag & Drop** : Glisser-déposer le fichier CSV dans la zone
2. **Auto-détection** : Le parser détecte automatiquement le séparateur (`,` ou `;`)
3. **Parsing format français** :
   - Nombres avec espaces : `11 200` → `11200`
   - Pourcentages entre guillemets : `"2,5%"` → `2.5`
   - Virgule décimale : `26,71` → `26.71`
4. **Extraction intelligente** :
   - Recherche des colonnes par mots-clés (insensible à la casse/accents)
   - Mapping automatique vers les champs de l'app
5. **Preview** :
   - Affichage des données extraites avant import
   - Vérification visuelle (nom du mois, métriques, campagnes)
6. **Import** : Un clic pour créer le nouveau mois

#### Colonnes reconnues :

| Colonne Google Sheets | Mapping app |
|-----------------------|-------------|
| "Nom du mois" | `label` |
| "Visites totales" | `visits` + `targetVisits` (si objectif dans la colonne) |
| "Nouveaux utilisateurs" | `sessions` |
| "Taux de conversion" | `conversionRate` + `targetConversion` |
| "Leads marketing" | `leads` + `targetLeads` |
| "Campagne..." + "Envoi..." | `campaigns` array |

**Gain de temps :** 30+ campagnes importées en 10 secondes vs 15-20 min de saisie manuelle.

### 4. Système de rôles et sécurité

#### Deux rôles :

**VIEWER (Lecture seule)**
- ✅ Consulter le dashboard
- ✅ Changer de mois
- ✅ Voir les graphiques
- ✅ Exporter en PDF
- ❌ Ajouter/modifier/supprimer des données
- ❌ Importer des CSV

**EDITOR (Accès complet)**
- ✅ Toutes les permissions Viewer
- ✅ Ajouter de nouveaux mois
- ✅ Modifier des mois existants
- ✅ Importer des CSV
- ✅ Supprimer des mois

#### Contrôle d'accès par URL :

```
https://medere-marketing-board.vercel.app?role=viewer  → Force Viewer
https://medere-marketing-board.vercel.app?role=editor  → Demande PIN puis Editor
https://medere-marketing-board.vercel.app              → Défaut Viewer
```

#### Protection par PIN :

- PIN stocké dans variable d'environnement `REACT_APP_EDITOR_PIN`
- Par défaut : `medere2025`
- Validation côté client (suffisant pour usage interne)
- Session persistée dans `sessionStorage` (durée = onglet ouvert)

#### Badge de rôle :

- **👁️ Lecture seule** → Mode Viewer actif
- **🔓 Éditeur** → Mode Editor actif
- Dropdown pour basculer entre modes
- Switch Viewer → Editor déclenche popup PIN

### 5. Export PDF

**Accessible en mode Viewer et Editor**

- Utilise `window.print()` natif du navigateur
- CSS optimisé pour l'impression :
  - Masquage des éléments de navigation
  - Adaptation des couleurs (pas de noir pur)
  - Format A4 portrait
  - Marges et espacements optimisés
- Contenu exporté :
  - Titre et mois sélectionné
  - Score de santé + 5 KPI
  - Graphique d'évolution (snapshot)
  - Synthèse complète
  - Tableau des campagnes

**Usage typique :** Préparation de la réunion board mensuelle

---

## 🚀 Déploiement

### Choix de la plateforme : Vercel

**Pourquoi Vercel ?**
- ✅ **Gratuit** pour projets illimités (Hobby plan)
- ✅ **Zero-config** pour React
- ✅ **CI/CD intégré** : Auto-déploiement à chaque push GitHub
- ✅ **SSL automatique** (HTTPS)
- ✅ **CDN global** (performance optimale)
- ✅ **Environment Variables** sécurisées
- ✅ **Preview deployments** pour chaque pull request

### Processus de déploiement

#### 1. Connexion GitHub → Vercel

1. Aller sur https://vercel.com
2. Sign in avec GitHub
3. Autoriser Vercel à accéder aux repositories

#### 2. Import du projet

1. Cliquer "Add New..." → "Project"
2. Importer `dethiefaye/medere-marketing-board`
3. Framework Preset : **Create React App** (auto-détecté)
4. Root Directory : `./`
5. Build Command : `yarn build`
6. Output Directory : `build`
7. Install Command : `yarn install`

#### 3. Configuration des Environment Variables

**OBLIGATOIRE** : Ajouter les 8 variables dans Vercel Settings → Environment Variables :

```
REACT_APP_FIREBASE_API_KEY
REACT_APP_FIREBASE_AUTH_DOMAIN
REACT_APP_FIREBASE_DATABASE_URL
REACT_APP_FIREBASE_PROJECT_ID
REACT_APP_FIREBASE_STORAGE_BUCKET
REACT_APP_FIREBASE_MESSAGING_SENDER_ID
REACT_APP_FIREBASE_APP_ID
REACT_APP_EDITOR_PIN
```

**⚠️ Sans ces variables, l'app ne pourra pas se connecter à Firebase**

#### 4. Premier déploiement

1. Cliquer "Deploy"
2. Attendre 2-3 minutes (install + build)
3. Récupérer l'URL de production : `https://medere-marketing-board.vercel.app`

#### 5. Déploiements futurs

**Automatique via GitHub :**
- Chaque `git push` sur la branche `main` déclenche un nouveau déploiement
- Preview URL disponible en 2-3 minutes
- Promotion automatique en production si succès

**Manuel via Vercel :**
- Onglet "Deployments" → "Redeploy"

### URL de partage

**Production :**
```
https://medere-marketing-board.vercel.app
```

**Liens avec rôles :**
```
Viewer (DG, board) : https://medere-marketing-board.vercel.app?role=viewer
Editor (Harry, Déthié) : https://medere-marketing-board.vercel.app?role=editor
```

### Domaine personnalisé (optionnel)

Pour utiliser `dashboard.medere.fr` au lieu de l'URL Vercel :

1. Vercel → Settings → Domains
2. Ajouter `dashboard.medere.fr`
3. Configurer les DNS chez le registrar :
   - Type : `CNAME`
   - Name : `dashboard`
   - Value : `cname.vercel-dns.com`
4. Attendre propagation DNS (5-30 min)

---

## 🐛 Troubleshooting

### Problème 1 : "Cannot find module 'ajv/dist/compile/codegen'"

**Symptôme :**
```
Error: Cannot find module 'ajv/dist/compile/codegen'
Require stack:
- /vercel/path0/node_modules/ajv-keywords/dist/definitions/typeof.js
```

**Cause :** Conflit de versions entre `ajv` et `ajv-keywords` avec react-scripts 5.0.1

**Solution :**

Ajouter dans `package.json` :
```json
"dependencies": {
  "ajv": "^8.12.0",
  "ajv-keywords": "^5.1.0",
  ...
}
```

Et utiliser `yarn install` (pas npm)

---

### Problème 2 : "Uncaught NotFoundError: insertBefore"

**Symptôme :**
```
Uncaught NotFoundError: Failed to execute 'insertBefore' on 'Node'
```

**Cause :** React 19 incompatible avec react-scripts 5.0.1

**Solution :**

Downgrader vers React 18 dans `package.json` :
```json
"dependencies": {
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-is": "^18.2.0",
  "recharts": "^2.12.0",
  ...
}
"devDependencies": {
  "@types/react": "^18.2.0",
  "@types/react-dom": "^18.2.0",
  "typescript": "^4.9.5"
}
```

---

### Problème 3 : "Firebase not initialized"

**Symptôme :** Console affiche "Firebase not initialized" et les données ne se chargent pas

**Causes possibles :**

1. **Variables d'environnement manquantes**
   - Vérifier que les 7 variables Firebase sont dans `.env` (local) ou Vercel (prod)
   - Redémarrer le serveur après modification du `.env`

2. **URL de base de données incorrecte**
   - Vérifier `REACT_APP_FIREBASE_DATABASE_URL`
   - Doit contenir `.firebaseio.com` ou `.firebasedatabase.app`
   - Exemple : `https://medere-marketing-board-default-rtdb.europe-west1.firebasedatabase.app`

3. **Règles Firebase trop restrictives**
   - Aller dans Firebase Console → Realtime Database → Règles
   - Vérifier que `.read: true` et `.write: true` pour tests

**Solution :**

```bash
# Local
1. Vérifier .env à la racine
2. yarn start (redémarrer le serveur)

# Vercel
1. Settings → Environment Variables
2. Vérifier les 7 variables
3. Redeploy
```

---

### Problème 4 : Les données ne se synchronisent pas entre utilisateurs

**Symptôme :** Utilisateur A ajoute un mois, Utilisateur B ne le voit pas

**Causes possibles :**

1. **Cache navigateur**
   - Vider le cache : Ctrl+Shift+Delete
   - Ou tester en navigation privée

2. **Firebase onValue non déclenché**
   - Vérifier dans la console : "Firebase read error"
   - Si erreur, vérifier les règles de sécurité Firebase

3. **Plusieurs environnements Firebase**
   - S'assurer que tout le monde utilise la même base de données
   - Vérifier `REACT_APP_FIREBASE_DATABASE_URL` en production

**Solution :**

1. Ouvrir la console (F12) sur les deux appareils
2. Vérifier les logs Firebase
3. Forcer le rechargement : Ctrl+Shift+R

---

### Problème 5 : Le mois le plus ancien s'affiche par défaut

**Symptôme :** Au chargement, l'app affiche "Septembre 2024" au lieu du mois le plus récent

**Cause :** Condition `&& !selectedId` dans le useEffect Firebase empêchait la mise à jour

**Solution (déjà corrigée) :**

```javascript
// AVANT (bugué)
if (data.length > 0 && !selectedId) {
  setSelectedId(data[data.length - 1].id);
}

// APRÈS (corrigé)
if (data.length > 0) {
  setSelectedId(data[data.length - 1].id);
}
```

---

### Problème 6 : Import CSV ne fonctionne pas

**Symptôme :** Le fichier CSV est uploadé mais l'app ne détecte aucune donnée

**Causes possibles :**

1. **Séparateur non reconnu**
   - Le parser supporte `,` et `;`
   - Si autre séparateur (tab, pipe), ne fonctionne pas

2. **Colonnes mal nommées**
   - Le parser cherche des mots-clés spécifiques
   - Exemples reconnus : "Nom du mois", "Visites totales", "Leads marketing"
   - Ne reconnaît pas : "Mois", "Nb visites", "Prospects"

3. **Format non-français dans les nombres**
   - Nombres avec points comme séparateur de milliers : `11.200` (non supporté actuellement)
   - Solution : Formater en `11200` ou `11 200`

**Solution :**

Vérifier le CSV dans un éditeur de texte :
```csv
Nom du mois;Visites totales;Taux de conversion;Leads marketing
Janvier 2025;11 200;"2,9%";163
```

---

### Problème 7 : Build Vercel échoue avec "ERESOLVE"

**Symptôme :**
```
npm error ERESOLVE could not resolve
npm error Conflicting peer dependency
```

**Cause :** npm avec `--legacy-peer-deps` ne résout pas correctement les overrides

**Solution :**

Modifier Vercel Settings → Build & Development Settings :
- Install Command : `yarn install` (au lieu de npm)

---

### Problème 8 : Le PIN ne fonctionne pas

**Symptôme :** Le PIN est saisi correctement mais l'app reste en mode Viewer

**Causes possibles :**

1. **Variable d'environnement non définie**
   - Local : Vérifier `.env` → `REACT_APP_EDITOR_PIN=medere2025`
   - Prod : Vérifier Vercel → Environment Variables

2. **Serveur non redémarré après modification**
   - `yarn start` pour redémarrer

3. **sessionStorage non supporté**
   - Navigateur très ancien ou mode privé strict
   - Solution : Tester dans Chrome/Firefox récent

**Solution :**

```javascript
// Pour debug, ajouter dans PinModal :
console.log("PIN attendu:", process.env.REACT_APP_EDITOR_PIN);
console.log("PIN saisi:", pin);
```

---

## 🔧 Maintenance

### Tâches régulières

#### Mensuelle

- ✅ **Vérifier les données Firebase** : Onglet Data dans Firebase Console
- ✅ **Analyser l'usage** : Vercel Analytics (nombre de visites)
- ✅ **Backup des données** : Exporter JSON depuis Firebase (optionnel)

#### Trimestrielle

- ✅ **Mettre à jour les dépendances** : `yarn upgrade-interactive`
- ✅ **Audit de sécurité** : `yarn audit`
- ✅ **Revoir les règles Firebase** : Ajuster si besoin

#### Annuelle

- ✅ **Renouveler les secrets** : Changer le PIN si nécessaire
- ✅ **Archiver les anciennes données** : Si >100 mois, envisager archivage

### Ajout d'un nouveau KPI

**Exemple : Ajouter "Webinaires" comme 6e KPI**

1. **Ajouter dans METRIC_CONFIG** (ligne ~150)
```javascript
webinaires: { label: "Webinaires", icon: "Video", color: "#8B5CF6", fmt: fmtNum, refKey: "targetWebinaires" }
```

2. **Ajouter dans INITIAL_DATA** (ligne ~250)
```javascript
webinaires: 5,
targetWebinaires: 8,
```

3. **Ajouter dans makeEmptyForm()** (ligne ~450)
```javascript
webinaires: "",
targetWebinaires: "",
```

4. **Ajouter dans FormView** (ligne ~1300)
```javascript
<label>
  <span>Webinaires organisés</span>
  <input className="inp" type="number" ... />
</label>
```

5. **Ajouter dans DashboardView** (ligne ~1120)
```javascript
<KPICard
  label="Webinaires"
  value={cur.webinaires}
  target={cur.targetWebinaires}
  icon={<Ico.Video />}
/>
```

6. **Ajouter dans calcHealthScore** (nouvelle dimension)
Rebalancer : 5 dimensions × 20 pts au lieu de 4 × 25 pts

### Changement du PIN

**Local :**
```bash
# .env
REACT_APP_EDITOR_PIN=nouveau_pin_2026
```

**Production (Vercel) :**
1. Settings → Environment Variables
2. Éditer `REACT_APP_EDITOR_PIN`
3. Valeur : `nouveau_pin_2026`
4. Save
5. Redeploy

⚠️ **Communiquer le nouveau PIN** uniquement à Harry, Déthié, et équipe autorisée.

### Migration vers une autre base de données

**Si besoin de passer de Firebase à PostgreSQL/Supabase :**

1. **Exporter les données Firebase** :
   - Firebase Console → Realtime Database → ⋮ → Export JSON
   
2. **Adapter le schéma** :
   ```sql
   CREATE TABLE months (
     id SERIAL PRIMARY KEY,
     month_id VARCHAR(10) UNIQUE NOT NULL,
     label VARCHAR(100),
     visits INTEGER,
     target_visits INTEGER,
     -- ... autres colonnes
     campaigns JSONB,
     created_at TIMESTAMP DEFAULT NOW()
   );
   ```

3. **Remplacer les hooks Firebase** :
   - `onValue()` → polling avec `setInterval()` ou WebSocket
   - `set()` → API REST POST/PUT

4. **Déployer le backend** :
   - Créer une API Node.js/Express
   - Déployer sur Vercel Serverless Functions ou Render

### Évolutions futures possibles

**Court terme (1-3 mois) :**
- [ ] Authentification Firebase (pour sécurité renforcée)
- [ ] Notification Slack lors d'ajout de mois
- [ ] Comparaison multi-mois (ex: Janvier 2024 vs Janvier 2025)

**Moyen terme (3-6 mois) :**
- [ ] Prévisions automatiques (ML avec tendances)
- [ ] Intégration Google Analytics 4 API (import automatique)
- [ ] Multi-projets (dashboard pour plusieurs clients)

**Long terme (6-12 mois) :**
- [ ] Mobile app (React Native)
- [ ] Alertes automatiques (si score < 50 ou KPI en baisse)
- [ ] Personnalisation des KPI par utilisateur

---

## 📞 Support

### Contacts

**Développement & maintenance :**
- Harry (Médéré)
- Déthié Faye (Médéré)

**Firebase & Infrastructure :**
- Compte Firebase : medere-marketing-board
- Compte Vercel : dethiefaye
- Repository GitHub : https://github.com/dethiefaye/medere-marketing-board

### Ressources

- **Firebase Documentation** : https://firebase.google.com/docs/database
- **Vercel Documentation** : https://vercel.com/docs
- **React Documentation** : https://react.dev
- **Recharts Examples** : https://recharts.org/en-US/examples

### Logs & Debug

**Local (développement) :**
```bash
# Console navigateur (F12)
- Erreurs React en rouge
- Logs Firebase : rechercher "Firebase"
- Network tab : vérifier les requêtes Firebase

# Terminal
- Erreurs de build
- Warnings de dépendances
```

**Production (Vercel) :**
```
1. Aller sur vercel.com
2. Projet medere-marketing-board
3. Onglet "Deployments"
4. Cliquer sur un déploiement
5. Onglet "Logs" pour voir les erreurs
```

---

## 📄 Licence

Projet propriétaire Médéré. Usage interne uniquement.

**Confidentialité :**
- Les données marketing sont sensibles et confidentielles
- Ne pas partager les clés Firebase publiquement
- Ne pas publier le code source en public sans autorisation

---

## 🙏 Remerciements

Merci à toute l'équipe Médéré pour la collaboration et les retours qui ont permis d'affiner cette solution.

**Technologies open-source utilisées :**
- React (Meta)
- Firebase (Google)
- Recharts (Recharts Group)
- Vercel (Vercel Inc.)

---

**Version du document :** 2.0  
**Dernière mise à jour :** Février 2026
**Auteur :** Déthié Faye (Médéré)




# Médéré — Marketing Board | Version 3 + les modifications

Tableau de bord marketing interactif pour suivre et analyser les performances mensuelles de Médéré : trafic site, conversions, leads, et campagnes email avec segmentation automatique par type.

---

## 🚀 Fonctionnalités

### **Dashboard Principal**
- **Score de santé global** : Indicateur synthétique (0-100) basé sur 4 piliers (trafic, conversion, email, leads)
- **KPI mensuels** : Visites, taux de conversion, leads marketing, taux d'ouverture email
- **Suivi des objectifs** : Barres de progression en temps réel vs objectifs fixés
- **Évolution temporelle** : Graphiques interactifs sur 3 mois, 6 mois, 1 an ou tout l'historique
- **Synthèse automatique** : Texte généré automatiquement avec métriques clés et comparaisons
- **Analyse comparative** : Delta vs mois précédent pour chaque KPI

### **Segmentation Email par Type (Nouveau)**
- **Détection automatique** : Classification Newsletter vs Marketing/Promos basée sur le nom de campagne
- **KPI dédiés par type** : Volume, taux d'ouverture, taux de clics, formulaires générés
- **Calculs pondérés** : Moyennes pondérées par volume pour refléter les vraies performances
- **Comparaison côte à côte** : Visualisation claire des performances Newsletter vs Marketing

### **Gestion des Campagnes Email**
- **Tableau détaillé** : Liste de toutes les campagnes du mois avec métriques
- **Badge "Meilleure"** : Identification automatique de la campagne la plus performante
- **Type auto-détecté** : Affichage du type (Newsletter/Marketing) dans le formulaire
- **Champ Formulaires** : Tracking des formulaires générés par campagne

### **Import CSV Automatisé**
- **Détection intelligente** : Support CSV français (virgules/point-virgules, espaces, format numérique)
- **Mapping automatique** : Extraction des données depuis format Google Sheets
- **Aperçu avant import** : Validation visuelle des données avant intégration
- **Backward compatible** : Support des anciennes données sans champ "forms"

---

## 📊 Logique de Segmentation Email

### **Détection Automatique du Type**

```javascript
function getCampaignType(campaignName) {
  const nameLower = campaignName.toLowerCase();
  if (nameLower.includes('newsletter')) return 'Newsletter';
  return 'Marketing';
}
```

**Exemples :**
- "Newsletter #20 – Bilan annuel" → **Newsletter**
- "Offre Saint-Valentin" → **Marketing**

### **Calculs Pondérés par Volume**

Toutes les moyennes (ouverture, clics) sont calculées en pondérant par le volume d'emails délivrés :

```javascript
// ✅ CORRECT - Moyenne pondérée
const totalSent = campagnes.reduce((sum, c) => sum + c.sent, 0);
const totalOpens = campagnes.reduce((sum, c) => sum + (c.sent * c.openRate / 100), 0);
const avgOpenRate = (totalOpens / totalSent) * 100;
```

**Pourquoi la pondération est essentielle :**
- Une campagne de 100 emails à 50% ne doit pas avoir le même poids qu'une campagne de 100 000 emails à 1%
- La moyenne pondérée reflète le **vrai taux global** de performance

---

## 📁 Structure des Données

### **Format Mois**

```javascript
{
  id: "2025-12",
  label: "Décembre 2025",
  visits: 11695,
  sessions: 8726,
  conversionRate: 1.62,
  leads: 183,
  campaigns: [
    {
      id: "c-12345-abc",
      name: "Newsletter #18 · MG",
      sent: 19087,          // Emails délivrés/remis
      openRate: 22.57,      // Taux d'ouverture (%)
      clickRate: 0.456,     // Taux de clics (%)
      forms: 5              // Formulaires générés (nouveau)
    }
  ]
}
```

---

## 📥 Format CSV Import

### **Colonnes Utilisées**

| Index | Nom | Mapping |
|-------|-----|---------|
| 0 | Campagne | `name` |
| 3 | Clics (%) | `clickRate` |
| 5 | Ouvertures (%) | `openRate` |
| 8 | **Emails délivrés/remis** | `sent` |

**⚠️ Important :** Le système utilise la colonne 8 "Emails délivrés/remis" pour le volume réel.

---

## 🛠️ Installation

```bash
# Installation
yarn install

# Configuration Firebase (.env)
REACT_APP_FIREBASE_API_KEY=your_api_key
REACT_APP_EDITOR_PIN=medere2025

# Lancement
yarn start
```

---

## 📖 Guide d'Utilisation

### **Ajouter un Nouveau Mois**

1. Cliquer sur **"Nouveau mois"** (mode éditeur)
2. Remplir les métriques et objectifs
3. Ajouter les campagnes email avec le nouveau champ **Formulaires**
4. Le type (Newsletter/Marketing) est détecté automatiquement
5. **Enregistrer**

### **Consulter les KPI par Type**

Les cartes apparaissent automatiquement sur le dashboard :

```
KPI Email par Type

┌────────────────────────┐  ┌────────────────────────┐
│    NEWSLETTER          │  │  MARKETING / PROMOS    │
│  Volume: 25,128 emails │  │  Volume: 164,220 emails│
│  Ouverture: 28.2%      │  │  Ouverture: 16.8%      │
│  2 campagnes           │  │  25 campagnes          │
└────────────────────────┘  └────────────────────────┘
```

---

## 🔧 Architecture

**Stack :**
- React 18
- Recharts (graphiques)
- Firebase Realtime Database
- Vanilla CSS

**Composants clés :**
- `EmailTypeKPIs` : Segmentation par type (nouveau)
- `aggregateCampaignsByType()` : Calculs agrégés
- `avgOpen()` / `avgClick()` : Moyennes pondérées

---

## 📝 Changelog

### **v2.1.0 - Segmentation Email** (Mars 2026)

**Nouvelles fonctionnalités :**
- ✨ Segmentation automatique Newsletter vs Marketing
- ✨ Cartes KPI dédiées par type
- ✨ Champ "Formulaires générés"
- ✨ Type auto-détecté dans le formulaire

**Corrections :**
- 🐛 Fix : Calculs pondérés pour toutes les moyennes email
- 🐛 Fix : Mapping CSV corrigé (colonne 8 pour volume)
- 🔄 Backward compatible

---

## 📄 Licence

Propriétaire et confidentiel © Médéré 2025-2026

**Version du document :** 3.0  
**Dernière mise à jour :** Mars 2026
**Auteur :** Déthié Faye (Médéré)