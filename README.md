# ACRHO Challenge Angular

Interface web Angular autonome pour consulter les saisons ACRHO, leur calendrier, les parcours et les résultats publiés, ainsi que rechercher des coureurs.

[Notes de version en français et en anglais](docs/RELEASES.md)

Le frontend est en v1.4.6 : le nom et la catégorie d’une fiche coureur prennent la couleur du nom, y compris sur les fonds clairs. Notes : [docs/RELEASE-v1.4.6.fr.md](docs/RELEASE-v1.4.6.fr.md).

## Guide illustré d’acrho.run

Les contributeurs ayant accès au [dépôt privé du backend](https://github.com/nDija/acrho-challenge#illustrated-guide-to-acrhorun) y trouveront le guide fonctionnel et technique en PDF et Word, ainsi que le schéma PostgreSQL. Les pages 2 à 4 présentent le suivi d’une saison, la publication des résultats et le fonctionnement de l’interface Angular.

## Gestion des clubs (v1.4.5, toujours valide en v1.4.6)

Après la migration V52 du backend, ouvrir **Administration → Clubs**. Le [guide des clubs](docs/ADMIN-CLUBS.md) explique les fusions par saison et la publication des fiches partagées. Voir les [notes de version](docs/RELEASE-v1.4.5.fr.md).

## Administration des saisons et des coureurs en v1.4.4

Déployer le backend v1.4.4 et vérifier Flyway V48 avant de mettre à jour le front. Le [guide du règlement](docs/ADMIN-REGLEMENT.md) explique la prévisualisation, les contrôles d’âge et l’acceptation des anomalies. Voir aussi la [notice de confidentialité](public/confidentialite.html).

Le [guide de correction](docs/ADMIN-COUREURS.md) explique comment traiter une erreur d’import, corriger une catégorie publiée et conserver le club de chaque course.

## Administration du calendrier depuis la v1.4.0

Le [guide du calendrier](docs/ADMIN-CALENDRIER.md) explique comment importer des résultats JSON, vérifier les fiches proposées, reprendre un brouillon et supprimer un parcours inutilisé. Ces opérations nécessitent le backend v1.4.0 et un compte administrateur.

## Rendu public et pagination en v1.4.3

| URL | Contenu du HTML initial |
|---|---|
| `/` ou `/calendrier/2026` | Calendrier et liens vers les résultats publiés |
| `/classements/2026` | Première page du classement général |
| `/classements/2026/v1` | Classement de la catégorie de code V1 |
| `/classements/2026/v1?page=2` | Deuxième page de la catégorie V1 |
| `/resultats/2026/828-le-jogging-de-la-berliere` | Parcours Challenge par défaut ou premier parcours disponible |
| `/resultats/2026/828-le-jogging-de-la-berliere/3800m?page=4` | Quatrième page de la petite distance |

Les exemples supposent que les données correspondantes existent. Les anciens liens `/?course=ID`,
les fiches coureurs, les statistiques et l’administration restent gérés dans le navigateur.
Le serveur produit aussi `/sitemap.xml`. Caddy sert `/robots.txt`, `/BingSiteAuth.xml` et les autres fichiers statiques.

Angular hydrate le HTML avec les données de la page demandée. Les liens numérotés affichent jusqu’à 20 lignes par page. La première page conserve son adresse sans paramètre. Les tailles de 50 et 100 lignes, les recherches et les classements provisoires restent des options interactives. Le backend continue à servir les classements depuis son cache.

Le serveur de développement Angular utilise le rendu client. Pour vérifier le HTML sans
JavaScript avec Node 24 ou plus récent (Node 26 testé), exécuter `npm run build` puis
`node --test deploy/ssr.test.mjs`. Le [guide SSR](deploy/SSR.md) décrit le test avec le
backend local, la configuration de Docker Compose et de Caddy et le retour au mode statique.

## Liens inconnus et page 404

Toute URL publique inconnue renvoie HTTP 404 avec une page branding (`public/404.html`),
et non le shell Angular en 200. Les routes publiques valides, les fichiers statiques et
la route interne `/account/settings` restent disponibles.

## Démarrage en développement

Avec Node 24 ou plus récent (Node 26 testé) et Docker Desktop, choisissez le mode adapté.

- **Développement Angular sur le port 4200** avec rechargement automatique. Le fichier `public/maintenance.json` livré active la maintenance. Pour les étapes ci-dessous, passez temporairement `enabled` à `false` et rétablissez sa valeur avant de committer.
- **[Aperçu SSR complet sur le port 4300](deploy/SSR.md#aperçu-complet-avec-docker-desktop)** avec Caddy, les fichiers de production et le backend local. Le réglage de maintenance de l’aperçu est indépendant (build-arg `LOCAL_MAINTENANCE`, faux par défaut). Inutile de lancer `npm run start:dev` pour cet aperçu. L’aperçu reconstruit le serveur SSR et le proxy Caddy ; le proxy utilise `deploy/Dockerfile.proxy` et `deploy/Caddyfile.local`.

### Développement en rendu client

1. Démarrer PostgreSQL et le back Spring Boot sur le port 8080 en suivant le [guide de démarrage du back](https://github.com/nDija/acrho-challenge#run-locally).
2. Dans un second terminal, depuis le dossier du front, lancer les commandes suivantes. `npm ci` installe les dépendances lors du premier démarrage ou après une mise à jour du fichier de verrouillage.

   ```powershell
   npm ci
   npm run start:dev
   ```

3. Ouvrir [localhost:4200](http://localhost:4200).

La commande `npm run start:dev` charge automatiquement `proxy.local.conf.json` et transmet les appels API et les routes de connexion au back sur `http://localhost:8080`. Pour tester la connexion Google, suivre la [configuration OAuth locale du back](https://github.com/nDija/acrho-challenge#optional-google-sign-in).

Pour utiliser l’API du Pi sur `http://192.168.0.100:8080`, lancer `npm start`, qui charge `proxy.conf.json`.

## Mode maintenance

Modifiez `maintenance.json` à la racine du site déployé (`/srv/front/maintenance.json` dans le conteneur Caddy). Pour l’aperçu Docker, le build-arg `LOCAL_MAINTENANCE` contrôle le réglage (faux par défaut) ; pour le rendu client, `public/maintenance.json`.

- Pour activer la maintenance, enregistrez `{ "enabled": true }`.
- Pour rétablir le site, enregistrez `{ "enabled": false }`. Sur la page de maintenance, cliquez sur **Réessayer**.

Après le premier déploiement de cette fonctionnalité, aucun nouveau build ni redémarrage du backend n’est nécessaire pour changer le réglage. Un déploiement qui remplace tout le dossier du site rétablit la valeur du fichier livré, actuellement activée dans le dépôt.

Le navigateur vérifie le fichier avant de démarrer Angular, puis toutes les minutes dans les onglets visibles et au retour sur un onglet. Une activation redirige aussi les administrateurs et peut interrompre une saisie. La page statique `maintenance.html` fonctionne sans API. Si le fichier JSON est absent, invalide ou inaccessible, le navigateur tente de démarrer Angular. Le serveur SSR renvoie HTTP 503 en cas d’erreur de lecture ou de décodage. Quand la maintenance est active, il sert la page de maintenance avec HTTP 503. Le réglage concerne l’interface et laisse les accès directs à l’API inchangés.

## Tests et couverture SonarQube

Lancer les tests Vitest en mode interactif avec `npm test`. Pour une exécution unique avec génération du rapport LCOV, lancer `npm run test:coverage`.

Le rapport est généré dans `coverage/acrho-challenge-angular/lcov.info`. Après les tests, définir `SONAR_HOST_URL` et `SONAR_TOKEN` dans le terminal, puis lancer l’analyse depuis la racine du dépôt.

```powershell
npm run test:coverage
npx --yes @sonar/scan
```

Le fichier `sonar-project.properties` indique au scanner quel rapport importer et identifie les fichiers `*.spec.ts` comme des tests. Les tests du service météo utilisent des réponses HTTP simulées.

## Déploiement sur le PiLab

GitHub Actions teste et compile les pull requests. Sur `main`, après validation, le workflow publie les fichiers statiques et le serveur Node dans `ghcr.io/ndija/acrho-challenge-angular` avec les tags `latest` et le SHA du commit. Le Pi vérifie le registre toutes les cinq minutes. Aucun port SSH public ni secret de connexion au Pi dans GitHub Actions n’est nécessaire.

Le déploiement statique fonctionne seul. Pour activer le SSR, déployer d’abord le backend compatible, mettre à jour le script PiLab et suivre le [guide SSR](deploy/SSR.md).

### Installation initiale

1. Vérifier la réussite du workflow **Frontend**. Depuis le compte `dijax` du Pi, vérifier que Docker peut lire le paquet. Si le paquet est privé, utiliser une connexion à GHCR disposant de `read:packages` pour ce compte.
2. Vérifier le montage de `/mnt/datas`, les droits d’écriture dans `/mnt/datas/services/acrho-challenge` et `front/`, Python 3.9 ou supérieur, Docker ARM64, systemd et sudo. Sauvegarder le dossier existant.
3. Vérifier le mode de maintenance avant installation. Si `front/maintenance.json` existe déjà, il est conservé. Sinon la première installation utilise la valeur du build, activée en v1.2.3. Pour éviter la maintenance initiale, créer le fichier sur le Pi avec `{"enabled":false}` avant installation.
4. Depuis la racine du dépôt dans PowerShell, exécuter `./deploy/install.ps1`. Le script utilise SSH et SCP vers `dijax@192.168.0.100`, installe le service, déploie immédiatement et active le minuteur. Répéter cette étape si les scripts du Pi changent.

### Exploitation

Le script de mise à jour vérifie le SSR et tente de restaurer la livraison précédente en cas d’échec. Pour activer les alertes ntfy des deux services, lancer `deploy/ntfy/install.ps1` depuis le dépôt backend avec les deux dépôts côte à côte. Un changement d’image seul ne met pas à jour les scripts du Pi.

- Journal en direct sur le Pi via `journalctl -u acrho-front.service -n 30 -f`. Chaque vérification réussie affiche la version, le commit et l’identifiant de l’image, même si le front est déjà à jour. Relancer `./deploy/install.ps1` pour mettre à jour le script installé. Les anciennes images sans métadonnées affichent « version inconnue ».
- Mise à jour immédiate via `sudo systemctl start acrho-front.service`.
- Retour arrière depuis le compte `dijax` via `sudo systemctl stop acrho-front.timer`, puis `/usr/local/bin/acrho-front-update SHA_COMPLET` en remplaçant le dernier argument par le SHA d’un build publié. Relancer le minuteur avec `sudo systemctl start acrho-front.timer` quand la version courante est prête.
- Le script extrait les fichiers depuis un conteneur arrêté, vérifie les empreintes Angular, remplace les fichiers individuellement et publie index.html puis ngsw.json en dernier. Les anciens fichiers restent disponibles pour les onglets ouverts. Surveiller périodiquement l’espace occupé par les fichiers et les images Docker.

## Angular Material

Angular Material et Angular CDK sont installés. Le thème Material `azure-blue` est chargé dans `src/styles.scss`.

## API consommée

- `GET /api/v1/standings/page?year=2026&page=0&size=20`
- `GET /api/v1/standings/revision` pour le cache SSR
- `GET /api/v1/seasons/result-routes` pour générer les URL du sitemap dès la v1.4.3

- `GET /api/v1/seasons`
- `GET /api/v1/seasons/year/{year}/races`
- `GET /api/v1/races/{id}`
- `GET /api/v1/routes/{id}/results`
- `GET /api/v1/categories`
- `GET /api/v1/runners?q=...`
- `PUT /api/v1/me/picture-visibility` (connecté) : afficher ou cacher sa photo de profil publique, avec le jeton XSRF

Les résultats dépendent des courses publiées par l'API.


