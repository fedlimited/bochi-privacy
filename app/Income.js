import DatePicker from './components/DatePicker';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  FlatList,
} from 'react-native';

const { width, height } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

const calculateVAT = (amount) => (amount * 16) / 100;
const calculateRetention = (amount, percent) => (amount * percent) / 100;
const calculateNetPayable = (grossAmount, retentionPercent) => {
  const vat = calculateVAT(grossAmount);
  const retention = calculateRetention(grossAmount, retentionPercent);
  return grossAmount + vat - retention;
};

const emptyIncome = {
  project_id: 0,
  certificate_no: '',
  date: new Date().toISOString().split('T')[0],
  gross_amount: '',
  retention_percent: '5',
  amount_received: '',
  payment_date: '',
  payment_method: '',
  notes: '',
};

const STATUS_CONFIG = {
  Paid: { color: '#10b981', bg: '#10b98120', label: 'Paid' },
  Partial: { color: '#f59e0b', bg: '#f59e0b20', label: 'Partial' },
  Pending: { color: '#ef4444', bg: '#ef444420', label: 'Pending' },
};

export default function Income({ token, user }) {
  const [income, setIncome] = useState([]);
  const [filteredIncome, setFilteredIncome] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedProjectFilter, setSelectedProjectFilter] = useState(null);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [form, setForm] = useState(emptyIncome);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  
  // New state for searchable project selector
  const [projectSearchModalVisible, setProjectSearchModalVisible] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  
  const [currencySymbol, setCurrencySymbol] = useState('KES');

  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return '0.00';
    const formatted = amount.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${currencySymbol} ${formatted}`;
  }, [currencySymbol]);

  const formatDate = useCallback((dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
  }, []);

  // Filter projects based on search query
  const filteredProjects = useMemo(() => {
    if (!projectSearchQuery.trim()) return projects;
    const query = projectSearchQuery.toLowerCase();
    return projects.filter(project => 
      project.name.toLowerCase().includes(query) ||
      (project.project_no && project.project_no.toLowerCase().includes(query))
    );
  }, [projects, projectSearchQuery]);

  const statistics = useMemo(() => {
    const totalNet = filteredIncome.reduce((sum, item) => 
      sum + item.gross_amount + calculateVAT(item.gross_amount) - calculateRetention(item.gross_amount, item.retention_percent), 0);
    const totalReceived = filteredIncome.reduce((sum, item) => sum + (item.amount_received || 0), 0);
    return {
      totalNet: formatCurrency(totalNet),
      totalReceived: formatCurrency(totalReceived),
      totalPending: formatCurrency(totalNet - totalReceived),
      collectionRate: totalNet > 0 ? ((totalReceived / totalNet) * 100).toFixed(0) : 0,
    };
  }, [filteredIncome, formatCurrency]);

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

  const fetchIncome = async () => {
    try {
      const response = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setIncome(data);
      setFilteredIncome(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load income data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data);
    } catch (error) {}
  };

  useEffect(() => {
    fetchIncome();
    fetchProjects();
    fetchCurrencySettings();
  }, []);

  useEffect(() => {
    let filtered = [...income];
    if (selectedProjectFilter) {
      filtered = filtered.filter(i => i.project_id === selectedProjectFilter);
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(i => 
        i.certificate_no?.toLowerCase().includes(query) ||
        getProjectName(i.project_id).toLowerCase().includes(query)
      );
    }
    filtered.sort((a, b) => {
      switch(sortBy) {
        case 'date_asc': return new Date(a.date) - new Date(b.date);
        case 'date_desc': return new Date(b.date) - new Date(a.date);
        case 'amount_asc': return a.gross_amount - b.gross_amount;
        case 'amount_desc': return b.gross_amount - a.gross_amount;
        default: return 0;
      }
    });
    setFilteredIncome(filtered);
  }, [income, selectedProjectFilter, searchQuery, sortBy]);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([fetchIncome(), fetchProjects(), fetchCurrencySettings()]);
  };

  const getProjectName = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.name : '-';
  };

  const getStatusFromAmount = (grossAmount, retentionPercent, amountReceived) => {
    const net = calculateNetPayable(grossAmount, retentionPercent);
    if (amountReceived >= net) return 'Paid';
    if (amountReceived > 0) return 'Partial';
    return 'Pending';
  };

  const handleSave = async () => {
    if (!form.project_id || !form.certificate_no || !form.gross_amount) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    const grossAmountNum = parseFloat(form.gross_amount);
    const retentionPercentNum = parseFloat(form.retention_percent) || 5;
    const amountReceivedNum = parseFloat(form.amount_received) || 0;
    const status = getStatusFromAmount(grossAmountNum, retentionPercentNum, amountReceivedNum);

    try {
      const payload = {
        project_id: parseInt(form.project_id),
        certificate_no: form.certificate_no,
        date: form.date,
        gross_amount: grossAmountNum,
        retention_percent: retentionPercentNum,
        amount_received: amountReceivedNum,
        payment_date: form.payment_date,
        payment_method: form.payment_method,
        status: status,
        notes: form.notes,
      };

      let response;
      if (editingItem) {
        response = await fetch(`${API_URL}/income/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/income`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingItem ? 'Updated' : 'Added');
        setModalVisible(false);
        resetForm();
        fetchIncome();
      } else {
        const error = await response.json();
        Alert.alert('Error', error.error || 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleDelete = (itemId, certificateNo) => {
    Alert.alert('Delete', `Delete "${certificateNo}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const response = await fetch(`${API_URL}/income/${itemId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            fetchIncome();
          }
        } catch (error) {}
      }}
    ]);
  };

  const resetForm = () => {
    setEditingItem(null);
    setForm({ ...emptyIncome, project_id: 0 });
    setProjectSearchQuery('');
  };

  const openNew = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      project_id: item.project_id,
      certificate_no: item.certificate_no || '',
      date: item.date || new Date().toISOString().split('T')[0],
      gross_amount: item.gross_amount?.toString() || '',
      retention_percent: item.retention_percent?.toString() || '5',
      amount_received: item.amount_received?.toString() || '',
      payment_date: item.payment_date || '',
      payment_method: item.payment_method || '',
      notes: item.notes || '',
    });
    setProjectSearchQuery('');
    setModalVisible(true);
  };

  // Real-time calculations for preview
  const previewGross = parseFloat(form.gross_amount) || 0;
  const previewVAT = calculateVAT(previewGross);
  const previewRetention = calculateRetention(previewGross, parseFloat(form.retention_percent) || 5);
  const previewNet = previewGross + previewVAT - previewRetention;
  const previewBalance = previewNet - (parseFloat(form.amount_received) || 0);

  const renderProjectItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.projectSearchItem}
      onPress={() => {
        setForm({ ...form, project_id: item.id });
        setProjectSearchModalVisible(false);
        setProjectSearchQuery('');
      }}>
      <View style={styles.projectItemContent}>
        <Text style={styles.projectIcon}>🏗️</Text>
        <View style={styles.projectItemText}>
          <Text style={styles.projectName}>{item.name}</Text>
          {item.project_no && (
            <Text style={styles.projectCode}>{item.project_no}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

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
      
      {/* Minimal Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Income Certificates</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNew}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Mini Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Net</Text>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{statistics.totalNet}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Received</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{statistics.totalReceived}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Pending</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{statistics.totalPending}</Text>
        </View>
      </View>

      {/* Search and Filter Bar */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search..."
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
        
        <TouchableOpacity 
          style={[styles.filterChip, showFilterDropdown && styles.activeFilterChip]} 
          onPress={() => {
            setShowFilterDropdown(!showFilterDropdown);
            setShowSortDropdown(false);
          }}>
          <Text style={styles.filterChipText} numberOfLines={1}>
            {selectedProjectFilter ? getProjectName(selectedProjectFilter).substring(0, 15) : 'All Projects'}
          </Text>
          <Text style={styles.filterChipArrow}>▼</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.sortChip, showSortDropdown && styles.activeSortChip]} 
          onPress={() => {
            setShowSortDropdown(!showSortDropdown);
            setShowFilterDropdown(false);
          }}>
          <Text style={styles.sortChipText}>
            {sortBy === 'date_desc' ? 'Latest' : sortBy === 'date_asc' ? 'Oldest' : sortBy === 'amount_desc' ? 'High' : 'Low'}
          </Text>
          <Text style={styles.sortChipArrow}>▼</Text>
        </TouchableOpacity>
      </View>

      {/* Results Count */}
      <Text style={styles.countText}>{filteredIncome.length} certificates</Text>

      {/* MAIN TABLE */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScroll}>
        <View>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 160 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Cert No</Text>
            <Text style={[styles.headerCell, { width: 70 }]}>Date</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Gross</Text>
            <Text style={[styles.headerCell, { width: 90, textAlign: 'right' }]}>VAT(16%)</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Net</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Received</Text>
            <Text style={[styles.headerCell, { width: 80 }]}>Status</Text>
            <Text style={[styles.headerCell, { width: 70 }]}>Actions</Text>
          </View>

          {/* Table Body */}
          <ScrollView 
            style={styles.tableBody}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredIncome.map((item) => {
              const vat = calculateVAT(item.gross_amount);
              const net = item.gross_amount + vat - calculateRetention(item.gross_amount, item.retention_percent);
              const statusStyle = STATUS_CONFIG[item.status] || STATUS_CONFIG.Pending;
              
              return (
                <View key={item.id} style={styles.tableRow}>
                  <Text style={[styles.rowCell, { width: 160 }]} numberOfLines={1}>{getProjectName(item.project_id)}</Text>
                  <Text style={[styles.rowCell, { width: 100, fontFamily: 'monospace' }]} numberOfLines={1}>{item.certificate_no}</Text>
                  <Text style={[styles.rowCell, { width: 70 }]}>{formatDate(item.date)}</Text>
                  <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontFamily: 'monospace' }]}>{formatCurrency(item.gross_amount)}</Text>
                  <Text style={[styles.rowCell, { width: 90, textAlign: 'right', fontFamily: 'monospace', color: '#64748b' }]}>{formatCurrency(vat)}</Text>
                  <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold', color: '#f59e0b' }]}>{formatCurrency(net)}</Text>
                  <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontFamily: 'monospace', color: '#10b981' }]}>{formatCurrency(item.amount_received)}</Text>
                  <View style={[styles.rowCell, { width: 80 }]}>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusText, { color: statusStyle.color }]}>{statusStyle.label}</Text>
                    </View>
                  </View>
                  <View style={[styles.rowCell, { width: 70, flexDirection: 'row', gap: 10 }]}>
                    <TouchableOpacity onPress={() => openEdit(item)}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id, item.certificate_no)}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            
            {filteredIncome.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>💰</Text>
                <Text style={styles.emptyText}>No certificates</Text>
                <TouchableOpacity style={styles.emptyButton} onPress={openNew}>
                  <Text style={styles.emptyButtonText}>+ Add</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </ScrollView>

      {/* Dropdown Overlays - Placed after table so they appear on top */}
      {showFilterDropdown && (
        <TouchableOpacity 
          style={styles.dropdownOverlay} 
          activeOpacity={1} 
          onPress={() => setShowFilterDropdown(false)}>
          <View style={styles.dropdownContainer}>
            <View style={styles.dropdownList}>
              <TouchableOpacity 
                style={[styles.dropdownItem, !selectedProjectFilter && styles.dropdownItemSelected]} 
                onPress={() => { 
                  setSelectedProjectFilter(null); 
                  setShowFilterDropdown(false); 
                }}>
                <Text style={[styles.dropdownText, !selectedProjectFilter && styles.dropdownTextSelected]}>
                  📋 All Projects
                </Text>
              </TouchableOpacity>
              {projects.map(project => (
                <TouchableOpacity 
                  key={project.id} 
                  style={[styles.dropdownItem, selectedProjectFilter === project.id && styles.dropdownItemSelected]} 
                  onPress={() => {
                    setSelectedProjectFilter(project.id);
                    setShowFilterDropdown(false);
                  }}>
                  <Text style={[styles.dropdownText, selectedProjectFilter === project.id && styles.dropdownTextSelected]}>
                    📁 {project.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      )}
      
      {showSortDropdown && (
        <TouchableOpacity 
          style={styles.dropdownOverlay} 
          activeOpacity={1} 
          onPress={() => setShowSortDropdown(false)}>
          <View style={styles.dropdownContainer}>
            <View style={styles.dropdownList}>
              <TouchableOpacity 
                style={[styles.dropdownItem, sortBy === 'date_desc' && styles.dropdownItemSelected]} 
                onPress={() => { setSortBy('date_desc'); setShowSortDropdown(false); }}>
                <Text style={[styles.dropdownText, sortBy === 'date_desc' && styles.dropdownTextSelected]}>🕐 Latest First</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.dropdownItem, sortBy === 'date_asc' && styles.dropdownItemSelected]} 
                onPress={() => { setSortBy('date_asc'); setShowSortDropdown(false); }}>
                <Text style={[styles.dropdownText, sortBy === 'date_asc' && styles.dropdownTextSelected]}>🕐 Oldest First</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.dropdownItem, sortBy === 'amount_desc' && styles.dropdownItemSelected]} 
                onPress={() => { setSortBy('amount_desc'); setShowSortDropdown(false); }}>
                <Text style={[styles.dropdownText, sortBy === 'amount_desc' && styles.dropdownTextSelected]}>💰 Highest Amount</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.dropdownItem, sortBy === 'amount_asc' && styles.dropdownItemSelected]} 
                onPress={() => { setSortBy('amount_asc'); setShowSortDropdown(false); }}>
                <Text style={[styles.dropdownText, sortBy === 'amount_asc' && styles.dropdownTextSelected]}>💰 Lowest Amount</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      )}








      {/* Main Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit' : 'New'} Certificate</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.label}>Project *</Text>
                <TouchableOpacity 
                  style={styles.searchableProjectButton} 
                  onPress={() => setProjectSearchModalVisible(true)}>
                  <Text style={form.project_id ? styles.selectedProjectText : styles.placeholderProjectText}>
                    {form.project_id ? getProjectName(form.project_id) : '🔍 Search and select project...'}
                  </Text>
                  <Text style={styles.searchIcon}>🔍</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Cert No *</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="e.g., INV-001"
                    placeholderTextColor="#64748b"
                    value={form.certificate_no} 
                    onChangeText={(text) => setForm({ ...form, certificate_no: text })} 
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Date</Text>
                  <DatePicker
                    value={form.date}
                    onChange={(date) => setForm({ ...form, date: date })}
                    label=""
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Gross Amount ({currencySymbol}) *</Text>
                  <TextInput 
                    style={styles.input} 
                    keyboardType="numeric" 
                    placeholder="0.00"
                    placeholderTextColor="#64748b"
                    value={form.gross_amount} 
                    onChangeText={(text) => setForm({ ...form, gross_amount: text })} 
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Retention (%)</Text>
                  <TextInput 
                    style={styles.input} 
                    keyboardType="numeric" 
                    placeholder="5"
                    placeholderTextColor="#64748b"
                    value={form.retention_percent} 
                    onChangeText={(text) => setForm({ ...form, retention_percent: text })} 
                  />
                </View>
              </View>

              {/* VAT & Retention Calculation Card */}
              {previewGross > 0 && (
                <View style={styles.calculationCard}>
                  <Text style={styles.calculationTitle}>💰 Financial Breakdown</Text>
                  
                  <View style={styles.calculationRow}>
                    <Text style={styles.calculationLabel}>Gross Amount:</Text>
                    <Text style={styles.calculationValue}>{formatCurrency(previewGross)}</Text>
                  </View>
                  
                  <View style={styles.calculationRow}>
                    <Text style={styles.calculationLabel}>VAT (16%):</Text>
                    <Text style={[styles.calculationValue, { color: '#f59e0b' }]}>+ {formatCurrency(previewVAT)}</Text>
                  </View>
                  
                  <View style={styles.calculationRow}>
                    <Text style={styles.calculationLabel}>Retention ({form.retention_percent || 5}%):</Text>
                    <Text style={[styles.calculationValue, { color: '#ef4444' }]}>- {formatCurrency(previewRetention)}</Text>
                  </View>
                  
                  <View style={[styles.calculationRow, styles.calculationDivider]}>
                    <Text style={styles.calculationLabel}>Net Payable:</Text>
                    <Text style={[styles.calculationValue, { fontWeight: 'bold', color: '#f59e0b' }]}>{formatCurrency(previewNet)}</Text>
                  </View>
                </View>
              )}

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Amount Received</Text>
                  <TextInput 
                    style={styles.input} 
                    keyboardType="numeric" 
                    placeholder="0.00"
                    placeholderTextColor="#64748b"
                    value={form.amount_received} 
                    onChangeText={(text) => setForm({ ...form, amount_received: text })} 
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Payment Date</Text>
                  <DatePicker
                    value={form.payment_date}
                    onChange={(date) => setForm({ ...form, payment_date: date })}
                    label=""
                  />
                </View>
              </View>

              {/* Payment Status Indicator */}
              {previewGross > 0 && (parseFloat(form.amount_received) || 0) > 0 && (
                <View style={styles.statusIndicator}>
                  <Text style={styles.statusIndicatorText}>
                    {previewBalance <= 0 ? '✅ Fully Paid' : `⚠️ Balance Due: ${formatCurrency(previewBalance)}`}
                  </Text>
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>Payment Method</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Bank Transfer, M-Pesa, Cheque, Cash"
                  placeholderTextColor="#64748b"
                  value={form.payment_method} 
                  onChangeText={(text) => setForm({ ...form, payment_method: text })} 
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Notes</Text>
                <TextInput 
                  style={[styles.input, styles.textArea]} 
                  placeholder="Additional notes..."
                  placeholderTextColor="#64748b"
                  multiline 
                  numberOfLines={2} 
                  value={form.notes} 
                  onChangeText={(text) => setForm({ ...form, notes: text })} 
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                  <Text style={styles.saveBtnText}>{editingItem ? 'Update' : 'Create'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>






      {/* Project Search Modal */}
      <Modal 
        visible={projectSearchModalVisible} 
        animationType="slide" 
        transparent={true}>
        <View style={styles.projectSearchOverlay}>
          <View style={styles.projectSearchContainer}>
            <View style={styles.projectSearchHeader}>
              <Text style={styles.projectSearchTitle}>Select Project</Text>
              <TouchableOpacity onPress={() => {
                setProjectSearchModalVisible(false);
                setProjectSearchQuery('');
              }}>
                <Text style={styles.projectSearchClose}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.projectSearchInputContainer}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.projectSearchInput}
                placeholder="Search by project name or code..."
                placeholderTextColor="#64748b"
                value={projectSearchQuery}
                onChangeText={setProjectSearchQuery}
                autoFocus={true}
              />
              {projectSearchQuery !== '' && (
                <TouchableOpacity onPress={() => setProjectSearchQuery('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            
            <FlatList
              data={filteredProjects}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderProjectItem}
              ListEmptyComponent={
                <View style={styles.emptyProjectsState}>
                  <Text style={styles.emptyProjectsIcon}>🏗️</Text>
                  <Text style={styles.emptyProjectsText}>
                    {projectSearchQuery ? 'No projects found' : 'No projects available'}
                  </Text>
                </View>
              }
              style={styles.projectSearchList}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 50 : 30, paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  addButton: { backgroundColor: '#f59e0b', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  
  // Stats Bar
  statsBar: { flexDirection: 'row', backgroundColor: '#1e293b', marginHorizontal: 16, marginBottom: 10, borderRadius: 10, padding: 8 },
  statItem: { flex: 1, alignItems: 'center' },
  statLabel: { color: '#64748b', fontSize: 10 },
  statValue: { fontSize: 13, fontWeight: 'bold', marginTop: 2 },
  
  // Filter Bar
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8, position: 'relative', zIndex: 1 },
  searchBox: { flex: 2, flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 12, marginRight: 6, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 7 },
  clearIcon: { color: '#64748b', fontSize: 12, padding: 4 },
  filterChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  activeFilterChip: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  filterChipText: { color: '#cbd5e1', fontSize: 11, maxWidth: 80 },
  filterChipArrow: { color: '#94a3b8', fontSize: 9 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  activeSortChip: { backgroundColor: '#f59e0b' },
  sortChipText: { color: '#cbd5e1', fontSize: 11 },
  sortChipArrow: { color: '#94a3b8', fontSize: 9 },
  
  countText: { color: '#64748b', fontSize: 10, paddingHorizontal: 16, paddingBottom: 6 },
  
  // Table
  tableScroll: { flex: 1 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  headerCell: { fontSize: 10, fontWeight: '600', color: '#94a3b8' },
  tableBody: { flex: 1 },
  tableRow: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#334155', alignItems: 'center' },
  rowCell: { fontSize: 11, color: '#cbd5e1' },
  
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, alignSelf: 'flex-start' },
  statusText: { fontSize: 10, fontWeight: '600' },
  
  editIcon: { fontSize: 15, color: '#94a3b8' },
  deleteIcon: { fontSize: 15, color: '#f87171' },
  
  emptyState: { paddingVertical: 40, alignItems: 'center' },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyText: { color: '#64748b', fontSize: 12 },
  emptyButton: { backgroundColor: '#f59e0b', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, marginTop: 10 },
  emptyButtonText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  
  // Dropdown Overlay - Full screen overlay that covers everything
  dropdownOverlay: { 
    position: 'absolute', 
    top: 0, 
    left: 0, 
    right: 0, 
    bottom: 0, 
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 1000,
  },
  dropdownContainer: {
    position: 'absolute',
    top: 110,
    left: 16,
    right: 16,
    zIndex: 1001,
  },
  dropdownList: { 
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155',
    maxHeight: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  dropdownItem: { 
    padding: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
  },
  dropdownItemSelected: { backgroundColor: '#f59e0b' },
  dropdownText: { color: '#cbd5e1', fontSize: 13 },
  dropdownTextSelected: { color: '#fff', fontWeight: 'bold' },
  
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  // Searchable Project Button
  searchableProjectButton: { 
    backgroundColor: '#334155', 
    borderRadius: 8, 
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1, 
    borderColor: '#475569' 
  },
  selectedProjectText: { color: '#fff', fontSize: 12 },
  placeholderProjectText: { color: '#64748b', fontSize: 12 },
  
  field: { marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  half: { flex: 1 },
  label: { fontSize: 11, fontWeight: '500', color: '#cbd5e1', marginBottom: 4 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 8, color: '#fff', fontSize: 12, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 50, textAlignVertical: 'top' },
  
  dropdown: { backgroundColor: '#334155', borderRadius: 8, padding: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#475569' },
  dropdownText: { color: '#fff', fontSize: 12, flex: 1 },
  dropdownArrow: { color: '#94a3b8', fontSize: 9 },
  placeholderText: { color: '#64748b' },
  
  modalDropdownList: { backgroundColor: '#1e293b', borderRadius: 8, marginTop: 4, borderWidth: 1, borderColor: '#475569', maxHeight: 200 },
  modalDropdownItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalDropdownText: { color: '#cbd5e1', fontSize: 12 },
  
  // Calculation Card Styles
  calculationCard: { backgroundColor: '#334155', borderRadius: 8, padding: 10, marginBottom: 12 },
  calculationTitle: { fontSize: 11, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8, textAlign: 'center' },
  calculationRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  calculationLabel: { fontSize: 10, color: '#94a3b8' },
  calculationValue: { fontSize: 10, color: '#cbd5e1', fontFamily: 'monospace' },
  calculationDivider: { borderTopWidth: 1, borderTopColor: '#475569', marginTop: 4, paddingTop: 6 },
  
  statusIndicator: { backgroundColor: '#f59e0b20', borderRadius: 6, padding: 8, marginBottom: 12, alignItems: 'center' },
  statusIndicatorText: { fontSize: 11, color: '#f59e0b', fontWeight: 'bold' },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 10, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 10, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  
  // Project Search Modal Styles
  projectSearchOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.95)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  projectSearchContainer: { 
    backgroundColor: '#1e293b', 
    borderRadius: 16, 
    width: width - 32, 
    maxHeight: '80%',
    overflow: 'hidden'
  },
  projectSearchHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  projectSearchTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  projectSearchClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  projectSearchInputContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#334155', 
    margin: 12, 
    paddingHorizontal: 10, 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#475569'
  },
  projectSearchInput: { 
    flex: 1, 
    color: '#fff', 
    fontSize: 12, 
    paddingVertical: 8,
    paddingHorizontal: 6
  },
  projectSearchList: { maxHeight: 400 },
  projectSearchItem: { 
    padding: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  projectItemContent: { flexDirection: 'row', alignItems: 'center' },
  projectIcon: { fontSize: 20, marginRight: 12 },
  projectItemText: { flex: 1 },
  projectName: { fontSize: 13, fontWeight: '500', color: '#fff', marginBottom: 2 },
  projectCode: { fontSize: 11, color: '#94a3b8' },
  emptyProjectsState: { padding: 40, alignItems: 'center' },
  emptyProjectsIcon: { fontSize: 36, marginBottom: 8 },
  emptyProjectsText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
});