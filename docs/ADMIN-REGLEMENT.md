# Administrer le règlement d’une saison

Ouvrir **Administration → Règlement par saison** avec un compte administrateur. Sélectionner la saison avant de modifier les champs. Le numéro de version affiché indique la dernière révision enregistrée. La version 0 correspond aux valeurs proposées en l’absence de règlement enregistré.

## Préparer puis vérifier une saison

1. Comparer les règles à une source de la saison concernée. Renseigner la référence dans **Source du règlement**. Ne pas déduire les règles d’une ancienne saison à partir de la saison courante.
2. Pour repartir d’une autre année, choisir **Copier depuis** puis **Copier en brouillon**. La copie reprend les paramètres, passe en provisoire et efface la référence documentaire. La saison d’origine reste intacte.
3. Distinguer le minimum de participations requis du nombre de meilleurs résultats retenus. Le plafond du bonus correspond au nombre total de courses. Par exemple, avec un seuil de 12, un plafond de 25 et 1 000 points par course supplémentaire, le bonus maximal atteint 13 000 points.
4. Vérifier les catégories et les seuils de distance. Choisir le statut selon le tableau ci-dessous.
5. Cliquer sur **Prévisualiser le classement**. Comparer les points, le rang général et le rang de catégorie. Une modification des seules conditions d’âge peut donner un aperçu vide. Les catégories déjà publiées ne sont pas réécrites.
6. Si la saison est clôturée, confirmer explicitement avant **Enregistrer le règlement**. Les succès de clôture ne sont pas recalculés automatiquement. Consulter **Historique des versions** pour contrôler la sauvegarde.

| Statut | Effet |
|---|---|
| Inconnu | Utiliser le barème de référence en attendant de retrouver le règlement. |
| Provisoire | Conserver les paramètres en préparation. Le classement utilise encore le barème de référence. |
| Vérifié | Appliquer le barème enregistré et permettre les analyses et corrections groupées. |
| Sans classement | Masquer le classement et l’historique des rangs de la saison. Les résultats des courses sont conservés. |

Si une autre personne a enregistré une version entre-temps, noter les modifications utiles, annuler le brouillon, puis recharger la saison. Comparer à nouveau avant de sauvegarder.

## Catégories et conditions de participation

Pour les catégories, choisir l’âge atteint dans l’année de la saison ou celui atteint à la fin de l’année précédente. Les bornes sont inclusives. Deux tranches du même sexe ne doivent pas se chevaucher. Laisser la borne supérieure vide pour une tranche sans limite.

Le contrôle par distance est distinct du calcul des catégories. Il compare l’âge atteint dans l’année de la course au minimum applicable. Les distances et les minimums doivent augmenter à chaque ligne. Les valeurs proposées pour 2026 sont les suivantes.

| Au-delà de | Distance concernée | Minimum |
|---|---|---|
| 0 m | Jusqu’à 12 000 m inclus | 10 ans |
| 12 000 m | De 12 001 à 15 000 m inclus | 12 ans |
| 15 000 m | Dès 15 001 m | 16 ans |

Une course de 15 km demande donc 12 ans selon ces paramètres. Pour un semi-marathon, un coureur qui atteint 15 ans dans l’année est sous le minimum de 16 ans. S’il atteint 16 ans cette année-là, l’application signale une incertitude tant que la course a lieu avant le 31 décembre. Seule l’année de naissance est disponible. L’avertissement ne prouve aucune infraction.

## Examiner les anomalies

Le bouton **Analyser les anomalies** apparaît lorsque le règlement enregistré est vérifié et que le formulaire ne contient aucune modification en attente. L’analyse couvre tous les parcours publiés, y compris les petites distances hors challenge. Elle ne modifie aucune donnée sportive.

- Filtrer par motif, nom ou identifiant. Une même personne peut apparaître pour plusieurs motifs. Chaque signalement regroupe les résultats concernés par ce motif.
- **Afficher les données incomplètes** révèle les années de naissance manquantes. La mention *Import JSON* précise le nombre de résultats issus de cette source. Ne pas déduire une année exacte d’une catégorie.
- **Modifier la fiche** ouvre l’éditeur du coureur pour cette saison. Consulter le [guide de correction](ADMIN-COUREURS.md). Après une correction enregistrée, l’analyse se relance.
- Si l’écart a été vérifié et que le résultat doit rester inchangé, choisir **Vérifier et accepter**. Indiquer un commentaire de 1 à 1 000 caractères, par exemple « Participation confirmée par l’organisateur », puis **Confirmer l’acceptation**. Ne pas saisir de date de naissance complète, de pièce d’identité ou d’information médicale.
- **Afficher les anomalies acceptées** permet de consulter la décision, son auteur, sa date et son commentaire. Une modification de la version du règlement ou des résultats concernés peut faire réapparaître le signalement. Les fiches sans année de naissance ne peuvent pas être acceptées par ce mécanisme.

Si le contrôle indique que l’analyse est obsolète, recharger la saison puis relancer l’analyse. Voir aussi la [notice de confidentialité](../public/confidentialite.html#fr).
