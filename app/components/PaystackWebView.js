import React from 'react';
import { Modal, View, StyleSheet, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';

export default function PaystackWebView({ visible, onClose, authorizationUrl, onSuccess }) {
  const [loading, setLoading] = React.useState(true);

  const handleNavigationStateChange = (navState) => {
    // Check if navigation URL contains success indicators
    if (navState.url.includes('success') || navState.url.includes('complete')) {
      onSuccess();
      onClose();
    }
    
    // Close if user navigates away or cancels
    if (navState.url.includes('cancel')) {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Paystack Payment</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>
        
        {loading && (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#f59e0b" />
            <Text style={styles.loaderText}>Loading payment page...</Text>
          </View>
        )}
        
        <WebView
          source={{ uri: authorizationUrl }}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onNavigationStateChange={handleNavigationStateChange}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          style={styles.webview}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  closeButton: { backgroundColor: '#334155', width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  loader: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a', zIndex: 10 },
  loaderText: { color: '#94a3b8', marginTop: 12 },
  webview: { flex: 1 },
});