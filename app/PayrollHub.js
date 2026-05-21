import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import WorkerCategories from './WorkerCategories';
import Workers from './Workers';
import Payroll from './Payroll';
import PayrollLedger from './PayrollLedger';

export default function PayrollHub({ token, user }) {
  const [activeTab, setActiveTab] = useState('payroll');

  const tabs = [
    { id: 'payroll', label: '💰 Payroll' },
    { id: 'workers', label: '👥 Workers' },
    { id: 'categories', label: '📋 Categories' },
    { id: 'ledger', label: '📊 Ledger' },
  ];

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabsContainer}
      >
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && styles.activeTab]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Text style={[styles.tabText, activeTab === tab.id && styles.activeTabText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      <View style={styles.content}>
        {activeTab === 'payroll' && <Payroll token={token} user={user} />}
        {activeTab === 'workers' && <Workers token={token} user={user} />}
        {activeTab === 'categories' && <WorkerCategories token={token} user={user} />}
        {activeTab === 'ledger' && <PayrollLedger token={token} user={user} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  tabsScroll: { 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155',
    backgroundColor: '#1e293b',
  },
  tabsContainer: { 
    flexDirection: 'row', 
    paddingHorizontal: 12, 
    gap: 4,
  },
  tab: { 
    paddingVertical: 12, 
    paddingHorizontal: 16,
    borderBottomWidth: 2, 
    borderBottomColor: 'transparent',
  },
  activeTab: { 
    borderBottomColor: '#f59e0b' 
  },
  tabText: { 
    color: '#94a3b8', 
    fontSize: 13, 
    fontWeight: '500' 
  },
  activeTabText: { 
    color: '#f59e0b', 
    fontWeight: '600' 
  },
  content: { 
    flex: 1,
  },
});