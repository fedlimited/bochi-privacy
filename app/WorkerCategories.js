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

const CATEGORY_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#6b7280', '#ef4444',
  '#ec4899', '#14b8a6', '#f97316', '#84cc16', '#06b6d4', '#a855f7',
  '#e11d48', '#0ea5e9', '#22c55e', '#eab308', '#64748b'
];

export default function WorkerCategories({ token, user }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ name: '', day_rate: 0, color: '#3b82f6', is_active: true });
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  const [searchQuery, setSearchQuery] = useState('');

  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  }, [currencySymbol]);

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API_URL}/worker-categories`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch categories');
      const data = await response.json();
      console.log('Fetched categories:', data);
      const formattedData = data.map(cat => ({
        id: cat.id,
        name: cat.name,
        day_rate: cat.day_rate,
        color: cat.color,
        is_active: cat.is_active === 1,
        company_id: cat.company_id
      }));
      setCategories(formattedData);
    } catch (error) {
      console.error('Error fetching categories:', error);
      Alert.alert('Error', 'Failed to load worker categories');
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
    fetchCategories();
    fetchCurrencySettings();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([fetchCategories(), fetchCurrencySettings()]);
  };

  // Filter categories based on search query
  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const query = searchQuery.toLowerCase().trim();
    return categories.filter(cat => 
      cat.name.toLowerCase().includes(query) ||
      formatCurrency(cat.day_rate).toLowerCase().includes(query)
    );
  }, [categories, searchQuery]);

  const openNew = () => {
    setEditingItem(null);
    setForm({ name: '', day_rate: 0, color: '#3b82f6', is_active: true });
    setModalVisible(true);
  };

  const openEdit = (category) => {
    console.log('Editing category:', category);
    setEditingItem(category);
    setForm({
      name: category.name,
      day_rate: category.day_rate,
      color: category.color,
      is_active: category.is_active,
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.day_rate) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setLoading(true);
    
    try {
      const payload = {
        name: form.name,
        dayRate: form.day_rate,
        color: form.color,
        isActive: form.is_active,
      };

      console.log('Saving payload:', payload);

      let response;
      if (editingItem) {
        response = await fetch(`${API_URL}/worker-categories/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/worker-categories`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingItem ? 'Category updated' : 'Category created');
        setModalVisible(false);
        fetchCategories();
      } else {
        const error = await response.text();
        console.error('Save error response:', error);
        Alert.alert('Error', 'Failed to save category');
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (categoryId, categoryName) => {
    Alert.alert('Delete', `Delete category "${categoryName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const response = await fetch(`${API_URL}/worker-categories/${categoryId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            Alert.alert('Success', 'Category deleted');
            fetchCategories();
          } else {
            Alert.alert('Error', 'Failed to delete');
          }
        } catch (error) {
          Alert.alert('Error', 'Network error');
        }
      }}
    ]);
  };

  if (loading && categories.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading categories...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Worker Categories</Text>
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
            placeholder="Search by category name or rate..."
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

      {/* Stats */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          {filteredCategories.length} of {categories.length} categories
          {searchQuery ? ` (matching "${searchQuery}")` : ''}
        </Text>
      </View>

      {/* Categories Grid */}
      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      >
        <View style={styles.gridContainer}>
          {filteredCategories.map((category) => (
            <View key={`cat-${category.id}`} style={[styles.categoryCard, { borderLeftColor: category.color, borderLeftWidth: 4 }]}>
              <View style={styles.categoryContent}>
                <View style={styles.categoryHeader}>
                  <View style={[styles.colorDot, { backgroundColor: category.color }]} />
                  <Text style={styles.categoryName}>{category.name}</Text>
                </View>
                <Text style={styles.categoryRate}>{formatCurrency(category.day_rate)} / day</Text>
                <View style={styles.categoryActions}>
                  <TouchableOpacity style={styles.editButton} onPress={() => openEdit(category)}>
                    <Text style={styles.editButtonText}>✏️ Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteButton} onPress={() => handleDelete(category.id, category.name)}>
                    <Text style={styles.deleteButtonText}>🗑️ Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>

        {filteredCategories.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🏷️</Text>
            <Text style={styles.emptyText}>No categories found</Text>
            {searchQuery && (
              <Text style={styles.emptySubtext}>No categories matching "{searchQuery}"</Text>
            )}
            <TouchableOpacity style={styles.emptyButton} onPress={openNew}>
              <Text style={styles.emptyButtonText}>+ Add Category</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit' : 'New'} Category</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={styles.label}>Category Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., Skilled Mason, Carpenter, Electrician"
                  placeholderTextColor="#64748b"
                  value={form.name}
                  onChangeText={(text) => setForm({ ...form, name: text })}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Day Rate ({currencySymbol}) *</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#64748b"
                  value={form.day_rate?.toString()}
                  onChangeText={(text) => setForm({ ...form, day_rate: parseFloat(text) || 0 })}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Color</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorScroll}>
                  <View style={styles.colorContainer}>
                    {CATEGORY_COLORS.map((color, index) => (
                      <TouchableOpacity
                        key={`color-${index}-${color}`}
                        style={[
                          styles.colorOption,
                          { backgroundColor: color },
                          form.color === color && styles.colorOptionSelected,
                        ]}
                        onPress={() => setForm({ ...form, color })}
                      />
                    ))}
                  </View>
                </ScrollView>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
                  {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>{editingItem ? 'Update' : 'Create'}</Text>}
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
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  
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
  
  statsBar: { paddingHorizontal: 16, paddingBottom: 8 },
  statsText: { color: '#64748b', fontSize: 12 },
  
  content: { flex: 1 },
  gridContainer: { paddingHorizontal: 16, paddingBottom: 20, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  
  categoryCard: { 
    width: '48%', 
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    marginBottom: 12, 
    borderWidth: 1, 
    borderColor: '#334155',
    overflow: 'hidden',
  },
  categoryContent: { padding: 12 },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  colorDot: { width: 12, height: 12, borderRadius: 6, marginRight: 8 },
  categoryName: { color: '#fff', fontSize: 14, fontWeight: '500', flex: 1 },
  categoryRate: { color: '#f59e0b', fontSize: 12, fontFamily: 'monospace', marginBottom: 10 },
  categoryActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  editButton: { flex: 1, backgroundColor: '#334155', paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  editButtonText: { color: '#94a3b8', fontSize: 11 },
  deleteButton: { flex: 1, backgroundColor: '#ef444420', paddingVertical: 6, borderRadius: 6, alignItems: 'center' },
  deleteButtonText: { color: '#ef4444', fontSize: 11 },
  
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.5 },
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
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  
  colorScroll: { flexDirection: 'row' },
  colorContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  colorOption: { width: 36, height: 36, borderRadius: 8, borderWidth: 2, borderColor: '#334155' },
  colorOptionSelected: { borderColor: '#fff', transform: [{ scale: 1.05 }] },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});