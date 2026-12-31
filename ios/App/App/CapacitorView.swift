import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(FreeSpacePlugin())
    }
}

/// How much room is left where the app keeps its maps. The web view itself only knows an upper limit.
@objc(FreeSpacePlugin)
public class FreeSpacePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FreeSpacePlugin"
    public let jsName = "FreeSpace"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)]

    @objc func get(_ call: CAPPluginCall) {
        let home = URL(fileURLWithPath: NSHomeDirectory())
        guard let room = try? home.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage else {
            call.reject("unknown")
            return
        }
        call.resolve(["bytes": Double(room)])
    }
}
