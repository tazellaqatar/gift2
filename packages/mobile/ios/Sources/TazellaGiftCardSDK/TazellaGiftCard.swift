import Foundation
import UIKit
import WebKit

public struct RedeemResult: Codable {
    public let applied: Bool
    public let reservationId: String?
    public let code: String?
    public let appliedAmount: Double?
    public let currency: String?
    public let remainingToPay: Double?
    public let expiresAt: String?
    public let errorCode: String?
    public let errorMessage: String?

    public init(
        applied: Bool,
        reservationId: String? = nil,
        code: String? = nil,
        appliedAmount: Double? = nil,
        currency: String? = nil,
        remainingToPay: Double? = nil,
        expiresAt: String? = nil,
        errorCode: String? = nil,
        errorMessage: String? = nil
    ) {
        self.applied = applied
        self.reservationId = reservationId
        self.code = code
        self.appliedAmount = appliedAmount
        self.currency = currency
        self.remainingToPay = remainingToPay
        self.expiresAt = expiresAt
        self.errorCode = errorCode
        self.errorMessage = errorMessage
    }

    static func cancelled(currency: String? = nil) -> RedeemResult {
        RedeemResult(applied: false, currency: currency, errorCode: "CANCELLED", errorMessage: "Cancelled.")
    }
}

public enum TazellaGiftCardError: Error, LocalizedError {
    case missingPresenter
    case invalidURL
    case invalidAPIKey
    case invalidOrderID
    case invalidCartTotal
    case invalidBaseURL

    public var errorDescription: String? {
        switch self {
        case .missingPresenter:
            return "The presenting view controller is no longer in the window hierarchy."
        case .invalidURL:
            return "The redeem URL could not be built from the supplied arguments."
        case .invalidAPIKey:
            return "apiKey must be a Tazella publishable key (pk_live_… or pk_sandbox_…)."
        case .invalidOrderID:
            return "orderId is required."
        case .invalidCartTotal:
            return "cartTotal must be a non-negative, finite amount."
        case .invalidBaseURL:
            return "baseURL must be an https origin, e.g. https://giftcards-jade.vercel.app."
        }
    }
}

@MainActor
public enum TazellaGiftCard {
    public static func openRedeemModal(
        apiKey: String,
        orderId: String,
        cartTotal: Double,
        currency: String = "QAR",
        locale: String = "en",
        merchant: String? = nil,
        baseURL: String = "https://giftcards-jade.vercel.app",
        from presenter: UIViewController
    ) async throws -> RedeemResult {
        let key = apiKey.trimmingCharacters(in: .whitespacesAndNewlines)
        guard key.hasPrefix("pk_") else { throw TazellaGiftCardError.invalidAPIKey }
        let order = orderId.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !order.isEmpty else { throw TazellaGiftCardError.invalidOrderID }
        guard cartTotal.isFinite, cartTotal >= 0 else { throw TazellaGiftCardError.invalidCartTotal }

        let base = baseURL.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard base.lowercased().hasPrefix("https://") else {
            throw TazellaGiftCardError.invalidBaseURL
        }

        let normalizedCurrency = currency.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let normalizedLocale = locale.lowercased() == "ar" ? "ar" : "en"

        var components = URLComponents(string: "\(base)/redeem")
        var query: [URLQueryItem] = [
            URLQueryItem(name: "key", value: key),
            URLQueryItem(name: "order_id", value: order),
            URLQueryItem(name: "cart_total", value: String(format: "%.2f", cartTotal)),
            URLQueryItem(name: "currency", value: normalizedCurrency.isEmpty ? "QAR" : normalizedCurrency),
            URLQueryItem(name: "locale", value: normalizedLocale),
        ]
        if let merchant = merchant?.trimmingCharacters(in: .whitespacesAndNewlines), !merchant.isEmpty {
            query.append(URLQueryItem(name: "merchant", value: merchant))
        }
        components?.queryItems = query
        guard let url = components?.url else { throw TazellaGiftCardError.invalidURL }

        return await withCheckedContinuation { continuation in
            let controller = RedeemViewController(url: url, currency: normalizedCurrency) { result in
                continuation.resume(returning: result)
            }
            let nav = UINavigationController(rootViewController: controller)
            nav.isModalInPresentation = false
            nav.modalPresentationStyle = .pageSheet
            if let sheet = nav.sheetPresentationController {
                sheet.detents = [.large()]
                sheet.prefersGrabberVisible = true
                sheet.prefersScrollingExpandsWhenScrolledToEdge = false
            }
            // The swipe-to-dismiss callback fires on the *navigation* controller's
            // presentation controller, so it has to be the delegate.
            nav.presentationController?.delegate = controller
            presenter.present(nav, animated: true)
        }
    }
}

@MainActor
private final class RedeemViewController: UIViewController,
    WKScriptMessageHandler,
    WKNavigationDelegate,
    UIAdaptivePresentationControllerDelegate
{
    private let url: URL
    private let currency: String
    private let onResult: (RedeemResult) -> Void
    private var settled = false
    private var webView: WKWebView!

    init(url: URL, currency: String, onResult: @escaping (RedeemResult) -> Void) {
        self.url = url
        self.currency = currency
        self.onResult = onResult
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

    deinit {
        // WKUserContentController keeps its handlers strongly.
        webView?.configuration.userContentController
            .removeScriptMessageHandler(forName: "tazella")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        title = "Gift card"
        navigationItem.leftBarButtonItem = UIBarButtonItem(
            barButtonSystemItem: .cancel,
            target: self,
            action: #selector(cancelTapped)
        )

        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "tazella")
        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        webView.load(URLRequest(url: url))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        // Belt and braces: presentationController can be nil during viewDidLoad.
        navigationController?.presentationController?.delegate = self
    }

    @objc private func cancelTapped() {
        finish(.cancelled(currency: currency))
    }

    // MARK: - UIAdaptivePresentationControllerDelegate

    /// Fires when the user drags the sheet down. Without this the caller's
    /// `await` never returns.
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        // Already dismissed by the gesture: deliver without asking UIKit again.
        settle(.cancelled(currency: currency))
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation?, withError error: Error) {
        finish(.init(
            applied: false,
            currency: currency,
            errorCode: "PLATFORM_UNAVAILABLE",
            errorMessage: "The gift card page could not be loaded."
        ))
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation?, withError error: Error) {
        finish(.init(
            applied: false,
            currency: currency,
            errorCode: "PLATFORM_UNAVAILABLE",
            errorMessage: "The gift card page could not be loaded."
        ))
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "tazella" else { return }
        let body = message.body
        let dict: [String: Any]
        if let d = body as? [String: Any] {
            dict = d
        } else if let s = body as? String, let data = s.data(using: .utf8),
                  let d = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            dict = d
        } else {
            return
        }

        let event = dict["event"] as? String
        let data = dict["data"] as? [String: Any] ?? [:]

        switch event {
        case "GIFT_CARD_APPLIED":
            finish(.init(
                applied: true,
                reservationId: data["reservationId"] as? String,
                code: data["code"] as? String,
                appliedAmount: data["appliedAmount"] as? Double,
                currency: data["currency"] as? String ?? currency,
                remainingToPay: data["remainingToPay"] as? Double,
                expiresAt: data["expiresAt"] as? String
            ))
        case "GIFT_CARD_FAILED":
            finish(.init(
                applied: false,
                currency: currency,
                errorCode: data["code"] as? String ?? "FAILED",
                errorMessage: data["message"] as? String
            ))
        case "GIFT_CARD_CANCELLED":
            finish(.cancelled(currency: currency))
        default:
            break
        }
    }

    /// Exactly one settlement per session, whatever the dismissal path.
    private func finish(_ result: RedeemResult) {
        guard !settled else { return }
        settled = true
        teardownWebView()

        let deliver = { [onResult] in onResult(result) }
        if presentingViewController != nil || navigationController?.presentingViewController != nil {
            dismiss(animated: true, completion: deliver)
        } else {
            deliver()
        }
    }

    /// Settlement for a view controller that UIKit already dismissed.
    private func settle(_ result: RedeemResult) {
        guard !settled else { return }
        settled = true
        teardownWebView()
        onResult(result)
    }

    private func teardownWebView() {
        webView?.configuration.userContentController
            .removeScriptMessageHandler(forName: "tazella")
        webView?.stopLoading()
    }
}
