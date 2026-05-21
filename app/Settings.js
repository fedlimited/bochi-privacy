import React, { useState, useEffect } from 'react';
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
  Image,
  Modal,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Currency options
const CURRENCIES = [
  { code: 'KES', symbol: 'KES', name: 'Kenyan Shilling' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'UGX', symbol: 'USh', name: 'Uganda Shilling' },
  { code: 'TZS', symbol: 'TSh', name: 'Tanzania Shilling' },
];

export default function Settings({ token, user, onLogout }) {
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    kra_pin: '',
    currency: 'KES',
    logo_url: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setSettings({
          name: data.name || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          kra_pin: data.kra_pin || '',
          currency: data.currency || 'KES',
          logo_url: data.logo_url || null,
        });
        setError('');
      } else {
        setError('Failed to load settings');
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
      setError(err.message || 'Failed to load settings');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSettings();
  };

  const handleSave = async () => {
    try {
      const response = await fetch(`${API_URL}/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: settings.name,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          kra_pin: settings.kra_pin,
          currency: settings.currency,
          logo_url: settings.logo_url,
        }),
      });

      if (response.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
        Alert.alert('Success', 'Settings saved successfully');
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to save settings');
      }
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError('Network error');
    }
  };

  const handleLogoUpload = () => {
    Alert.alert(
      'Upload Logo',
      'Logo upload is available on the web version. For mobile, please use the web interface to upload your company logo.',
      [
        { text: 'OK' },
        {
          text: 'Enter URL',
          onPress: () => {
            Alert.prompt(
              'Enter Logo URL',
              'Paste the URL of your logo image:',
              (url) => {
                if (url && url.trim()) {
                  setSettings({ ...settings, logo_url: url.trim() });
                }
              }
            );
          }
        }
      ]
    );
  };

  const handleBackup = async () => {
    try {
      Alert.alert(
        'Create Backup',
        'This will create a backup of all your data. The backup will be saved to your device storage.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Create Backup',
            onPress: async () => {
              try {
                // Fetch all data from API
                const endpoints = ['/projects', '/income', '/expenses', '/invoices', '/payroll', '/procurement', '/stores', '/subcontractors', '/sitediary'];
                let allData = { settings };
                
                for (const endpoint of endpoints) {
                  const response = await fetch(`${API_URL}${endpoint}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                  });
                  if (response.ok) {
                    allData[endpoint.slice(1)] = await response.json();
                  }
                }
                
                const backupData = JSON.stringify(allData, null, 2);
                const backupKey = `backup_${new Date().toISOString().split('T')[0]}_${Date.now()}`;
                await AsyncStorage.setItem(backupKey, backupData);
                
                // Get all backup keys
                const allKeys = await AsyncStorage.getAllKeys();
                const backupKeys = allKeys.filter(key => key.startsWith('backup_'));
                
                Alert.alert(
                  'Backup Created',
                  `Backup saved to device storage.\n\nBackup ID: ${backupKey}\nTotal backups: ${backupKeys.length}`,
                  [
                    { text: 'OK' },
                    {
                      text: 'View Backups',
                      onPress: () => showBackupList(backupKeys)
                    }
                  ]
                );
              } catch (err) {
                console.error('Backup failed:', err);
                Alert.alert('Error', 'Failed to create backup');
              }
            }
          }
        ]
      );
    } catch (err) {
      console.error('Backup failed:', err);
      Alert.alert('Error', 'Failed to create backup');
    }
  };

  const showBackupList = (backupKeys) => {
    if (backupKeys.length === 0) {
      Alert.alert('No Backups', 'No backups found in storage');
      return;
    }
    
    Alert.alert(
      'Available Backups',
      backupKeys.join('\n'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore Latest',
          onPress: () => restoreBackupData(backupKeys[backupKeys.length - 1])
        },
        {
          text: 'Choose Backup',
          onPress: () => {
            Alert.alert(
              'Select Backup',
              backupKeys.join('\n'),
              [
                { text: 'Cancel', style: 'cancel' },
                ...backupKeys.map(key => ({
                  text: key.split('_').slice(1).join('_'),
                  onPress: () => restoreBackupData(key)
                }))
              ]
            );
          }
        }
      ]
    );
  };

  const restoreBackupData = async (backupKey) => {
    try {
      const backupDataStr = await AsyncStorage.getItem(backupKey);
      if (!backupDataStr) {
        Alert.alert('Error', 'Backup not found');
        return;
      }
      
      const backupData = JSON.parse(backupDataStr);
      
      // Restore settings
      if (backupData.settings) {
        await fetch(`${API_URL}/settings`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(backupData.settings),
        });
      }
      
      Alert.alert('Success', 'Data restored successfully. Please refresh the app.');
      loadSettings();
    } catch (err) {
      console.error('Restore failed:', err);
      Alert.alert('Error', 'Failed to restore backup');
    }
  };

  const handleRestore = async () => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const backupKeys = allKeys.filter(key => key.startsWith('backup_'));
      
      if (backupKeys.length === 0) {
        Alert.alert('No Backups', 'No backups found in storage');
        return;
      }
      
      showBackupList(backupKeys);
    } catch (err) {
      console.error('Restore failed:', err);
      Alert.alert('Error', 'Failed to restore backup');
    }
  };

  const handleReset = async () => {
    Alert.alert(
      '⚠️ Danger Zone',
      'This will DELETE ALL DATA from your account. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All Data',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/reset-all`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
              });
              if (response.ok) {
                Alert.alert('Success', 'All data has been reset');
                loadSettings();
              } else {
                Alert.alert('Error', 'Failed to reset data');
              }
            } catch (err) {
              Alert.alert('Error', 'Network error');
            }
          }
        }
      ]
    );
  };

  const handleLoadSample = async () => {
    Alert.alert(
      'Load Sample Data',
      'This will replace current data with sample data. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load Sample',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/load-sample`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
              });
              if (response.ok) {
                Alert.alert('Success', 'Sample data loaded');
                loadSettings();
              } else {
                Alert.alert('Error', 'Failed to load sample data');
              }
            } catch (err) {
              Alert.alert('Error', 'Network error');
            }
          }
        }
      ]
    );
  };

  const handleCurrencySelect = (currencyCode) => {
    setSettings({ ...settings, currency: currencyCode });
    setCurrencyModalVisible(false);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  // Render General Tab
  const renderGeneralTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* Company Logo */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardIcon}>🏢</Text>
          <Text style={styles.cardTitle}>Company Logo</Text>
        </View>
        <View style={styles.logoSection}>
          {settings.logo_url ? (
            <View style={styles.logoPreviewContainer}>
              <Image source={{ uri: settings.logo_url }} style={styles.logoPreview} />
              <TouchableOpacity
                style={styles.removeLogoBtn}
                onPress={() => setSettings({ ...settings, logo_url: null })}
              >
                <Text style={styles.removeLogoText}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.logoPlaceholder}>
              <Text style={styles.logoPlaceholderText}>No logo uploaded</Text>
            </View>
          )}
          <TouchableOpacity style={styles.uploadBtn} onPress={handleLogoUpload}>
            <Text style={styles.uploadBtnText}>📷 {settings.logo_url ? 'Change' : 'Upload'} Logo</Text>
          </TouchableOpacity>
          <Text style={styles.hintText}>PNG, JPG. Max 500KB. Appears on invoices &amp; POs.</Text>
        </View>
      </View>

      {/* Company Information */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardIcon}>📋</Text>
          <Text style={styles.cardTitle}>Company Information</Text>
        </View>
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Company Name</Text>
          <TextInput
            style={styles.input}
            value={settings.name}
            onChangeText={(text) => setSettings({ ...settings, name: text })}
            placeholder="Enter company name"
            placeholderTextColor="#64748b"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Address</Text>
          <TextInput
            style={styles.input}
            value={settings.address}
            onChangeText={(text) => setSettings({ ...settings, address: text })}
            placeholder="Enter company address"
            placeholderTextColor="#64748b"
            multiline
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            value={settings.phone}
            onChangeText={(text) => setSettings({ ...settings, phone: text })}
            placeholder="Enter phone number"
            placeholderTextColor="#64748b"
            keyboardType="phone-pad"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={settings.email}
            onChangeText={(text) => setSettings({ ...settings, email: text })}
            placeholder="Enter email address"
            placeholderTextColor="#64748b"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>KRA PIN</Text>
          <TextInput
            style={styles.input}
            value={settings.kra_pin}
            onChangeText={(text) => setSettings({ ...settings, kra_pin: text })}
            placeholder="Enter KRA PIN"
            placeholderTextColor="#64748b"
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Currency</Text>
          <TouchableOpacity
            style={styles.currencySelector}
            onPress={() => setCurrencyModalVisible(true)}
          >
            <Text style={styles.currencySelectorText}>
              {CURRENCIES.find(c => c.code === settings.currency)?.symbol || settings.currency}
            </Text>
            <Text style={styles.currencySelectorArrow}>▼</Text>
          </TouchableOpacity>
          <Text style={styles.hintText}>Affects all financial transactions</Text>
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>💾 {saved ? 'Saved ✓' : 'Save Settings'}</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Tips */}
      <View style={[styles.card, styles.tipsCard]}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardIcon}>💡</Text>
          <Text style={styles.cardTitle}>Quick Tips</Text>
        </View>
        <View style={styles.tipsList}>
          <Text style={styles.tipItem}>• Upload your company logo to brand invoices</Text>
          <Text style={styles.tipItem}>• Set your preferred currency - all financial reports update automatically</Text>
          <Text style={styles.tipItem}>• Use "Load Sample Data" to test features with demo data</Text>
          <Text style={styles.tipItem}>• Regular backups are recommended - export your data weekly</Text>
        </View>
      </View>

      {/* Currency Selection Modal */}
      <Modal visible={currencyModalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Currency</Text>
              <TouchableOpacity onPress={() => setCurrencyModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {CURRENCIES.map(currency => (
                <TouchableOpacity
                  key={currency.code}
                  style={[
                    styles.currencyOption,
                    settings.currency === currency.code && styles.currencyOptionActive
                  ]}
                  onPress={() => handleCurrencySelect(currency.code)}
                >
                  <Text style={styles.currencyOptionSymbol}>{currency.symbol}</Text>
                  <View>
                    <Text style={styles.currencyOptionCode}>{currency.code}</Text>
                    <Text style={styles.currencyOptionName}>{currency.name}</Text>
                  </View>
                  {settings.currency === currency.code && (
                    <Text style={styles.currencyOptionCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );

  // Render Backup Tab
  const renderBackupTab = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardIcon}>💾</Text>
          <Text style={styles.cardTitle}>Data Management</Text>
        </View>
        
        <TouchableOpacity style={styles.backupBtn} onPress={handleBackup}>
          <Text style={styles.backupBtnText}>📥 Backup Data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.backupBtn} onPress={handleRestore}>
          <Text style={styles.backupBtnText}>📤 Restore Data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.backupBtn} onPress={handleLoadSample}>
          <Text style={styles.backupBtnText}>📊 Load Sample Data</Text>
        </TouchableOpacity>
        
        <Text style={styles.backupNote}>
          Backups are stored locally on your device using AsyncStorage. 
          Each backup is saved with a date stamp. You can restore from any previous backup.
        </Text>
      </View>
    </ScrollView>
  );

  // Render Danger Tab
  const renderDangerTab = () => (
    <ScrollView style={styles.tabContent}>
      <View style={[styles.card, styles.dangerCard]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardIcon, { color: '#ef4444' }]}>⚠️</Text>
          <Text style={[styles.cardTitle, { color: '#ef4444' }]}>Danger Zone</Text>
        </View>
        
        <Text style={styles.dangerText}>
          These actions are irreversible. Please be careful.
        </Text>
        
        <TouchableOpacity style={styles.dangerBtn} onPress={handleReset}>
          <Text style={styles.dangerBtnText}>🗑️ Reset All Data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Text style={styles.logoutBtnText}>🚪 Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabBarScroll}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'general' && styles.tabActive]}
            onPress={() => setActiveTab('general')}
          >
            <Text style={[styles.tabIcon, activeTab === 'general' && styles.tabIconActive]}>🏢</Text>
            <Text style={[styles.tabText, activeTab === 'general' && styles.tabTextActive]}>General</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.tab, activeTab === 'backup' && styles.tabActive]}
            onPress={() => setActiveTab('backup')}
          >
            <Text style={[styles.tabIcon, activeTab === 'backup' && styles.tabIconActive]}>💾</Text>
            <Text style={[styles.tabText, activeTab === 'backup' && styles.tabTextActive]}>Backup</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.tab, activeTab === 'danger' && styles.tabActive]}
            onPress={() => setActiveTab('danger')}
          >
            <Text style={[styles.tabIcon, activeTab === 'danger' && styles.tabIconActive]}>⚠️</Text>
            <Text style={[styles.tabText, activeTab === 'danger' && styles.tabTextActive]}>Danger</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Error Message */}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Tab Content */}
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
        style={styles.content}
      >
        {activeTab === 'general' && renderGeneralTab()}
        {activeTab === 'backup' && renderBackupTab()}
        {activeTab === 'danger' && renderDangerTab()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  
  tabBar: { backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' },
  tabBarScroll: { flexDirection: 'row', paddingHorizontal: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 6 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#f59e0b' },
  tabIcon: { fontSize: 16, opacity: 0.6 },
  tabIconActive: { opacity: 1 },
  tabText: { fontSize: 13, color: '#94a3b8', fontWeight: '500' },
  tabTextActive: { color: '#f59e0b' },
  
  content: { flex: 1 },
  tabContent: { padding: 16 },
  
  card: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 0.5, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  cardIcon: { fontSize: 20 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#fff' },
  
  logoSection: { alignItems: 'center' },
  logoPreviewContainer: { position: 'relative', marginBottom: 12 },
  logoPreview: { width: 120, height: 60, resizeMode: 'contain', borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  removeLogoBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: '#ef4444', width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  removeLogoText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  logoPlaceholder: { width: 120, height: 60, backgroundColor: '#334155', borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  logoPlaceholderText: { color: '#64748b', fontSize: 10 },
  uploadBtn: { backgroundColor: '#334155', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, marginBottom: 8 },
  uploadBtnText: { color: '#fff', fontSize: 13 },
  
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  
  currencySelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#334155', borderRadius: 8, padding: 12, borderWidth: 1, borderColor: '#475569' },
  currencySelectorText: { color: '#fff', fontSize: 14 },
  currencySelectorArrow: { color: '#64748b', fontSize: 12 },
  
  saveBtn: { backgroundColor: '#f59e0b', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  
  hintText: { fontSize: 10, color: '#64748b', marginTop: 4 },
  
  tipsCard: { backgroundColor: '#1e293b', borderColor: '#f59e0b30' },
  tipsList: { gap: 8 },
  tipItem: { fontSize: 12, color: '#94a3b8', lineHeight: 18 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1e293b', borderRadius: 12, width: width - 32, maxHeight: '80%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalList: { padding: 8 },
  currencyOption: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 8, marginBottom: 4 },
  currencyOptionActive: { backgroundColor: '#f59e0b20' },
  currencyOptionSymbol: { fontSize: 20, width: 40 },
  currencyOptionCode: { fontSize: 14, fontWeight: 'bold', color: '#fff' },
  currencyOptionName: { fontSize: 11, color: '#64748b' },
  currencyOptionCheck: { marginLeft: 'auto', fontSize: 16, color: '#f59e0b', fontWeight: 'bold' },
  
  // Backup Tab Styles
  backupBtn: { backgroundColor: '#334155', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  backupBtnText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  backupNote: { fontSize: 11, color: '#64748b', textAlign: 'center', marginTop: 16 },
  
  // Danger Tab Styles
  dangerCard: { borderColor: '#ef4444', borderWidth: 1 },
  dangerText: { fontSize: 13, color: '#ef4444', marginBottom: 16 },
  dangerBtn: { backgroundColor: '#ef444420', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginBottom: 12, borderWidth: 1, borderColor: '#ef4444' },
  dangerBtnText: { color: '#ef4444', fontSize: 14, fontWeight: '600' },
  logoutBtn: { backgroundColor: '#334155', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  logoutBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  
  errorText: { color: '#ef4444', fontSize: 12, textAlign: 'center', margin: 16 },
});