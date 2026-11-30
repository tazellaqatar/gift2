# com.tazella:giftcard-sdk

Android Kotlin wrapper for the Tazella hosted redeem modal.

## Install

Add the module to your project (or publish to Maven Central):

```kotlin
// settings.gradle.kts
include(":tazella-giftcard-sdk")
project(":tazella-giftcard-sdk").projectDir = file("../packages/mobile/android")
```

```kotlin
// app/build.gradle.kts
dependencies {
    implementation(project(":tazella-giftcard-sdk"))
}
```

## Usage

```kotlin
import com.tazella.giftcard.TazellaGiftCard

TazellaGiftCard.openRedeemModal(
    activity = this,
    apiKey = "pk_live_xxxxxxxxx",
    orderId = "ORD-501",
    cartTotal = 150.00,
    currency = "QAR",
    locale = "en",
    merchant = "Demo Cafe",
) { result ->
    if (result.applied) {
        // Confirm on your backend with sk_...
        // POST /v1/cards/confirm { reservation_id, order_id }
    }
}
```

## Security

The publishable key can only check and reserve. Never put an `sk_` key in an Android app. Confirm from your backend.
