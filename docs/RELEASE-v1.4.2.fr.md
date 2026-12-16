# acrho.run — Frontend v1.4.2

## Fiches et résultats

Les administrateurs peuvent ouvrir **Modifier la fiche** depuis le profil ou une erreur d’import liée à un coureur. Le formulaire sépare l’identité, le club et le dossard de saison, les clubs par course et les corrections de catégorie. Seuls les résultats cochés changent de catégorie.

Le détail d’un résultat affiche le club du jour de la course. Un transfert en fin de saison conserve les affiliations précédentes.

## Administration

Le type d’erreur, le coureur et le descriptif occupent chacun une ligne. Les boutons restent groupés et passent à la ligne sur petit écran. Les formulaires d’édition et d’import JSON reprennent les styles du site. Voir le [guide de correction](ADMIN-COUREURS.md).

## Déploiement

Déployer le backend v1.4.2 et vérifier V46 avant le frontend. Sur le PiLab, le script actualisé contrôle le rendu SSR après installation et tente de restaurer la version précédente en cas d’échec. Les alertes ntfy nécessitent l’installation des scripts sur le Pi.
