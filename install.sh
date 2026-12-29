#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
UNIT_DIR="$HOME/.config/systemd/user"
ENV_FILE="$HOME/.config/strata-topbar.env"
APP_DIR="$HOME/.local/share/applications"
BIN_DIR="$HOME/.local/bin"
AUTOSTART_DIR="$HOME/.config/autostart"
ICON_DIR="$HOME/.local/share/icons/hicolor/scalable/status"
APPINDICATOR="appindicatorsupport@rgcjonas.gmail.com"

mkdir -p "$UNIT_DIR" "$APP_DIR" "$BIN_DIR" "$AUTOSTART_DIR" "$ICON_DIR"
install -m 644 "$DIR/icons/strata-play.svg" "$DIR/icons/strata-stop.svg" "$ICON_DIR/"
gtk-update-icon-cache -q -t "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
cp "$DIR/strata.service" "$UNIT_DIR/strata.service"
install -m 755 "$DIR/strata-tray.py" "$BIN_DIR/strata-tray"
install -m 755 "$DIR/strata-launch" "$BIN_DIR/strata-launch"
sed "s|%h|$HOME|g" "$DIR/strata-toggle.desktop" > "$APP_DIR/strata-toggle.desktop"

cat > "$AUTOSTART_DIR/strata-tray.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=RustingStrata Tray
Exec=$BIN_DIR/strata-tray
X-GNOME-Autostart-enabled=true
X-GNOME-Autostart-Delay=3
NoDisplay=true
EOF

if [ ! -f "$ENV_FILE" ]; then
    printf 'STRATA_MODEL=qwen4-35b-a3b\n' > "$ENV_FILE"
fi

systemctl --user daemon-reload
systemctl --user enable --now strata.service

enabled="$(gsettings get org.gnome.shell enabled-extensions)"
if [[ "$enabled" != *"'$APPINDICATOR'"* ]]; then
    if [ "$enabled" = "@as []" ] || [ -z "$enabled" ]; then
        gsettings set org.gnome.shell enabled-extensions "['$APPINDICATOR']"
    else
        gsettings set org.gnome.shell enabled-extensions "${enabled%]}, '$APPINDICATOR']"
    fi
fi
gsettings set org.gnome.shell disable-user-extensions false
gdbus call --session --dest org.gnome.Shell.Extensions \
    --object-path /org/gnome/Shell/Extensions \
    --method org.gnome.Shell.Extensions.EnableExtension "$APPINDICATOR" >/dev/null 2>&1 || true

pgrep -f "$BIN_DIR/strata-tray" >/dev/null || setsid "$BIN_DIR/strata-tray" >/dev/null 2>&1 &

favorites="$(gsettings get org.gnome.shell favorite-apps)"
if [[ "$favorites" != *"'strata-toggle.desktop'"* ]]; then
    if [ "$favorites" = "@as []" ] || [ -z "$favorites" ]; then
        gsettings set org.gnome.shell favorite-apps "['strata-toggle.desktop']"
    else
        gsettings set org.gnome.shell favorite-apps "${favorites%]}, 'strata-toggle.desktop']"
    fi
fi

echo "Installed. The play/stop icon shows in the top bar now and at every login."
echo "Dock icon 'RustingStrata' also toggles the server (stop, or pick a model and start)."
