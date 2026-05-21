import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import SearchableDropdown from './components/SearchableDropdown';
import DatePicker from './components/DatePicker';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function Subcontractors({ token, user }) {
  const [activeTab, setActiveTab] = useState('list');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  
  // Search and Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  
  // Subcontractors State
  const [subcontractors, setSubcontractors] = useState([]);
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [subForm, setSubForm] = useState({
    name: '',
    phone: '',
    email: '',
    kra_pin: '',
    specialization: '',
    address: '',
    contact_person: '',
    is_active: 1,
  });
  
  // Quotations State
  const [quotations, setQuotations] = useState([]);
  const [quotationModalVisible, setQuotationModalVisible] = useState(false);
  const [editingQuotation, setEditingQuotation] = useState(null);
  const [quotationForm, setQuotationForm] = useState({
    subcontractor_id: null,
    subcontractor_name: '',
    project_id: null,
    project_name: '',
    description: '',
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    status: 'Pending',
    notes: '',
  });
  
  // Payments State - fetched from expenses where category is 'Subcontractor'
  const [payments, setPayments] = useState([]);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    subcontractor_id: null,
    subcontractor_name: '',
    project_id: null,
    project_name: '',
    amount: 0,
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: 'Bank Transfer',
    reference: '',
    notes: '',
  });
  
  const [projects, setProjects] = useState([]);
  
  // Prepare dropdown data
  const subcontractorItems = subcontractors.map(s => ({ value: s.id, label: s.name }));
  const projectItems = projects.filter(p => p.status === 'Active').map(p => ({ value: p.id, label: p.name }));
  
  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  };
  
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  
  // Fetch all data from database
  const fetchData = async () => {
    setLoading(true);
    try {
      console.log('=== FETCHING SUBCONTRACTOR DATA ===');
      
      // 1. Fetch subcontractors
      const subRes = await fetch(`${API_URL}/subcontractors`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (subRes.ok) {
        const subsData = await subRes.json();
        console.log('✅ Subcontractors loaded:', subsData.length);
        setSubcontractors(subsData);
      } else {
        console.log('❌ Subcontractors failed:', subRes.status);
      }
      
      // 2. Fetch quotations
      const quotesRes = await fetch(`${API_URL}/quotations`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (quotesRes.ok) {
        const quotesData = await quotesRes.json();
        console.log('✅ Quotations loaded:', quotesData.length);
        setQuotations(quotesData);
      } else {
        console.log('❌ Quotations failed:', quotesRes.status);
        setQuotations([]);
      }
      
      // 3. Fetch expenses for subcontractor payments
      const expensesRes = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (expensesRes.ok) {
        const expensesData = await expensesRes.json();
        console.log('✅ Expenses loaded:', expensesData.length);
        
        // Filter for subcontractor payments (category 'Subcontractor')
        const subcontractorPayments = expensesData.filter(exp => 
          exp.category === 'Subcontractor' && exp.subcontractor_id
        );
        console.log('💰 Subcontractor payments found:', subcontractorPayments.length);
        setPayments(subcontractorPayments);
      } else {
        console.log('❌ Expenses failed:', expensesRes.status);
        setPayments([]);
      }
      
      // 4. Fetch projects
      const projectsRes = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (projectsRes.ok) {
        const projectsData = await projectsRes.json();
        console.log('✅ Projects loaded:', projectsData.length);
        setProjects(projectsData);
      }
      
      // 5. Fetch currency settings
      const currencyRes = await fetch(`${API_URL}/currency/settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (currencyRes.ok) {
        const currencyData = await currencyRes.json();
        setCurrencySymbol(currencyData.currency_symbol || 'KES');
        console.log('✅ Currency loaded:', currencyData.currency_symbol);
      }
      
      console.log('=== FETCH COMPLETE ===');
      
    } catch (error) {
      console.error('Error fetching data:', error);
      Alert.alert('Error', 'Failed to load subcontractor data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  
  useEffect(() => {
    fetchData();
  }, []);
  
  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };
  
  // Calculate balances for ALL subcontractors
  const calculateTotals = () => {
    let totalContracted = 0;
    let totalPaid = 0;
    
    // Map ALL subcontractors, even those with no activity
    const balances = subcontractors.map(sub => {
      // Get accepted quotations for this subcontractor
      const subQuotes = quotations.filter(q => q.subcontractor_id === sub.id && q.status === 'Accepted');
      // Get payments from expenses for this subcontractor
      const subPayments = payments.filter(p => p.subcontractor_id === sub.id);
      
      const contracted = subQuotes.reduce((sum, q) => sum + (q.amount || 0), 0);
      const paid = subPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      
      totalContracted += contracted;
      totalPaid += paid;
      
      let status = 'settled';
      const balance = contracted - paid;
      if (balance > 0) status = 'due';
      else if (balance < 0) status = 'overpaid';
      
      return {
        id: sub.id,
        name: sub.name,
        specialization: sub.specialization || '-',
        phone: sub.phone,
        email: sub.email,
        contact_person: sub.contact_person,
        total_contracted: contracted,
        total_paid: paid,
        balance: balance,
        status: status,
        quotes_count: subQuotes.length,
        payments_count: subPayments.length
      };
    });
    
    // Apply filters
    let filtered = [...balances];
    
    // Filter by payment status
    if (paymentStatusFilter !== 'all') {
      filtered = filtered.filter(b => b.status === paymentStatusFilter);
    }
    
    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(b => 
        b.name.toLowerCase().includes(query) ||
        b.specialization.toLowerCase().includes(query) ||
        (b.contact_person && b.contact_person.toLowerCase().includes(query)) ||
        (b.phone && b.phone.includes(query))
      );
    }
    
    // Filter by project (only if project selected)
    if (selectedProjectId) {
      filtered = filtered.filter(b => {
        const hasQuotes = quotations.some(q => q.subcontractor_id === b.id && q.project_id === selectedProjectId);
        const hasPayments = payments.some(p => p.subcontractor_id === b.id && p.project_id === selectedProjectId);
        return hasQuotes || hasPayments;
      });
    }
    
    const filteredTotalContracted = filtered.reduce((sum, b) => sum + b.total_contracted, 0);
    const filteredTotalPaid = filtered.reduce((sum, b) => sum + b.total_paid, 0);
    
    return { balances: filtered, totalContracted: filteredTotalContracted, totalPaid: filteredTotalPaid, totalBalance: filteredTotalContracted - filteredTotalPaid };
  };
  
  const { balances: subcontractorBalances, totalContracted, totalPaid, totalBalance } = calculateTotals();
  
  // Filter subcontractors list for the first tab
  const filteredSubcontractors = useMemo(() => {
    if (!searchQuery.trim()) return subcontractors;
    const query = searchQuery.toLowerCase();
    return subcontractors.filter(sub => 
      sub.name.toLowerCase().includes(query) ||
      (sub.specialization && sub.specialization.toLowerCase().includes(query)) ||
      (sub.contact_person && sub.contact_person.toLowerCase().includes(query)) ||
      (sub.phone && sub.phone.includes(query))
    );
  }, [subcontractors, searchQuery]);
  
  const getStatusBadge = (status) => {
    if (status === 'Accepted') return { bg: '#10b98120', color: '#10b981', text: 'Accepted' };
    if (status === 'Rejected') return { bg: '#ef444420', color: '#ef4444', text: 'Rejected' };
    return { bg: '#f59e0b20', color: '#f59e0b', text: 'Pending' };
  };
  
  const getPaymentStatusBadge = (status) => {
    switch(status) {
      case 'due': return { bg: '#ef444420', color: '#ef4444', text: 'Due' };
      case 'overpaid': return { bg: '#8b5cf620', color: '#8b5cf6', text: 'Overpaid' };
      default: return { bg: '#10b98120', color: '#10b981', text: 'Settled' };
    }
  };
  
  // Filter payments by project for recent payments section
  const filteredPayments = selectedProjectId
    ? payments.filter(p => p.project_id === selectedProjectId)
    : payments;
  
  const tabs = [
    { id: 'list', label: '📋 Subcontractors' },
    { id: 'quotations', label: '📄 Quotations' },
    { id: 'payments', label: '💰 Payments & Balances' },
  ];
  
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading subcontractor data...</Text>
      </View>
    );
  }
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      <View style={styles.header}>
        <Text style={styles.title}>Subcontractors</Text>
        <TouchableOpacity style={styles.filterIconButton} onPress={() => setShowFilterModal(true)}>
          <Text style={styles.filterIcon}>🔍⚙️</Text>
        </TouchableOpacity>
      </View>
      
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, specialization, contact..."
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
      
      {/* Active Filters Display */}
      {(paymentStatusFilter !== 'all' || selectedProjectId) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.activeFilters}>
          {paymentStatusFilter !== 'all' && (
            <View style={styles.filterChip}>
              <Text style={styles.filterChipText}>Status: {paymentStatusFilter === 'due' ? 'Due' : paymentStatusFilter === 'settled' ? 'Settled' : 'Overpaid'}</Text>
              <TouchableOpacity onPress={() => setPaymentStatusFilter('all')}>
                <Text style={styles.filterChipRemove}>✕</Text>
              </TouchableOpacity>
            </View>
          )}
          {selectedProjectId && (
            <View style={styles.filterChip}>
              <Text style={styles.filterChipText}>Project: {projects.find(p => p.id === selectedProjectId)?.name}</Text>
              <TouchableOpacity onPress={() => setSelectedProjectId(null)}>
                <Text style={styles.filterChipRemove}>✕</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
      
      {/* Filter Modal */}
      <Modal visible={showFilterModal} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.filterModalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter & Search</Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Payment Status</Text>
              <View style={styles.filterStatusButtons}>
                <TouchableOpacity style={[styles.filterStatusButton, paymentStatusFilter === 'all' && styles.filterStatusActive]} onPress={() => setPaymentStatusFilter('all')}>
                  <Text style={[styles.filterStatusText, paymentStatusFilter === 'all' && styles.filterStatusTextActive]}>All</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.filterStatusButton, paymentStatusFilter === 'due' && styles.filterStatusActive]} onPress={() => setPaymentStatusFilter('due')}>
                  <Text style={[styles.filterStatusText, paymentStatusFilter === 'due' && styles.filterStatusTextActive]}>Due</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.filterStatusButton, paymentStatusFilter === 'settled' && styles.filterStatusActive]} onPress={() => setPaymentStatusFilter('settled')}>
                  <Text style={[styles.filterStatusText, paymentStatusFilter === 'settled' && styles.filterStatusTextActive]}>Settled</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.filterStatusButton, paymentStatusFilter === 'overpaid' && styles.filterStatusActive]} onPress={() => setPaymentStatusFilter('overpaid')}>
                  <Text style={[styles.filterStatusText, paymentStatusFilter === 'overpaid' && styles.filterStatusTextActive]}>Overpaid</Text>
                </TouchableOpacity>
              </View>
              
              <Text style={styles.label}>Project Filter</Text>
              <SearchableDropdown
                items={[{ value: null, label: 'All Projects' }, ...projectItems]}
                selectedValue={selectedProjectId}
                selectedLabel={selectedProjectId ? projects.find(p => p.id === selectedProjectId)?.name : 'All Projects'}
                onSelect={(value) => setSelectedProjectId(value)}
                placeholder="Filter by Project"
                label=""
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => {
                  setPaymentStatusFilter('all');
                  setSelectedProjectId(null);
                  setSearchQuery('');
                  setShowFilterModal(false);
                }}>
                  <Text style={styles.cancelBtnText}>Reset All</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={() => setShowFilterModal(false)}>
                  <Text style={styles.saveBtnText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      
      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        <View style={styles.tabsContainer}>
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
        </View>
      </ScrollView>
      
      {/* Subcontractors List Tab */}
      {activeTab === 'list' && (
        <View style={styles.tabContent}>
          <View style={styles.headerRow}>
            <Text style={styles.countText}>{filteredSubcontractors.length} subcontractors</Text>
            <TouchableOpacity style={styles.addButtonSmall} onPress={() => { setEditingSub(null); setSubForm({ name: '', phone: '', email: '', kra_pin: '', specialization: '', address: '', contact_person: '', is_active: 1 }); setSubModalVisible(true); }}>
              <Text style={styles.addButtonSmallText}>+ Add</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredSubcontractors.map(sub => (
              <View key={sub.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{sub.name}</Text>
                  <View style={styles.cardActionIcons}>
                    <TouchableOpacity onPress={() => { setEditingSub(sub); setSubForm(sub); setSubModalVisible(true); }}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => {
                      Alert.alert('Delete', `Delete ${sub.name}?`, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: async () => {
                          const res = await fetch(`${API_URL}/subcontractors/${sub.id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
                          if (res.ok) fetchData();
                        }}
                      ]);
                    }}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.cardDetail}>📞 {sub.phone}</Text>
                {sub.email && <Text style={styles.cardDetail}>✉️ {sub.email}</Text>}
                {sub.specialization && <Text style={styles.cardDetail}>🔧 {sub.specialization}</Text>}
                {sub.contact_person && <Text style={styles.cardDetail}>👤 {sub.contact_person}</Text>}
                {sub.kra_pin && <Text style={styles.cardDetail}>🏷️ KRA: {sub.kra_pin}</Text>}
              </View>
            ))}
            {filteredSubcontractors.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>👷</Text>
                <Text style={styles.emptyText}>No subcontractors found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}
      
      {/* Quotations Tab */}
      {activeTab === 'quotations' && (
        <View style={styles.tabContent}>
          <View style={styles.headerRow}>
            <Text style={styles.countText}>{quotations.length} quotations</Text>
            <TouchableOpacity style={styles.addButtonSmall} onPress={() => { setEditingQuotation(null); setQuotationForm({ subcontractor_id: null, subcontractor_name: '', project_id: null, project_name: '', description: '', amount: 0, date: new Date().toISOString().split('T')[0], status: 'Pending', notes: '' }); setQuotationModalVisible(true); }}>
              <Text style={styles.addButtonSmallText}>+ Add</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {quotations.filter(q => !searchQuery || q.subcontractor_name?.toLowerCase().includes(searchQuery.toLowerCase()) || q.project_name?.toLowerCase().includes(searchQuery.toLowerCase())).map(quote => {
              const statusStyle = getStatusBadge(quote.status);
              return (
                <View key={quote.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{quote.subcontractor_name}</Text>
                    <View style={styles.cardActionIcons}>
                      <TouchableOpacity onPress={() => { setEditingQuotation(quote); setQuotationForm(quote); setQuotationModalVisible(true); }}>
                        <Text style={styles.editIcon}>✏️</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => {
                        Alert.alert('Delete', 'Delete this quotation?', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: async () => {
                            const res = await fetch(`${API_URL}/quotations/${quote.id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
                            if (res.ok) fetchData();
                          }}
                        ]);
                      }}>
                        <Text style={styles.deleteIcon}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Text style={styles.cardDetail}>📁 {quote.project_name}</Text>
                  <Text style={styles.cardDetail}>📅 {formatDate(quote.date)}</Text>
                  {quote.description && <Text style={styles.cardDetail}>📝 {quote.description}</Text>}
                  <View style={styles.quoteRow}>
                    <Text style={styles.quoteAmount}>{formatCurrency(quote.amount)}</Text>
                    <View style={[styles.statusBadgeSmall, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusTextSmall, { color: statusStyle.color }]}>{statusStyle.text}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
            {quotations.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📄</Text>
                <Text style={styles.emptyText}>No quotations found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}
      
      {/* Payments & Balances Tab - Shows ALL Subcontractors */}
      {activeTab === 'payments' && (
        <View style={styles.tabContent}>
          <View style={styles.headerRow}>
            <Text style={styles.countText}>{subcontractorBalances.length} subcontractors</Text>
            <TouchableOpacity style={styles.addButtonSmall} onPress={() => { setPaymentForm({ subcontractor_id: null, subcontractor_name: '', project_id: null, project_name: '', amount: 0, payment_date: new Date().toISOString().split('T')[0], payment_method: 'Bank Transfer', reference: '', notes: '' }); setPaymentModalVisible(true); }}>
              <Text style={styles.addButtonSmallText}>+ Payment</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {/* Stats Summary Cards */}
            <View style={styles.statsContainer}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Contracted</Text>
                <Text style={[styles.statValue, { color: '#f59e0b' }]}>{formatCurrency(totalContracted)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Paid</Text>
                <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(totalPaid)}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total Balance</Text>
                <Text style={[styles.statValue, { color: totalBalance > 0 ? '#f59e0b' : '#10b981' }]}>
                  {formatCurrency(Math.abs(totalBalance))}
                </Text>
              </View>
            </View>

            {/* Subcontractor Balance Cards - ALL Subcontractors */}
            <Text style={styles.sectionSubtitle}>All Subcontractors</Text>
            {subcontractorBalances.map((item, idx) => {
              const statusStyle = getPaymentStatusBadge(item.status);
              const hasActivity = item.total_contracted > 0 || item.total_paid > 0;
              return (
                <View key={idx} style={[styles.balanceSummaryCard, !hasActivity && styles.balanceSummaryCardInactive]}>
                  <View style={styles.balanceSummaryHeader}>
                    <View>
                      <Text style={styles.balanceSummaryName}>{item.name}</Text>
                      <Text style={styles.balanceSummarySpecialization}>{item.specialization}</Text>
                    </View>
                    <View style={[styles.balanceSummaryStatus, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.balanceSummaryStatusText, { color: statusStyle.color }]}>{statusStyle.text}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.balanceSummaryDetails}>
                    <View style={styles.balanceSummaryItem}>
                      <Text style={styles.balanceSummaryLabel}>Contracted</Text>
                      <Text style={[styles.balanceSummaryAmount, { color: '#f59e0b' }]}>
                        {formatCurrency(item.total_contracted)}
                      </Text>
                    </View>
                    <View style={styles.balanceSummaryDivider} />
                    <View style={styles.balanceSummaryItem}>
                      <Text style={styles.balanceSummaryLabel}>Paid</Text>
                      <Text style={[styles.balanceSummaryAmount, { color: '#10b981' }]}>
                        {formatCurrency(item.total_paid)}
                      </Text>
                    </View>
                    <View style={styles.balanceSummaryDivider} />
                    <View style={styles.balanceSummaryItem}>
                      <Text style={styles.balanceSummaryLabel}>Balance</Text>
                      <Text style={[styles.balanceSummaryAmount, { fontWeight: 'bold', color: item.balance > 0 ? '#f59e0b' : '#10b981' }]}>
                        {formatCurrency(Math.abs(item.balance))}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.balanceSummaryFooter}>
                    <Text style={styles.balanceSummaryStat}>📄 Quotes: {item.quotes_count}</Text>
                    <Text style={styles.balanceSummaryStat}>💰 Payments: {item.payments_count}</Text>
                    {!hasActivity && (
                      <Text style={styles.balanceSummaryStatInactive}>No activity yet</Text>
                    )}
                  </View>
                </View>
              );
            })}
            
            {subcontractorBalances.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>👷</Text>
                <Text style={styles.emptyText}>No subcontractors found</Text>
                <Text style={styles.emptySubtext}>Add subcontractors to see them here</Text>
              </View>
            )}
            
            {/* Recent Payments Section */}
            {filteredPayments.length > 0 && (
              <View style={styles.recentPaymentsSection}>
                <Text style={styles.sectionSubtitle}>📋 Recent Payments</Text>
                {filteredPayments.sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date)).slice(0, 5).map(payment => (
                  <View key={payment.id} style={styles.recentPaymentCard}>
                    <View style={styles.recentPaymentHeader}>
                      <Text style={styles.recentPaymentSubcontractor}>{payment.subcontractor_name}</Text>
                      <Text style={styles.recentPaymentDate}>{formatDate(payment.payment_date)}</Text>
                    </View>
                    <Text style={styles.recentPaymentProject}>📁 {payment.project_name}</Text>
                    <View style={styles.recentPaymentDetails}>
                      <Text style={styles.recentPaymentAmount}>{formatCurrency(payment.amount)}</Text>
                      <Text style={styles.recentPaymentMethod}>{payment.payment_method}</Text>
                    </View>
                    {payment.reference && <Text style={styles.recentPaymentRef}>Ref: {payment.reference}</Text>}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      )}
      
      {/* Subcontractor Modal */}
      <Modal visible={subModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSub ? 'Edit' : 'New'} Subcontractor</Text>
              <TouchableOpacity onPress={() => setSubModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Name *</Text>
              <TextInput style={styles.input} value={subForm.name} onChangeText={t => setSubForm({ ...subForm, name: t })} />
              <Text style={styles.label}>Phone *</Text>
              <TextInput style={styles.input} keyboardType="phone-pad" value={subForm.phone} onChangeText={t => setSubForm({ ...subForm, phone: t })} />
              <Text style={styles.label}>Email</Text>
              <TextInput style={styles.input} keyboardType="email-address" value={subForm.email} onChangeText={t => setSubForm({ ...subForm, email: t })} />
              <Text style={styles.label}>Specialization</Text>
              <TextInput style={styles.input} value={subForm.specialization} onChangeText={t => setSubForm({ ...subForm, specialization: t })} />
              <Text style={styles.label}>Contact Person</Text>
              <TextInput style={styles.input} value={subForm.contact_person} onChangeText={t => setSubForm({ ...subForm, contact_person: t })} />
              <Text style={styles.label}>KRA PIN</Text>
              <TextInput style={styles.input} value={subForm.kra_pin} onChangeText={t => setSubForm({ ...subForm, kra_pin: t })} />
              <Text style={styles.label}>Address</Text>
              <TextInput style={styles.input} value={subForm.address} onChangeText={t => setSubForm({ ...subForm, address: t })} />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setSubModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={async () => {
                  const payload = { name: subForm.name, phone: subForm.phone, email: subForm.email, kra_pin: subForm.kra_pin, specialization: subForm.specialization, address: subForm.address, contact_person: subForm.contact_person, is_active: 1 };
                  let res;
                  if (editingSub) {
                    res = await fetch(`${API_URL}/subcontractors/${editingSub.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload) });
                  } else {
                    res = await fetch(`${API_URL}/subcontractors`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload) });
                  }
                  if (res.ok) { Alert.alert('Success', editingSub ? 'Updated' : 'Added'); setSubModalVisible(false); fetchData(); }
                  else Alert.alert('Error', 'Failed to save');
                }}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      
      {/* Quotation Modal */}
      <Modal visible={quotationModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingQuotation ? 'Edit' : 'New'} Quotation</Text>
              <TouchableOpacity onPress={() => setQuotationModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <SearchableDropdown items={subcontractorItems} selectedValue={quotationForm.subcontractor_id} selectedLabel={quotationForm.subcontractor_name} onSelect={(value, label) => setQuotationForm({ ...quotationForm, subcontractor_id: value, subcontractor_name: label })} placeholder="Select subcontractor..." label="Subcontractor" required={true} />
              <SearchableDropdown items={projectItems} selectedValue={quotationForm.project_id} selectedLabel={quotationForm.project_name} onSelect={(value, label) => setQuotationForm({ ...quotationForm, project_id: value, project_name: label })} placeholder="Select project..." label="Project" required={true} />
              <DatePicker value={quotationForm.date} onChange={(date) => setQuotationForm({ ...quotationForm, date: date })} label="Date" />
              <Text style={styles.label}>Description</Text><TextInput style={styles.input} value={quotationForm.description} onChangeText={t => setQuotationForm({ ...quotationForm, description: t })} />
              <Text style={styles.label}>Amount *</Text><TextInput style={styles.input} keyboardType="numeric" value={quotationForm.amount.toString()} onChangeText={t => setQuotationForm({ ...quotationForm, amount: parseFloat(t) || 0 })} />
              <Text style={styles.label}>Status</Text>
              <View style={styles.statusButtons}>
                {['Pending', 'Accepted', 'Rejected'].map(s => (
                  <TouchableOpacity key={s} style={[styles.statusButton, quotationForm.status === s && styles.statusButtonActive]} onPress={() => setQuotationForm({ ...quotationForm, status: s })}>
                    <Text style={[styles.statusButtonText, quotationForm.status === s && styles.statusButtonTextActive]}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} multiline value={quotationForm.notes} onChangeText={t => setQuotationForm({ ...quotationForm, notes: t })} />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setQuotationModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={async () => {
                  const payload = { subcontractor_id: quotationForm.subcontractor_id, subcontractor_name: quotationForm.subcontractor_name, project_id: quotationForm.project_id, project_name: quotationForm.project_name, description: quotationForm.description, amount: quotationForm.amount, date: quotationForm.date, status: quotationForm.status, notes: quotationForm.notes };
                  let res;
                  if (editingQuotation) {
                    res = await fetch(`${API_URL}/quotations/${editingQuotation.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload) });
                  } else {
                    res = await fetch(`${API_URL}/quotations`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload) });
                  }
                  if (res.ok) { Alert.alert('Success', editingQuotation ? 'Updated' : 'Added'); setQuotationModalVisible(false); fetchData(); }
                  else Alert.alert('Error', 'Failed to save');
                }}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      
      {/* Payment Modal */}
      <Modal visible={paymentModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={() => setPaymentModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <SearchableDropdown items={subcontractorItems} selectedValue={paymentForm.subcontractor_id} selectedLabel={paymentForm.subcontractor_name} onSelect={(value, label) => setPaymentForm({ ...paymentForm, subcontractor_id: value, subcontractor_name: label })} placeholder="Select subcontractor..." label="Subcontractor" required={true} />
              <SearchableDropdown items={projectItems} selectedValue={paymentForm.project_id} selectedLabel={paymentForm.project_name} onSelect={(value, label) => setPaymentForm({ ...paymentForm, project_id: value, project_name: label })} placeholder="Select project..." label="Project" required={true} />
              <DatePicker value={paymentForm.payment_date} onChange={(date) => setPaymentForm({ ...paymentForm, payment_date: date })} label="Payment Date" />
              <Text style={styles.label}>Amount *</Text><TextInput style={styles.input} keyboardType="numeric" value={paymentForm.amount.toString()} onChangeText={t => setPaymentForm({ ...paymentForm, amount: parseFloat(t) || 0 })} />
              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.methodButtons}>
                {['Bank Transfer', 'Cash', 'Cheque', 'M-Pesa'].map(m => (
                  <TouchableOpacity key={m} style={[styles.methodButton, paymentForm.payment_method === m && styles.methodButtonActive]} onPress={() => setPaymentForm({ ...paymentForm, payment_method: m })}>
                    <Text style={[styles.methodButtonText, paymentForm.payment_method === m && styles.methodButtonTextActive]}>{m}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Reference</Text><TextInput style={styles.input} value={paymentForm.reference} onChangeText={t => setPaymentForm({ ...paymentForm, reference: t })} />
              <Text style={styles.label}>Notes</Text><TextInput style={[styles.input, styles.textArea]} multiline value={paymentForm.notes} onChangeText={t => setPaymentForm({ ...paymentForm, notes: t })} />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setPaymentModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={async () => {
                  const payload = {
                    category: 'Subcontractor',
                    subcontractor_id: paymentForm.subcontractor_id,
                    subcontractor_name: paymentForm.subcontractor_name,
                    project_id: paymentForm.project_id,
                    project_name: paymentForm.project_name,
                    amount: parseFloat(paymentForm.amount),
                    date: paymentForm.payment_date,
                    payment_method: paymentForm.payment_method,
                    reference: paymentForm.reference,
                    description: `Payment to ${paymentForm.subcontractor_name}`,
                    status: 'Paid',
                    vat: 0,
                    notes: paymentForm.notes
                  };
                  
                  const res = await fetch(`${API_URL}/expenses`, { 
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, 
                    body: JSON.stringify(payload) 
                  });
                  
                  if (res.ok) { 
                    Alert.alert('Success', 'Payment recorded'); 
                    setPaymentModalVisible(false); 
                    fetchData(); 
                  } else { 
                    Alert.alert('Error', 'Failed to save payment'); 
                  }
                }}><Text style={styles.saveBtnText}>Record</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 50 : 30, paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  filterIconButton: { backgroundColor: '#1e293b', width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  filterIcon: { fontSize: 18 },
  
  searchContainer: { paddingHorizontal: 16, marginBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 10 },
  clearIcon: { color: '#64748b', fontSize: 16, padding: 4 },
  
  activeFilters: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 8, gap: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f59e0b20', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, borderWidth: 1, borderColor: '#f59e0b' },
  filterChipText: { color: '#f59e0b', fontSize: 11 },
  filterChipRemove: { color: '#f59e0b', fontSize: 12, marginLeft: 6, fontWeight: 'bold' },
  
  filterModalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '70%', overflow: 'hidden' },
  filterStatusButtons: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 16 },
  filterStatusButton: { flex: 1, backgroundColor: '#334155', padding: 10, borderRadius: 8, alignItems: 'center' },
  filterStatusActive: { backgroundColor: '#f59e0b' },
  filterStatusText: { color: '#94a3b8', fontSize: 13 },
  filterStatusTextActive: { color: '#fff', fontWeight: 'bold' },
  
  tabsScroll: { backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' },
  tabsContainer: { flexDirection: 'row', paddingHorizontal: 12, gap: 4 },
  tab: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: '#f59e0b' },
  tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  activeTabText: { color: '#f59e0b', fontWeight: '600' },
  
  tabContent: { flex: 1, padding: 12 },
  
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  countText: { color: '#64748b', fontSize: 12 },
  
  addButtonSmall: { backgroundColor: '#f59e0b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addButtonSmallText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  
  card: { backgroundColor: '#1e293b', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { color: '#fff', fontSize: 14, fontWeight: 'bold', flex: 1 },
  cardDetail: { color: '#64748b', fontSize: 12, marginBottom: 4 },
  cardActionIcons: { flexDirection: 'row', gap: 12 },
  editIcon: { fontSize: 16, color: '#3b82f6' },
  deleteIcon: { fontSize: 16, color: '#ef4444' },
  
  quoteRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  quoteAmount: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold' },
  statusBadgeSmall: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  statusTextSmall: { fontSize: 10, fontWeight: '500' },
  
  statsContainer: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#334155', alignItems: 'center' },
  statLabel: { color: '#64748b', fontSize: 10, marginBottom: 4 },
  statValue: { fontSize: 16, fontWeight: 'bold' },
  
  sectionSubtitle: { color: '#94a3b8', fontSize: 13, fontWeight: '500', marginBottom: 10, marginTop: 8 },
  
  balanceSummaryCard: { backgroundColor: '#1e293b', borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#334155', overflow: 'hidden' },
  balanceSummaryCardInactive: { opacity: 0.7, borderColor: '#334155' },
  balanceSummaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#334155', backgroundColor: '#0f172a' },
  balanceSummaryName: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  balanceSummarySpecialization: { color: '#64748b', fontSize: 11, marginTop: 2 },
  balanceSummaryStatus: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  balanceSummaryStatusText: { fontSize: 11, fontWeight: '600' },
  
  balanceSummaryDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: '#1e293b' },
  balanceSummaryItem: { flex: 1, alignItems: 'center' },
  balanceSummaryDivider: { width: 1, height: 40, backgroundColor: '#334155' },
  balanceSummaryLabel: { color: '#64748b', fontSize: 10, marginBottom: 6 },
  balanceSummaryAmount: { fontSize: 14, fontWeight: '600' },
  
  balanceSummaryFooter: { padding: 12, borderTopWidth: 1, borderTopColor: '#334155', backgroundColor: '#0f172a', flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap', gap: 12 },
  balanceSummaryStat: { color: '#64748b', fontSize: 11 },
  balanceSummaryStatInactive: { color: '#475569', fontSize: 11, fontStyle: 'italic' },
  
  recentPaymentsSection: { marginTop: 8, marginBottom: 20 },
  recentPaymentCard: { backgroundColor: '#1e293b', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#334155' },
  recentPaymentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  recentPaymentSubcontractor: { color: '#fff', fontSize: 13, fontWeight: 'bold', flex: 1 },
  recentPaymentDate: { color: '#64748b', fontSize: 10 },
  recentPaymentProject: { color: '#64748b', fontSize: 11, marginBottom: 8 },
  recentPaymentDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recentPaymentAmount: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold' },
  recentPaymentMethod: { color: '#3b82f6', fontSize: 11 },
  recentPaymentRef: { color: '#475569', fontSize: 10, marginTop: 4 },
  
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.5 },
  emptyText: { color: '#64748b', fontSize: 14, marginBottom: 4 },
  emptySubtext: { color: '#475569', fontSize: 12 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 10, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 60, textAlignVertical: 'top' },
  
  statusButtons: { flexDirection: 'row', gap: 8, marginTop: 4 },
  statusButton: { flex: 1, backgroundColor: '#334155', padding: 8, borderRadius: 8, alignItems: 'center' },
  statusButtonActive: { backgroundColor: '#f59e0b' },
  statusButtonText: { color: '#94a3b8', fontSize: 12 },
  statusButtonTextActive: { color: '#fff', fontWeight: 'bold' },
  
  methodButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  methodButton: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  methodButtonActive: { backgroundColor: '#f59e0b' },
  methodButtonText: { color: '#94a3b8', fontSize: 12 },
  methodButtonTextActive: { color: '#fff', fontWeight: 'bold' },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14 },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});