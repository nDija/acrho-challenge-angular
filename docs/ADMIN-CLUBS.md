# Administration des clubs · v1.4.5

Ouvrir **Administration → Clubs** avec un compte administrateur. Les décisions concernent toutes les saisons, y compris les saisons clôturées.

## Corriger un nom

Dans **Répertoire**, rechercher le nom actuel ou un alias. Le nombre de coureurs compte une personne une seule fois sur l’ensemble des courses et saisons. Une affiliation saisonnière correspond à un coureur pour une saison. Les années affichées concernent ces affiliations.

- **Renommer** modifie le nom officiel. Si sa forme normalisée change, le précédent nom devient un alias. Pour revenir au nom précédent, renommer à nouveau le club.
- **Ajouter un alias** enregistre une variante pour les futurs imports. Casse et accents sont déjà neutralisés. Si la variante désigne un club existant, comparer les fiches avant toute fusion.
- **Fusionner avec…** permet de choisir un autre club même si la paire ne figure pas dans les suggestions.

## Traiter les doublons

Les paires sont classées par nombre décroissant de coureurs communs. Un coureur peut avoir changé de club. Vérifier les saisons et les noms avant de choisir **Conserver**. Si les deux clubs sont distincts, **Ignorer** masque cette paire. **Paires ignorées → Rétablir** la rend à nouveau éligible.

La fenêtre de confirmation indique le club conservé, les variantes, les affiliations et les résultats déplacés par saison. Le bouton **Inverser le choix** recalcule la simulation. Les actifs ont au moins un résultat terminé dans une course publiée de la saison. Les seuils de 10, 20 et 50 indiquent les succès potentiels. Fermer la fenêtre pour abandonner ou confirmer pour enregistrer. Si la comparaison a changé, actualiser et recommencer.

## Revenir sur une décision

**Alias et historique** présente les décisions datées et l’identifiant de l’administrateur. Retirer un alias manuel ne modifie pas les affiliations passées. Annuler une fusion rétablit le club et ses variantes, y compris les affiliations importées sous ces noms depuis la fusion, si elles n’ont pas été réaffectées entre-temps. Les succès déjà obtenus restent acquis. L’annulation ne change ni les temps, ni les points, ni les places.
