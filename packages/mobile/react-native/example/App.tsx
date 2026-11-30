import React, { useState } from 'react';
import { Button, SafeAreaView, Text, View } from 'react-native';
import { openRedeemModal, TazellaRedeemHost } from '@tazella/giftcard-sdk';

export default function App() {
  const [message, setMessage] = useState('No gift card applied.');

  async function onRedeem() {
    const result = await openRedeemModal({
      apiKey: 'pk_sandbox_xxxxxxxxx',
      orderId: 'ORD-501',
      cartTotal: 150.0,
      currency: 'QAR',
      locale: 'en',
      merchant: 'Demo Cafe',
    });

    if (result.applied) {
      setMessage(`Applied ${result.appliedAmount} ${result.currency}`);
    } else {
      setMessage(result.errorMessage ?? 'Cancelled');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ padding: 24, gap: 16 }}>
        <Text>{message}</Text>
        <Button title="Pay with gift card" onPress={onRedeem} />
      </View>
      <TazellaRedeemHost />
    </SafeAreaView>
  );
}
