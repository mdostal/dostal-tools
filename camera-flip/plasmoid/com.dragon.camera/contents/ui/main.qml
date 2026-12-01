// Camera Flip: a panel toggle for /pantheon/bin/camera-flip.
// Label, icon and tooltip all come from `camera-flip status --json`, so wording changes need no QML edit
// (plasmashell caches QML until it restarts).
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.components as PlasmaComponents
import org.kde.plasma.plasma5support as P5Support
import org.kde.kirigami as Kirigami

PlasmoidItem {
    id: root
    readonly property string ctl: "/pantheon/bin/camera-flip"
    property string camState: "unknown"
    property string label: "Cam ?"
    property string iconName: "camera-off"
    property string tip: ""
    property string warning: ""
    property bool busy: false

    function refresh() { exec.connectSource(ctl + " status --json") }
    function toggle() {
        if (busy) return
        busy = true
        exec.connectSource(ctl + " toggle")
    }

    Plasmoid.icon: iconName
    toolTipMainText: "Flipped camera: " + label
    toolTipSubText: warning !== "" ? warning : tip
    Plasmoid.status: PlasmaCore.Types.ActiveStatus
    // Shown inline in the panel. With only a compact view Plasma draws the empty root item instead.
    preferredRepresentation: fullRepresentation

    P5Support.DataSource {
        id: exec
        engine: "executable"
        connectedSources: []
        onNewData: (source, data) => {
            disconnectSource(source)
            if (source.endsWith(" status --json")) {
                try {
                    const s = JSON.parse(data["stdout"])
                    root.camState = s.state
                    root.label = s.label
                    root.iconName = s.icon
                    root.tip = s.tip
                    root.warning = s.warning ? s.warning : ""
                } catch (e) { root.camState = "unknown"; root.label = "Cam ?" }
            } else {
                root.busy = false
                root.refresh()
            }
        }
    }

    Timer { interval: 2000; running: true; repeat: true; triggeredOnStart: true; onTriggered: root.refresh() }

    fullRepresentation: MouseArea {
        Layout.minimumWidth: row.implicitWidth
        Layout.preferredWidth: row.implicitWidth
        hoverEnabled: true
        onClicked: root.toggle()
        RowLayout {
            id: row
            anchors.fill: parent
            spacing: Kirigami.Units.smallSpacing
            Kirigami.Icon {
                source: root.iconName
                Layout.fillHeight: true
                Layout.preferredWidth: height
                Layout.maximumHeight: Kirigami.Units.iconSizes.medium
                Layout.alignment: Qt.AlignVCenter
            }
            PlasmaComponents.Label {
                text: root.label
                font.bold: root.label === "Cam live"
                color: root.warning !== "" ? Kirigami.Theme.negativeTextColor : Kirigami.Theme.textColor
                Layout.rightMargin: Kirigami.Units.smallSpacing
            }
        }
    }
}
