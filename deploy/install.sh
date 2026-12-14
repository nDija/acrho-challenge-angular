#!/bin/bash
set -euo pipefail
mountpoint -q /mnt/datas
test "$(id -un)" = dijax
test -w /mnt/datas/services/acrho-challenge/front
python3 --version
docker pull ghcr.io/ndija/acrho-challenge-angular:latest
sudo install -m 755 update.py /usr/local/bin/acrho-front-update
sudo install -m 644 acrho-front.service acrho-front.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start acrho-front.service
sudo systemctl enable --now acrho-front.timer
systemctl list-timers acrho-front.timer
