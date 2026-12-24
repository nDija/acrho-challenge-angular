# acrho.run — Frontend v1.5.0

## Import calendrier

L'import de calendrier affiche maintenant les **messages d'erreur détaillés** pour chaque course qui échoue. Vérifiez le résultat après un import pour voir les éventuelles erreurs spécifiques.

### Correction : import de courses avec doublons de calendrier

L'import gère désormais correctement les événements calendrier avec le même `calendar_legacy_id` mais des dates différentes. Antérieurement, ces courses étaient ignorées ou écrasées.

## Déploiement

Déployer après le backend v1.5.0. Vérifier l'import d'un événement calendrier avec plusieurs courses - toutes les courses doivent apparaître dans l'UI avec leur date correcte.