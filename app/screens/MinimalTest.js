import React from 'react';
import { View, Text } from 'react-native';

export default function MinimalTest() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
      <Text style={{ color: '#fff', fontSize: 20 }}>Minimal Test Screen</Text>
      <Text style={{ color: '#f59e0b', marginTop: 10 }}>If you see this, the app works!</Text>
    </View>
  );
}