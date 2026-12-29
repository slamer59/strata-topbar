#!/usr/bin/python3
"""RustingStrata top-bar tray indicator (AppIndicator / StatusNotifierItem)."""

import os
import re
import subprocess

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("AyatanaAppIndicator3", "0.1")
from gi.repository import AyatanaAppIndicator3, GLib, Gtk

HOME = os.path.expanduser("~")
UNIT = "strata.service"
ROUTER = os.path.join(HOME, ".local/share/rusting_strata/models/router.toml")
ENV_FILE = os.path.join(HOME, ".config/strata-topbar.env")
URL = "http://127.0.0.1:8080/"
ICON_RUNNING = "strata-play"
ICON_STOPPED = "strata-stop"


def systemctl(*args):
    return subprocess.run(
        ["systemctl", "--user", *args],
        capture_output=True,
        text=True,
        check=False,
    )


def read_models():
    try:
        with open(ROUTER, encoding="utf-8") as f:
            return re.findall(r"^\s*\[([A-Za-z0-9._-]+)\]\s*$", f.read(), re.M)
    except OSError:
        return []


def read_selected(models):
    try:
        with open(ENV_FILE, encoding="utf-8") as f:
            m = re.search(r"^\s*STRATA_MODEL\s*=\s*(\S+)\s*$", f.read(), re.M)
            if m and m.group(1) in models:
                return m.group(1)
    except OSError:
        pass
    return models[0] if models else "qwen4-35b-a3b"


def write_selected(model):
    os.makedirs(os.path.dirname(ENV_FILE), exist_ok=True)
    with open(ENV_FILE, "w", encoding="utf-8") as f:
        f.write(f"STRATA_MODEL={model}\n")


models = read_models() or ["qwen4-35b-a3b"]
state = {"running": False, "selected": read_selected(models)}

indicator = AyatanaAppIndicator3.Indicator.new(
    "strata-topbar",
    ICON_STOPPED,
    AyatanaAppIndicator3.IndicatorCategory.APPLICATION_STATUS,
)
indicator.set_status(AyatanaAppIndicator3.IndicatorStatus.ACTIVE)

menu = Gtk.Menu()

status_item = Gtk.MenuItem(label="RustingStrata: checking…")
status_item.set_sensitive(False)
menu.append(status_item)

menu.append(Gtk.SeparatorMenuItem())

toggle_item = Gtk.MenuItem(label="Start server")
menu.append(toggle_item)

menu.append(Gtk.SeparatorMenuItem())

group = None
model_items = []
for model_id in models:
    if group is None:
        item = Gtk.RadioMenuItem(label=model_id)
        group = item
    else:
        item = Gtk.RadioMenuItem.new_with_label_from_widget(group, model_id)
    item.set_active(model_id == state["selected"])
    menu.append(item)
    model_items.append((model_id, item))

menu.append(Gtk.SeparatorMenuItem())

open_item = Gtk.MenuItem(label="Open chat page")
menu.append(open_item)

menu.show_all()
indicator.set_menu(menu)


def apply_state(running):
    state["running"] = running
    indicator.set_icon_full(
        ICON_RUNNING if running else ICON_STOPPED,
        "RustingStrata running" if running else "RustingStrata stopped",
    )
    indicator.set_title(
        f"RustingStrata running ({state['selected']}) — click to stop"
        if running
        else "RustingStrata stopped — click to start"
    )
    status_item.set_label(
        f"RustingStrata: running ({state['selected']})"
        if running
        else "RustingStrata: stopped"
    )
    toggle_item.set_label("Stop server" if running else "Start server")


def refresh():
    apply_state(systemctl("is-active", "--quiet", UNIT).returncode == 0)
    return True


def later(callback, delay):
    def run():
        callback()
        return False

    GLib.timeout_add(delay, run)


def on_toggle(_item):
    if state["running"]:
        systemctl("stop", UNIT)
    else:
        write_selected(state["selected"])
        systemctl("start", UNIT)
    later(refresh, 600)


def on_select(item, model_id):
    if not item.get_active():
        return
    state["selected"] = model_id
    write_selected(model_id)
    apply_state(state["running"])
    if state["running"]:
        systemctl("restart", UNIT)
        later(refresh, 800)


def on_open(_item):
    if not state["running"]:
        write_selected(state["selected"])
        systemctl("start", UNIT)
        later(lambda: subprocess.Popen(["xdg-open", URL]), 900)
    else:
        subprocess.Popen(["xdg-open", URL])
    later(refresh, 900)


toggle_item.connect("activate", on_toggle)
open_item.connect("activate", on_open)
for model_id, item in model_items:
    item.connect("toggled", on_select, model_id)

refresh()
GLib.timeout_add_seconds(2, refresh)

Gtk.main()
