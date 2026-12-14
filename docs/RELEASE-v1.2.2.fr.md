# ACRHO Challenge Angular — v1.2.2

## Administration du calendrier

- Dans **Administration → Calendrier de la saison**, sélectionnez l’année puis **Clôturer la saison**. Le bouton reste grisé tant qu’aucune course n’est publiée ou qu’il reste des courses à publier ou à annuler. Le calendrier liste les courses en attente.
- Pour une saison déjà clôturée, utilisez **Recalculer les succès du podium** pour régulariser les attributions. Vous pouvez aussi rouvrir la saison pour corriger les résultats. La réouverture retire les succès du podium jusqu’à la prochaine clôture.
- Une boîte de dialogue Angular Material rappelle l’année et l’action à confirmer. Le bilan indique le nombre de succès attribués et retirés, ainsi que le nombre de coureurs classés après une clôture ou un recalcul.

## Calendrier public et fiches des coureurs

- Le calendrier public indique si la saison sélectionnée est clôturée.
- Sur la fiche d’un coureur, **Prochains succès** disparaît dès la clôture de la saison consultée, même en cours d’année. Les succès obtenus restent visibles. Si la saison est rouverte, les prochains succès disponibles réapparaissent.
