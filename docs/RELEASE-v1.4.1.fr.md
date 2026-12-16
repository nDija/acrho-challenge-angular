# acrho.run — Frontend v1.4.1

## Résultats des courses

La fiche ouvre le premier parcours Challenge, même si une distance plus courte figure en tête. Sans parcours Challenge, elle ouvre le premier parcours disponible. Le rendu serveur et Angular utilisent le même choix. Une bordure et un fond coloré signalent la sélection, conservée lors du filtrage.

## Maintenance automatique

Si le rendu HTML échoue et que le backend ne confirme pas son état UP, le serveur affiche la maintenance avec HTTP 503. Les onglets Angular contrôlent le service toutes les 10 secondes. Une réponse 502, 503, 504, DOWN ou OUT_OF_SERVICE entraîne une redirection. Les saisies non enregistrées peuvent être perdues.

La page de maintenance visible vérifie la reprise toutes les 5 secondes. Elle attend que le mode manuel soit désactivé et que le backend réponde UP. Elle recharge la page SSR demandée ou revient à l’accueil après une redirection Angular.

Aucune modification de Caddy ni du service de mise à jour du PiLab n’est nécessaire. Voir le [guide SSR](../deploy/SSR.md).
