import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import Users from './Users';
import Settings from './Settings';
import Reports from './Reports';
import Billing from './Billing';

const { width } = Dimensions.get('window');

export default function AdminHub({ token, user }) {
  const [activeTab, setActiveTab] = useState('users');

  const tabs = [
    { id: 'users', label: '👥 Users', icon: '👥' },
    { id: 'settings', label: '⚙️ Settings', icon: '⚙️' },
    { id: 'reports', label: '📊 Reports', icon: '📊' },
    { id: 'billing', label: '💳 Billing', icon: '💳' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      <View style={styles.header}>
        <Text style={styles.title}>🏛️ Admin Hub</Text>
        <Text style={styles.subtitle}>Manage users, settings, reports & billing</Text>
      </View>
      
      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        <View style={styles.tabsContainer}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, activeTab === tab.id && styles.tabActive]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
      
      {/* Content */}
      <View style={styles.content}>
        {activeTab === 'users' && <Users token={token} user={user} />}
        {activeTab === 'settings' && <Settings token={token} user={user} />}
        {activeTab === 'reports' && <Reports token={token} user={user} />}
        {activeTab === 'billing' && <Billing token={token} user={user} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  
  header: { paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 50 : 40, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  
  tabsScroll: { borderBottomWidth: 0.5, borderBottomColor: '#334155' },
  tabsContainer: { flexDirection: 'row', paddingHorizontal: 16, gap: 8 },
  tab: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#f59e0b' },
  tabText: { color: '#94a3b8', fontSize: 14, fontWeight: '500' },
  tabTextActive: { color: '#f59e0b', fontWeight: '600' },
  
  content: { flex: 1 },
});