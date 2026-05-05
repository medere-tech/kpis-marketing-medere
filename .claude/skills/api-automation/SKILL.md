---
name: api-automation
description: Patterns d'automatisation API pour le dashboard Médéré. Utiliser quand on intègre HubSpot, GA4, Brevo, ou tout service externe. Couvre la structure des services, la gestion d'erreurs, le retry, et la transformation des données.
---

# API Automation — Médéré Dashboard

## Architecture des services API

Chaque intégration API doit suivre cette structure :

```
src/services/
├── hubspot.js      # Service HubSpot (contacts, deals, leads)
├── analytics.js    # Service Google Analytics 4 (visites, sessions)
├── email.js        # Service Brevo/HubSpot Email (campagnes)
├── scheduler.js    # Orchestrateur de collecte automatique
└── dataMapper.js   # Transformation données API → format Firebase
```

## Pattern de service API

Chaque service doit :
1. Exporter des fonctions async nommées (pas de classes)
2. Lire les clés API depuis les variables d'environnement (`process.env.REACT_APP_*`)
3. Gérer les erreurs avec try/catch et messages explicites
4. Retourner des données au format compatible Firebase
5. Logger les erreurs dans la console avec le préfixe `[ServiceName]`

## Exemple de structure

```javascript
// src/services/hubspot.js
const HUBSPOT_API_BASE = 'https://api.hubapi.com';

export async function fetchContacts(apiKey) {
  try {
    const response = await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    if (!response.ok) throw new Error(`HubSpot API error: ${response.status}`);
    const data = await response.json();
    return data.results;
  } catch (error) {
    console.error('[HubSpot]', error.message);
    return null;
  }
}
```

## Transformation des données

Les données API brutes doivent être transformées vers le format Firebase existant :
- Visites → `months/{id}/visits`
- Leads → `months/{id}/leads`
- Campagnes → `months/{id}/campaigns/{campaignId}`

Ne JAMAIS modifier la structure Firebase existante. Ajouter des nœuds si nécessaire.

## Gestion des erreurs
- Si une API échoue, le dashboard doit continuer à fonctionner avec les données Firebase existantes
- Afficher un indicateur visuel discret si une source est indisponible
- Retry automatique avec backoff exponentiel (max 3 tentatives)

## Sécurité
- Les clés API ne doivent JAMAIS être dans le code source
- Utiliser les variables d'environnement REACT_APP_*
- Pour la production, utiliser des Firebase Cloud Functions comme proxy API
