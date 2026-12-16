# Corriger une fiche coureur

Avec un compte administrateur, ouvrir **Modifier la fiche** depuis le profil, depuis le [contrôle des anomalies](ADMIN-REGLEMENT.md) ou depuis **Administration → Erreurs d’import** si le rapport identifie le coureur. Comparer le nom importé avec la fiche pour écarter une homonymie.

## Choisir la portée de la correction

| Champ | Effet |
|---|---|
| Prénom, nom, sexe, année de naissance | Identité commune à toutes les saisons. L’année peut rester vide si elle est inconnue. |
| Dossard | Dossard de la saison sélectionnée. Le dossard ponctuel du fichier JSON reste intact. |
| Club de la saison | Affiliation utilisée pour les effectifs et les succès de club. |
| Club par course | Affiliation du résultat et filtre de club. Vider le champ pour une participation en indépendant. |
| Catégories publiées | La portée choisie détermine les résultats à corriger. Une saison clôturée nécessite une confirmation. Les places des catégories concernées sont mises à jour, les points restent inchangés. |

Choisir la saison avant de modifier ses données. Enregistrer avant de passer à une autre saison. Si la fiche a changé entre-temps, la rouvrir et comparer les nouvelles valeurs avant de recommencer.

## Prévisualiser les changements de catégorie

| Choix | Résultats concernés |
|---|---|
| Fiche uniquement | Choix par défaut. La correction de l’identité seule laisse toutes les catégories publiées intactes. |
| Sélection manuelle | Cocher les résultats de la saison dont la catégorie doit changer. Cette option reste possible pour une saison non vérifiée lorsqu’une catégorie est calculable. |
| Saison sélectionnée | Corriger les écarts calculables de la saison vérifiée choisie. |
| Toutes les saisons | Corriger les écarts des seules saisons vérifiées, selon le règlement de chaque année. |

Vérifier les anciennes et nouvelles catégories, le nombre de résultats et les années exclues. Une catégorie déjà correcte reste intacte. Les résultats sans catégorie calculable sont ignorés en mode groupé. Les chronos, les places générales de course et les points de course restent inchangés. Si une correction concerne une saison clôturée, confirmer après avoir relu l’aperçu.

Exemple fictif avec quatre courses en 2026 et une catégorie attendue V1. Si trois résultats sont en V4 et un en V1, l’aperçu de la saison doit proposer trois corrections. Une course hors challenge peut aussi être corrigée.

## Cas pratiques

- **Transfert pour la dernière course** — Si les 17 premiers résultats affichent le premier club et le dernier le nouveau, l’historique est correct. Vérifier le club de saison. Pour `CLUB_CHANGED`, **Valider le changement** acquitte l’alerte, le transfert a déjà été enregistré.
- **Année de naissance erronée** — Corriger d’abord l’identité, puis examiner les catégories proposées. Changer le sexe ou l’année efface la sélection. Choisir la portée après avoir saisi les nouvelles valeurs.
- **Nom mal orthographié** — Après correction, revenir au rapport et utiliser **Marquer comme traité** pour l’erreur `NAME_MISMATCH`.
