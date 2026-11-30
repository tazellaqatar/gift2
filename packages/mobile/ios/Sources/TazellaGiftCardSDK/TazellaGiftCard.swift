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
}

public enum TazellaGiftCardError: Error {
    case missingPresenter
    case invalidURL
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
        var components = URLComponents(string: "\(baseURL)/redeem")
        var query: [URLQueryItem] = [
            URLQueryItem(name: "key", value: apiKey),
            URLQueryItem(name: "order_id", value: orderId),
            URLQueryItem(name: "cart_total", value: String(format: "%.2f", cartTotal)),
            URLQueryItem(name: "currency", value: currency),
            URLQueryItem(name: "locale", value: locale),
        ]
        if let merchant, !merchant.isEmpty {
            query.append(URLQueryItem(name: "merchant", value: merchant))
        }
        components?.queryItems = query
        guard let url = components?.url else { throw TazellaGiftCardError.invalidURL }

        return await withCheckedContinuation { continuation in
            let controller = RedeemViewController(url: url) { result in
                continuation.resume(returning: result)
            }
            let nav = UINavigationController(rootViewController: controller)
            nav.modalPresentationStyle = .pageSheet
            if let sheet = nav.sheetPresentationController {
                sheet.detents = [.large()]
                sheet.prefersGrabberVisible = true
            }
            presenter.present(nav, animated: true)
        }
    }
}

@MainActor
private final class RedeemViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private let url: URL
    private let onResult: (RedeemResult) -> Void
    private var settled = false
    private var webView: WKWebView!

    init(url: URL, onResult: @escaping (RedeemResult) -> Void) {
        self.url = url
        self.onResult = onResult
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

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

    @objc private func cancelTapped() {
        finish(.init(applied: false, reservationId: nil, code: nil, appliedAmount: nil, currency: nil, remainingToPay: nil, expiresAt: nil, errorCode: "CANCELLED", errorMessage: "Cancelled."))
    }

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
                currency: data["currency"] as? String,
                remainingToPay: data["remainingToPay"] as? Double,
                expiresAt: data["expiresAt"] as? String,
                errorCode: nil,
                errorMessage: nil
            ))
        case "GIFT_CARD_FAILED":
            finish(.init(applied: false, reservationId: nil, code: nil, appliedAmount: nil, currency: nil, remainingToPay: nil, expiresAt: nil, errorCode: data["code"] as? String ?? "FAILED", errorMessage: data["message"] as? String))
        case "GIFT_CARD_CANCELLED":
            finish(.init(applied: false, reservationId: nil, code: nil, appliedAmount: nil, currency: nil, remainingToPay: nil, expiresAt: nil, errorCode: "CANCELLED", errorMessage: "Cancelled."))
        default:
            break
        }
    }

    private func finish(_ result: RedeemResult) {
        guard !settled else { return }
        settled = true
        dismiss(animated: true) { [onResult] in onResult(result) }
    }
}
