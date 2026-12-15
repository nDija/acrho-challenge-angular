# ACRHO Challenge Angular — v1.2.4

## Déploiement automatique

GitHub Actions teste et compile Angular puis publie les fichiers statiques dans une image ARM64 sur GHCR depuis `main`. Le PiLab vérifie les mises à jour toutes les cinq minutes et conserve son fichier `maintenance.json`. GitHub n’a pas besoin de se connecter au PiLab.
