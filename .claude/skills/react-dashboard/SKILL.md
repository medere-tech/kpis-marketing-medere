---
name: react-dashboard
description: Conventions React et composants du dashboard Médéré. Utiliser quand on crée ou modifie des composants React, l'état global, ou les interactions UI du dashboard marketing.
---

# React Dashboard — Médéré Conventions

## Structure des composants

Actuellement tout est dans App.js (monolithique). L'objectif est de migrer progressivement vers :

```
src/
├── App.js                    # Shell principal + routing état
├── components/
│   ├── Dashboard.js          # Vue principale avec KPIs
│   ├── KPICard.js            # Carte KPI individuelle
│   ├── HealthScore.js        # Score de santé mensuel
│   ├── ChartEvolution.js     # Graphique Recharts
│   ├── CampaignTable.js      # Tableau des campagnes email
│   ├── Synthesis.js          # Synthèse textuelle auto-générée
│   ├── EmailKPIByType.js     # KPI email Newsletter vs Marketing
│   ├── MonthEditor.js        # Formulaire d'édition (mode editor)
│   ├── RoleSwitcher.js       # Sélecteur viewer/editor
│   ├── CSVImport.js          # Import CSV (existant)
│   └── AutomationStatus.js   # NOUVEAU — statut des collectes auto
├── services/
│   ├── hubspot.js
│   ├── analytics.js
│   ├── email.js
│   └── dataMapper.js
├── hooks/
│   ├── useFirebaseData.js    # Hook custom pour les données Firebase
│   └── useAutomation.js      # Hook custom pour l'automatisation
└── utils/
    ├── formatters.js         # YC, XC, QC (déjà dans App.js)
    └── constants.js          # Constantes KPI, périodes, etc.
```

## Conventions React

- Composants fonctionnels uniquement (pas de classes)
- Hooks : useState, useEffect, useCallback, useRef, useMemo
- Pas de state management externe (pas de Redux, Zustand, etc.)
- Props drilling accepté pour ce projet (pas de Context API sauf si nécessaire)
- Nommage : PascalCase pour les composants, camelCase pour les fonctions/variables

## Fonctions utilitaires existantes (dans App.js)

```javascript
const YC = (val) => new Intl.NumberFormat('fr-FR').format(Math.round(Number(val) || 0));
const XC = (val, decimals = 1) => `${parseFloat(val || 0).toFixed(decimals)}%`;
const QC = (current, previous) => previous && previous !== 0 ? ((current - previous) / previous) * 100 : null;
```

Ces fonctions doivent être extraites dans `src/utils/formatters.js` lors de la refacto.

## Recharts — graphiques

Le dashboard utilise Recharts avec : LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer. Les graphiques utilisent les couleurs définies dans les constantes KPI.

## CSS

- Variables CSS custom dans :root (App.css)
- Dark mode via prefers-color-scheme
- Classes : .kpi, .kpi-val, .kpi-lbl, .kpi-sub, .btn, .btn-primary, .sel, .inp, etc.
- Print-friendly avec @media print
- Responsive avec breakpoints dans App.css
