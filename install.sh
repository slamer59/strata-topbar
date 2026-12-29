#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
UUID="strata-indicator@local"
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"
UNIT_DIR="$HOME/.config/systemd/user"
ENV_FILE="$HOME/.config/strata-topbar.env"

mkdir -p "$EXT_DIR" "$UNIT_DIR"
cp "$DIR/$UUID/metadata.json" "$DIR/$UUID/extension.js" "$EXT_DIR/"
cp "$DIR/strata.service" "$UNIT_DIR/strata.service"

if [ ! -f "$ENV_FILE" ]; then
    printf 'STRATA_MODEL=qwen4-35b-a3b\n' > "$ENV_FILE"
fi

systemctl --user daemon-reload
systemctl --user enable --now strata.service

enabled="$(gsettings get org.gnome.shell enabled-extensions)"
if [[ "$enabled" != *"'$UUID'"* ]]; then
    if [ "$enabled" = "@as []" ] || [ -z "$enabled" ]; then
        gsettings set org.gnome.shell enabled-extensions "['$UUID']"
    else
        gsettings set org.gnome.shell enabled-extensions "${enabled%]}, '$UUID']"
    fi
fi
gsettings set org.gnome.shell disable-user-extensions false
gnome-extensions enable "$UUID" 2>/dev/null || true

echo "Installed. strata.service is enabled at login; the top-bar play/stop icon appears after next login."
