---
name: firebase-patterns
description: Conventions Firebase Realtime Database pour le projet Médéré. Utiliser quand on lit, écrit, ou structure des données Firebase. Couvre les listeners, les écritures, et le schéma de données.
---

# Firebase Patterns — Médéré Dashboard

## Configuration existante

```javascript
// src/firebase.js
import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  // Config via variables d'environnement REACT_APP_FIREBASE_*
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
```

## Lectures de données (pattern actuel)

```javascript
import { ref, onValue } from 'firebase/database';
import { db } from './firebase';

// Listener temps réel
const monthsRef = ref(db, 'months');
onValue(monthsRef, (snapshot) => {
  const data = snapshot.val();
  // data est un objet { "2025-01": {...}, "2025-02": {...} }
});
```

## Écritures de données

```javascript
import { ref, set, push, update } from 'firebase/database';

// Écrire un mois complet
await set(ref(db, `months/${monthId}`), monthData);

// Mettre à jour des champs spécifiques
await update(ref(db, `months/${monthId}`), { visits: 12000, leads: 200 });
```

## Schéma de données — NE PAS MODIFIER

Le schéma existant sous `/months/{monthId}` est figé. Pour l'automatisation, ajouter :

```
/automationLogs/{timestamp}
  ├── source: "hubspot" | "ga4" | "brevo"
  ├── status: "success" | "error"
  ├── message: "..."
  ├── dataPoints: 5
  └── timestamp: 1234567890

/settings/automation
  ├── enabled: true
  ├── lastRun: 1234567890
  ├── schedule: "daily" | "weekly"
  └── sources/
      ├── hubspot: { enabled: true, apiKey: "..." }
      ├── ga4: { enabled: true, propertyId: "..." }
      └── brevo: { enabled: true, apiKey: "..." }
```

## Règles importantes
- Toujours vérifier que `snapshot.val()` n'est pas null avant de l'utiliser
- Les IDs de mois sont au format "YYYY-MM"
- Les campagnes sont un objet (pas un tableau) avec des IDs générés
- Utiliser `onValue` pour le temps réel, `get` pour une lecture unique
