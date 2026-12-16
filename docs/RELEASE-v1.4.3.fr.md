# acrho.run — Frontend v1.4.3

## Partager une page de résultats

Chaque page de 20 résultats ou de classement dispose désormais d’une URL partageable. Le serveur fournit directement les lignes demandées dans le HTML. Les liens numérotés permettent de parcourir les résultats, le classement général et les catégories sans attendre le chargement de JavaScript.

Le parcours Challenge conserve l’adresse historique de la course. Les autres distances ont leur propre lien. Par exemple, la [page 4 du 3,8 km de la Berlière](https://acrho.run/resultats/2026/828-le-jogging-de-la-berliere/3800m?page=4) donne accès aux six derniers résultats. Les fiches individuelles restent réservées aux utilisateurs connectés.

## Référencement

- Les résultats publiés utilisent `WebPage` et `ItemList`. Le balisage `SportsEvent` a été retiré de ces pages d’archives.
- L’accueil et le calendrier de la saison affichée par défaut partagent une URL canonique. Les autres saisons gardent leur URL annuelle.
- Chaque page paginée possède son propre titre et sa propre URL canonique. Le sitemap inclut les parcours avec résultats et leurs pages. Les liens HTML donnent accès aux pages suivantes des classements.
- Le fichier de vérification Bing est servi à la racine du site.

## Déploiement et suivi

Déployer le backend v1.4.3 en premier pour obtenir le sitemap complet. Son adresse reste `https://acrho.run/sitemap.xml`. Après publication, suivre les [contrôles SSR et SEO](../deploy/SSR.md#contrôles-seo-depuis-la-v143) et valider le domaine dans Bing Webmaster Tools. Les moteurs décident des pages indexées après exploration.
