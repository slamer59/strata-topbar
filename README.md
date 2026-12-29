# strata-topbar

A tiny GNOME Shell top-bar indicator to start, stop and switch models of a local
[RustingStrata](https://github.com/RustingStudio/RustingStrata) server.

- Icon is a **stop** button while the server runs; **click** it to stop.
- While stopped the icon is **play**; **click** it to start the server with the
  selected model.
- **Right-click** opens the menu: status, model picker (the `[sections]` of your
  `router.toml`), and **Open chat page** (starts the server first if needed).
- `strata.service` is enabled at login (systemd user unit); the model chosen in the
  menu is written to `~/.config/strata-topbar.env` and passed as `--default-model`.
- Idle unloading: `auto_unload` in `router.toml` frees VRAM after 15 minutes without
  a request; the next request reloads the model.

## Requirements

- GNOME Shell 45–50 on Linux (tested on GNOME Shell 50 / Fedora).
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

It copies the extension to `~/.local/share/gnome-shell/extensions/strata-indicator@local/`,
installs and **enables** `strata.service` for login, adds the extension UUID to
`org.gnome.shell enabled-extensions`, and creates a default
`~/.config/strata-topbar.env` (`STRATA_MODEL=qwen4-35b-a3b`).

On Wayland GNOME only scans user extensions at login: log out and back in once.
After that the play/stop icon sits in the top bar next to the system icons.

### No-logout fallback: dock icon

`install.sh` also adds a **RustingStrata** launcher to the dock immediately
(no login needed). Click it while the server runs to stop it; click it while
stopped to pick a model (zenity list from `router.toml`) and start the server.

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
rm -f ~/.config/systemd/user/strata.service ~/.config/strata-topbar.env
systemctl --user daemon-reload
gnome-extensions disable strata-indicator@local
rm -rf ~/.local/share/gnome-shell/extensions/strata-indicator@local
```
