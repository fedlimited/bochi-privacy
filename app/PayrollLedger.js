import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import SearchableDropdown from './components/SearchableDropdown';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function PayrollLedger({ token, user }) {
  const [records, setRecords] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('KES');

  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [recordsRes, projectsRes, currencyRes] = await Promise.all([
        fetch(`${API_URL}/payroll-records`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/currency/settings`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      
      let recordsData = await recordsRes.json();
      const projectsData = await projectsRes.json();
      
      // Transform snake_case from backend to camelCase for display
      recordsData = recordsData.map(record => {
        // Parse entries if they're a string
        let entries = record.entries;
        if (typeof entries === 'string') {
          try {
            entries = JSON.parse(entries);
          } catch (e) {
            entries = [];
          }
        }
        
        return {
          id: record.id,
          weekNumber: record.week_number,
          year: record.year,
          weekStart: record.week_start,
          weekEnd: record.week_end,
          projectId: record.project_id,
          projectName: record.project_name,
          entries: entries,
          totalGrossPay: record.total_gross_pay,
          status: record.status,
          createdAt: record.created_at,
          approvedAt: record.approved_at,
          paidAt: record.paid_at
        };
      });
      
      console.log('Transformed records:', recordsData.length);
      setRecords(recordsData);
      setProjects(projectsData);
      
      if (currencyRes.ok) {
        const currencyData = await currencyRes.json();
        setCurrencySymbol(currencyData.currency_symbol || 'KES');
      }
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const getStatusStyle = (status) => {
    switch(status) {
      case 'Paid': return { bg: '#10b98120', color: '#10b981' };
      case 'Approved': return { bg: '#3b82f620', color: '#3b82f6' };
      default: return { bg: '#f59e0b20', color: '#f59e0b' };
    }
  };

  const filteredRecords = selectedProjectId 
    ? records.filter(r => r.projectId === selectedProjectId)
    : records;

  // Prepare project dropdown items
  const projectItems = [
    { value: null, label: 'All Projects' },
    ...projects.filter(p => p.status === 'Active').map(p => ({ value: p.id, label: p.name }))
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading payroll records...</Text>
      </View>
    );
  }

  const selectedProjectName = selectedProjectId 
    ? projects.find(p => p.id === selectedProjectId)?.name 
    : 'All Projects';

  return (
    <View style={styles.container}>
      {/* Searchable Project Filter */}
      <View style={styles.filterContainer}>
        <SearchableDropdown
          items={projectItems}
          selectedValue={selectedProjectId}
          selectedLabel={selectedProjectName}
          onSelect={(value) => setSelectedProjectId(value)}
          placeholder="Filter by Project"
          label="Filter by Project"
        />
      </View>

      <Text style={styles.countText}>{filteredRecords.length} payroll records</Text>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
        style={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {filteredRecords.sort((a, b) => b.year - a.year || b.weekNumber - a.weekNumber).map((record) => {
          // Calculate total days from entries
          const totalDays = record.entries?.reduce((sum, e) => sum + (e.days_worked || e.daysWorked || 0), 0) || 0;
          const statusStyle = getStatusStyle(record.status);
          
          return (
            <View key={`record-${record.id}`} style={styles.recordCard}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.weekTitle}>Week {record.weekNumber}, {record.year}</Text>
                  <Text style={styles.periodText}>
                    {formatDate(record.weekStart)} - {formatDate(record.weekEnd)}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                  <Text style={[styles.statusText, { color: statusStyle.color }]}>{record.status}</Text>
                </View>
              </View>
              
              <View style={styles.cardDetails}>
                <View style={styles.detailRow}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Project</Text>
                    <Text style={styles.detailValue}>{record.projectName || '-'}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Workers</Text>
                    <Text style={styles.detailValue}>{record.entries?.length || 0}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Total Days</Text>
                    <Text style={styles.detailValue}>{totalDays}</Text>
                  </View>
                </View>
                
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total Gross Pay</Text>
                  <Text style={styles.totalAmount}>{formatCurrency(record.totalGrossPay || 0)}</Text>
                </View>
                
                {/* Show payment date if paid */}
                {record.paidAt && (
                  <View style={styles.paymentInfo}>
                    <Text style={styles.paymentText}>💰 Paid on: {formatDate(record.paidAt)}</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}

        {filteredRecords.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyText}>No payroll records found</Text>
            <Text style={styles.emptySubtext}>Process payroll in the Payroll tab first</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  
  filterContainer: { paddingHorizontal: 16, marginTop: 12, marginBottom: 4 },
  
  countText: { color: '#64748b', fontSize: 12, paddingHorizontal: 16, paddingBottom: 8 },
  
  list: { flex: 1, paddingHorizontal: 16 },
  recordCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    marginBottom: 12, 
    borderWidth: 1, 
    borderColor: '#334155',
    overflow: 'hidden',
  },
  cardHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    padding: 14, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155',
    backgroundColor: '#0f172a',
  },
  weekTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  periodText: { color: '#64748b', fontSize: 11, marginTop: 3 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '600' },
  
  cardDetails: { padding: 14 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  detailItem: { flex: 1 },
  detailLabel: { color: '#64748b', fontSize: 10, marginBottom: 3, fontWeight: '500' },
  detailValue: { color: '#cbd5e1', fontSize: 13, fontWeight: '500' },
  totalRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    borderTopWidth: 1, 
    borderTopColor: '#334155', 
    paddingTop: 12,
    marginTop: 4,
  },
  totalLabel: { color: '#fff', fontSize: 13, fontWeight: '600' },
  totalAmount: { color: '#f59e0b', fontSize: 16, fontWeight: 'bold', fontFamily: 'monospace' },
  paymentInfo: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155' },
  paymentText: { color: '#10b981', fontSize: 11 },
  
  emptyState: { alignItems: 'center', paddingVertical: 80 },
  emptyIcon: { fontSize: 56, marginBottom: 16, opacity: 0.5 },
  emptyText: { color: '#64748b', fontSize: 15, marginBottom: 6 },
  emptySubtext: { color: '#475569', fontSize: 13 },
});