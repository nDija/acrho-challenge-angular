# Corriger une fiche coureur

Avec un compte administrateur, ouvrir **Modifier la fiche** depuis le profil ou depuis **Administration → Erreurs d’import** si le rapport identifie le coureur. Comparer le nom importé avec la fiche pour écarter une homonymie.

## Choisir la portée de la correction

| Champ | Effet |
|---|---|
| Prénom, nom, sexe, année de naissance | Identité commune à toutes les saisons. L’année peut rester vide si elle est inconnue. |
| Dossard | Dossard de la saison sélectionnée. Le dossard ponctuel du fichier JSON reste intact. |
| Club de la saison | Affiliation utilisée pour les effectifs et les succès de club. |
| Club par course | Affiliation du résultat et filtre de club. Vider le champ pour une participation en indépendant. |
| Catégories publiées | Seuls les résultats cochés sont recalculés, même en saison clôturée. Les places des catégories concernées sont mises à jour, les points restent inchangés. |

Choisir la saison avant de modifier ses données. Enregistrer avant de passer à une autre saison. Si la fiche a changé entre-temps, la rouvrir et comparer les nouvelles valeurs avant de recommencer.

## Cas pratiques

- **Transfert pour la dernière course** — Si les 17 premiers résultats affichent le premier club et le dernier le nouveau, l’historique est correct. Vérifier le club de saison. Pour `CLUB_CHANGED`, **Valider le changement** acquitte l’alerte, le transfert a déjà été enregistré.
- **Année de naissance erronée** — Corriger d’abord l’identité, puis examiner les catégories proposées. Changer le sexe ou l’année efface la sélection. Cocher uniquement les résultats à rectifier.
- **Nom mal orthographié** — Après correction, revenir au rapport et utiliser **Marquer comme traité** pour l’erreur `NAME_MISMATCH`.
