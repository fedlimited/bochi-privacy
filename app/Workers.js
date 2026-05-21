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
} from 'react-native';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function Workers({ token, user }) {
  const [workers, setWorkers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all', 'project', 'category'
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  
  const [form, setForm] = useState({
    name: '',
    phone: '',
    category_id: null,
    project_id: null,
    day_rate: 0,
    is_active: true,
  });

  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  }, [currencySymbol]);

  const fetchWorkers = async () => {
    try {
      const response = await fetch(`${API_URL}/workers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      const formattedData = data.map(w => ({
        id: w.id,
        name: w.name,
        phone: w.phone,
        category_id: w.category_id,
        project_id: w.project_id,
        day_rate: w.day_rate,
        is_active: w.is_active === 1,
        date_added: w.date_added
      }));
      setWorkers(formattedData);
    } catch (error) {
      console.error('Error fetching workers:', error);
      Alert.alert('Error', 'Failed to load workers');
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setProjects(data);
      }
    } catch (error) {}
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API_URL}/worker-categories`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      }
    } catch (error) {}
  };

  const fetchCurrency = async () => {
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

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([
      fetchWorkers(),
      fetchProjects(),
      fetchCategories(),
      fetchCurrency(),
    ]);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAllData();
  };

  const getCategoryName = (categoryId) => {
    const cat = categories.find(c => c.id === categoryId);
    return cat ? cat.name : '-';
  };

  const getCategoryColor = (categoryId) => {
    const cat = categories.find(c => c.id === categoryId);
    return cat ? cat.color : '#64748b';
  };

  const getProjectName = (projectId) => {
    const proj = projects.find(p => p.id === projectId);
    return proj ? proj.name : '-';
  };

  // Filter workers based on search query and filters
  const filteredWorkers = useMemo(() => {
    let filtered = workers.filter(w => w.is_active);
    
    // Apply search query (name, phone, project, category)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(worker => {
        const workerName = worker.name?.toLowerCase() || '';
        const workerPhone = worker.phone?.toLowerCase() || '';
        const projectName = getProjectName(worker.project_id).toLowerCase();
        const categoryName = getCategoryName(worker.category_id).toLowerCase();
        
        return workerName.includes(query) ||
               workerPhone.includes(query) ||
               projectName.includes(query) ||
               categoryName.includes(query);
      });
    }
    
    // Apply project filter
    if (selectedProjectId) {
      filtered = filtered.filter(w => w.project_id === selectedProjectId);
    }
    
    // Apply category filter
    if (selectedCategoryId) {
      filtered = filtered.filter(w => w.category_id === selectedCategoryId);
    }
    
    return filtered;
  }, [workers, searchQuery, selectedProjectId, selectedCategoryId]);

  const handleSave = async () => {
    if (!form.name || !form.phone || !form.category_id || !form.project_id) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        category_id: form.category_id,
        project_id: form.project_id,
        day_rate: form.day_rate,
        is_active: form.is_active ? 1 : 0,
      };

      let response;
      if (editingItem) {
        response = await fetch(`${API_URL}/workers/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/workers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingItem ? 'Worker updated' : 'Worker added');
        setModalVisible(false);
        resetForm();
        fetchAllData();
      } else {
        Alert.alert('Error', 'Failed to save worker');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleDelete = (id, name) => {
    Alert.alert('Delete', `Delete "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const response = await fetch(`${API_URL}/workers/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            Alert.alert('Success', 'Worker deleted');
            fetchAllData();
          } else {
            Alert.alert('Error', 'Failed to delete');
          }
        } catch (error) {
          Alert.alert('Error', 'Network error');
        }
      }}
    ]);
  };

  const resetForm = () => {
    setEditingItem(null);
    setForm({
      name: '',
      phone: '',
      category_id: null,
      project_id: null,
      day_rate: 0,
      is_active: true,
    });
  };

  const openNew = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (worker) => {
    setEditingItem(worker);
    setForm({
      name: worker.name,
      phone: worker.phone,
      category_id: worker.category_id,
      project_id: worker.project_id,
      day_rate: worker.day_rate,
      is_active: worker.is_active,
    });
    setModalVisible(true);
  };

  const selectCategory = () => {
    if (categories.length === 0) {
      Alert.alert('No Categories', 'Please add categories first');
      return;
    }
    Alert.alert('Select Category', 'Choose category',
      categories.map(cat => ({
        text: `${cat.name} (${formatCurrency(cat.day_rate)}/day)`,
        onPress: () => setForm({ ...form, category_id: cat.id, day_rate: cat.day_rate })
      }))
    );
  };

  const selectProject = () => {
    const activeProjects = projects.filter(p => p.status === 'Active');
    if (activeProjects.length === 0) {
      Alert.alert('No Projects', 'Please add active projects first');
      return;
    }
    Alert.alert('Select Project', 'Choose project',
      activeProjects.map(proj => ({
        text: proj.name,
        onPress: () => setForm({ ...form, project_id: proj.id })
      }))
    );
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedProjectId(null);
    setSelectedCategoryId(null);
    setSelectedFilter('all');
  };

  if (loading && workers.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading workers...</Text>
      </View>
    );
  }

  const activeWorkersCount = workers.filter(w => w.is_active).length;
  const filteredCount = filteredWorkers.length;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      <View style={styles.header}>
        <Text style={styles.title}>Workers</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNew}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, phone, project or category..."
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

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterChipsContainer}>
        <TouchableOpacity 
          style={[styles.filterChip, !selectedProjectId && !selectedCategoryId && styles.filterChipActive]} 
          onPress={clearFilters}
        >
          <Text style={[styles.filterChipText, !selectedProjectId && !selectedCategoryId && styles.filterChipTextActive]}>All Workers</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.filterChip, selectedProjectId && styles.filterChipActive]} 
          onPress={() => {
            Alert.alert('Filter by Project', 'Select project', [
              { text: 'Cancel', style: 'cancel' },
              ...projects.filter(p => p.status === 'Active').map(proj => ({
                text: proj.name,
                onPress: () => {
                  setSelectedProjectId(proj.id);
                  setSelectedCategoryId(null);
                }
              }))
            ]);
          }}
        >
          <Text style={[styles.filterChipText, selectedProjectId && styles.filterChipTextActive]}>
            {selectedProjectId ? getProjectName(selectedProjectId) : '📁 By Project'}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.filterChip, selectedCategoryId && styles.filterChipActive]} 
          onPress={() => {
            Alert.alert('Filter by Category', 'Select category', [
              { text: 'Cancel', style: 'cancel' },
              ...categories.map(cat => ({
                text: cat.name,
                onPress: () => {
                  setSelectedCategoryId(cat.id);
                  setSelectedProjectId(null);
                }
              }))
            ]);
          }}
        >
          <Text style={[styles.filterChipText, selectedCategoryId && styles.filterChipTextActive]}>
            {selectedCategoryId ? getCategoryName(selectedCategoryId) : '🏷️ By Category'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Stats */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          {filteredCount} of {activeWorkersCount} active workers
          {searchQuery ? ` (matching "${searchQuery}")` : ''}
        </Text>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      >
        {filteredWorkers.map((worker) => (
          <View key={`worker-${worker.id}`} style={styles.workerCard}>
            <View style={styles.workerHeader}>
              <View>
                <Text style={styles.workerName}>{worker.name}</Text>
                <Text style={styles.workerPhone}>📞 {worker.phone}</Text>
              </View>
              <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(worker.category_id) + '20' }]}>
                <View style={[styles.categoryDot, { backgroundColor: getCategoryColor(worker.category_id) }]} />
                <Text style={[styles.categoryText, { color: getCategoryColor(worker.category_id) }]}>
                  {getCategoryName(worker.category_id)}
                </Text>
              </View>
            </View>
            
            <View style={styles.workerDetails}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Project</Text>
                <Text style={styles.detailValue}>{getProjectName(worker.project_id)}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Day Rate</Text>
                <Text style={[styles.detailValue, styles.rateValue]}>{formatCurrency(worker.day_rate)}</Text>
              </View>
            </View>
            
            <View style={styles.workerActions}>
              <TouchableOpacity style={styles.editButton} onPress={() => openEdit(worker)}>
                <Text style={styles.editButtonText}>✏️ Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(worker.id, worker.name)}>
                <Text style={styles.deleteButtonText}>🗑️ Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {filteredWorkers.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>No workers found</Text>
            {searchQuery && (
              <Text style={styles.emptySubtext}>No workers matching "{searchQuery}"</Text>
            )}
            <TouchableOpacity style={styles.emptyButton} onPress={openNew}>
              <Text style={styles.emptyButtonText}>+ Add Worker</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Add/Edit Modal - keep existing modal code */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit' : 'New'} Worker</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.label}>Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Worker name"
                  placeholderTextColor="#64748b"
                  value={form.name}
                  onChangeText={(text) => setForm({ ...form, name: text })}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Phone *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0712345678"
                  placeholderTextColor="#64748b"
                  keyboardType="phone-pad"
                  value={form.phone}
                  onChangeText={(text) => setForm({ ...form, phone: text })}
                />
              </View>

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Category *</Text>
                  <TouchableOpacity style={styles.selectButton} onPress={selectCategory}>
                    <Text style={form.category_id ? styles.selectedText : styles.placeholderText}>
                      {form.category_id ? getCategoryName(form.category_id) : 'Select category...'}
                    </Text>
                    <Text style={styles.dropdownArrow}>▼</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Project *</Text>
                  <TouchableOpacity style={styles.selectButton} onPress={selectProject}>
                    <Text style={form.project_id ? styles.selectedText : styles.placeholderText}>
                      {form.project_id ? getProjectName(form.project_id) : 'Select project...'}
                    </Text>
                    <Text style={styles.dropdownArrow}>▼</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Day Rate ({currencySymbol})</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#64748b"
                  value={form.day_rate?.toString()}
                  onChangeText={(text) => setForm({ ...form, day_rate: parseFloat(text) || 0 })}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingTop: Platform.OS === 'ios' ? 50 : 30, 
    paddingBottom: 10 
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  addButton: { backgroundColor: '#f59e0b', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  
  searchContainer: { paddingHorizontal: 16, marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 10 },
  clearIcon: { color: '#64748b', fontSize: 16, padding: 4 },
  
  filterChipsContainer: { paddingHorizontal: 16, marginBottom: 12 },
  filterChip: { backgroundColor: '#1e293b', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: '#334155' },
  filterChipActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  filterChipText: { color: '#94a3b8', fontSize: 12 },
  filterChipTextActive: { color: '#fff', fontWeight: '500' },
  
  statsBar: { paddingHorizontal: 16, paddingBottom: 8 },
  statsText: { color: '#64748b', fontSize: 12 },
  
  content: { flex: 1, paddingHorizontal: 16 },
  
  workerCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    padding: 14, 
    marginBottom: 12, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  workerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  workerName: { color: '#fff', fontSize: 15, fontWeight: '600', marginBottom: 2 },
  workerPhone: { color: '#64748b', fontSize: 11 },
  categoryBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  categoryDot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  categoryText: { fontSize: 10, fontWeight: '500' },
  
  workerDetails: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#334155' },
  detailItem: { flex: 1 },
  detailLabel: { color: '#64748b', fontSize: 10, marginBottom: 2 },
  detailValue: { color: '#cbd5e1', fontSize: 12 },
  rateValue: { color: '#f59e0b', fontFamily: 'monospace', fontWeight: 'bold' },
  
  workerActions: { flexDirection: 'row', gap: 10 },
  editButton: { flex: 1, backgroundColor: '#334155', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  editButtonText: { color: '#94a3b8', fontSize: 12 },
  deleteButton: { flex: 1, backgroundColor: '#ef444420', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  deleteButtonText: { color: '#ef4444', fontSize: 12 },
  
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#64748b', fontSize: 14, marginBottom: 4 },
  emptySubtext: { color: '#475569', fontSize: 12, marginBottom: 16 },
  emptyButton: { backgroundColor: '#f59e0b', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  emptyButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  field: { marginBottom: 16 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  half: { flex: 1 },
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  
  selectButton: { 
    backgroundColor: '#334155', 
    borderRadius: 8, 
    padding: 12, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    borderWidth: 1, 
    borderColor: '#475569' 
  },
  selectedText: { color: '#fff', fontSize: 14 },
  placeholderText: { color: '#64748b', fontSize: 14 },
  dropdownArrow: { color: '#94a3b8', fontSize: 12 },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});