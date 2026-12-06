import React from 'react';

import { AuthGateLayout } from '@/src/components/AuthGateLayout';

/** Sending a card needs the signed-in holder's wallet. */
export default function TransferLayout() {
  return <AuthGateLayout />;
}
