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
import DatePicker from './components/DatePicker';
import SearchableDropdown from './components/SearchableDropdown';

const { width, height } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

const expenseCategories = [
  'Subcontractor', 'Supplier', 'Payroll', 'Equipment', 'Transport', 'Labour', 'Administrative', 'Other'
];

const STATUS_CONFIG = {
  Paid: { color: '#10b981', bg: '#10b98120', label: 'Paid' },
  Pending: { color: '#f59e0b', bg: '#f59e0b20', label: 'Pending' },
  Cancelled: { color: '#ef4444', bg: '#ef444420', label: 'Cancelled' },
};

const emptyExpense = {
  project_id: 0,
  project_name: '',
  date: new Date().toISOString().split('T')[0],
  category: 'Other',
  description: '',
  amount: '',
  vat: '',
  payment_method: '',
  status: 'Paid',
  reference: '',
  notes: '',
  subcontractor_id: null,
  subcontractor_name: '',
};

export default function Expenses({ token, user }) {
  const [expenses, setExpenses] = useState([]);
  const [filteredExpenses, setFilteredExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [subcontractors, setSubcontractors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  
  // Search and Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectFilter, setSelectedProjectFilter] = useState(null);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState(null);
  
  // Dropdown visibility states for filter chips
  const [showProjectSearch, setShowProjectSearch] = useState(false);
  const [showCategorySearch, setShowCategorySearch] = useState(false);
  const [showStatusSearch, setShowStatusSearch] = useState(false);
  const [projectSearchText, setProjectSearchText] = useState('');
  const [categorySearchText, setCategorySearchText] = useState('');
  const [statusSearchText, setStatusSearchText] = useState('');
  
  const [form, setForm] = useState(emptyExpense);
  const [showSubcontractorDropdown, setShowSubcontractorDropdown] = useState(false);
  const [showCategoryModalDropdown, setShowCategoryModalDropdown] = useState(false);
  const [sortBy, setSortBy] = useState('date_desc');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  
  // Search modal states
  const [projectSearchModalVisible, setProjectSearchModalVisible] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [subcontractorSearchModalVisible, setSubcontractorSearchModalVisible] = useState(false);
  const [subcontractorSearchQuery, setSubcontractorSearchQuery] = useState('');
  
  const [currencySymbol, setCurrencySymbol] = useState('KES');

  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  }, [currencySymbol]);

  const formatDate = useCallback((dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  // Filtered lists for searchable dropdowns
  const filteredProjectsForFilter = useMemo(() => {
    if (!projectSearchText) return projects;
    const query = projectSearchText.toLowerCase();
    return projects.filter(p => p.name.toLowerCase().includes(query));
  }, [projects, projectSearchText]);

  const filteredCategoriesForFilter = useMemo(() => {
    if (!categorySearchText) return expenseCategories;
    const query = categorySearchText.toLowerCase();
    return expenseCategories.filter(c => c.toLowerCase().includes(query));
  }, [categorySearchText]);

  const filteredStatusForFilter = useMemo(() => {
    const statuses = Object.keys(STATUS_CONFIG);
    if (!statusSearchText) return statuses;
    const query = statusSearchText.toLowerCase();
    return statuses.filter(s => s.toLowerCase().includes(query));
  }, [statusSearchText]);

  const filteredProjects = useMemo(() => {
    if (!projectSearchQuery.trim()) return projects;
    const query = projectSearchQuery.toLowerCase();
    return projects.filter(project => 
      project.name.toLowerCase().includes(query) ||
      (project.project_no && project.project_no.toLowerCase().includes(query))
    );
  }, [projects, projectSearchQuery]);

  const filteredSubcontractors = useMemo(() => {
    if (!subcontractorSearchQuery.trim()) return subcontractors;
    const query = subcontractorSearchQuery.toLowerCase();
    return subcontractors.filter(sub => 
      sub.name.toLowerCase().includes(query) ||
      (sub.specialization && sub.specialization.toLowerCase().includes(query))
    );
  }, [subcontractors, subcontractorSearchQuery]);

  const statistics = useMemo(() => {
    const totalAmount = filteredExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalVAT = filteredExpenses.reduce((sum, item) => sum + (item.vat || 0), 0);
    const totalWithVAT = totalAmount + totalVAT;
    return {
      totalAmount: formatCurrency(totalAmount),
      totalVAT: formatCurrency(totalVAT),
      totalWithVAT: formatCurrency(totalWithVAT),
      count: filteredExpenses.length,
    };
  }, [filteredExpenses, formatCurrency]);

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

  const fetchExpenses = async () => {
    try {
      const response = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setExpenses(data);
      setFilteredExpenses(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to load expenses');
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

  const fetchSubcontractors = async () => {
    try {
      const response = await fetch(`${API_URL}/subcontractors`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setSubcontractors(data);
    } catch (error) {}
  };

  useEffect(() => {
    fetchExpenses();
    fetchProjects();
    fetchSubcontractors();
    fetchCurrencySettings();
  }, []);

  useEffect(() => {
    let filtered = [...expenses];
    
    if (selectedProjectFilter) {
      filtered = filtered.filter(e => e.project_id === selectedProjectFilter);
    }
    
    if (selectedStatusFilter) {
      filtered = filtered.filter(e => e.status === selectedStatusFilter);
    }
    
    if (selectedCategoryFilter) {
      filtered = filtered.filter(e => e.category === selectedCategoryFilter);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(e => 
        e.description?.toLowerCase().includes(query) ||
        e.reference?.toLowerCase().includes(query) ||
        getProjectName(e.project_id).toLowerCase().includes(query) ||
        (e.subcontractor_name && e.subcontractor_name.toLowerCase().includes(query))
      );
    }
    
    filtered.sort((a, b) => {
      switch(sortBy) {
        case 'date_asc': return new Date(a.date) - new Date(b.date);
        case 'date_desc': return new Date(b.date) - new Date(a.date);
        case 'amount_asc': return (a.amount || 0) - (b.amount || 0);
        case 'amount_desc': return (b.amount || 0) - (a.amount || 0);
        default: return 0;
      }
    });
    
    setFilteredExpenses(filtered);
  }, [expenses, selectedProjectFilter, selectedStatusFilter, selectedCategoryFilter, searchQuery, sortBy]);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([fetchExpenses(), fetchProjects(), fetchSubcontractors(), fetchCurrencySettings()]);
  };

  const getProjectName = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.name : '-';
  };

  const getSubcontractorName = (subId) => {
    const sub = subcontractors.find(s => s.id === subId);
    return sub ? sub.name : '';
  };

  const handleSave = async () => {
    if (!form.project_id || !form.description || !form.amount) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    const amountNum = parseFloat(form.amount);
    const vatNum = parseFloat(form.vat) || amountNum * 0.16;

    try {
      const payload = {
        project_id: parseInt(form.project_id),
        project_name: getProjectName(form.project_id),
        date: form.date,
        category: form.category,
        description: form.description,
        amount: amountNum,
        vat: vatNum,
        payment_method: form.payment_method,
        status: form.status,
        reference: form.reference,
        subcontractor_id: form.subcontractor_id ? parseInt(form.subcontractor_id) : null,
      };

      let response;
      if (editingItem) {
        response = await fetch(`${API_URL}/expenses/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/expenses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingItem ? 'Expense updated' : 'Expense added');
        setModalVisible(false);
        resetForm();
        fetchExpenses();
      } else {
        Alert.alert('Error', 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleDelete = (itemId, description) => {
    Alert.alert('Delete', `Delete "${description.substring(0, 30)}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const response = await fetch(`${API_URL}/expenses/${itemId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            fetchExpenses();
          }
        } catch (error) {}
      }}
    ]);
  };

  const resetForm = () => {
    setEditingItem(null);
    setForm({ ...emptyExpense, project_id: 0 });
    setProjectSearchQuery('');
    setSubcontractorSearchQuery('');
  };

  const openNew = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      project_id: item.project_id,
      project_name: item.project_name || '',
      date: item.date || new Date().toISOString().split('T')[0],
      category: item.category || 'Other',
      description: item.description || '',
      amount: item.amount?.toString() || '',
      vat: item.vat?.toString() || '',
      payment_method: item.payment_method || '',
      status: item.status || 'Paid',
      reference: item.reference || '',
      notes: item.notes || '',
      subcontractor_id: item.subcontractor_id?.toString() || null,
      subcontractor_name: item.subcontractor_name || '',
    });
    setModalVisible(true);
  };

  const renderProjectItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.searchItem}
      onPress={() => {
        setForm({ ...form, project_id: item.id, project_name: item.name });
        setProjectSearchModalVisible(false);
        setProjectSearchQuery('');
      }}>
      <View style={styles.searchItemContent}>
        <Text style={styles.searchItemIcon}>🏗️</Text>
        <View style={styles.searchItemText}>
          <Text style={styles.searchItemTitle}>{item.name}</Text>
          {item.project_no && <Text style={styles.searchItemSubtitle}>{item.project_no}</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderSubcontractorItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.searchItem}
      onPress={() => {
        setForm({ ...form, subcontractor_id: item.id, subcontractor_name: item.name });
        setSubcontractorSearchModalVisible(false);
        setSubcontractorSearchQuery('');
      }}>
      <View style={styles.searchItemContent}>
        <Text style={styles.searchItemIcon}>👷</Text>
        <View style={styles.searchItemText}>
          <Text style={styles.searchItemTitle}>{item.name}</Text>
          {item.specialization && <Text style={styles.searchItemSubtitle}>{item.specialization}</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );

  const previewAmount = parseFloat(form.amount) || 0;
  const previewVAT = parseFloat(form.vat) || previewAmount * 0.16;
  const previewTotal = previewAmount + previewVAT;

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
        <Text style={styles.title}>Expenses</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNew}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statsScroll}>
        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>{statistics.totalWithVAT}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Search and Filter Bar - with searchable dropdowns */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search expenses..."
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

      {/* Filter Chips Row with Searchable Dropdowns */}
      <View style={styles.filterChipsRow}>
        {/* Project Filter - Searchable */}
        <TouchableOpacity style={styles.filterChip} onPress={() => setShowProjectSearch(!showProjectSearch)}>
          <Text style={styles.filterChipText}>
            {selectedProjectFilter ? getProjectName(selectedProjectFilter).substring(0, 12) : 'All Projects'}
          </Text>
          <Text style={styles.filterChipArrow}>▼</Text>
        </TouchableOpacity>
        
        {showProjectSearch && (
          <View style={styles.searchDropdownContainer}>
            <View style={styles.searchDropdownHeader}>
              <Text style={styles.searchDropdownTitle}>Select Project</Text>
              <TouchableOpacity onPress={() => setShowProjectSearch(false)}>
                <Text style={styles.searchDropdownClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchDropdownInput}
              placeholder="Search project..."
              placeholderTextColor="#64748b"
              value={projectSearchText}
              onChangeText={setProjectSearchText}
              autoFocus={true}
            />
            <ScrollView style={styles.searchDropdownList}>
              <TouchableOpacity style={styles.searchDropdownItem} onPress={() => {
                setSelectedProjectFilter(null);
                setShowProjectSearch(false);
                setProjectSearchText('');
              }}>
                <Text style={styles.searchDropdownItemText}>All Projects</Text>
              </TouchableOpacity>
              {filteredProjectsForFilter.map(project => (
                <TouchableOpacity key={project.id} style={styles.searchDropdownItem} onPress={() => {
                  setSelectedProjectFilter(project.id);
                  setShowProjectSearch(false);
                  setProjectSearchText('');
                }}>
                  <Text style={styles.searchDropdownItemText}>{project.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Category Filter - Searchable */}
        <TouchableOpacity style={styles.filterChip} onPress={() => setShowCategorySearch(!showCategorySearch)}>
          <Text style={styles.filterChipText}>{selectedCategoryFilter || 'Category'}</Text>
          <Text style={styles.filterChipArrow}>▼</Text>
        </TouchableOpacity>
        
        {showCategorySearch && (
          <View style={styles.searchDropdownContainer}>
            <View style={styles.searchDropdownHeader}>
              <Text style={styles.searchDropdownTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategorySearch(false)}>
                <Text style={styles.searchDropdownClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchDropdownInput}
              placeholder="Search category..."
              placeholderTextColor="#64748b"
              value={categorySearchText}
              onChangeText={setCategorySearchText}
              autoFocus={true}
            />
            <ScrollView style={styles.searchDropdownList}>
              <TouchableOpacity style={styles.searchDropdownItem} onPress={() => {
                setSelectedCategoryFilter(null);
                setShowCategorySearch(false);
                setCategorySearchText('');
              }}>
                <Text style={styles.searchDropdownItemText}>All Categories</Text>
              </TouchableOpacity>
              {filteredCategoriesForFilter.map(cat => (
                <TouchableOpacity key={cat} style={styles.searchDropdownItem} onPress={() => {
                  setSelectedCategoryFilter(cat);
                  setShowCategorySearch(false);
                  setCategorySearchText('');
                }}>
                  <Text style={styles.searchDropdownItemText}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Status Filter - Searchable */}
        <TouchableOpacity style={styles.filterChip} onPress={() => setShowStatusSearch(!showStatusSearch)}>
          <Text style={styles.filterChipText}>{selectedStatusFilter || 'Status'}</Text>
          <Text style={styles.filterChipArrow}>▼</Text>
        </TouchableOpacity>
        
        {showStatusSearch && (
          <View style={styles.searchDropdownContainer}>
            <View style={styles.searchDropdownHeader}>
              <Text style={styles.searchDropdownTitle}>Select Status</Text>
              <TouchableOpacity onPress={() => setShowStatusSearch(false)}>
                <Text style={styles.searchDropdownClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchDropdownInput}
              placeholder="Search status..."
              placeholderTextColor="#64748b"
              value={statusSearchText}
              onChangeText={setStatusSearchText}
              autoFocus={true}
            />
            <ScrollView style={styles.searchDropdownList}>
              <TouchableOpacity style={styles.searchDropdownItem} onPress={() => {
                setSelectedStatusFilter(null);
                setShowStatusSearch(false);
                setStatusSearchText('');
              }}>
                <Text style={styles.searchDropdownItemText}>All Status</Text>
              </TouchableOpacity>
              {filteredStatusForFilter.map(status => (
                <TouchableOpacity key={status} style={styles.searchDropdownItem} onPress={() => {
                  setSelectedStatusFilter(status);
                  setShowStatusSearch(false);
                  setStatusSearchText('');
                }}>
                  <Text style={styles.searchDropdownItemText}>{status}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Results Count */}
      <Text style={styles.countText}>{filteredExpenses.length} expenses · Total: {statistics.totalWithVAT}</Text>

      {/* Main Table */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true} style={styles.tableScroll}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 90 }]}>Date</Text>
            <Text style={[styles.headerCell, { width: 160 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Category</Text>
            <Text style={[styles.headerCell, { width: 140 }]}>Description</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Amount</Text>
            <Text style={[styles.headerCell, { width: 90, textAlign: 'right' }]}>VAT</Text>
            <Text style={[styles.headerCell, { width: 110, textAlign: 'right' }]}>Total</Text>
            <Text style={[styles.headerCell, { width: 110 }]}>Method</Text>
            <Text style={[styles.headerCell, { width: 80 }]}>Status</Text>
            <Text style={[styles.headerCell, { width: 60 }]}>Actions</Text>
          </View>

          <ScrollView 
            style={styles.tableBody}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredExpenses.map((item) => {
              const total = (item.amount || 0) + (item.vat || 0);
              const statusStyle = STATUS_CONFIG[item.status] || STATUS_CONFIG.Pending;
              
              return (
                <View key={item.id} style={styles.tableRow}>
                  <Text style={[styles.rowCell, { width: 90 }]}>{formatDate(item.date)}</Text>
                  <Text style={[styles.rowCell, { width: 160 }]} numberOfLines={1}>{getProjectName(item.project_id)}</Text>
                  <Text style={[styles.rowCell, { width: 100 }]}>{item.category}</Text>
                  <Text style={[styles.rowCell, { width: 140 }]} numberOfLines={2}>{item.description}</Text>
                  <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontFamily: 'monospace' }]}>{formatCurrency(item.amount)}</Text>
                  <Text style={[styles.rowCell, { width: 90, textAlign: 'right', fontFamily: 'monospace', color: '#64748b' }]}>{formatCurrency(item.vat)}</Text>
                  <Text style={[styles.rowCell, { width: 110, textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold', color: '#f59e0b' }]}>{formatCurrency(total)}</Text>
                  <Text style={[styles.rowCell, { width: 110 }]} numberOfLines={1}>{item.payment_method || '-'}</Text>
                  <View style={[styles.rowCell, { width: 80 }]}>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusText, { color: statusStyle.color }]}>{statusStyle.label}</Text>
                    </View>
                  </View>
                  <View style={[styles.rowCell, { width: 60, flexDirection: 'row', gap: 8 }]}>
                    <TouchableOpacity onPress={() => openEdit(item)}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item.id, item.description)}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            
            {filteredExpenses.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>💸</Text>
                <Text style={styles.emptyText}>No expenses found</Text>
                <TouchableOpacity style={styles.emptyButton} onPress={openNew}>
                  <Text style={styles.emptyButtonText}>+ Add Expense</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit' : 'New'} Expense</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.label}>Project *</Text>
                <TouchableOpacity 
                  style={styles.searchableButton} 
                  onPress={() => setProjectSearchModalVisible(true)}>
                  <Text style={form.project_id ? styles.selectedText : styles.placeholderText}>
                    {form.project_id ? getProjectName(form.project_id) : '🔍 Search and select project...'}
                  </Text>
                  <Text style={styles.searchIconSmall}>🔍</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Date *</Text>
                  <DatePicker
                    value={form.date}
                    onChange={(newDate) => setForm({ ...form, date: newDate })}
                    label=""
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Category *</Text>
                  <TouchableOpacity style={styles.dropdown} onPress={() => setShowCategoryModalDropdown(!showCategoryModalDropdown)}>
                    <Text style={styles.dropdownText}>{form.category}</Text>
                    <Text style={styles.dropdownArrow}>▼</Text>
                  </TouchableOpacity>
                  {showCategoryModalDropdown && (
                    <View style={styles.modalDropdownList}>
                      {expenseCategories.map(cat => (
                        <TouchableOpacity key={cat} style={styles.modalDropdownItem} onPress={() => {
                          setForm({ ...form, category: cat });
                          setShowCategoryModalDropdown(false);
                        }}>
                          <Text style={styles.modalDropdownText}>{cat}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>

              {form.category === 'Subcontractor' && (
                <View style={styles.field}>
                  <Text style={styles.label}>Subcontractor</Text>
                  <TouchableOpacity 
                    style={styles.searchableButton} 
                    onPress={() => setSubcontractorSearchModalVisible(true)}>
                    <Text style={form.subcontractor_id ? styles.selectedText : styles.placeholderText}>
                      {form.subcontractor_id ? form.subcontractor_name : '🔍 Search subcontractor...'}
                    </Text>
                    <Text style={styles.searchIconSmall}>🔍</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>Description *</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Expense description"
                  placeholderTextColor="#64748b"
                  value={form.description} 
                  onChangeText={(text) => setForm({ ...form, description: text })} 
                />
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Amount ({currencySymbol}) *</Text>
                  <TextInput 
                    style={styles.input} 
                    keyboardType="numeric" 
                    placeholder="0.00"
                    placeholderTextColor="#64748b"
                    value={form.amount} 
                    onChangeText={(text) => setForm({ ...form, amount: text })} 
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>VAT ({currencySymbol})</Text>
                  <TextInput 
                    style={styles.input} 
                    keyboardType="numeric" 
                    placeholder="Auto-calculated"
                    placeholderTextColor="#64748b"
                    value={form.vat} 
                    onChangeText={(text) => setForm({ ...form, vat: text })} 
                  />
                </View>
              </View>

              {previewAmount > 0 && (
                <View style={styles.calculationCard}>
                  <Text style={styles.calculationTitle}>💰 Financial Breakdown</Text>
                  <View style={styles.calculationRow}>
                    <Text style={styles.calculationLabel}>Amount:</Text>
                    <Text style={styles.calculationValue}>{formatCurrency(previewAmount)}</Text>
                  </View>
                  <View style={styles.calculationRow}>
                    <Text style={styles.calculationLabel}>VAT:</Text>
                    <Text style={[styles.calculationValue, { color: '#f59e0b' }]}>+ {formatCurrency(previewVAT)}</Text>
                  </View>
                  <View style={[styles.calculationRow, styles.calculationDivider]}>
                    <Text style={styles.calculationLabel}>Total:</Text>
                    <Text style={[styles.calculationValue, { fontWeight: 'bold', color: '#f59e0b' }]}>{formatCurrency(previewTotal)}</Text>
                  </View>
                </View>
              )}

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Payment Method</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Bank, M-Pesa, Cash"
                    placeholderTextColor="#64748b"
                    value={form.payment_method} 
                    onChangeText={(text) => setForm({ ...form, payment_method: text })} 
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Reference</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="Invoice/Receipt No."
                    placeholderTextColor="#64748b"
                    value={form.reference} 
                    onChangeText={(text) => setForm({ ...form, reference: text })} 
                  />
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Status</Text>
                <View style={styles.statusContainer}>
                  {['Paid', 'Pending', 'Cancelled'].map(status => (
                    <TouchableOpacity
                      key={status}
                      style={[styles.statusOption, form.status === status && styles.statusOptionSelected]}
                      onPress={() => setForm({ ...form, status })}
                    >
                      <Text style={[styles.statusOptionText, form.status === status && styles.statusOptionTextSelected]}>
                        {status}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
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
      <Modal visible={projectSearchModalVisible} animationType="slide" transparent={true}>
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalContainer}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>Select Project</Text>
              <TouchableOpacity onPress={() => { setProjectSearchModalVisible(false); setProjectSearchQuery(''); }}>
                <Text style={styles.searchModalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.searchModalInputContainer}>
              <Text style={styles.searchIconSmall}>🔍</Text>
              <TextInput
                style={styles.searchModalInput}
                placeholder="Search by project name..."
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
                <View style={styles.emptySearchState}>
                  <Text style={styles.emptySearchIcon}>🏗️</Text>
                  <Text style={styles.emptySearchText}>No projects found</Text>
                </View>
              }
              style={styles.searchModalList}
            />
          </View>
        </View>
      </Modal>

      {/* Subcontractor Search Modal */}
      <Modal visible={subcontractorSearchModalVisible} animationType="slide" transparent={true}>
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalContainer}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>Select Subcontractor</Text>
              <TouchableOpacity onPress={() => { setSubcontractorSearchModalVisible(false); setSubcontractorSearchQuery(''); }}>
                <Text style={styles.searchModalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.searchModalInputContainer}>
              <Text style={styles.searchIconSmall}>🔍</Text>
              <TextInput
                style={styles.searchModalInput}
                placeholder="Search by name or specialization..."
                placeholderTextColor="#64748b"
                value={subcontractorSearchQuery}
                onChangeText={setSubcontractorSearchQuery}
                autoFocus={true}
              />
              {subcontractorSearchQuery !== '' && (
                <TouchableOpacity onPress={() => setSubcontractorSearchQuery('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            <FlatList
              data={filteredSubcontractors}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderSubcontractorItem}
              ListEmptyComponent={
                <View style={styles.emptySearchState}>
                  <Text style={styles.emptySearchIcon}>👷</Text>
                  <Text style={styles.emptySearchText}>No subcontractors found</Text>
                </View>
              }
              style={styles.searchModalList}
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
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 50 : 30, paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  addButton: { backgroundColor: '#f59e0b', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  
  statsScroll: { marginHorizontal: 16, marginBottom: 8 },
  statsBar: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 10, padding: 10 },
  statItem: { flex: 1, alignItems: 'center' },
  statLabel: { color: '#64748b', fontSize: 10 },
  statValue: { fontSize: 16, fontWeight: 'bold', marginTop: 2 },
  
  filterBar: { paddingHorizontal: 16, paddingBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 12, marginRight: 6, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 7 },
  clearIcon: { color: '#64748b', fontSize: 12, paddingHorizontal: 6 },
  
  filterChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 8, position: 'relative' },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  filterChipText: { color: '#cbd5e1', fontSize: 11 },
  filterChipArrow: { color: '#94a3b8', fontSize: 9 },
  
  searchDropdownContainer: { position: 'absolute', top: 40, left: 16, right: 16, backgroundColor: '#1e293b', borderRadius: 12, borderWidth: 1, borderColor: '#334155', zIndex: 100, maxHeight: 300, overflow: 'hidden' },
  searchDropdownHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  searchDropdownTitle: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  searchDropdownClose: { color: '#94a3b8', fontSize: 16, fontWeight: 'bold', padding: 4 },
  searchDropdownInput: { backgroundColor: '#334155', margin: 12, padding: 8, borderRadius: 8, color: '#fff', fontSize: 12, borderWidth: 1, borderColor: '#475569' },
  searchDropdownList: { maxHeight: 200 },
  searchDropdownItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  searchDropdownItemText: { color: '#cbd5e1', fontSize: 12 },
  
  countText: { color: '#64748b', fontSize: 11, paddingHorizontal: 16, paddingBottom: 6 },
  
  tableScroll: { flex: 1 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  headerCell: { fontSize: 10, fontWeight: '600', color: '#94a3b8' },
  tableBody: { flex: 1 },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#334155', alignItems: 'center' },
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
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  searchableButton: { backgroundColor: '#334155', borderRadius: 8, padding: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#475569' },
  selectedText: { color: '#fff', fontSize: 12 },
  placeholderText: { color: '#64748b', fontSize: 12 },
  searchIconSmall: { fontSize: 12, color: '#64748b' },
  
  field: { marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  half: { flex: 1 },
  label: { fontSize: 11, fontWeight: '500', color: '#cbd5e1', marginBottom: 4 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 8, color: '#fff', fontSize: 12, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 50, textAlignVertical: 'top' },
  
  dropdown: { backgroundColor: '#334155', borderRadius: 8, padding: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#475569' },
  dropdownText: { color: '#fff', fontSize: 12, flex: 1 },
  dropdownArrow: { color: '#94a3b8', fontSize: 9 },
  
  modalDropdownList: { backgroundColor: '#1e293b', borderRadius: 8, marginTop: 4, borderWidth: 1, borderColor: '#475569', maxHeight: 200 },
  modalDropdownItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalDropdownText: { color: '#cbd5e1', fontSize: 12 },
  
  statusContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  statusOption: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#334155' },
  statusOptionSelected: { backgroundColor: '#f59e0b' },
  statusOptionText: { color: '#cbd5e1', fontSize: 11 },
  statusOptionTextSelected: { color: '#fff', fontWeight: 'bold' },
  
  calculationCard: { backgroundColor: '#334155', borderRadius: 8, padding: 10, marginBottom: 12 },
  calculationTitle: { fontSize: 11, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8, textAlign: 'center' },
  calculationRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  calculationLabel: { fontSize: 10, color: '#94a3b8' },
  calculationValue: { fontSize: 10, color: '#cbd5e1', fontFamily: 'monospace' },
  calculationDivider: { borderTopWidth: 1, borderTopColor: '#475569', marginTop: 4, paddingTop: 6 },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 10, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 10, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  
  searchModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  searchModalContainer: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '80%', overflow: 'hidden' },
  searchModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  searchModalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  searchModalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  searchModalInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#334155', margin: 12, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: '#475569' },
  searchModalInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 8, paddingHorizontal: 6 },
  searchModalList: { maxHeight: 400 },
  
  searchItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  searchItemContent: { flexDirection: 'row', alignItems: 'center' },
  searchItemIcon: { fontSize: 20, marginRight: 12 },
  searchItemText: { flex: 1 },
  searchItemTitle: { fontSize: 13, fontWeight: '500', color: '#fff', marginBottom: 2 },
  searchItemSubtitle: { fontSize: 11, color: '#94a3b8' },
  
  emptySearchState: { padding: 40, alignItems: 'center' },
  emptySearchIcon: { fontSize: 36, marginBottom: 8 },
  emptySearchText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
});