import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const UNIT = 'strata.service';
const URL = 'http://127.0.0.1:8080/';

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

const StrataIndicator = GObject.registerClass(
class StrataIndicator extends PanelMenu.Button {
    _init() {
        super._init(0.5, 'RustingStrata', false);
        this._running = false;
        this._pollId = 0;

        this._icon = new St.Icon({
            icon_name: 'network-offline-symbolic',
            style_class: 'system-status-icon',
        });
        this._icon.opacity = 120;
        this.add_child(this._icon);

        this._statusItem = new PopupMenu.PopupMenuItem('RustingStrata: checking…', {reactive: false});
        this.menu.addMenuItem(this._statusItem);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._toggleItem = new PopupMenu.PopupMenuItem('Start server');
        this._toggleItem.connect('activate', () => this._toggle());
        this.menu.addMenuItem(this._toggleItem);

        this._openItem = new PopupMenu.PopupMenuItem('Open chat page');
        this._openItem.connect('activate', () => this._open());
        this.menu.addMenuItem(this._openItem);

        this.menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._refresh();
        });

        this._refresh();
        this._pollId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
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
            ? 'network-server-symbolic'
            : 'network-offline-symbolic';
        this._icon.opacity = running ? 255 : 120;
        this._statusItem.label.text = running
            ? 'RustingStrata: running'
            : 'RustingStrata: stopped';
        this._toggleItem.label.text = running ? 'Stop server' : 'Start server';
    }

    _toggle() {
        systemctl(this._running ? 'stop' : 'start', UNIT);
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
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
