import UIKit
import Capacitor
import FirebaseCore
import FirebaseMessaging
#if canImport(DeclaredAgeRange)
import DeclaredAgeRange
#endif

@objc(DeclaredAgeRangePlugin)
public class DeclaredAgeRangePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DeclaredAgeRangePlugin"
    public let jsName = "AgeSignals"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "checkAgeRange", returnType: CAPPluginReturnPromise)
    ]

    @objc func checkAgeRange(_ call: CAPPluginCall) {
        #if canImport(DeclaredAgeRange)
        if #available(iOS 26.2, *) {
            Task { @MainActor in
                do {
                    if #available(iOS 26.4, *) {
                        let features = try await AgeRangeService.shared.requiredRegulatoryFeatures
                        if !features.contains(.declaredAgeRangeRequired) {
                            call.resolve(["supported": true, "required": false, "under13": false])
                            return
                        }
                    } else {
                        let eligible = try await AgeRangeService.shared.isEligibleForAgeFeatures
                        if !eligible {
                            call.resolve(["supported": true, "required": false, "under13": false])
                            return
                        }
                    }

                    guard let rootVC = self.bridge?.viewController,
                          rootVC.viewIfLoaded?.window != nil else {
                        call.resolve(["supported": false, "under13": false])
                        return
                    }

                    var topVC = rootVC
                    while let presented = topVC.presentedViewController, !presented.isBeingDismissed {
                        topVC = presented
                    }

                    let response = try await AgeRangeService.shared.requestAgeRange(ageGates: 13, 16, 18, in: topVC)
                    switch response {
                    case .sharing(let range):
                        let under13 = (range.upperBound != nil && range.upperBound! < 13)
                        var payload: [String: Any] = [
                            "supported": true,
                            "required": true,
                            "under13": under13
                        ]
                        if let lower = range.lowerBound {
                            payload["lowerBound"] = lower
                        }
                        if let upper = range.upperBound {
                            payload["upperBound"] = upper
                        }
                        call.resolve(payload)
                    case .declinedSharing:
                        call.resolve([
                            "supported": true,
                            "required": true,
                            "under13": false,
                            "declined": true
                        ])
                    @unknown default:
                        call.resolve(["supported": false, "under13": false])
                    }
                } catch {
                    call.resolve(["supported": false, "under13": false])
                }
            }
            return
        }
        #endif
        call.resolve(["supported": false, "under13": false])
    }
}

@objc(AppBridgeViewController)
open class AppBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(DeclaredAgeRangePlugin())
    }
}

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Configure Firebase before anything else (required by FirebaseMessaging).
        FirebaseApp.configure()
        return true
    }

    // MARK: UISceneSession Lifecycle

    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
    }

    func application(_ application: UIApplication, didDiscardSceneSessions sceneSessions: Set<UISceneSession>) {}

    func applicationWillResignActive(_ application: UIApplication) {}

    func applicationDidEnterBackground(_ application: UIApplication) {}

    func applicationWillEnterForeground(_ application: UIApplication) {}

    func applicationDidBecomeActive(_ application: UIApplication) {}

    func applicationWillTerminate(_ application: UIApplication) {}

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

    // ── Remote Notifications ─────────────────────────────────────────────
    // Required by @capacitor-firebase/messaging so it can forward the APNs token to Firebase.

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Messaging.messaging().apnsToken = deviceToken
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

}
