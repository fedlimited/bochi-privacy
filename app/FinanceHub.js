import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import Income from './Income';
import Expenses from './Expenses';
import VAT from './VAT';
import Invoices from './Invoices';

export default function FinanceHub({ token, user, selectedProjectId }) {
  const [activeFinanceTab, setActiveFinanceTab] = useState('income');

  return (
    <View style={styles.container}>
      {/* Sub Tabs - Closer together to fit on screen */}
      <View style={styles.subTabBar}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subTabScrollContent}
        >
          <TouchableOpacity 
            style={[styles.subTab, activeFinanceTab === 'income' && styles.activeSubTab]}
            onPress={() => setActiveFinanceTab('income')}
          >
            <Text style={[styles.subTabText, activeFinanceTab === 'income' && styles.activeSubTabText]}>💰 Income</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.subTab, activeFinanceTab === 'expenses' && styles.activeSubTab]}
            onPress={() => setActiveFinanceTab('expenses')}
          >
            <Text style={[styles.subTabText, activeFinanceTab === 'expenses' && styles.activeSubTabText]}>💸 Expenses</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.subTab, activeFinanceTab === 'vat' && styles.activeSubTab]}
            onPress={() => setActiveFinanceTab('vat')}
          >
            <Text style={[styles.subTabText, activeFinanceTab === 'vat' && styles.activeSubTabText]}>📊 VAT</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.subTab, activeFinanceTab === 'invoices' && styles.activeSubTab]}
            onPress={() => setActiveFinanceTab('invoices')}
          >
            <Text style={[styles.subTabText, activeFinanceTab === 'invoices' && styles.activeSubTabText]}>📄 Invoices</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Content */}
      {activeFinanceTab === 'income' && <Income token={token} user={user} />}
      {activeFinanceTab === 'expenses' && <Expenses token={token} user={user} />}
      {activeFinanceTab === 'vat' && <VAT token={token} user={user} selectedProjectId={selectedProjectId} />}
      {activeFinanceTab === 'invoices' && <Invoices token={token} user={user} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  subTabBar: { 
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  subTabScrollContent: {
    flexDirection: 'row',
    paddingHorizontal: 8,
  },
  subTab: { 
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginHorizontal: 2,
  },
  activeSubTab: { 
    borderBottomColor: '#f59e0b' 
  },
  subTabText: { 
    color: '#94a3b8', 
    fontSize: 12, 
    fontWeight: '500' 
  },
  activeSubTabText: { 
    color: '#f59e0b', 
    fontWeight: '600' 
  },
});