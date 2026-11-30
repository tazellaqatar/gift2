# Tazella Mobile SDKs

Ultra-lightweight wrappers around the hosted Tazella redeem modal. Each SDK opens a native bottom sheet, loads `https://giftcards-jade.vercel.app/redeem`, and returns a reservation result.

## Packages

| Platform | Package | Path |
|---|---|---|
| Flutter | `tazella_giftcard_sdk` | `packages/mobile/flutter` |
| React Native | `@tazella/giftcard-sdk` | `packages/mobile/react-native` |
| iOS | `TazellaGiftCardSDK` | `packages/mobile/ios` |
| Android | `com.tazella:giftcard-sdk` | `packages/mobile/android` |

## Shared contract

All SDKs expose the same method shape:

```text
openRedeemModal({
  apiKey,      // pk_live_... or pk_sandbox_... (publishable only)
  orderId,     // your order reference
  cartTotal,   // decimal, e.g. 150.00
  currency,    // default QAR
  locale,      // "en" | "ar"
  merchant?    // optional display name
}) -> RedeemResult
```

`RedeemResult`:

```json
{
  "applied": true,
  "reservationId": "RSV-987654",
  "code": "GIFT-8821",
  "appliedAmount": 100.00,
  "currency": "QAR",
  "remainingToPay": 50.00,
  "expiresAt": "2026-11-30T15:00:00Z"
}
```

## Bridge protocol

The hosted modal posts JSON messages to the native wrapper:

| Event | Meaning |
|---|---|
| `GIFT_CARD_APPLIED` | A hold was created; confirm it on your backend |
| `GIFT_CARD_FAILED` | The code was invalid or the reserve call failed |
| `GIFT_CARD_CANCELLED` | The user closed the modal |

Transport by platform:

- **React Native**: `window.ReactNativeWebView.postMessage(json)`
- **Android / Flutter bridge**: `window.TazellaBridge.postMessage(json)`
- **iOS**: `window.webkit.messageHandlers.tazella.postMessage(object)`

## Security

- The **publishable key** (`pk_…`) can only check and reserve. It is safe in a mobile app.
- The **secret key** (`sk_…`) confirms deductions. It must live on your backend only.
- After a successful reserve, call `POST /v1/cards/confirm` from your backend when the order is paid.
- If the order fails or the card is removed, call `POST /v1/cards/release` or let the 10-minute hold expire.

## Merchant backend confirm

```bash
curl -X POST https://giftcards-jade.vercel.app/v1/cards/confirm \
  -H "Authorization: Bearer sk_live_xxxxxxxxx" \
  -H "Idempotency-Key: confirm-ORD-501" \
  -H "Content-Type: application/json" \
  -d '{"reservation_id":"RSV-987654","order_id":"ORD-501"}'
```
