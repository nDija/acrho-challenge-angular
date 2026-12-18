# Administration des clubs · v1.4.5

Ouvrir **Administration → Clubs** avec un compte administrateur. Sélectionner la saison en haut du répertoire. La saison la plus récente est affichée par défaut. Un même club peut apparaître plusieurs années sous des noms différents. À l’exception de la fiche du club, les actions concernent uniquement la saison choisie, même si elle est clôturée. Les actions globales antérieures restent visibles dans l’historique.

## Fiche du club

Dans le répertoire, ouvrir **Fiche du club**. Utiliser des liens HTTPS complets, dont un lien direct vers l’image du logo. Enregistrer avec **Fiche publiée** décochée pour conserver un brouillon ou retirer la fiche. La publication rend toutes les informations publiques, y compris l’e-mail. Utiliser une adresse de contact destinée au public.

La fiche est partagée entre les saisons du même identifiant. Les noms restent saisonniers. La fiche publiée est consultable depuis les résultats du parcours dans **Fiches des clubs** et dans l’espace coureur.

## Statut et fond du logo

Le répertoire indique **Aucune fiche**, **Brouillon** ou **Publiée** à côté de chaque club. Le statut change après enregistrement et vaut pour toutes les saisons.

Dans la fiche, choisir le fond du logo avec le sélecteur ou le bouton **Blanc**. L’aperçu reflète la sélection. **Rétablir le thème** laisse le fond suivre le thème de chaque visiteur. Enregistrer pour appliquer le changement.

## Préremplir une fiche

1. Dans **Fiche du club**, cliquer sur **Préremplir la fiche**. Le nom de saison et les liens du site et de Facebook sont repris. Effacer les deux liens pour chercher par nom ou essayer un autre nom sans renommer le club.
2. Pour cibler une source, saisir une URL HTTPS du site officiel ou une fiche Running Geek, Proximity Sport, Leuze-en-Hainaut ou Ville de Tournai. La couverture des annuaires est partielle. Pour Facebook, saisir le lien direct de la page publique seule ou avec le site. Sinon, le premier lien Facebook de club détecté sera consulté automatiquement. Vérifier les coordonnées personnelles et les sites partagés. Les images Facebook peuvent expirer.
3. Activer éventuellement **Proposer aussi des textes avec Groq** puis cliquer sur **Rechercher**. Le nom et des extraits de la page publique sont alors envoyés à Groq si le serveur est configuré.
4. Examiner les sources, les coordonnées et les miniatures. Sélectionner une seule valeur par champ à modifier. Vérifier en particulier que l’adresse est destinée au public et que le logo peut être utilisé. Une image de partage ou un visuel de partenaire peut être proposé.
5. Cliquer sur **Appliquer la sélection**, relire le formulaire puis **Enregistrer**. La sélection seule ne sauvegarde rien. L’état de publication reste inchangé. Pour une fiche déjà publiée, l’enregistrement rend les changements visibles immédiatement.

## Vérifier la publication

Sur une course où le club figure dans les résultats, ouvrir sa fiche et tester les liens de contact. Vérifier le contraste du logo en thèmes clair et sombre. Si la fiche manque, contrôler le statut du club retenu pour cette saison après fusion. La fusion ne transfère pas la fiche du club source.

## Corriger un nom

Dans **Répertoire**, rechercher le nom actuel ou un alias. Le nombre de coureurs compte une personne une seule fois par saison, en combinant les affiliations et les résultats des courses.

- **Renommer** modifie le nom officiel. Si sa forme normalisée change, le précédent nom devient un alias. Pour revenir au nom précédent, renommer à nouveau le club.
- **Ajouter un alias** enregistre une variante pour les futurs imports. Casse et accents sont déjà neutralisés. Si la variante désigne un club existant, comparer les fiches avant toute fusion.
- **Fusionner avec…** permet de choisir un autre club même si la paire ne figure pas dans les suggestions.

## Traiter les doublons

Les paires sont classées par nombre décroissant de coureurs communs. Un coureur peut avoir changé de club. Vérifier la saison et les noms avant de choisir **Conserver**. Si les deux clubs sont distincts, **Ignorer** masque cette paire. **Paires ignorées → Rétablir** la rend à nouveau éligible.

La fenêtre de confirmation indique le club conservé, les variantes, les affiliations et les résultats déplacés pour cette saison. Avec **Fusionner sous…**, si le nom correspond au club source, utiliser **Actualiser l’aperçu** pour inverser le sens avant de confirmer. Le bouton **Inverser le choix** recalcule la simulation. Les actifs ont au moins un résultat terminé dans une course publiée de la saison. Les seuils de 10, 20 et 50 indiquent les succès potentiels. Fermer la fenêtre pour abandonner ou confirmer pour enregistrer. Si la comparaison a changé, actualiser et recommencer.

## Revenir sur une décision

**Alias et historique** présente les décisions datées et l’identifiant de l’administrateur. Retirer un alias manuel ne modifie pas les affiliations passées. Annuler une fusion rétablit le club et ses variantes, y compris les affiliations importées sous ces noms depuis la fusion, si elles n’ont pas été réaffectées entre-temps. Les succès déjà obtenus restent acquis. L’annulation ne change ni les temps, ni les points, ni les places.
