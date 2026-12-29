import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const UNIT = 'strata.service';
const URL = 'http://127.0.0.1:8080/';
const HOME = GLib.get_home_dir();
const ROUTER = `${HOME}/.local/share/rusting_strata/models/router.toml`;
const ENV_FILE = `${HOME}/.config/strata-topbar.env`;
const DEFAULT_MODEL = 'qwen4-35b-a3b';

function systemctl(...args) {
    try {
        return Gio.Subprocess.new(
            ['systemctl', '--user', ...args],
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
    } catch (e) {
        console.error(`strata-indicator: systemctl failed: ${e}`);
        return null;
    }
}

function readModels() {
    try {
        const [ok, bytes] = GLib.file_get_contents(ROUTER);
        if (!ok)
            return [];
        const models = [];
        for (const line of new TextDecoder().decode(bytes).split('\n')) {
            const m = line.match(/^\s*\[([A-Za-z0-9._-]+)\]\s*$/);
            if (m)
                models.push(m[1]);
        }
        return models;
    } catch (_e) {
        return [];
    }
}

function readSelected() {
    try {
        const [ok, bytes] = GLib.file_get_contents(ENV_FILE);
        if (!ok)
            return null;
        const m = new TextDecoder().decode(bytes).match(/^\s*STRATA_MODEL\s*=\s*(\S+)\s*$/m);
        return m ? m[1] : null;
    } catch (_e) {
        return null;
    }
}

function writeSelected(model) {
    try {
        GLib.file_set_contents(ENV_FILE, `STRATA_MODEL=${model}\n`);
    } catch (e) {
        console.error(`strata-indicator: could not write ${ENV_FILE}: ${e}`);
    }
}

const StrataIndicator = GObject.registerClass(
class StrataIndicator extends PanelMenu.Button {
    _init() {
        super._init(0.5, 'RustingStrata', false);
        this._running = false;
        this._pollId = 0;

        this._models = readModels();
        this._selected = readSelected();
        if (!this._models.includes(this._selected))
            this._selected = this._models[0] ?? DEFAULT_MODEL;

        this._icon = new St.Icon({
            icon_name: 'media-playback-start-symbolic',
            style_class: 'system-status-icon',
        });
        this.add_child(this._icon);

        this._statusItem = new PopupMenu.PopupMenuItem('RustingStrata: checking…', {reactive: false});
        this.menu.addMenuItem(this._statusItem);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._modelItems = new Map();
        if (this._models.length) {
            this.menu.addMenuItem(new PopupMenu.PopupMenuItem('Model', {reactive: false}));
            for (const id of this._models) {
                const item = new PopupMenu.PopupMenuItem(id);
                item.connect('activate', () => this._selectModel(id));
                this.menu.addMenuItem(item);
                this._modelItems.set(id, item);
            }
            this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        }

        this._openItem = new PopupMenu.PopupMenuItem('Open chat page');
        this._openItem.connect('activate', () => this._open());
        this.menu.addMenuItem(this._openItem);

        this._updateOrnaments();
        this._setRunning(false);
        this._refresh();
        this._pollId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    vfunc_event(event) {
        if (event.type() === Clutter.EventType.BUTTON_PRESS) {
            const button = event.get_button();
            if (button === 1) {
                this._toggle();
                return Clutter.EVENT_STOP;
            }
            if (button === 3) {
                this.menu.toggle();
                return Clutter.EVENT_STOP;
            }
        }
        return super.vfunc_event(event);
    }

    _refresh() {
        const proc = systemctl('is-active', UNIT);
        if (!proc) {
            this._setRunning(false);
            return;
        }
        proc.communicate_utf8_async(null, null, (p, res) => {
            try {
                const [, stdout] = p.communicate_utf8_finish(res);
                this._setRunning(stdout.trim() === 'active');
            } catch (_e) {
                this._setRunning(false);
            }
        });
    }

    _setRunning(running) {
        this._running = running;
        this._icon.icon_name = running
            ? 'media-playback-stop-symbolic'
            : 'media-playback-start-symbolic';
        this._statusItem.label.text = running
            ? `RustingStrata: running (${this._selected})`
            : 'RustingStrata: stopped';
    }

    _updateOrnaments() {
        const Ornament = PopupMenu.Ornament;
        if (!Ornament)
            return;
        for (const [id, item] of this._modelItems) {
            if (item.setOrnament)
                item.setOrnament(id === this._selected ? Ornament.DOT : Ornament.NONE);
        }
    }

    _toggle() {
        if (this._running) {
            systemctl('stop', UNIT);
        } else {
            writeSelected(this._selected);
            systemctl('start', UNIT);
        }
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _selectModel(id) {
        this._selected = id;
        writeSelected(id);
        this._updateOrnaments();
        this._setRunning(this._running);
        if (this._running) {
            systemctl('restart', UNIT);
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, 800, () => {
                this._refresh();
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    _openUri() {
        try {
            Gio.AppInfo.launch_default_for_uri(URL, null);
        } catch (e) {
            console.error(`strata-indicator: open failed: ${e}`);
        }
    }

    _open() {
        if (this._running) {
            this._openUri();
            return;
        }
        writeSelected(this._selected);
        systemctl('start', UNIT);
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 900, () => {
            this._openUri();
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    destroy() {
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = 0;
        }
        super.destroy();
    }
});

export default class StrataTopbarExtension extends Extension {
    enable() {
        this._indicator = new StrataIndicator();
        Main.panel.addToStatusArea('strata-indicator', this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
