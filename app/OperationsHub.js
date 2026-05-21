import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import PayrollHub from './PayrollHub';
import Procurement from './Procurement';
import Stores from './Stores';
import Subcontractors from './Subcontractors';
import SiteDiary from './SiteDiary';

export default function OperationsHub({ token, user }) {
  const [activeTab, setActiveTab] = useState('payroll');

  const tabs = [
    { id: 'payroll', label: '💰 Payroll', icon: '💰' },
    { id: 'procurement', label: '📦 Procurement', icon: '📦' },
    { id: 'stores', label: '🏪 Stores', icon: '🏪' },
    { id: 'subcontractors', label: '👷 Subcontractors', icon: '👷' },
    { id: 'sitediary', label: '📔 Site Diary', icon: '📔' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Tabs - Horizontal scroll for all 5 tabs */}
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
        {activeTab === 'payroll' && <PayrollHub token={token} user={user} />}
        {activeTab === 'procurement' && <Procurement token={token} user={user} />}
        {activeTab === 'stores' && <Stores token={token} user={user} />}
        {activeTab === 'subcontractors' && <Subcontractors token={token} user={user} />}
        {activeTab === 'sitediary' && <SiteDiary token={token} user={user} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  
  tabsScroll: { 
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  tabsContainer: { 
    flexDirection: 'row', 
    paddingHorizontal: 8, 
    gap: 2,
  },
  tab: { 
    paddingVertical: 12, 
    paddingHorizontal: 14,
    borderBottomWidth: 2, 
    borderBottomColor: 'transparent',
  },
  activeTab: { 
    borderBottomColor: '#f59e0b' 
  },
  tabText: { 
    color: '#94a3b8', 
    fontSize: 12, 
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