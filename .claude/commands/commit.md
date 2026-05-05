Prépare un commit pour les changements en cours :

1. Lance `git status` pour voir les fichiers modifiés
2. Lance `git diff --stat` pour résumer les changements
3. Vérifie que `npm run build` passe sans erreur
4. Propose un message de commit en français au format conventionnel :
   - feat: pour une nouvelle fonctionnalité
   - fix: pour une correction de bug
   - refactor: pour du refactoring
   - docs: pour de la documentation
   - chore: pour de la maintenance
5. Affiche la commande git à exécuter (mais NE L'EXÉCUTE PAS — le commit se fait via GitHub Desktop)

Exemple de sortie :
```
📝 Message de commit suggéré :
feat: ajout du service HubSpot pour la collecte automatique des leads

📁 Fichiers modifiés :
- src/services/hubspot.js (nouveau)
- src/App.js (modifié)
- .env.example (modifié)
```
