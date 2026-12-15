# ACRHO Challenge Angular — v1.3.0 (en préparation)

## Pages publiques et partage

L’accueil, le calendrier, le classement général, les classements par catégorie et les résultats des courses publiées disposent d’un rendu HTML côté serveur. Les résultats présentent le premier parcours et la première page. Angular gère ensuite les filtres, la pagination et les fiches coureurs.

Les liens `/?course=ID` restent utilisables. Les nouvelles pages disposent de titres, descriptions, URL canoniques et données structurées. Le plan du site dynamique est disponible sur `/sitemap.xml`.

## Classements et navigation

Angular réutilise le HTML du serveur au démarrage. Le classement général ou par catégorie affiche les 20 premières cartes. Le HTML contient aussi les données compactes de toute la saison. Changer de page, sélectionner une catégorie ou inclure les provisoires ne nécessite donc aucun nouvel appel au classement.

Seules les cartes de la page visible sont préparées. Les commandes de pagination deviennent interactives lorsqu’elles apparaissent à l’écran. Les ex æquo conservent leur rang d’une page à l’autre.

## Calendrier et résultats

Le calendrier reçoit les distances avec la liste des courses. Depuis un lien direct vers un classement ou des résultats, les statistiques du calendrier attendent son ouverture.

Les résultats utilisent des icônes WebP, des libellés accessibles et des styles intégrés au HTML. Lorsque les métadonnées Wikimedia sont disponibles, le serveur inclut les crédits et le navigateur précharge une seule taille d’image adaptée à l’écran. Si la miniature échoue, la page essaie la grande image puis le logo local.

## Activation

Déployer le backend compatible puis suivre le [guide SSR](../deploy/SSR.md). Le mode maintenance renvoie HTTP 503 sur les routes rendues par le serveur.
