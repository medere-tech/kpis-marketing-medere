# Médéré — Dashboard KPIs Marketing

## Projet
Dashboard de suivi des KPIs marketing pour Médéré (organisme de formation DPC santé).
Objectif : automatiser la collecte de données depuis les APIs externes (HubSpot, GA4, Brevo) pour supprimer toute saisie manuelle.

## Stack technique
- **Frontend** : React 18 (CRA) + Recharts + CSS custom (pas de Tailwind)
- **Backend/DB** : Firebase Realtime Database (europe-west1)
- **Hosting** : Vercel
- **Repo** : github.com/dethiefaye/medere-marketing-board
- **Node** : v18+
- **Package manager** : npm

## Commandes
- `npm start` — lance le dev server (port 3000)
- `npm run build` — build production
- `npm test` — lance les tests

## Architecture actuelle
```
src/
├── App.js           # Composant principal, logique métier, état global
├── App.css          # Styles (CSS variables, dark mode, responsive, print)
├── index.js         # Point d'entrée React
├── firebase.js      # Config Firebase (init app + export db)
public/
├── index.html
├── manifest.json
```

## Données Firebase (structure RTDB)
```
/months/{monthId}
  ├── id: "2025-01"
  ├── label: "Janvier 2025"
  ├── visits: 11200
  ├── sessions: 8900
  ├── conversionRate: 2.9
  ├── leads: 163
  ├── targetVisits: 13000
  ├── targetConversion: 3.2
  ├── targetOpenRate: 23
  ├── targetLeads: 210
  ├── note: "Reprise progressive..."
  └── campaigns/
      ├── {campaignId}
      │   ├── name: "Newsletter #1"
      │   ├── sent: 3800
      │   ├── openRate: 22.1
      │   ├── clickRate: 3.2
      │   └── forms: 0
```

## APIs externes à intégrer
1. **HubSpot** — Contacts, Deals, Leads (clé API privée existante : pat-eu1-...)
2. **Google Analytics 4** — Visites, Sessions, Taux de conversion
3. **Brevo (ex-Sendinblue)** ou HubSpot Email — Campagnes email, envois, ouvertures, clics

## Système de rôles
- `viewer` : lecture seule (défaut)
- `editor` : CRUD complet, protégé par PIN (medere2025)
- Le rôle est passé via query param `?role=editor` + authentification PIN en sessionStorage

## Conventions de code
- Composants React en fonctions avec hooks (useState, useEffect, useCallback, useRef)
- Pas de TypeScript (JavaScript pur)
- CSS dans App.css avec variables CSS custom (--surface, --text, --border, etc.)
- Formatage des nombres : `Intl.NumberFormat('fr-FR')`
- Pourcentages : `parseFloat(val).toFixed(1) + '%'`
- IDs des mois : format "YYYY-MM" (ex: "2025-01")
- IDs des campagnes : générés avec `Date.now() + Math.random().toString(36)`

## Ce qu'il ne faut PAS faire
- Ne PAS migrer vers TypeScript
- Ne PAS remplacer CRA par Next.js ou Vite (pour l'instant)
- Ne PAS supprimer le mode saisie manuelle (le garder en fallback)
- Ne PAS changer la structure Firebase existante (ajouter des nœuds, pas modifier)
- Ne PAS toucher au design/CSS actuel sauf si demandé explicitement
- Ne PAS utiliser de bibliothèques UI (MUI, Chakra, etc.)

## Workflow Git
- Branche principale : `main`
- Créer une branche feature avant chaque changement majeur : `feature/nom-feature`
- Commits en français, format : "feat: description" ou "fix: description"
- Push via GitHub Desktop

## Variables d'environnement (.env)
```
REACT_APP_FIREBASE_API_KEY=AIzaSyD8ds3gqTfcT5snKmxHwHtpHVIW4qgmf8k
REACT_APP_FIREBASE_AUTH_DOMAIN=medere-marketing-board.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL=https://medere-marketing-board-default-rtdb.europe-west1.firebasedatabase.app
REACT_APP_FIREBASE_PROJECT_ID=medere-marketing-board
REACT_APP_FIREBASE_STORAGE_BUCKET=medere-marketing-board.firebasestorage.app
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=57747578835
REACT_APP_FIREBASE_APP_ID=1:57747578835:web:0ec53d61e5744706df5926
REACT_APP_EDITOR_PIN=medere2025
```
