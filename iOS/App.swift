import SwiftUI
import UserNotifications

final class NoticeDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    return true
  }
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification
  ) async -> UNNotificationPresentationOptions { [.banner, .list, .sound] }
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
  ) async {
    let index = response.notification.request.identifier == "rule" ? 2 : 0
    await MainActor.run {
      UserDefaults.standard.set(index, forKey: "pendingReviewTab")
      NotificationCenter.default.post(name: Notification.Name("reviewRoute"), object: index)
    }
  }
}

@main struct GuanCang: App {
  @UIApplicationDelegateAdaptor(NoticeDelegate.self) var delegate
  var body: some Scene { WindowGroup { Opening() } }
}

#if DEBUG
  struct GuanCangPreviews: PreviewProvider {
    static var previews: some View {
      ForEach(0..<3, id: \.self) { tab in
        Home(tab: tab)
      }
    }
  }
#endif
