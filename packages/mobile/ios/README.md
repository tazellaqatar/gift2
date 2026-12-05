# TazellaGiftCardSDK

Swift wrapper for the Tazella hosted redeem modal.

## Install

### Swift Package Manager

Add the package to your `Package.swift` or Xcode package dependencies:

```swift
.package(url: "https://github.com/tazellaqatar/gift2.git", from: "0.1.0")
```

### CocoaPods

```ruby
pod 'TazellaGiftCardSDK', :path => '../packages/mobile/ios'
```

## Usage

```swift
import TazellaGiftCardSDK

let result = try await TazellaGiftCard.openRedeemModal(
    apiKey: "pk_live_xxxxxxxxx",
    orderId: "ORD-501",
    cartTotal: 150.00,
    currency: "QAR",
    locale: "en",
    merchant: "Demo Cafe",
    from: self
)

if result.applied {
    // Confirm on your backend with sk_...
    // POST /v1/cards/confirm { reservation_id, order_id }
}
```

## Security

The publishable key can only check and reserve. Never put an `sk_` key in an iOS app. Confirm from your backend.
