import 'package:flutter/material.dart';
import 'package:tazella_giftcard_sdk/tazella_giftcard_sdk.dart';

void main() => runApp(const MaterialApp(home: CheckoutDemo()));

class CheckoutDemo extends StatefulWidget {
  const CheckoutDemo({super.key});

  @override
  State<CheckoutDemo> createState() => _CheckoutDemoState();
}

class _CheckoutDemoState extends State<CheckoutDemo> {
  RedeemResult? result;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (result?.applied == true)
              Text('Applied ${result!.appliedAmount} ${result!.currency}'),
            ElevatedButton(
              onPressed: () async {
                final r = await TazellaGiftCard.openRedeemModal(
                  context: context,
                  apiKey: 'pk_sandbox_xxxxxxxxx',
                  orderId: 'ORD-501',
                  cartTotal: 150.00,
                  currency: 'QAR',
                  locale: 'en',
                  merchant: 'Demo Cafe',
                );
                setState(() => result = r);
              },
              child: const Text('Pay with gift card'),
            ),
          ],
        ),
      ),
    );
  }
}
