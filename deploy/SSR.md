# Rendu public Angular

Pour la v1.4.6, déployer d’abord le backend v1.4.6 et vérifier la migration Flyway V52. Après le déploiement du front, vérifier `/confidentialite.html` dans les quatre langues, puis [le règlement par saison](../docs/ADMIN-REGLEMENT.md) avec un compte administrateur. La vérification d’une saison est propre à chaque environnement. Le sitemap et les routes SSR ne changent pas.

Le backend doit exposer `GET /api/v1/standings/page`, `GET /api/v1/standings/revision` et `GET /api/v1/seasons/result-routes`.
Déployer d’abord le backend qui fournit `totalDistanceM` sur les courses publiées de `GET /api/v1/seasons/year/{year}/races`.
Si l’aperçu SSR tournait déjà avec une ancienne API, redémarrer le service `ssr` après la mise à jour pour vider son cache en mémoire.
Le serveur utilise uniquement les données publiques, sans transférer les cookies au backend.
Il rend le parcours et la page demandés dans l’URL. Les fiches coureurs et les vues privées restent dans le navigateur après connexion. Les anciens liens `/?course=ID` utilisent toujours la vue cliente.

Angular hydrate les pages rendues par le serveur. Le classement utilise `@defer` avec `hydrate on immediate`. Le transfert HTTP automatique est désactivé pour conserver uniquement les données publiques sélectionnées. Préserver les commentaires HTML et le script `ng-state` lors du passage par le proxy. Les pages sans rendu serveur démarrent en mode client.

## Vérifier le classement après déploiement

1. Ouvrir `/classements/2026` pour une saison disponible. Dans le HTML, le script `ng-state` contient la première page, soit au maximum 20 entrées, et le nombre total de coureurs.
2. Filtrer le réseau sur `standings/page`. L’hydratation réutilise la page demandée sans la télécharger à nouveau. Les liens numérotés sont présents dans le HTML. Les commandes Material deviennent interactives à leur apparition à l’écran.
3. Utiliser la flèche suivante de Material et vérifier la requête API `page=1&size=20`. Changer de catégorie ou inclure les provisoires ramène à la première page.
4. Ouvrir directement `/classements/2026?page=2`. Vérifier dans le code source que `ng-state` contient la requête avec `page=1` et que la balise canonique conserve `?page=2`.

### Préchargement Wikimedia

Pour vérifier le préchargement Wikimedia, recharger les résultats avec le cache désactivé dans l’onglet Réseau. Si les deux tailles sont disponibles, une seule requête doit apparaître en fonctionnement normal, pour la miniature de 500 px jusqu’à 540 px de largeur d’écran et celle de 960 px au-delà. Garder les conditions de `photoHints` et de `<picture>` synchronisées.

## Photos des résultats

Démarrer le backend v1.4.6 avec les migrations Flyway V52 appliquées avant le serveur SSR. Les URL, la source, la licence et l’auteur sont stockés par fichier dans `commons_photo`. Les images restent hébergées par Wikimedia. Les photos importées et les sélections Unsplash conservent leur traitement existant.

Le traitement démarre deux minutes après le lancement de Java et examine une course publiée par minute, des plus récentes aux plus anciennes. Après un échec, la même course attend 24 h. Les métadonnées sont réexaminées après 30 jours. Pour désactiver le traitement, définir `ACRHO_PHOTOS_BACKFILL_ENABLED=false`. Tant que la photo manque en base, le navigateur peut encore utiliser le point d’accès photo habituel.

Vérifier `GET /api/v1/races/{id}` pour une course publiée avec photo Commons. Après traitement, le champ `photo.url` doit apparaître dans le HTML initial du résultat. Si `photo.mobileUrl` est disponible, un écran de 540 px ou moins utilise la miniature de 500 px. Le changement de révision actualise le cache SSR à la prochaine requête.

## Vérifier en local

Avec Node 24 ou plus récent (Node 26 testé), exécuter `npm ci`, `npm run build` puis `node --test deploy/ssr.test.mjs`.
Le test démarre une API simulée et un serveur HTTP sur des ports éphémères.
Pour tester les données locales, démarrer le backend sur 8080. Dans PowerShell, depuis le dépôt Angular,
utiliser un fichier de maintenance indépendant du fichier livré.

```powershell
$env:MAINTENANCE_FILE = Join-Path $env:TEMP 'acrho-local-maintenance.json'
'{"enabled":false}' | Set-Content -Encoding utf8 $env:MAINTENANCE_FILE
npm.cmd run serve:ssr
```

Lire le HTML sur http://127.0.0.1:4000/calendrier/2026 avec curl.
Le port 4000 ne sert que les documents publics. Les fichiers statiques et les appels
du navigateur à l’API passent par le proxy. Le serveur de développement Angular
reste en rendu client.

## Aperçu complet avec Docker Desktop

Utiliser PowerShell 7 et Node 24 ou plus récent (Node 26 testé). Démarrer PostgreSQL et Spring Boot depuis le dépôt backend en suivant [Run locally](https://github.com/nDija/acrho-challenge#run-locally). Utiliser la branche `release/1.4.6` des deux projets. Garder Spring Boot ouvert sur le port 8080.

Dans un autre terminal, à la racine du dépôt Angular, vérifier les saisons disponibles puis construire le site.

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/seasons
Invoke-RestMethod http://localhost:8080/api/v1/standings/revision
npm.cmd ci
npm.cmd run build
docker compose -f deploy/compose.local.yaml up -d --build
```

Le réglage de maintenance de l’aperçu passe par le build-arg `LOCAL_MAINTENANCE` (faux par défaut). Pour l’activer, relancer avec `LOCAL_MAINTENANCE=true docker compose -f deploy/compose.local.yaml up -d --build`.

Ouvrir [le site local](http://localhost:4300/). Caddy transmet les documents publics au conteneur Node, sert les fichiers Angular et transmet les appels API à Spring Boot via `host.docker.internal:8080`. Aucun accès au PiLab ni serveur Node séparé sur le port 4000 ne sont nécessaires. Pour Google OAuth, conserver le retour enregistré `http://localhost:4200/login/oauth2/code/google` et la configuration Spring du README backend. Caddy reçoit ce retour sur le port 4200, le transmet à Spring puis redirige vers le site sur 4300. Utiliser `localhost` pour partager le cookie de session entre les deux ports. Arrêter `npm run start:dev` avant de lancer cet aperçu. Pour reprendre le développement sur 4200, arrêter l’aperçu avec la commande ci-dessous.

Après chaque modification Angular, relancer `npm.cmd run build` puis `docker compose -f deploy/compose.local.yaml up -d --build`. Les images locales de Caddy et du serveur SSR embarquent chacune les fichiers de la même compilation. Une compilation seule laisse l’aperçu précédent intact.

### Contrôles et arrêt

```powershell
Invoke-RestMethod http://localhost:4300/actuator/health
Invoke-RestMethod http://localhost:4300/maintenance.json
curl.exe -fsS http://localhost:4300/sitemap.xml
docker compose -f deploy/compose.local.yaml logs --tail 30
```

Choisir une URL de calendrier, de classement ou de résultats dans le sitemap et remplacer `https://acrho.run` par `http://localhost:4300`. Vérifier dans le code source HTML que les noms attendus sont présents avant exécution du JavaScript. Le sitemap et les URL canoniques conservent le domaine public.

### Contrôles SEO depuis la v1.4.3

L’accueil affiche la saison de l’année en cours à Bruxelles si elle est publique, sinon la première saison publique fournie par l’API. Le calendrier de cette saison reste accessible par année. Son lien canonique, son champ Open Graph `og:url` et son URL JSON-LD désignent tous `https://acrho.run/`. Le sitemap inclut uniquement l’accueil pour cette saison et conserve les calendriers des autres saisons.

Le graphe JSON-LD décrit le site (`WebSite`) sur l’accueil, les calendriers et classements (`CollectionPage`) et les résultats publiés (`WebPage`). Une liste non vide (`ItemList`) reprend les courses publiées ou les coureurs de la page demandée. La position indique l’ordre d’affichage sur cette page, y compris en cas d’égalité.

Les liens numérotés pointent vers des pages de 20 lignes. La page 1 conserve son URL sans paramètre. `?page=2` charge la page 1 de l’API, dont les indices commencent à zéro. Chaque page possède sa propre URL canonique. Les tailles 50 et 100, les filtres de résultats et les classements provisoires restent interactifs sans créer d’URL supplémentaire.

Le parcours Challenge (à défaut, le premier parcours) conserve l’URL historique. Les autres ajoutent la distance en mètres, par exemple `/resultats/2026/828-le-jogging-de-la-berliere/3800m?page=4`. En cas de distance identique, le suffixe inclut l’identifiant du parcours. Tester aussi `/classements/2026?page=2` et `/classements/2026/v1?page=2`.

Livrer le backend en premier. Le sitemap utilise `GET /api/v1/seasons/result-routes` pour énumérer les pages de résultats sans requête par course. Les classements restent accessibles depuis leurs pages générales et par catégorie via les liens HTML, sans calculer toutes les saisons à chaque génération du sitemap. Avec le backend v1.4.2, seules les URL de départ restent dans le sitemap. Le cache du sitemap dure une heure hors invalidation.

### Vérifier la publication sur les moteurs de recherche

1. Contrôler que [le sitemap](https://acrho.run/sitemap.xml) contient une deuxième page pour un parcours de plus de 20 résultats. L’adresse déjà soumise à Google Search Console reste valide.
2. Sur une petite distance, vérifier le lien vers la dernière page, son titre, sa balise canonique et le lien précédent. La page suivante au-delà du dernier résultat doit répondre HTTP 404. La forme `?page=1` redirige en HTTP 301 vers l’adresse sans paramètre.
3. Vérifier que [BingSiteAuth.xml](https://acrho.run/BingSiteAuth.xml) renvoie bien le XML du dossier `public`. Valider ensuite le domaine dans Bing Webmaster Tools et conserver le fichier pour les vérifications ultérieures.

## Maintenance

Les résultats ne déclarent plus de `SportsEvent`. Les courses à venir restent dans le calendrier sans page individuelle. Après déploiement, vérifier une page de résultats avec le test de l’URL active dans Search Console, puis suivre le rapport Événements après réexploration.

- La maintenance manuelle reste prioritaire. Vérifier le build-arg `LOCAL_MAINTENANCE` en local ou `front/maintenance.json` sur le PiLab. Le redémarrage du backend ne modifie jamais ce fichier.
- Si le rendu HTML échoue et que `/actuator/health` ne confirme pas `UP`, le SSR sert la page de maintenance avec HTTP 503. Angular vérifie le backend toutes les 10 secondes et redirige les onglets ouverts en cas de réponse 502, 503, 504, DOWN ou OUT_OF_SERVICE. Une panne réseau côté navigateur ne suffit pas à déclencher la redirection.
- La page de maintenance visible vérifie toutes les 5 secondes que `enabled` vaut `false` et que le backend répond `UP`. Elle recharge l’URL SSR initiale ou revient à l’accueil après une redirection Angular. Les saisies non enregistrées peuvent être perdues lors de la redirection.
- Si une page renvoie HTTP 503 sans page de maintenance, vérifier les journaux et la disponibilité de l’API depuis Docker Desktop. Une saison absente renvoie HTTP 404. Une base sans saison publique ne permet pas de rendre l’accueil.
- Après une modification Angular, relancer le build puis la commande Compose avec `--build`. Le réglage local passe par le build-arg `LOCAL_MAINTENANCE`.

Arrêter uniquement l’aperçu avec `docker compose -f deploy/compose.local.yaml down`. Cette commande laisse le backend et sa base en fonctionnement.

## PiLab

1. Déployer le backend compatible avant le frontend. Conserver le répertoire front et son maintenance.json.
2. Mettre à jour le script systemd avec install.ps1. Le mode statique reste utilisable seul.
3. Définir API_ORIGIN dans le fichier .env du répertoire /mnt/datas/services/acrho-challenge
   avec une origine accessible depuis Docker, sans /api ni barre finale.
   Vérifier cette adresse depuis le réseau Docker. Le port de boucle locale de l’hôte
   peut être inaccessible au conteneur.
4. Copier compose.ssr.yaml dans ce répertoire. Lancer `sudo systemctl start acrho-front.service`.
   Le timer récupère la même image GHCR pour le site statique et le service SSR.
   GitHub ne se connecte jamais au PiLab.
5. Contrôler `curl -i http://127.0.0.1:4000/` et le sitemap. La maintenance renvoie HTTP 503.
   Avec Caddy sur l’hôte, ajouter ce bloc avant le fallback SPA et conserver les routes API et OAuth.
   Pour Caddy conteneurisé, utiliser un réseau Docker commun et le nom du service à la place de 127.0.0.1.

```caddyfile
# À placer dans le bloc du site avec root défini sur le dossier front.
    encode zstd gzip
    @bundles {
        path_regexp bundles ^/[^/]+-[a-zA-Z0-9_-]{8,}\.(js|css)$
        file {path}
    }
    header @bundles Cache-Control "public, max-age=31536000, immutable"
    @resources {
        path /assets/*.webp /assets/*.woff2 /assets/*.png /assets/*.css
        file {path}
    }
    header @resources Cache-Control "public, max-age=86400"

@ssr path / /calendrier/* /classements/* /resultats/* /sitemap.xml
handle @ssr {
    reverse_proxy 127.0.0.1:4000
}
```

Vérifier la configuration Caddy avant rechargement. Conserver maintenance.html et maintenance.json
en accès statique. Le cache en mémoire contient au maximum 128 documents. La révision PostgreSQL
est vérifiée à chaque requête. Une modification de la révision des classements ou des photos invalide les documents.
Sans changement de révision, le serveur conserve les classements des saisons ouvertes pendant 5 minutes, les calendriers et résultats de ces saisons pendant une heure et les pages des saisons clôturées pendant 24 heures. Le plan du site expire après une heure.

## Retour au site statique

Rétablir le fallback Caddy, lancer `docker compose -p acrho-ssr -f compose.ssr.yaml down`
depuis le répertoire du service, puis renommer compose.ssr.yaml pour désactiver son démarrage.
Le frontend conserve index.html, index.csr.html et le manifeste PWA.
