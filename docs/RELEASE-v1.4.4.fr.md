# acrho.run — Frontend v1.4.4

## Administration → Règlement par saison

Choisissez une saison pour consulter ses versions, copier un règlement en brouillon ou modifier le barème, les catégories et les âges minimums par distance. Avant l’enregistrement, comparez les points et les rangs avant et après modification. Une saison clôturée demande une confirmation supplémentaire.

## Analyser les anomalies

Sur une saison vérifiée, lancez le contrôle des résultats publiés. Recherchez un coureur par nom ou identifiant et filtrez par motif. Les fiches sans année de naissance et les anomalies déjà acceptées ont des filtres séparés, désactivés par défaut. Le détail indique les résultats issus d’un import JSON lorsque l’année manque.

Un âge certain sous le minimum est distingué d’un anniversaire à confirmer. Ouvrez la fiche pour corriger une erreur ou acceptez l’écart avec un commentaire. La décision reste consultable sans changer le résultat officiel.

## Corriger plusieurs catégories

La fiche conserve les résultats par défaut. Vous pouvez choisir des courses, une saison vérifiée ou toutes les saisons vérifiées. L’aperçu regroupe les changements par année et indique les saisons exclues.

## Mise en service

Installer d’abord le backend v1.4.4 avec Flyway V48. Suivre le [guide du règlement](ADMIN-REGLEMENT.md) et le [guide des fiches](ADMIN-COUREURS.md). La [notice publique](../public/confidentialite.html) explique désormais les contrôles, les imports, l’indexation et le masquage dans les quatre langues disponibles.
