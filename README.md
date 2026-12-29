# strata-topbar

A tiny GNOME Shell top-bar indicator to start, stop and open a local
[RustingStrata](https://github.com/RustingStudio/RustingStrata) server on demand.

- Top-bar icon: dim `network-offline` when stopped, bright `network-server` when running.
- Menu: server status, **Start server / Stop server**, **Open chat page** (starts the
  service first if needed).
- Uses a systemd user unit (`strata.service`) that is **not** enabled at boot; the
  server only runs while switched on.
- Server port: `http://127.0.0.1:8080/`.
- Idle unloading is configured on the RustingStrata side (`auto_unload` in
  `router.toml`): the model leaves VRAM after 15 minutes without a request and is
  cold-loaded on the next one.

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

It copies the extension to
`~/.local/share/gnome-shell/extensions/strata-indicator@local/`, installs
`strata.service` into `~/.config/systemd/user/` and tries to enable the extension.
On Wayland GNOME may need a log out / log in before a new extension loads; after
that the icon sits in the top bar next to the system icons.

## Manual control (same unit)

```bash
systemctl --user start strata.service
systemctl --user stop strata.service
systemctl --user status strata.service
journalctl --user -u strata.service -f
```

## Uninstall

```bash
gnome-extensions disable strata-indicator@local
rm -rf ~/.local/share/gnome-shell/extensions/strata-indicator@local
rm ~/.config/systemd/user/strata.service
systemctl --user daemon-reload
```
