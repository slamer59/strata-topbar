# strata-topbar

Start, stop and switch models of a local
[RustingStrata](https://github.com/RustingStudio/RustingStrata) server from the GNOME top bar.

- Top-bar tray icon (AppIndicator / StatusNotifierItem):
  - **green play** icon while the server runs (state: running) → menu has **Stop server**.
  - **red stop** icon while stopped (state: stopped) → **Start server** starts it with the selected model.
  - **Model** radio list = the `[sections]` of your `router.toml`; choosing one writes
    `~/.config/strata-topbar.env` and restarts the service with `--default-model` if running.
  - **Open chat page** opens `http://127.0.0.1:8080/`, starting the server first if needed.
  - Custom icons (`icons/strata-play.svg`, `icons/strata-stop.svg`): rust-coloured
    strata layers with a green play badge or red stop badge, installed into
    `~/.local/share/icons/hicolor/scalable/status/`. The tooltip shows the current
    state and the selected model.
- Runs as `strata-tray` (Python 3 + GTK 3 + Ayatana AppIndicator) with a systemd user
  autostart entry at login. Needs the GNOME **AppIndicator and KStatusNotifierItem
  Support** extension (`appindicatorsupport@rgcjonas.gmail.com`), which the installer
  enables — on a stock Fedora GNOME it is already installed, so the icon appears
  immediately without logging out.
- `strata.service` (systemd user unit) is enabled at login; the model in
  `~/.config/strata-topbar.env` is passed as `--default-model`.
- Idle unloading stays on the RustingStrata side (`auto_unload` in `router.toml`).
- No-login fallback: **RustingStrata** dock icon (desktop entry calling
  `strata-launch`): click stops the server, or shows a zenity model picker and starts it.

## Requirements

- GNOME Shell on Linux with the AppIndicator extension installed (Fedora ships it).
- `rustingstrata` in `~/.local/bin`.
- A RustingStrata router file at
  `~/.local/share/rusting_strata/models/router.toml`, for example:

  ```toml
  addr = "127.0.0.1:8080"
  gpu = true
  kv = "q8"
  chunk = 2048
  ctx = 16384
  auto_unload = 900

  [qwen4-35b-a3b]
  model = "Qwen4-35B-A3B-UD-Q2_K_XL-00001-of-00002.gguf"

  [muse-glimmer-1.5-30b]
  model = "Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf"
  draft_model = "/abs/path/to/dflash-Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf"
  ```

## Install

```bash
./install.sh
```

It installs the systemd user unit (enabled at login), the tray indicator plus its
autostart entry, the dock launcher, and enables the AppIndicator extension.

## Manual control (same unit)

```bash
systemctl --user status strata.service
systemctl --user start strata.service
systemctl --user stop strata.service
journalctl --user -u strata.service -f
```

## Uninstall

```bash
systemctl --user disable --now strata.service
systemctl --user stop strata-tray 2>/dev/null || pkill -f "$HOME/.local/bin/strata-tray" || true
rm -f ~/.config/systemd/user/strata.service ~/.config/strata-topbar.env \
      ~/.config/autostart/strata-tray.desktop ~/.local/bin/strata-tray \
      ~/.local/bin/strata-launch ~/.local/share/applications/strata-toggle.desktop
systemctl --user daemon-reload
```
