# ACRHO Challenge Angular — v1.2.1

## Recherche et fiche coureur

- Dans la recherche de coureurs, sélectionnez **Dossard** et saisissez le numéro complet. Un seul chiffre suffit pour les dossards de 1 à 9.
- La recherche couvre toutes les saisons. La fiche affiche près du nom le dossard de la saison sélectionnée, lorsqu’il figure dans les résultats. Si le numéro diffère de celui recherché, changez de saison pour retrouver le dossard porté cette année-là.
- Deux nouveaux succès cachés liés aux dossards sont à découvrir.

## Chargement et maintenance

- Les graphiques se chargent à l’ouverture des statistiques. Le navigateur charge les actions du calendrier lorsqu’il est disponible.
- La taille initiale du build de production passe de 801 à 442 Ko, soit une baisse de 45 % par rapport au build précédant ces optimisations.
- Mise à jour d’Angular et de Material en 22.3.3, de la CLI et du système de compilation Angular en 22.3.1 et de Chart.js en 4.6.3. TypeScript reste en 6.0.3. La mise à jour de `css-what` en 8.1.0 corrige l’alerte de sécurité dans les outils de compilation.
