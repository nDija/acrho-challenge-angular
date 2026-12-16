# Administration du calendrier

Après publication JSON, le backend envoie un récapitulatif aux administrateurs si la messagerie est active. Pour rectifier une affiliation ou une catégorie, suivre le [guide des fiches coureurs](ADMIN-COUREURS.md).

## Préparer une petite distance

Dans **Administration → Calendrier**, ouvrez la course et vérifiez la distance et le statut challenge du parcours. Créez le parcours s’il manque. Pour la Berlière 2026, sélectionnez le **3,8 km hors challenge** pour les 66 arrivants sur 70 inscrits. Les points du fichier ne compteront pas dans le classement de saison.

Convertissez les images en JSON en dehors de l’application. Vérifiez les noms, catégories, rangs et chronos après transcription. Le format et un exemple figurent dans `docs/IMPORT-JSON.md` du dépôt backend.

## Contrôler les rapprochements

1. Sur le parcours choisi, cliquez sur **Importer un JSON** et sélectionnez le fichier. Notez le numéro du brouillon.
2. Traitez les cas à vérifier en premier. Comparez le nom, le club, l’année de naissance et les catégories. Une ancienne catégorie peut être correcte pour sa saison et différente pour l’année de la course.
3. Choisissez une fiche existante ou créez une fiche locale en cas d’homonymie. La catégorie du résultat reste celle du fichier. Le dossard de course ne remplace jamais le dossard de saison.
4. Vérifiez les correspondances présélectionnées puis les nouveaux coureurs. Une même fiche ne peut être retenue deux fois.
5. Contrôlez le nombre de résultats, cliquez sur **Publier** et confirmez. Vérifiez ensuite les résultats publics sur la bonne distance.

Pour revenir plus tard, ouvrez **Importer un JSON**, saisissez le numéro du brouillon et cliquez sur **Reprendre**. Le serveur recalcule les propositions. Les choix manuels non publiés sont à refaire.

En saison clôturée, l’import reste possible uniquement sur un parcours hors challenge d’une course déjà publiée. Un parcours avec des résultats ne peut pas recevoir un second classement.

## Corriger un doublon de parcours

Comparez les deux distances et reportez les informations utiles sur le parcours à conserver, notamment l’heure de départ. Supprimez le parcours inutilisé après avoir vérifié la distance dans la confirmation. Un résultat ou une ligne d’import, même en brouillon, bloque la suppression.

## Résoudre un conflit de dossard

Dans les rapports d’import officiel, comparez le dossard de saison enregistré au numéro proposé. Conservez le numéro existant ou acceptez le changement après vérification de l’identité.
