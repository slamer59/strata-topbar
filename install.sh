#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
UUID="strata-indicator@local"
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"
UNIT_DIR="$HOME/.config/systemd/user"

mkdir -p "$EXT_DIR" "$UNIT_DIR"
cp "$DIR/$UUID/metadata.json" "$DIR/$UUID/extension.js" "$EXT_DIR/"
cp "$DIR/strata.service" "$UNIT_DIR/strata.service"

systemctl --user daemon-reload
gnome-extensions enable "$UUID" 2>/dev/null ||
    echo "Extension copied. Enable it after your next login with: gnome-extensions enable $UUID"

echo "Installed. The top-bar icon starts and stops strata.service; the service is not enabled at boot."
