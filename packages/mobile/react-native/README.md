# @tazella/giftcard-sdk

React Native wrapper for the Tazella hosted redeem modal.

## Install

```bash
npm install @tazella/giftcard-sdk react-native-webview
```

## Setup

Render the host once near the root of your app:

```tsx
import { TazellaRedeemHost } from '@tazella/giftcard-sdk';

export function App() {
  return (
    <>
      <YourApp />
      <TazellaRedeemHost />
    </>
  );
}
```

## Usage

```tsx
import { openRedeemModal } from '@tazella/giftcard-sdk';

const result = await openRedeemModal({
  apiKey: 'pk_live_xxxxxxxxx',
  orderId: 'ORD-501',
  cartTotal: 150.0,
  currency: 'QAR',
  locale: 'en',
});

if (result.applied) {
  // Confirm on your backend with the secret key.
  // POST /v1/cards/confirm { reservation_id: result.reservationId, order_id }
}
```

## Result

| Field | Type | Description |
|---|---|---|
| `applied` | boolean | Whether a reservation was created |
| `reservationId` | string? | Reservation reference, send to `/v1/cards/confirm` |
| `appliedAmount` | number? | Decimal amount held |
| `currency` | string? | QAR |
| `remainingToPay` | number? | Cart total minus applied amount |
| `expiresAt` | string? | Hold expiry |

## Security

The publishable key can only check and reserve. Never ship `sk_` keys in an app. Confirm from your backend.
