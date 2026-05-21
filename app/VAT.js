import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

const VAT_RATE = 0.16; // 16% VAT

export default function VAT({ token, user, selectedProjectId }) {
  const [income, setIncome] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('current');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('KES');

  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0.00`;
    const formatted = amount.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${currencySymbol} ${formatted}`;
  }, [currencySymbol]);

  const formatDate = useCallback((dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  const getProjectName = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.name : '-';
  };

  // Filter projects based on search
  const filteredProjects = useMemo(() => {
    if (!searchQuery.trim()) return projects;
    const query = searchQuery.toLowerCase();
    return projects.filter(project => 
      project.name.toLowerCase().includes(query) ||
      (project.project_no && project.project_no.toLowerCase().includes(query))
    );
  }, [projects, searchQuery]);

  // Filter data based on selected project and period
  const filteredIncome = useMemo(() => {
    let filtered = [...income];
    
    if (selectedProjectFilter) {
      filtered = filtered.filter(i => i.project_id === selectedProjectFilter);
    }
    
    // Filter by period (last 3 months, current quarter, etc.)
    if (selectedPeriod !== 'all') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      
      if (selectedPeriod === 'current') {
        // Current month
        filtered = filtered.filter(i => {
          const date = new Date(i.date);
          return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        });
      } else if (selectedPeriod === 'quarter') {
        // Current quarter (last 3 months)
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        filtered = filtered.filter(i => new Date(i.date) >= threeMonthsAgo);
      }
    }
    
    return filtered;
  }, [income, selectedProjectFilter, selectedPeriod]);

  const filteredExpenses = useMemo(() => {
    let filtered = [...expenses];
    
    if (selectedProjectFilter) {
      filtered = filtered.filter(e => e.project_id === selectedProjectFilter);
    }
    
    if (selectedPeriod !== 'all') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      
      if (selectedPeriod === 'current') {
        filtered = filtered.filter(e => {
          const date = new Date(e.date);
          return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
        });
      } else if (selectedPeriod === 'quarter') {
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        filtered = filtered.filter(e => new Date(e.date) >= threeMonthsAgo);
      }
    }
    
    return filtered;
  }, [expenses, selectedProjectFilter, selectedPeriod]);

  // Calculate VAT totals
  const vatCalculations = useMemo(() => {
    // VAT on Sales (from Income certificates - output VAT)
    const outputVAT = filteredIncome.reduce((sum, item) => {
      const vatOnIncome = (item.gross_amount || 0) * VAT_RATE;
      return sum + vatOnIncome;
    }, 0);
    
    // VAT on Purchases (from Expenses - input VAT)
    const inputVAT = filteredExpenses.reduce((sum, item) => {
      const vatOnExpense = (item.vat || (item.amount || 0) * VAT_RATE);
      return sum + (vatOnExpense || 0);
    }, 0);
    
    // Net VAT payable to KRA
    const netVATPayable = outputVAT - inputVAT;
    
    // Gross sales and purchases
    const grossSales = filteredIncome.reduce((sum, item) => sum + (item.gross_amount || 0), 0);
    const grossPurchases = filteredExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
    
    return {
      outputVAT,
      inputVAT,
      netVATPayable,
      grossSales,
      grossPurchases,
      vatRate: VAT_RATE * 100,
      transactionCount: filteredIncome.length + filteredExpenses.length,
      incomeCount: filteredIncome.length,
      expenseCount: filteredExpenses.length,
    };
  }, [filteredIncome, filteredExpenses]);

  const periodOptions = [
    { id: 'current', label: 'Current Month' },
    { id: 'quarter', label: 'Last 3 Months' },
    { id: 'all', label: 'All Time' },
  ];

  const fetchData = async () => {
    setLoading(true);
    try {
      const tokenAuth = token;
      const [incomeRes, expensesRes, projectsRes] = await Promise.all([
        fetch(`${API_URL}/income`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/expenses`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } })
      ]);
      
      const incomeData = await incomeRes.json();
      const expensesData = await expensesRes.json();
      const projectsData = await projectsRes.json();
      
      setIncome(incomeData);
      setExpenses(expensesData);
      setProjects(projectsData);
    } catch (error) {
      console.error('Error fetching VAT data:', error);
      Alert.alert('Error', 'Failed to load VAT data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchCurrencySettings = async () => {
    try {
      const response = await fetch(`${API_URL}/currency/settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setCurrencySymbol(data.currency_symbol || 'KES');
      }
    } catch (error) {}
  };

  useEffect(() => {
    fetchData();
    fetchCurrencySettings();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([fetchData(), fetchCurrencySettings()]);
  };

  const selectProject = (projectId) => {
    setSelectedProjectFilter(projectId);
    setSearchQuery('');
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>VAT Dashboard</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Text style={styles.refreshIcon}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Period Selector */}
      <View style={styles.periodBar}>
        {periodOptions.map(option => (
          <TouchableOpacity
            key={option.id}
            style={[styles.periodChip, selectedPeriod === option.id && styles.activePeriodChip]}
            onPress={() => setSelectedPeriod(option.id)}
          >
            <Text style={[styles.periodChipText, selectedPeriod === option.id && styles.activePeriodChipText]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search Bar for Projects */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search projects..."
            placeholderTextColor="#64748b"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search Results / Selected Project */}
      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      >
        {searchQuery ? (
          // Show search results
          <View style={styles.searchResultsCard}>
            <Text style={styles.searchResultsTitle}>📋 Search Results ({filteredProjects.length})</Text>
            {filteredProjects.length > 0 ? (
              filteredProjects.map(project => (
                <TouchableOpacity
                  key={project.id}
                  style={styles.searchResultItem}
                  onPress={() => selectProject(project.id)}
                >
                  <View style={styles.searchResultContent}>
                    <Text style={styles.searchResultIcon}>🏗️</Text>
                    <View style={styles.searchResultText}>
                      <Text style={styles.searchResultName}>{project.name}</Text>
                      {project.project_no && (
                        <Text style={styles.searchResultCode}>{project.project_no}</Text>
                      )}
                    </View>
                    {selectedProjectFilter === project.id && (
                      <Text style={styles.selectedCheck}>✓</Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptySearchState}>
                <Text style={styles.emptySearchIcon}>🔍</Text>
                <Text style={styles.emptySearchText}>No projects found</Text>
              </View>
            )}
          </View>
        ) : (
          <>
            {/* Selected Project Badge */}
            {selectedProjectFilter && (
              <View style={styles.selectedProjectCard}>
                <Text style={styles.selectedProjectLabel}>Selected Project:</Text>
                <View style={styles.selectedProjectBadge}>
                  <Text style={styles.selectedProjectName}>{getProjectName(selectedProjectFilter)}</Text>
                  <TouchableOpacity onPress={() => setSelectedProjectFilter(null)}>
                    <Text style={styles.clearProjectIcon}>✕</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Summary Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>📊 VAT Summary ({VAT_RATE * 100}%)</Text>
              
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Period</Text>
                  <Text style={styles.summaryValue}>
                    {selectedPeriod === 'current' ? 'This Month' : selectedPeriod === 'quarter' ? 'Last 3 Months' : 'All Time'}
                  </Text>
                </View>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Transactions</Text>
                  <Text style={styles.summaryValue}>{vatCalculations.transactionCount}</Text>
                </View>
              </View>
            </View>

            {/* VAT Calculation Card */}
            <View style={styles.vatCard}>
              <Text style={styles.vatCardTitle}>💰 VAT Calculation</Text>
              
              {/* Output VAT - Green for Income */}
              <View style={styles.vatRow}>
                <Text style={styles.vatLabel}>Output VAT (on Sales)</Text>
                <Text style={[styles.vatValue, styles.incomeGreen]}>+ {formatCurrency(vatCalculations.outputVAT)}</Text>
              </View>
              <View style={styles.vatSubRow}>
                <Text style={styles.vatSubLabel}>Gross Sales</Text>
                <Text style={[styles.vatSubValue, styles.incomeGreen]}>{formatCurrency(vatCalculations.grossSales)}</Text>
              </View>
              
              <View style={styles.vatDivider} />
              
              {/* Input VAT - Red for Expenses */}
              <View style={styles.vatRow}>
                <Text style={styles.vatLabel}>Input VAT (on Purchases)</Text>
                <Text style={[styles.vatValue, styles.expenseRed]}>- {formatCurrency(vatCalculations.inputVAT)}</Text>
              </View>
              <View style={styles.vatSubRow}>
                <Text style={styles.vatSubLabel}>Gross Purchases</Text>
                <Text style={[styles.vatSubValue, styles.expenseRed]}>{formatCurrency(vatCalculations.grossPurchases)}</Text>
              </View>
              
              <View style={styles.vatDivider} />
              
              {/* Net VAT - Red if payable, Green if refund */}
              <View style={[styles.vatRow, styles.netRow]}>
                <Text style={styles.netLabel}>Net VAT Payable to KRA</Text>
                <Text style={[
                  styles.netValue, 
                  vatCalculations.netVATPayable > 0 ? styles.expenseRed : (vatCalculations.netVATPayable < 0 ? styles.incomeGreen : styles.neutralColor)
                ]}>
                  {vatCalculations.netVATPayable > 0 ? '' : (vatCalculations.netVATPayable < 0 ? 'Refund: ' : '')} 
                  {formatCurrency(Math.abs(vatCalculations.netVATPayable))}
                </Text>
              </View>
            </View>

            {/* Transaction Breakdown */}
            <View style={styles.breakdownCard}>
              <Text style={styles.breakdownTitle}>📋 Transaction Breakdown</Text>
              
              <View style={styles.breakdownRow}>
                {/* Income Section - Green */}
                <View style={styles.breakdownItem}>
                  <Text style={[styles.breakdownLabel, styles.incomeGreen]}>Income Certificates</Text>
                  <Text style={[styles.breakdownCount, styles.incomeGreen]}>{vatCalculations.incomeCount}</Text>
                  <Text style={[styles.breakdownAmount, styles.incomeGreen]}>{formatCurrency(vatCalculations.grossSales)}</Text>
                </View>
                <View style={styles.breakdownDivider} />
                {/* Expense Section - Red */}
                <View style={styles.breakdownItem}>
                  <Text style={[styles.breakdownLabel, styles.expenseRed]}>Expenses</Text>
                  <Text style={[styles.breakdownCount, styles.expenseRed]}>{vatCalculations.expenseCount}</Text>
                  <Text style={[styles.breakdownAmount, styles.expenseRed]}>{formatCurrency(vatCalculations.grossPurchases)}</Text>
                </View>
              </View>
            </View>

            {/* Recent VAT Transactions - Green for Income, Red for Expenses */}
            <View style={styles.recentCard}>
              <Text style={styles.recentTitle}>🕐 Recent Transactions</Text>
              
              {[...filteredIncome, ...filteredExpenses]
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .slice(0, 10)
                .map((item, index) => {
                  const isIncome = 'certificate_no' in item;
                  const vatAmount = isIncome ? (item.gross_amount || 0) * VAT_RATE : (item.vat || (item.amount || 0) * VAT_RATE);
                  
                  return (
                    <View key={index} style={styles.recentItem}>
                      <View style={styles.recentLeft}>
                        <Text style={[styles.recentIcon, isIncome ? styles.incomeGreen : styles.expenseRed]}>
                          {isIncome ? '💰' : '💸'}
                        </Text>
                        <View>
                          <Text style={[styles.recentType, isIncome ? styles.incomeGreen : styles.expenseRed]}>
                            {isIncome ? 'Income' : 'Expense'}
                          </Text>
                          <Text style={styles.recentDesc}>{isIncome ? item.certificate_no : item.description?.substring(0, 30)}</Text>
                          <Text style={styles.recentDate}>{formatDate(item.date)}</Text>
                        </View>
                      </View>
                      <View style={styles.recentRight}>
                        <Text style={[styles.recentAmount, isIncome ? styles.incomeGreen : styles.expenseRed]}>
                          {formatCurrency(isIncome ? item.gross_amount : item.amount)}
                        </Text>
                        <Text style={[styles.recentVat, isIncome ? styles.incomeGreen : styles.expenseRed]}>
                          VAT: {formatCurrency(vatAmount)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              
              {filteredIncome.length === 0 && filteredExpenses.length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyIcon}>📊</Text>
                  <Text style={styles.emptyText}>No transactions for selected period</Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingTop: Platform.OS === 'ios' ? 50 : 30, 
    paddingBottom: 10 
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  refreshIcon: { fontSize: 20, color: '#f59e0b' },
  
  periodBar: { 
    flexDirection: 'row', 
    gap: 10, 
    paddingHorizontal: 16, 
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155'
  },
  periodChip: { 
    flex: 1, 
    paddingVertical: 8, 
    alignItems: 'center', 
    backgroundColor: '#1e293b', 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155'
  },
  activePeriodChip: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  periodChipText: { color: '#94a3b8', fontSize: 12, fontWeight: '500' },
  activePeriodChipText: { color: '#fff', fontWeight: 'bold' },
  
  searchContainer: { 
    paddingHorizontal: 16, 
    paddingVertical: 12,
  },
  searchBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#1e293b', 
    borderRadius: 10, 
    paddingHorizontal: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 13, paddingVertical: 10 },
  clearIcon: { color: '#64748b', fontSize: 14, paddingHorizontal: 6 },
  
  searchResultsCard: { 
    backgroundColor: '#1e293b', 
    margin: 16, 
    marginTop: 0,
    padding: 12, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  searchResultsTitle: { fontSize: 12, fontWeight: 'bold', color: '#f59e0b', marginBottom: 10 },
  searchResultItem: { 
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155'
  },
  searchResultContent: { flexDirection: 'row', alignItems: 'center' },
  searchResultIcon: { fontSize: 20, marginRight: 12 },
  searchResultText: { flex: 1 },
  searchResultName: { color: '#fff', fontSize: 13, fontWeight: '500' },
  searchResultCode: { color: '#64748b', fontSize: 11, marginTop: 2 },
  selectedCheck: { color: '#10b981', fontSize: 16, fontWeight: 'bold' },
  
  emptySearchState: { paddingVertical: 40, alignItems: 'center' },
  emptySearchIcon: { fontSize: 36, marginBottom: 8 },
  emptySearchText: { color: '#64748b', fontSize: 12 },
  
  selectedProjectCard: { 
    backgroundColor: '#1e293b', 
    marginHorizontal: 16, 
    marginTop: 8,
    marginBottom: 8,
    padding: 12, 
    borderRadius: 10, 
    borderWidth: 1, 
    borderColor: '#f59e0b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  selectedProjectLabel: { color: '#64748b', fontSize: 11 },
  selectedProjectBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#f59e0b20', 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 16 
  },
  selectedProjectName: { color: '#f59e0b', fontSize: 12, fontWeight: '500', marginRight: 8 },
  clearProjectIcon: { color: '#f59e0b', fontSize: 12, fontWeight: 'bold' },
  
  content: { flex: 1 },
  
  summaryCard: { 
    backgroundColor: '#1e293b', 
    margin: 16, 
    marginBottom: 8, 
    padding: 16, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  summaryTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryItem: { flex: 1 },
  summaryLabel: { color: '#64748b', fontSize: 10, marginBottom: 4 },
  summaryValue: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  
  vatCard: { 
    backgroundColor: '#1e293b', 
    marginHorizontal: 16, 
    marginBottom: 8, 
    padding: 16, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  vatCardTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 12 },
  vatRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  vatLabel: { color: '#cbd5e1', fontSize: 12 },
  vatValue: { fontSize: 12, fontWeight: 'bold' },
  vatSubRow: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 12, marginBottom: 6 },
  vatSubLabel: { color: '#64748b', fontSize: 10 },
  vatSubValue: { color: '#94a3b8', fontSize: 10 },
  vatDivider: { height: 1, backgroundColor: '#334155', marginVertical: 10 },
  netRow: { marginTop: 6, paddingTop: 6 },
  netLabel: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  netValue: { fontSize: 16, fontWeight: 'bold' },
  
  incomeGreen: { color: '#10b981' },
  expenseRed: { color: '#ef4444' },
  neutralColor: { color: '#f59e0b' },
  
  breakdownCard: { 
    backgroundColor: '#1e293b', 
    marginHorizontal: 16, 
    marginBottom: 8, 
    padding: 16, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  breakdownTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 12 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between' },
  breakdownItem: { flex: 1, alignItems: 'center' },
  breakdownLabel: { fontSize: 10, marginBottom: 4 },
  breakdownCount: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  breakdownAmount: { fontSize: 10 },
  breakdownDivider: { width: 1, backgroundColor: '#334155', marginHorizontal: 12 },
  
  recentCard: { 
    backgroundColor: '#1e293b', 
    margin: 16, 
    marginBottom: 30, 
    padding: 16, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  recentTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 12 },
  recentItem: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155'
  },
  recentLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 2 },
  recentIcon: { fontSize: 18 },
  recentType: { fontSize: 12, fontWeight: '500' },
  recentDesc: { color: '#94a3b8', fontSize: 10, marginTop: 2 },
  recentDate: { color: '#64748b', fontSize: 9, marginTop: 2 },
  recentRight: { alignItems: 'flex-end', flex: 1 },
  recentAmount: { fontSize: 12, fontWeight: 'bold' },
  recentVat: { fontSize: 9, marginTop: 2 },
  
  emptyState: { paddingVertical: 40, alignItems: 'center' },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
});