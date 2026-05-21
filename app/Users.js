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
  Switch,
  Dimensions,
  Platform,
} from 'react-native';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// All available modules for permissions
const ALL_MODULES = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'projects', label: 'Projects' },
  { id: 'income', label: 'Income' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'vat', label: 'VAT' },
  { id: 'payroll', label: 'Payroll' },
  { id: 'procurement', label: 'Procurement' },
  { id: 'stores', label: 'Stores' },
  { id: 'subcontractors', label: 'Subcontractors' },
  { id: 'sitediary', label: 'Site Diary' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
  { id: 'help', label: 'Help' },
  { id: 'legal', label: 'Legal' },
  { id: 'billing', label: 'Billing' },
];

const emptyUser = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  permissions: ALL_MODULES.map(m => m.id),
  isActive: true,
};

// Helper function to parse permissions from backend
const parsePermissions = (permissions) => {
  if (!permissions) return [];
  if (Array.isArray(permissions)) return permissions;
  if (typeof permissions === 'string') {
    try {
      const parsed = JSON.parse(permissions);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {
      console.error('Failed to parse permissions:', e);
    }
  }
  return [];
};

export default function Users({ token, user: currentUser }) {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('card');
  const [form, setForm] = useState({ ...emptyUser });

  const isAdmin = currentUser?.role === 'admin';

  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return users;
    const query = searchQuery.toLowerCase();
    return users.filter(user => 
      user.name.toLowerCase().includes(query) ||
      user.email.toLowerCase().includes(query) ||
      (user.role && user.role.toLowerCase().includes(query))
    );
  }, [users, searchQuery]);

  const loadUsers = async () => {
    try {
      const response = await fetch(`${API_URL}/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        const parsedUsers = data.map(user => ({
          ...user,
          permissions: parsePermissions(user.permissions)
        }));
        setUsers(parsedUsers);
        setError('');
      } else {
        setError('Failed to load users');
      }
    } catch (err) {
      console.error('Failed to load users:', err);
      setError(err.message || 'Failed to load users');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadUsers();
    } else {
      setIsLoading(false);
    }
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadUsers();
  };

  if (!isAdmin) {
    return (
      <View style={styles.accessDeniedContainer}>
        <Text style={styles.accessDeniedIcon}>🔒</Text>
        <Text style={styles.accessDeniedTitle}>Admin Access Required</Text>
        <Text style={styles.accessDeniedText}>Only administrators can manage users.</Text>
      </View>
    );
  }

  const openNewUser = () => {
    setEditingUser(null);
    setForm({ ...emptyUser, permissions: ALL_MODULES.map(m => m.id) });
    setError('');
    setModalVisible(true);
  };

  const openEditUser = (user) => {
    let permissions = user.permissions;
    if (typeof permissions === 'string') {
      try {
        permissions = JSON.parse(permissions);
      } catch (e) {
        permissions = [];
      }
    }
    if (!Array.isArray(permissions)) {
      permissions = [];
    }
    
    setEditingUser(user);
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      permissions: permissions,
      isActive: user.is_active === 1,
    });
    setError('');
    setModalVisible(true);
  };

  const handleSave = async () => {
    const nonAdminUsersCount = users.filter(u => u.role !== 'admin').length;
    if (!editingUser && nonAdminUsersCount >= 1 && currentUser?.subscription?.plan_name === 'free') {
      Alert.alert(
        '⚠️ Free Plan Limit',
        'Free plan allows only 1 additional user.\n\nYou have reached your limit.\n\nUpgrade to Pro to add more users.'
      );
      return;
    }

    if (!form.name || !form.email) {
      setError('Name and email are required');
      return;
    }

    if (!editingUser && !form.password) {
      setError('Password is required for new users');
      return;
    }

    if (!editingUser && form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    try {
      let response;
      if (editingUser) {
        const permissionsToSend = form.role === 'admin' 
          ? ALL_MODULES.map(m => m.id)
          : form.permissions;
        
        response = await fetch(`${API_URL}/users/${editingUser.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            name: form.name,
            role: form.role,
            permissions: permissionsToSend,
            is_active: form.isActive,
          }),
        });
      } else {
        const permissionsToSend = form.role === 'admin' 
          ? ALL_MODULES.map(m => m.id)
          : form.permissions;
        
        response = await fetch(`${API_URL}/users`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role,
            permissions: permissionsToSend,
          }),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingUser ? 'User updated' : 'User added');
        setModalVisible(false);
        loadUsers();
        setError('');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to save user');
      }
    } catch (err) {
      console.error('Failed to save user:', err);
      setError('Network error');
    }
  };

  const handleDelete = (user) => {
    if (user.id === currentUser?.id) {
      Alert.alert('Error', 'You cannot delete your own account');
      return;
    }

    Alert.alert(
      'Delete User',
      `Are you sure you want to delete ${user.name}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/users/${user.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` },
              });
              if (response.ok) {
                Alert.alert('Success', 'User deleted');
                loadUsers();
              } else {
                Alert.alert('Error', 'Failed to delete user');
              }
            } catch (err) {
              Alert.alert('Error', 'Network error');
            }
          }
        }
      ]
    );
  };

  const togglePermission = (moduleId) => {
    setForm(prev => ({
      ...prev,
      permissions: prev.permissions.includes(moduleId)
        ? prev.permissions.filter(p => p !== moduleId)
        : [...prev.permissions, moduleId]
    }));
  };

  const toggleViewMode = () => {
    setViewMode(prev => prev === 'card' ? 'table' : 'card');
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading users...</Text>
      </View>
    );
  }

  const nonAdminUsersCount = users.filter(u => u.role !== 'admin').length;

  // Render Card View
  const renderCardView = () => (
    <ScrollView 
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      style={styles.cardContainer}
      showsVerticalScrollIndicator={false}
    >
      {filteredUsers.map(user => {
        const isCurrentUser = currentUser?.id === user.id;
        const permissionCount = user.permissions?.length || 0;
        
        return (
          <View key={user.id} style={styles.userCard}>
            <View style={styles.cardHeader}>
              <View style={styles.userInfo}>
                <Text style={styles.cardUserName}>{user.name}</Text>
                <Text style={styles.cardUserEmail}>{user.email}</Text>
              </View>
              <View style={[styles.roleBadge, user.role === 'admin' ? styles.adminBadge : styles.userBadge]}>
                <Text style={[styles.roleText, user.role === 'admin' ? styles.adminRoleText : styles.userRoleText]}>
                  {user.role === 'admin' ? '👑 Admin' : '👤 User'}
                </Text>
              </View>
            </View>
            
            <View style={styles.cardDetails}>
              <View style={styles.cardDetailRow}>
                <Text style={styles.cardDetailLabel}>Status:</Text>
                <View style={[styles.statusBadgeSmall, user.is_active ? styles.activeBadgeSmall : styles.inactiveBadgeSmall]}>
                  <Text style={[styles.statusTextSmall, user.is_active ? styles.activeTextSmall : styles.inactiveTextSmall]}>
                    {user.is_active ? 'Active' : 'Disabled'}
                  </Text>
                </View>
              </View>
              <View style={styles.cardDetailRow}>
                <Text style={styles.cardDetailLabel}>Permissions:</Text>
                <Text style={styles.cardDetailValue}>
                  {user.role === 'admin' ? 'All modules' : `${permissionCount} modules`}
                </Text>
              </View>
            </View>
            
            <View style={styles.cardActions}>
              <TouchableOpacity style={styles.cardEditBtn} onPress={() => openEditUser(user)}>
                <Text style={styles.cardEditBtnText}>✏️ Edit</Text>
              </TouchableOpacity>
              {!isCurrentUser && (
                <TouchableOpacity style={styles.cardDeleteBtn} onPress={() => handleDelete(user)}>
                  <Text style={styles.cardDeleteBtnText}>🗑️ Delete</Text>
                </TouchableOpacity>
              )}
              {isCurrentUser && (
                <Text style={styles.currentUserBadge}>You</Text>
              )}
            </View>
          </View>
        );
      })}

      {filteredUsers.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>👥</Text>
          <Text style={styles.emptyText}>No users found</Text>
          {searchQuery ? (
            <Text style={styles.emptySubtext}>No results matching "{searchQuery}"</Text>
          ) : (
            <TouchableOpacity style={styles.emptyButton} onPress={openNewUser}>
              <Text style={styles.emptyButtonText}>+ Add First User</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );

  // Render Table View
  const renderTableView = () => (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={true}
      style={styles.tableHorizontalScroll}
    >
      <View>
        <View style={styles.tableHeader}>
          <Text style={[styles.headerCell, { width: 110 }]}>Name</Text>
          <Text style={[styles.headerCell, { width: 150 }]}>Email</Text>
          <Text style={[styles.headerCell, { width: 80 }]}>Role</Text>
          <Text style={[styles.headerCell, { width: 75 }]}>Status</Text>
          <Text style={[styles.headerCell, { width: 90 }]}>Permissions</Text>
          <Text style={[styles.headerCell, { width: 70 }]}>Actions</Text>
        </View>

        <ScrollView 
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
          style={styles.tableBodyScroll}
          showsVerticalScrollIndicator={true}
        >
          {filteredUsers.map(user => {
            const isCurrentUser = currentUser?.id === user.id;
            const permissionCount = user.permissions?.length || 0;
            
            return (
              <View key={user.id} style={styles.tableRow}>
                <View style={[styles.rowCell, { width: 110 }]}>
                  <Text style={styles.userName} numberOfLines={1}>{user.name}</Text>
                </View>
                <View style={[styles.rowCell, { width: 150 }]}>
                  <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
                </View>
                <View style={[styles.rowCell, { width: 80 }]}>
                  <View style={[styles.roleBadge, user.role === 'admin' ? styles.adminBadge : styles.userBadge]}>
                    <Text style={[styles.roleText, user.role === 'admin' ? styles.adminRoleText : styles.userRoleText]}>
                      {user.role === 'admin' ? '👑 Admin' : '👤 User'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.rowCell, { width: 75 }]}>
                  <View style={[styles.statusBadge, user.is_active ? styles.activeBadge : styles.inactiveBadge]}>
                    <Text style={[styles.statusText, user.is_active ? styles.activeText : styles.inactiveText]}>
                      {user.is_active ? 'Active' : 'Disabled'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.rowCell, { width: 90 }]}>
                  <Text style={styles.permissionsText}>
                    {user.role === 'admin' ? 'All modules' : `${permissionCount} modules`}
                  </Text>
                </View>
                <View style={[styles.rowCell, { width: 70 }]}>
                  <View style={styles.actionButtons}>
                    <TouchableOpacity onPress={() => openEditUser(user)} style={styles.editBtn}>
                      <Text style={styles.editBtnText}>✏️</Text>
                    </TouchableOpacity>
                    {!isCurrentUser && (
                      <TouchableOpacity onPress={() => handleDelete(user)} style={styles.deleteBtn}>
                        <Text style={styles.deleteBtnText}>🗑️</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}

          {filteredUsers.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyText}>No users found</Text>
              {searchQuery ? (
                <Text style={styles.emptySubtext}>No results matching "{searchQuery}"</Text>
              ) : (
                <TouchableOpacity style={styles.emptyButton} onPress={openNewUser}>
                  <Text style={styles.emptyButtonText}>+ Add First User</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Team Members</Text>
          <TouchableOpacity onPress={loadUsers} style={styles.refreshButton}>
            <Text style={styles.refreshIcon}>🔄</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={[styles.viewToggleBtn, viewMode === 'card' && styles.viewToggleActive]} 
            onPress={() => setViewMode('card')}
          >
            <Text style={[styles.viewToggleIcon, viewMode === 'card' && styles.viewToggleIconActive]}>📇</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.viewToggleBtn, viewMode === 'table' && styles.viewToggleActive]} 
            onPress={() => setViewMode('table')}
          >
            <Text style={[styles.viewToggleIcon, viewMode === 'table' && styles.viewToggleIconActive]}>📊</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addButton} onPress={openNewUser}>
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>{filteredUsers.length} of {users.length} user{users.length !== 1 ? 's' : ''}</Text>
        {currentUser?.subscription?.plan_name === 'free' && (
          <Text style={styles.limitWarning}>⚠️ Free plan: {nonAdminUsersCount}/1 additional users</Text>
        )}
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, email or role..."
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

      {/* Error Message */}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Render appropriate view */}
      {viewMode === 'card' ? renderCardView() : renderTableView()}

      {/* Add/Edit User Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingUser ? 'Edit' : 'Add'} User</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={styles.input}
                value={form.name}
                placeholder="Enter full name"
                placeholderTextColor="#64748b"
                onChangeText={t => setForm({ ...form, name: t })}
              />
              
              <Text style={styles.label}>Email *</Text>
              <TextInput
                style={[styles.input, editingUser && styles.disabledInput]}
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                placeholder="user@company.com"
                placeholderTextColor="#64748b"
                onChangeText={t => setForm({ ...form, email: t })}
                editable={!editingUser}
              />
              {editingUser && <Text style={styles.hintText}>Email cannot be changed</Text>}
              
              {!editingUser && (
                <>
                  <Text style={styles.label}>Password *</Text>
                  <TextInput
                    style={styles.input}
                    secureTextEntry
                    value={form.password}
                    placeholder="••••••"
                    placeholderTextColor="#64748b"
                    onChangeText={t => setForm({ ...form, password: t })}
                  />
                  <Text style={styles.hintText}>Minimum 6 characters</Text>
                </>
              )}
              
              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={styles.label}>Role</Text>
                  <View style={styles.roleSelector}>
                    <TouchableOpacity
                      style={[styles.roleOption, form.role === 'admin' && styles.roleOptionActive]}
                      onPress={() => setForm({ ...form, role: 'admin' })}
                    >
                      <Text style={[styles.roleOptionText, form.role === 'admin' && styles.roleOptionTextActive]}>
                        👑 Admin - Full Access
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.roleOption, form.role === 'user' && styles.roleOptionActive]}
                      onPress={() => setForm({ ...form, role: 'user' })}
                    >
                      <Text style={[styles.roleOptionText, form.role === 'user' && styles.roleOptionTextActive]}>
                        👤 User - Limited Access
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Status</Text>
                  <View style={styles.switchRow}>
                    <Text style={styles.switchLabel}>{form.isActive ? 'Active' : 'Disabled'}</Text>
                    <Switch
                      value={form.isActive}
                      onValueChange={val => setForm({ ...form, isActive: val })}
                      trackColor={{ false: '#334155', true: '#f59e0b' }}
                      thumbColor={form.isActive ? '#fff' : '#94a3b8'}
                    />
                  </View>
                </View>
              </View>
              
              {/* Improved Permissions UI with Vertical Scrolling */}
              {form.role === 'user' && (
                <View style={styles.permissionsSection}>
                  <Text style={styles.sectionTitle}>📋 Module Permissions</Text>
                  <Text style={styles.sectionHint}>Select which modules this user can access</Text>
                  
                  <View style={styles.permissionsGridContainer}>
                    {/* Horizontal Scroll for table columns */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                      <View>
                        {/* Header Row */}
                        <View style={styles.permissionsHeader}>
                          <Text style={[styles.permissionsHeaderText, { width: 140 }]}>Module</Text>
                          <Text style={[styles.permissionsHeaderText, { width: 60, textAlign: 'center' }]}>Access</Text>
                        </View>
                        
                        {/* Vertical Scroll for modules list */}
                        <ScrollView 
                          style={styles.permissionsVerticalScroll}
                          showsVerticalScrollIndicator={true}
                          nestedScrollEnabled={true}
                        >
                          {ALL_MODULES.map(module => (
                            <TouchableOpacity
                              key={module.id}
                              style={styles.permissionRow}
                              onPress={() => togglePermission(module.id)}
                              activeOpacity={0.7}
                            >
                              <View style={[styles.permissionRowContent, { width: 140 }]}>
                                <Text style={styles.permissionRowLabel}>{module.label}</Text>
                              </View>
                              <View style={[styles.permissionRowCheckbox, { width: 60 }]}>
                                <View style={[styles.checkbox, form.permissions.includes(module.id) && styles.checkboxChecked]}>
                                  {form.permissions.includes(module.id) && <Text style={styles.checkboxCheck}>✓</Text>}
                                </View>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    </ScrollView>
                  </View>
                  
                  {/* Selected Count Indicator */}
                  <View style={styles.selectedCountContainer}>
                    <Text style={styles.selectedCountText}>
                      ✓ {form.permissions.length} of {ALL_MODULES.length} modules selected
                    </Text>
                    <TouchableOpacity 
                      style={styles.selectAllButton}
                      onPress={() => {
                        if (form.permissions.length === ALL_MODULES.length) {
                          setForm({ ...form, permissions: [] });
                        } else {
                          setForm({ ...form, permissions: ALL_MODULES.map(m => m.id) });
                        }
                      }}
                    >
                      <Text style={styles.selectAllButtonText}>
                        {form.permissions.length === ALL_MODULES.length ? 'Deselect All' : 'Select All'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                  <Text style={styles.saveBtnText}>{editingUser ? 'Update' : 'Save'}</Text>
                </TouchableOpacity>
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
  
  accessDeniedContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a', padding: 20 },
  accessDeniedIcon: { fontSize: 48, marginBottom: 16, opacity: 0.5 },
  accessDeniedTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  accessDeniedText: { fontSize: 14, color: '#64748b', textAlign: 'center' },
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  refreshButton: { backgroundColor: '#1e293b', padding: 6, borderRadius: 6 },
  refreshIcon: { fontSize: 14 },
  
  viewToggleBtn: { backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  viewToggleActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  viewToggleIcon: { fontSize: 16, color: '#94a3b8' },
  viewToggleIconActive: { color: '#fff' },
  
  addButton: { backgroundColor: '#f59e0b', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  addButtonText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  
  statsBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 8 },
  statsText: { color: '#64748b', fontSize: 12 },
  limitWarning: { color: '#f59e0b', fontSize: 11 },
  
  searchContainer: { paddingHorizontal: 16, marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 10 },
  clearIcon: { color: '#64748b', fontSize: 16, padding: 4 },
  
  errorText: { color: '#ef4444', fontSize: 12, textAlign: 'center', marginHorizontal: 16, marginBottom: 8 },
  
  // Card View Styles
  cardContainer: { flex: 1, paddingHorizontal: 16 },
  userCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 0.5, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  userInfo: { flex: 1 },
  cardUserName: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  cardUserEmail: { color: '#64748b', fontSize: 12 },
  cardDetails: { marginBottom: 12 },
  cardDetailRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  cardDetailLabel: { color: '#94a3b8', fontSize: 12, width: 80 },
  cardDetailValue: { color: '#cbd5e1', fontSize: 12, flex: 1 },
  cardActions: { flexDirection: 'row', gap: 12, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: '#334155' },
  cardEditBtn: { flex: 1, backgroundColor: '#334155', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  cardEditBtnText: { color: '#3b82f6', fontSize: 12, fontWeight: '500' },
  cardDeleteBtn: { flex: 1, backgroundColor: '#ef444420', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  cardDeleteBtnText: { color: '#ef4444', fontSize: 12, fontWeight: '500' },
  currentUserBadge: { color: '#f59e0b', fontSize: 12, fontWeight: '600', alignSelf: 'center' },
  
  statusBadgeSmall: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, alignSelf: 'flex-start' },
  activeBadgeSmall: { backgroundColor: '#10b98120' },
  inactiveBadgeSmall: { backgroundColor: '#ef444420' },
  statusTextSmall: { fontSize: 10, fontWeight: '600' },
  activeTextSmall: { color: '#10b981' },
  inactiveTextSmall: { color: '#ef4444' },
  
  // Table View Styles
  tableHorizontalScroll: { flex: 1 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: '#334155' },
  headerCell: { fontSize: 10, fontWeight: '600', color: '#94a3b8' },
  tableBodyScroll: { flex: 1 },
  tableRow: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: '#334155', alignItems: 'center' },
  rowCell: { paddingHorizontal: 4 },
  userName: { color: '#fff', fontSize: 13, fontWeight: '500' },
  userEmail: { color: '#64748b', fontSize: 11 },
  
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start' },
  adminBadge: { backgroundColor: '#f59e0b20' },
  userBadge: { backgroundColor: '#334155' },
  roleText: { fontSize: 10, fontWeight: '600' },
  adminRoleText: { color: '#f59e0b' },
  userRoleText: { color: '#94a3b8' },
  
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start' },
  activeBadge: { backgroundColor: '#10b98120' },
  inactiveBadge: { backgroundColor: '#ef444420' },
  statusText: { fontSize: 10, fontWeight: '600' },
  activeText: { color: '#10b981' },
  inactiveText: { color: '#ef4444' },
  
  permissionsText: { color: '#64748b', fontSize: 11 },
  
  actionButtons: { flexDirection: 'row', gap: 8 },
  editBtn: { padding: 4 },
  editBtnText: { fontSize: 14, color: '#3b82f6' },
  deleteBtn: { padding: 4 },
  deleteBtnText: { fontSize: 14, color: '#ef4444' },
  
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.5 },
  emptyText: { color: '#64748b', fontSize: 14, marginBottom: 4 },
  emptySubtext: { color: '#475569', fontSize: 12, marginBottom: 16 },
  emptyButton: { backgroundColor: '#f59e0b', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  emptyButtonText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  
  // Improved Permissions Styles
  permissionsSection: {
    marginTop: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b',
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 12,
  },
  permissionsGridContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#334155',
    overflow: 'hidden',
    maxHeight: 320,
  },
  permissionsVerticalScroll: {
    maxHeight: 260,
  },
  permissionsHeader: {
    flexDirection: 'row',
    backgroundColor: '#334155',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#475569',
  },
  permissionsHeaderText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
    backgroundColor: '#0f172a',
  },
  permissionRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  permissionRowLabel: {
    fontSize: 13,
    color: '#cbd5e1',
    fontWeight: '500',
  },
  permissionRowCheckbox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#475569',
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  checkboxCheck: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  selectedCountContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: '#334155',
  },
  selectedCountText: {
    fontSize: 11,
    color: '#64748b',
  },
  selectAllButton: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  selectAllButtonText: {
    fontSize: 11,
    color: '#f59e0b',
    fontWeight: '500',
  },
  
  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569', marginBottom: 4 },
  disabledInput: { opacity: 0.5 },
  hintText: { fontSize: 10, color: '#64748b', marginBottom: 8 },
  
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  half: { flex: 1 },
  
  roleSelector: { gap: 8, marginTop: 4 },
  roleOption: { backgroundColor: '#334155', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#475569' },
  roleOptionActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  roleOptionText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  roleOptionTextActive: { color: '#fff', fontWeight: '600' },
  
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  switchLabel: { color: '#cbd5e1', fontSize: 14 },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});