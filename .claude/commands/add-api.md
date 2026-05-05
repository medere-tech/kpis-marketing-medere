Ajouter l'intégration API pour : $ARGUMENTS

Étapes à suivre :
1. Crée un nouveau fichier service dans src/services/ pour cette API
2. Implémente les fonctions de récupération de données
3. Ajoute la gestion d'erreurs et le retry
4. Crée les fonctions de transformation des données brutes vers le format Firebase existant
5. Connecte le service au composant App.js
6. Ajoute les variables d'environnement nécessaires dans .env.example
7. Documente l'intégration dans un commentaire en tête du fichier service

APIs supportées : hubspot, ga4, brevo

Ne casse pas le fonctionnement manuel existant. L'automatisation doit être un ajout, pas un remplacement.
