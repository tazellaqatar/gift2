# tazella_giftcard_sdk

Flutter wrapper for the Tazella hosted redeem modal.

## Install

```yaml
dependencies:
  tazella_giftcard_sdk:
    path: ../path/to/packages/mobile/flutter
```

Publish to pub.dev as `tazella_giftcard_sdk` when ready.

## Usage

```dart
import 'package:tazella_giftcard_sdk/tazella_giftcard_sdk.dart';

final result = await TazellaGiftCard.openRedeemModal(
  context: context,
  apiKey: 'pk_live_xxxxxxxxx',
  orderId: 'ORD-501',
  cartTotal: 150.00,
  currency: 'QAR',
  locale: 'en',
);

if (result.applied) {
  // Reserve created. Confirm on your backend with the secret key:
  // POST /v1/cards/confirm { reservation_id, order_id }
  applyDiscount(result.appliedAmount);
}
```

## Result

```dart
class RedeemResult {
  final bool applied;
  final String? reservationId;
  final String? code;
  final double? appliedAmount;
  final String? currency;
  final double? remainingToPay;
  final String? expiresAt;
  final String? errorCode;
  final String? errorMessage;
}
```

## Security

The publishable key (`pk_…`) can only check and reserve. Never ship a secret key in a mobile app. Confirm the reservation from your backend with `sk_…`.
