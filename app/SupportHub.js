import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Help from './Help';
import Legal from './Legal';

export default function SupportHub({ token, user }) {
  const [activeTab, setActiveTab] = useState('help');

  return (
    <View style={styles.container}>
      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'help' && styles.activeTab]}
          onPress={() => setActiveTab('help')}
        >
          <Text style={[styles.tabText, activeTab === 'help' && styles.activeTabText]}>❓ Help</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'legal' && styles.activeTab]}
          onPress={() => setActiveTab('legal')}
        >
          <Text style={[styles.tabText, activeTab === 'legal' && styles.activeTabText]}>⚖️ Legal</Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      {activeTab === 'help' && <Help token={token} />}
      {activeTab === 'legal' && <Legal />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  tabBar: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, marginHorizontal: 16, marginTop: 16, marginBottom: 8, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  activeTab: { backgroundColor: '#f59e0b' },
  tabText: { fontSize: 14, color: '#94a3b8', fontWeight: '500' },
  activeTabText: { color: '#fff' },
});