#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
UUID="strata-indicator@local"
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"
UNIT_DIR="$HOME/.config/systemd/user"
ENV_FILE="$HOME/.config/strata-topbar.env"
APP_DIR="$HOME/.local/share/applications"
BIN_DIR="$HOME/.local/bin"

mkdir -p "$EXT_DIR" "$UNIT_DIR" "$APP_DIR" "$BIN_DIR"
cp "$DIR/$UUID/metadata.json" "$DIR/$UUID/extension.js" "$EXT_DIR/"
cp "$DIR/strata.service" "$UNIT_DIR/strata.service"
install -m 755 "$DIR/strata-launch" "$BIN_DIR/strata-launch"
sed "s|%h|$HOME|g" "$DIR/strata-toggle.desktop" > "$APP_DIR/strata-toggle.desktop"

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

favorites="$(gsettings get org.gnome.shell favorite-apps)"
if [[ "$favorites" != *"'strata-toggle.desktop'"* ]]; then
    if [ "$favorites" = "@as []" ] || [ -z "$favorites" ]; then
        gsettings set org.gnome.shell favorite-apps "['strata-toggle.desktop']"
    else
        gsettings set org.gnome.shell favorite-apps "${favorites%]}, 'strata-toggle.desktop']"
    fi
fi

echo "Installed."
echo " - Dock icon 'RustingStrata' (works immediately): click stops the server, or picks a model and starts it."
echo " - Top-bar play/stop icon: appears after next login (GNOME scans user extensions at login)."
