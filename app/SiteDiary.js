import React, { useState, useEffect, useCallback } from 'react';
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
  Animated,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import SearchableDropdown from './components/SearchableDropdown';
import DatePicker from './components/DatePicker';

const { width, height } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

const weatherOptions = [
  { value: 'sunny', label: 'Sunny', icon: '☀️', temp: 28, gradient: ['#f59e0b', '#fbbf24'] },
  { value: 'partly-cloudy', label: 'Partly Cloudy', icon: '⛅', temp: 25, gradient: ['#94a3b8', '#cbd5e1'] },
  { value: 'cloudy', label: 'Cloudy', icon: '☁️', temp: 22, gradient: ['#64748b', '#94a3b8'] },
  { value: 'light-rain', label: 'Light Rain', icon: '🌦️', temp: 20, gradient: ['#3b82f6', '#60a5fa'] },
  { value: 'heavy-rain', label: 'Heavy Rain', icon: '🌧️', temp: 18, gradient: ['#2563eb', '#3b82f6'] },
  { value: 'windy', label: 'Windy', icon: '💨', temp: 23, gradient: ['#06b6d4', '#22d3ee'] },
  { value: 'stormy', label: 'Stormy', icon: '⛈️', temp: 19, gradient: ['#8b5cf6', '#a78bfa'] },
  { value: 'foggy', label: 'Foggy', icon: '🌫️', temp: 15, gradient: ['#475569', '#64748b'] },
];

const statusConfig = {
  Draft: { bg: '#f59e0b', color: '#fff', icon: '📝', lightBg: '#fef3c7' },
  Submitted: { bg: '#3b82f6', color: '#fff', icon: '📤', lightBg: '#dbeafe' },
  Approved: { bg: '#10b981', color: '#fff', icon: '✅', lightBg: '#d1fae5' },
};

export default function SiteDiary({ token, user }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [entries, setEntries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [subcontractors, setSubcontractors] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  const [fadeAnim] = useState(new Animated.Value(0));
  
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [viewingEntry, setViewingEntry] = useState(null);
  const [activeTab, setActiveTab] = useState('basic');
  const [showAdd, setShowAdd] = useState({ worker: false, sub: false, activity: false, delivery: false, incident: false });
  
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    project_id: null,
    project_name: '',
    weather: { condition: 'sunny', temp: 28 },
    activities: [],
    deliveries: [],
    incidents: [],
    site_workers: [],
    site_subcontractors: [],
    summary: { workDone: '', plansTomorrow: '', challenges: '' },
    status: 'Draft',
  });
  
  const [newWorker, setNewWorker] = useState({ name: '', role: '', checkIn: '08:00', checkOut: '17:00' });
  const [selectedWorkerId, setSelectedWorkerId] = useState(null);
  const [selectedSubcontractorId, setSelectedSubcontractorId] = useState(null);
  const [newSubcontractor, setNewSubcontractor] = useState({ name: '', task: '', workersCount: 1, checkIn: '08:00', checkOut: '17:00' });
  const [newActivity, setNewActivity] = useState({ description: '', location: '', startTime: '08:00', endTime: '17:00', workersCount: 1, supervisor: '' });
  const [newDelivery, setNewDelivery] = useState({ itemName: '', quantity: '1', unit: 'pieces', supplier: '', receivedBy: '' });
  const [newIncident, setNewIncident] = useState({ type: 'near-miss', description: '', severity: 'medium', actionTaken: '' });
  
  const projectItems = projects.filter(p => p.status === 'Active').map(p => ({ value: p.id, label: p.name }));
  const workerItems = workers.filter(w => w.is_active === 1).map(w => ({ value: w.id, label: w.name }));
  const subcontractorItems = subcontractors.map(s => ({ value: s.id, label: s.name }));
  
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  
  const getWeatherIcon = (condition) => weatherOptions.find(w => w.value === condition)?.icon || '☀️';
  const getWeatherGradient = (condition) => weatherOptions.find(w => w.value === condition)?.gradient || ['#f59e0b', '#fbbf24'];
  
  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);
  
  const fetchData = async () => {
    setLoading(true);
    try {
      const [projectsRes, entriesRes, workersRes, subsRes, currencyRes] = await Promise.all([
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/site-diary-entries`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/workers`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/subcontractors`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/currency/settings`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      if (projectsRes.ok) setProjects(await projectsRes.json());
      if (workersRes.ok) setWorkers(await workersRes.json());
      if (subsRes.ok) setSubcontractors(await subsRes.json());
      if (entriesRes.ok) {
        let data = await entriesRes.json();
        data = data.map(e => ({
          ...e,
          activities: typeof e.activities === 'string' ? JSON.parse(e.activities || '[]') : (e.activities || []),
          deliveries: typeof e.deliveries === 'string' ? JSON.parse(e.deliveries || '[]') : (e.deliveries || []),
          incidents: typeof e.incidents === 'string' ? JSON.parse(e.incidents || '[]') : (e.incidents || []),
          siteWorkers: typeof e.siteWorkers === 'string' ? JSON.parse(e.siteWorkers || '[]') : (e.siteWorkers || e.site_workers || []),
          siteSubcontractors: typeof e.siteSubcontractors === 'string' ? JSON.parse(e.siteSubcontractors || '[]') : (e.siteSubcontractors || e.site_subcontractors || []),
        }));
        setEntries(data);
      }
      if (currencyRes.ok) setCurrencySymbol((await currencyRes.json()).currency_symbol || 'KES');
    } catch (error) { Alert.alert('Error', 'Failed to load data'); }
    finally { setLoading(false); setRefreshing(false); }
  };
  
  useEffect(() => { fetchData(); }, [selectedProjectId]);
  const onRefresh = () => { setRefreshing(true); fetchData(); };
  
  const calculateTotalWorkers = () => 
    form.site_workers.length + 
    form.site_subcontractors.reduce((s, sub) => s + (sub.workersCount || 0), 0) + 
    form.activities.reduce((s, act) => s + (act.workersCount || 0), 0);
  
  const addWorkerFromPayroll = () => {
    if (!selectedWorkerId) return Alert.alert('Required', 'Select a worker');
    const worker = workers.find(w => w.id === selectedWorkerId);
    if (worker) {
      setForm({ ...form, site_workers: [...form.site_workers, { 
        id: Date.now().toString(), name: worker.name, role: worker.role || 'Worker', 
        checkIn: '08:00', checkOut: '17:00', isFromPayroll: true 
      }] });
      setSelectedWorkerId(null);
      setShowAdd({ ...showAdd, worker: false });
    }
  };
  
  const addCustomWorker = () => {
    if (!newWorker.name) return Alert.alert('Required', 'Enter worker name');
    setForm({ ...form, site_workers: [...form.site_workers, { ...newWorker, id: Date.now().toString(), isFromPayroll: false }] });
    setNewWorker({ name: '', role: '', checkIn: '08:00', checkOut: '17:00' });
    setShowAdd({ ...showAdd, worker: false });
  };
  
  const addSubcontractorFromList = () => {
    if (!selectedSubcontractorId) return Alert.alert('Required', 'Select a subcontractor');
    const sub = subcontractors.find(s => s.id === selectedSubcontractorId);
    if (sub) {
      setForm({ ...form, site_subcontractors: [...form.site_subcontractors, { 
        id: Date.now().toString(), name: sub.name, task: newSubcontractor.task || 'General', 
        workersCount: newSubcontractor.workersCount, checkIn: newSubcontractor.checkIn, 
        checkOut: newSubcontractor.checkOut, contactPerson: sub.contact_person || '' 
      }] });
      setSelectedSubcontractorId(null);
      setNewSubcontractor({ name: '', task: '', workersCount: 1, checkIn: '08:00', checkOut: '17:00' });
      setShowAdd({ ...showAdd, sub: false });
    }
  };
  
  const addCustomSubcontractor = () => {
    if (!newSubcontractor.name) return Alert.alert('Required', 'Enter subcontractor name');
    setForm({ ...form, site_subcontractors: [...form.site_subcontractors, { ...newSubcontractor, id: Date.now().toString() }] });
    setNewSubcontractor({ name: '', task: '', workersCount: 1, checkIn: '08:00', checkOut: '17:00' });
    setShowAdd({ ...showAdd, sub: false });
  };
  
  const addActivity = () => {
    if (!newActivity.description) return Alert.alert('Required', 'Enter activity description');
    setForm({ ...form, activities: [...form.activities, { ...newActivity, id: Date.now().toString() }] });
    setNewActivity({ description: '', location: '', startTime: '08:00', endTime: '17:00', workersCount: 1, supervisor: '' });
    setShowAdd({ ...showAdd, activity: false });
  };
  
  const addDelivery = () => {
    if (!newDelivery.itemName || !newDelivery.supplier) return Alert.alert('Required', 'Enter item and supplier');
    setForm({ ...form, deliveries: [...form.deliveries, { ...newDelivery, id: Date.now().toString(), quantity: parseFloat(newDelivery.quantity), time: new Date().toLocaleTimeString() }] });
    setNewDelivery({ itemName: '', quantity: '1', unit: 'pieces', supplier: '', receivedBy: '' });
    setShowAdd({ ...showAdd, delivery: false });
  };
  
  const addIncident = () => {
    if (!newIncident.description) return Alert.alert('Required', 'Enter incident description');
    setForm({ ...form, incidents: [...form.incidents, { ...newIncident, id: Date.now().toString(), time: new Date().toLocaleTimeString() }] });
    setNewIncident({ type: 'near-miss', description: '', severity: 'medium', actionTaken: '' });
    setShowAdd({ ...showAdd, incident: false });
  };
  
  const removeItem = (type, id) => setForm({ ...form, [type]: form[type].filter(i => i.id !== id) });
  
  const handleSave = async () => {
    if (!form.project_id) return Alert.alert('Error', 'Select a project');
    if (!form.summary.workDone) return Alert.alert('Error', 'Describe work done');
    
    const payload = {
      date: form.date, project_id: form.project_id, project_name: form.project_name,
      weather: form.weather, total_workers: calculateTotalWorkers(),
      activities: form.activities, deliveries: form.deliveries, incidents: form.incidents,
      site_workers: form.site_workers, site_subcontractors: form.site_subcontractors,
      summary: form.summary, status: form.status,
    };
    
    try {
      const url = editingEntry ? `${API_URL}/site-diary-entries/${editingEntry.id}` : `${API_URL}/site-diary-entries`;
      const method = editingEntry ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(payload) });
      if (res.ok) { Alert.alert('Success', editingEntry ? 'Updated' : 'Added'); setModalVisible(false); resetForm(); fetchData(); }
      else Alert.alert('Error', 'Failed to save');
    } catch (error) { Alert.alert('Error', 'Network error'); }
  };
  
  const deleteEntry = (entry) => {
    Alert.alert('Delete', `Delete entry for ${formatDate(entry.date)}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const res = await fetch(`${API_URL}/site-diary-entries/${entry.id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
        if (res.ok) fetchData();
      }}
    ]);
  };
  
  const exportToHTML = async (entry) => {
    const companyName = 'BOCHI Construction Suite';
    const weather = weatherOptions.find(w => w.value === entry.weather?.condition) || weatherOptions[0];
    
    const html = `<!DOCTYPE html><html><head><title>Site Diary - ${formatDate(entry.date)}</title><meta charset="UTF-8"><style>body{font-family: 'Segoe UI',Arial;padding:40px;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%)}.container{max-width:900px;margin:0 auto;background:white;border-radius:20px;padding:40px;box-shadow:0 20px 60px rgba(0,0,0,0.3)}.header{text-align:center;margin-bottom:30px}.title{font-size:28px;font-weight:bold;color:#1a56db}.section{margin-bottom:25px;background:#f8fafc;padding:20px;border-radius:12px}.section-title{font-size:18px;font-weight:bold;color:#1a56db;margin-bottom:15px;border-bottom:2px solid #1a56db;padding-bottom:8px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:15px;margin-bottom:20px}.grid-item{background:#e2e8f0;padding:10px;border-radius:8px}.label{font-size:11px;color:#64748b;text-transform:uppercase}.value{font-size:14px;font-weight:500}.footer{text-align:center;margin-top:30px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b}</style></head><body><div class="container"><div class="header"><div class="title">🏗️ SITE DIARY REPORT</div></div><div class="grid"><div class="grid-item"><div class="label">DATE</div><div class="value">${formatDate(entry.date)}</div></div><div class="grid-item"><div class="label">PROJECT</div><div class="value">${entry.projectName}</div></div><div class="grid-item"><div class="label">WEATHER</div><div class="value">${weather.label} ${entry.weather?.temp}°C</div></div></div><div class="section"><div class="section-title">👥 WORKERS</div>${entry.siteWorkers?.map(w => `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">• ${w.name} (${w.role || 'Worker'}) ${w.checkIn}-${w.checkOut}</div>`).join('') || '<div>No workers recorded</div>'}</div><div class="section"><div class="section-title">🏗️ SUBCONTRACTORS</div>${entry.siteSubcontractors?.map(s => `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">• ${s.name}: ${s.task} (${s.workersCount} workers)</div>`).join('') || '<div>No subcontractors recorded</div>'}</div><div class="section"><div class="section-title">📋 ACTIVITIES</div>${entry.activities?.map(a => `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">• ${a.description} - ${a.location} (${a.startTime}-${a.endTime})</div>`).join('') || '<div>No activities recorded</div>'}</div><div class="section"><div class="section-title">📦 DELIVERIES</div>${entry.deliveries?.map(d => `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">• ${d.itemName}: ${d.quantity} ${d.unit} from ${d.supplier}</div>`).join('') || '<div>No deliveries recorded</div>'}</div><div class="section"><div class="section-title">⚠️ INCIDENTS</div>${entry.incidents?.map(i => `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">• ${i.type} (${i.severity}): ${i.description}</div>`).join('') || '<div>No incidents recorded</div>'}</div><div class="section"><div class="section-title">📝 SUMMARY</div><div style="padding:8px 0"><strong>Work Done:</strong> ${entry.summary?.workDone || 'N/A'}</div>${entry.summary?.plansTomorrow ? `<div style="padding:8px 0"><strong>Tomorrow:</strong> ${entry.summary.plansTomorrow}</div>` : ''}</div><div class="footer">Generated on ${new Date().toLocaleString()} | BOCHI Construction Suite</div></div></body></html>`;
    
    try {
      const fileName = `SiteDiary_${entry.date}.html`;
      const filePath = FileSystem.documentDirectory + fileName;
      await FileSystem.writeAsStringAsync(filePath, html, { encoding: 'utf8' });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(filePath, { mimeType: 'text/html', dialogTitle: 'Export Site Diary' });
    } catch (error) { Alert.alert('Error', 'Failed to export'); }
  };
  
  const resetForm = () => {
    setEditingEntry(null);
    setForm({
      date: new Date().toISOString().split('T')[0], project_id: null, project_name: '',
      weather: { condition: 'sunny', temp: 28 }, activities: [], deliveries: [], incidents: [],
      site_workers: [], site_subcontractors: [],
      summary: { workDone: '', plansTomorrow: '', challenges: '' }, status: 'Draft',
    });
    setActiveTab('basic');
    setShowAdd({ worker: false, sub: false, activity: false, delivery: false, incident: false });
  };
  
  const openEditEntry = (entry) => {
    setEditingEntry(entry);
    setForm({
      date: entry.date, project_id: entry.projectId, project_name: entry.projectName,
      weather: entry.weather || { condition: 'sunny', temp: 28 },
      activities: entry.activities || [], deliveries: entry.deliveries || [], incidents: entry.incidents || [],
      site_workers: entry.siteWorkers || [], site_subcontractors: entry.siteSubcontractors || [],
      summary: entry.summary || { workDone: '', plansTomorrow: '', challenges: '' }, status: entry.status || 'Draft',
    });
    setModalVisible(true);
  };
  
  const filteredEntries = selectedProjectId ? entries.filter(e => e.projectId === selectedProjectId) : entries;
  
  if (loading) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color="#f59e0b" /><Text style={styles.loadingText}>Loading your diary...</Text></View>;
  
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      <Animated.View style={[styles.header, { opacity: fadeAnim }]}>
        <View>
          <Text style={styles.title}>📔 Site Diary</Text>
          <Text style={styles.subtitle}>Document your daily site activities</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={() => { resetForm(); setModalVisible(true); }}>
          <Text style={styles.addButtonText}>✨ + New Entry</Text>
        </TouchableOpacity>
      </Animated.View>
      
      <View style={styles.filterContainer}>
        <SearchableDropdown items={[{ value: null, label: '📁 All Projects' }, ...projectItems]} selectedValue={selectedProjectId} selectedLabel={selectedProjectId ? projects.find(p => p.id === selectedProjectId)?.name : '📁 All Projects'} onSelect={(value) => setSelectedProjectId(value)} placeholder="Filter by project" label="" />
      </View>
      
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} tintColor="#f59e0b" />} style={styles.list} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim }}>
          {filteredEntries.sort((a, b) => new Date(b.date) - new Date(a.date)).map((entry, index) => {
            const status = statusConfig[entry.status] || statusConfig.Draft;
            const weatherGradient = getWeatherGradient(entry.weather?.condition);
            return (
              <Animated.View key={entry.id} style={[styles.card, { transform: [{ scale: 1 }] }]}>
                <TouchableOpacity activeOpacity={0.9} onPress={() => { setViewingEntry(entry); setModalVisible(true); }}>
                  <View style={styles.cardHeader}>
                    <View style={styles.dateBadge}>
                      <Text style={styles.cardDate}>📅 {formatDate(entry.date)}</Text>
                    </View>
                    <View style={[styles.statusChip, { backgroundColor: status.lightBg }]}>
                      <Text style={[styles.statusChipText, { color: status.bg }]}>{status.icon} {entry.status}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.projectSection}>
                    <Text style={styles.projectIcon}>🏗️</Text>
                    <Text style={styles.projectName}>{entry.projectName}</Text>
                  </View>
                  
                  <Text style={styles.workPreview}>📝 {entry.summary?.workDone?.substring(0, 60) || 'No work description'}</Text>
                  
                  <View style={styles.statsRow}>
                    <View style={styles.statPill}><Text style={styles.statPillText}>👷 {entry.totalWorkers || 0}</Text></View>
                    {entry.deliveries?.length > 0 && <View style={styles.statPill}><Text style={styles.statPillText}>📦 {entry.deliveries.length}</Text></View>}
                    {entry.incidents?.length > 0 && <View style={styles.statPill}><Text style={styles.statPillText}>⚠️ {entry.incidents.length}</Text></View>}
                    {entry.activities?.length > 0 && <View style={styles.statPill}><Text style={styles.statPillText}>⚡ {entry.activities.length}</Text></View>}
                  </View>
                  
                  <View style={styles.cardFooter}>
                    <View style={styles.weatherIndicator}>
                      <Text style={styles.weatherIndicatorIcon}>{getWeatherIcon(entry.weather?.condition)}</Text>
                      <Text style={styles.weatherIndicatorTemp}>{entry.weather?.temp}°C</Text>
                    </View>
                    <View style={styles.actionButtons}>
                      <TouchableOpacity style={styles.actionBtn} onPress={(e) => { e.stopPropagation(); exportToHTML(entry); }}>
                        <Text style={styles.exportBtnText}>📎</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.actionBtn} onPress={(e) => { e.stopPropagation(); openEditEntry(entry); }}>
                        <Text style={styles.editBtnText}>✏️</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.actionBtn} onPress={(e) => { e.stopPropagation(); deleteEntry(entry); }}>
                        <Text style={styles.deleteBtnText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </Animated.View>
        
        {filteredEntries.length === 0 && (
          <Animated.View style={[styles.emptyState, { opacity: fadeAnim }]}>
            <Text style={styles.emptyIcon}>📔</Text>
            <Text style={styles.emptyTitle}>No Diary Entries</Text>
            <Text style={styles.emptyDesc}>Start documenting your site activities today</Text>
            <TouchableOpacity style={styles.emptyCta} onPress={() => { resetForm(); setModalVisible(true); }}>
              <Text style={styles.emptyCtaText}>✨ Create First Entry</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </ScrollView>
      
      {/* Premium Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="fullScreen">
        <View style={styles.modalContainer}>
          <LinearGradient colors={['#0f172a', '#1e293b']} style={styles.modalGradient}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{viewingEntry ? '📋 View Entry' : (editingEntry ? '✏️ Edit Entry' : '✨ Create Entry')}</Text>
              <TouchableOpacity style={styles.modalCloseBtn} onPress={() => { setModalVisible(false); setViewingEntry(null); }}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            
            {!viewingEntry && (
              <View style={styles.tabBar}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.tabContainer}>
                    {['📋 Basic', '👷 Workers', '🏗️ Subs', '⚡ Activities', '📦 Deliveries', '⚠️ Incidents', '📊 Summary'].map((tab, idx) => {
                      const keys = ['basic', 'workers', 'subs', 'activities', 'deliveries', 'incidents', 'summary'];
                      return (
                        <TouchableOpacity key={keys[idx]} style={[styles.tab, activeTab === keys[idx] && styles.tabActive]} onPress={() => setActiveTab(keys[idx])}>
                          <Text style={[styles.tabText, activeTab === keys[idx] && styles.tabTextActive]}>{tab}</Text>
                          {activeTab === keys[idx] && <View style={styles.tabIndicator} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}
            
            <View style={styles.modalContentArea}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {viewingEntry ? (
                  <View>
                    <View style={styles.viewHeader}><Text style={styles.viewDate}>📅 {formatDate(viewingEntry.date)}</Text><View style={[styles.viewStatusBadge, { backgroundColor: statusConfig[viewingEntry.status]?.lightBg }]}><Text style={[styles.viewStatusText, { color: statusConfig[viewingEntry.status]?.bg }]}>{statusConfig[viewingEntry.status]?.icon} {viewingEntry.status}</Text></View></View>
                    <View style={styles.viewCard}><Text style={styles.viewLabel}>🏗️ Project</Text><Text style={styles.viewValue}>{viewingEntry.projectName}</Text></View>
                    <View style={styles.viewCard}><Text style={styles.viewLabel}>🌤️ Weather</Text><Text style={styles.viewValue}>{getWeatherIcon(viewingEntry.weather?.condition)} {viewingEntry.weather?.condition} • {viewingEntry.weather?.temp}°C</Text></View>
                    {viewingEntry.siteWorkers?.length > 0 && <View style={styles.viewCard}><Text style={styles.viewLabel}>👷 Workers ({viewingEntry.siteWorkers.length})</Text><Text style={styles.viewValue}>{viewingEntry.siteWorkers.map(w => w.name).join(', ')}</Text></View>}
                    {viewingEntry.siteSubcontractors?.length > 0 && <View style={styles.viewCard}><Text style={styles.viewLabel}>🏗️ Subcontractors</Text><Text style={styles.viewValue}>{viewingEntry.siteSubcontractors.map(s => s.name).join(', ')}</Text></View>}
                    {viewingEntry.activities?.length > 0 && <View style={styles.viewCard}><Text style={styles.viewLabel}>⚡ Activities</Text><Text style={styles.viewValue}>{viewingEntry.activities.length} activities recorded</Text></View>}
                    <View style={styles.viewCard}><Text style={styles.viewLabel}>📝 Work Done</Text><Text style={styles.viewValue}>{viewingEntry.summary?.workDone || 'N/A'}</Text></View>
                    <View style={styles.viewButtonRow}>
                      <TouchableOpacity style={styles.viewEditBtn} onPress={() => { setViewingEntry(null); openEditEntry(viewingEntry); }}><Text style={styles.viewEditBtnText}>✏️ Edit Entry</Text></TouchableOpacity>
                      <TouchableOpacity style={styles.viewExportBtn} onPress={() => { exportToHTML(viewingEntry); }}><Text style={styles.viewExportBtnText}>📎 Export PDF</Text></TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View>
                    {activeTab === 'basic' && (
                      <View>
                        <DatePicker value={form.date} onChange={(date) => setForm({ ...form, date })} label="📅 Date" required />
                        <SearchableDropdown items={projectItems} selectedValue={form.project_id} selectedLabel={form.project_name} onSelect={(value, label) => setForm({ ...form, project_id: value, project_name: label })} placeholder="🏗️ Select project..." label="Project" required />
                        <Text style={styles.label}>🌤️ Weather</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={styles.weatherGrid}>{weatherOptions.map(w => <TouchableOpacity key={w.value} style={[styles.weatherCard, form.weather.condition === w.value && styles.weatherCardActive]} onPress={() => setForm({ ...form, weather: { condition: w.value, temp: form.weather.temp || w.temp } })}><Text style={styles.weatherCardIcon}>{w.icon}</Text><Text style={[styles.weatherCardLabel, form.weather.condition === w.value && styles.weatherCardLabelActive]}>{w.label}</Text></TouchableOpacity>)}</View></ScrollView>
                        <TextInput style={styles.input} keyboardType="numeric" placeholder="🌡️ Temperature (°C)" value={form.weather.temp?.toString()} onChangeText={t => setForm({ ...form, weather: { ...form.weather, temp: parseInt(t) || 0 } })} />
                        <View style={styles.statusGrid}>{['Draft', 'Submitted', 'Approved'].map(s => <TouchableOpacity key={s} style={[styles.statusCard, form.status === s && styles.statusCardActive]} onPress={() => setForm({ ...form, status: s })}><Text style={[styles.statusCardText, form.status === s && styles.statusCardTextActive]}>{s === 'Draft' ? '📝' : s === 'Submitted' ? '📤' : '✅'} {s}</Text></TouchableOpacity>)}</View>
                      </View>
                    )}
                    
                    {activeTab === 'workers' && (
                      <View>
                        <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>👷 Workers ({form.site_workers.length})</Text></View>
                        {form.site_workers.map(w => <View key={w.id} style={styles.itemCard}><Text style={styles.itemCardText}>👤 {w.name} ({w.role || 'Worker'}) ⏰ {w.checkIn}-{w.checkOut}</Text><TouchableOpacity onPress={() => removeItem('site_workers', w.id)}><Text style={styles.removeIcon}>🗑️</Text></TouchableOpacity></View>)}
                        {!showAdd.worker ? <TouchableOpacity style={styles.addCard} onPress={() => setShowAdd({ ...showAdd, worker: true })}><Text style={styles.addCardText}>➕ Add Worker</Text></TouchableOpacity> : <View style={styles.addFormCard}>
                          <SearchableDropdown items={workerItems} selectedValue={selectedWorkerId} selectedLabel={selectedWorkerId ? workers.find(w => w.id === selectedWorkerId)?.name : null} onSelect={(value) => setSelectedWorkerId(value)} placeholder="👥 Select from payroll..." label="Payroll Worker" />
                          <Text style={styles.dividerText}>—— OR ——</Text>
                          <TextInput style={styles.inputSmall} placeholder="👤 Custom name" value={newWorker.name} onChangeText={t => setNewWorker({ ...newWorker, name: t })} />
                          <TextInput style={styles.inputSmall} placeholder="💼 Role" value={newWorker.role} onChangeText={t => setNewWorker({ ...newWorker, role: t })} />
                          <View style={styles.timeRow}><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ In" value={newWorker.checkIn} onChangeText={t => setNewWorker({ ...newWorker, checkIn: t })} /><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ Out" value={newWorker.checkOut} onChangeText={t => setNewWorker({ ...newWorker, checkOut: t })} /></View>
                          <View style={styles.btnRow}><TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setShowAdd({ ...showAdd, worker: false })}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.saveSmallBtn} onPress={selectedWorkerId ? addWorkerFromPayroll : addCustomWorker}><Text>Add</Text></TouchableOpacity></View>
                        </View>}
                      </View>
                    )}
                    
                    {activeTab === 'subs' && (
                      <View>
                        <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>🏗️ Subcontractors ({form.site_subcontractors.length})</Text></View>
                        {form.site_subcontractors.map(s => <View key={s.id} style={styles.itemCard}><Text style={styles.itemCardText}>🏢 {s.name}: {s.task} ({s.workersCount}) ⏰ {s.checkIn}-{s.checkOut}</Text><TouchableOpacity onPress={() => removeItem('site_subcontractors', s.id)}><Text style={styles.removeIcon}>🗑️</Text></TouchableOpacity></View>)}
                        {!showAdd.sub ? <TouchableOpacity style={styles.addCard} onPress={() => setShowAdd({ ...showAdd, sub: true })}><Text style={styles.addCardText}>➕ Add Subcontractor</Text></TouchableOpacity> : <View style={styles.addFormCard}>
                          <SearchableDropdown items={subcontractorItems} selectedValue={selectedSubcontractorId} selectedLabel={selectedSubcontractorId ? subcontractors.find(s => s.id === selectedSubcontractorId)?.name : null} onSelect={(value) => setSelectedSubcontractorId(value)} placeholder="🏢 Select from list..." label="Existing Subcontractor" />
                          <Text style={styles.dividerText}>—— OR ——</Text>
                          <TextInput style={styles.inputSmall} placeholder="🏢 New name" value={newSubcontractor.name} onChangeText={t => setNewSubcontractor({ ...newSubcontractor, name: t })} />
                          <TextInput style={styles.inputSmall} placeholder="🔧 Task" value={newSubcontractor.task} onChangeText={t => setNewSubcontractor({ ...newSubcontractor, task: t })} />
                          <TextInput style={styles.inputSmall} keyboardType="numeric" placeholder="👥 Workers" value={newSubcontractor.workersCount.toString()} onChangeText={t => setNewSubcontractor({ ...newSubcontractor, workersCount: parseInt(t) || 0 })} />
                          <View style={styles.timeRow}><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ In" value={newSubcontractor.checkIn} onChangeText={t => setNewSubcontractor({ ...newSubcontractor, checkIn: t })} /><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ Out" value={newSubcontractor.checkOut} onChangeText={t => setNewSubcontractor({ ...newSubcontractor, checkOut: t })} /></View>
                          <View style={styles.btnRow}><TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setShowAdd({ ...showAdd, sub: false })}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.saveSmallBtn} onPress={selectedSubcontractorId ? addSubcontractorFromList : addCustomSubcontractor}><Text>Add</Text></TouchableOpacity></View>
                        </View>}
                      </View>
                    )}
                    
                    {activeTab === 'activities' && (
                      <View>
                        <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>⚡ Activities ({form.activities.length})</Text></View>
                        {form.activities.map(a => <View key={a.id} style={styles.itemCard}><Text style={styles.itemCardText}>⚡ {a.description} 📍 {a.location} ⏰ {a.startTime}-{a.endTime}</Text><TouchableOpacity onPress={() => removeItem('activities', a.id)}><Text style={styles.removeIcon}>🗑️</Text></TouchableOpacity></View>)}
                        {!showAdd.activity ? <TouchableOpacity style={styles.addCard} onPress={() => setShowAdd({ ...showAdd, activity: true })}><Text style={styles.addCardText}>➕ Add Activity</Text></TouchableOpacity> : <View style={styles.addFormCard}>
                          <TextInput style={styles.inputSmall} placeholder="⚡ Activity description" value={newActivity.description} onChangeText={t => setNewActivity({ ...newActivity, description: t })} />
                          <TextInput style={styles.inputSmall} placeholder="📍 Location" value={newActivity.location} onChangeText={t => setNewActivity({ ...newActivity, location: t })} />
                          <View style={styles.timeRow}><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ Start" value={newActivity.startTime} onChangeText={t => setNewActivity({ ...newActivity, startTime: t })} /><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="⏰ End" value={newActivity.endTime} onChangeText={t => setNewActivity({ ...newActivity, endTime: t })} /></View>
                          <TextInput style={styles.inputSmall} keyboardType="numeric" placeholder="👷 Workers" value={newActivity.workersCount.toString()} onChangeText={t => setNewActivity({ ...newActivity, workersCount: parseInt(t) || 0 })} />
                          <TextInput style={styles.inputSmall} placeholder="👔 Supervisor" value={newActivity.supervisor} onChangeText={t => setNewActivity({ ...newActivity, supervisor: t })} />
                          <View style={styles.btnRow}><TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setShowAdd({ ...showAdd, activity: false })}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.saveSmallBtn} onPress={addActivity}><Text>Add</Text></TouchableOpacity></View>
                        </View>}
                      </View>
                    )}
                    
                    {activeTab === 'deliveries' && (
                      <View>
                        <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>📦 Deliveries ({form.deliveries.length})</Text></View>
                        {form.deliveries.map(d => <View key={d.id} style={styles.itemCard}><Text style={styles.itemCardText}>📦 {d.itemName}: {d.quantity} {d.unit} from {d.supplier}</Text><TouchableOpacity onPress={() => removeItem('deliveries', d.id)}><Text style={styles.removeIcon}>🗑️</Text></TouchableOpacity></View>)}
                        {!showAdd.delivery ? <TouchableOpacity style={styles.addCard} onPress={() => setShowAdd({ ...showAdd, delivery: true })}><Text style={styles.addCardText}>➕ Add Delivery</Text></TouchableOpacity> : <View style={styles.addFormCard}>
                          <TextInput style={styles.inputSmall} placeholder="📦 Item name" value={newDelivery.itemName} onChangeText={t => setNewDelivery({ ...newDelivery, itemName: t })} />
                          <View style={styles.rowSmall}><TextInput style={[styles.inputSmall, { flex: 1 }]} keyboardType="numeric" placeholder="🔢 Qty" value={newDelivery.quantity} onChangeText={t => setNewDelivery({ ...newDelivery, quantity: t })} /><TextInput style={[styles.inputSmall, { flex: 1 }]} placeholder="📏 Unit" value={newDelivery.unit} onChangeText={t => setNewDelivery({ ...newDelivery, unit: t })} /></View>
                          <TextInput style={styles.inputSmall} placeholder="🏭 Supplier" value={newDelivery.supplier} onChangeText={t => setNewDelivery({ ...newDelivery, supplier: t })} />
                          <TextInput style={styles.inputSmall} placeholder="👤 Received by" value={newDelivery.receivedBy} onChangeText={t => setNewDelivery({ ...newDelivery, receivedBy: t })} />
                          <View style={styles.btnRow}><TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setShowAdd({ ...showAdd, delivery: false })}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.saveSmallBtn} onPress={addDelivery}><Text>Add</Text></TouchableOpacity></View>
                        </View>}
                      </View>
                    )}
                    
                    {activeTab === 'incidents' && (
                      <View>
                        <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>⚠️ Incidents ({form.incidents.length})</Text></View>
                        {form.incidents.map(i => <View key={i.id} style={styles.itemCard}><Text style={styles.itemCardText}>⚠️ {i.type} - {i.severity}: {i.description}</Text><TouchableOpacity onPress={() => removeItem('incidents', i.id)}><Text style={styles.removeIcon}>🗑️</Text></TouchableOpacity></View>)}
                        {!showAdd.incident ? <TouchableOpacity style={styles.addCard} onPress={() => setShowAdd({ ...showAdd, incident: true })}><Text style={styles.addCardText}>➕ Add Incident</Text></TouchableOpacity> : <View style={styles.addFormCard}>
                          <View style={styles.rowSmall}>{['near-miss', 'accident', 'damage'].map(t => <TouchableOpacity key={t} style={[styles.typeBtn, newIncident.type === t && styles.typeBtnActive]} onPress={() => setNewIncident({ ...newIncident, type: t })}><Text>{t === 'near-miss' ? '⚠️' : t === 'accident' ? '🚨' : '💔'}</Text></TouchableOpacity>)}</View>
                          <View style={styles.rowSmall}>{['low', 'medium', 'high'].map(s => <TouchableOpacity key={s} style={[styles.severityBtn, newIncident.severity === s && styles[`severity${s.charAt(0).toUpperCase() + s.slice(1)}Active`]]} onPress={() => setNewIncident({ ...newIncident, severity: s })}><Text>{s}</Text></TouchableOpacity>)}</View>
                          <TextInput style={[styles.inputSmall, styles.textArea]} multiline placeholder="📝 Description" value={newIncident.description} onChangeText={t => setNewIncident({ ...newIncident, description: t })} />
                          <TextInput style={[styles.inputSmall, styles.textArea]} multiline placeholder="✅ Action taken" value={newIncident.actionTaken} onChangeText={t => setNewIncident({ ...newIncident, actionTaken: t })} />
                          <View style={styles.btnRow}><TouchableOpacity style={styles.cancelSmallBtn} onPress={() => setShowAdd({ ...showAdd, incident: false })}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.saveSmallBtn} onPress={addIncident}><Text>Add</Text></TouchableOpacity></View>
                        </View>}
                      </View>
                    )}
                    
                    {activeTab === 'summary' && (
                      <View>
                        <Text style={styles.label}>📝 Work Done *</Text>
                        <TextInput style={[styles.input, styles.textArea]} multiline rows={3} placeholder="Describe work completed today..." value={form.summary.workDone} onChangeText={t => setForm({ ...form, summary: { ...form.summary, workDone: t } })} />
                        <Text style={styles.label}>📅 Tomorrow's Plan</Text>
                        <TextInput style={[styles.input, styles.textArea]} multiline rows={2} placeholder="Plans for tomorrow..." value={form.summary.plansTomorrow} onChangeText={t => setForm({ ...form, summary: { ...form.summary, plansTomorrow: t } })} />
                        <Text style={styles.label}>⚠️ Challenges</Text>
                        <TextInput style={[styles.input, styles.textArea]} multiline rows={2} placeholder="Any challenges encountered..." value={form.summary.challenges} onChangeText={t => setForm({ ...form, summary: { ...form.summary, challenges: t } })} />
                        <View style={styles.totalCard}><Text style={styles.totalLabel}>👥 Total Workers</Text><Text style={styles.totalValue}>{calculateTotalWorkers()}</Text></View>
                      </View>
                    )}
                  </View>
                )}
              </ScrollView>
            </View>
            
            {!viewingEntry && (
              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}><Text style={styles.saveBtnText}>{editingEntry ? 'Update Entry' : 'Save Entry'}</Text></TouchableOpacity>
              </View>
            )}
          </LinearGradient>
        </View>
      </Modal>
    </View>
  );
}

// Missing LinearGradient component - add at top or use View instead
const LinearGradient = ({ children, colors, style }) => <View style={[style, { backgroundColor: colors[0] }]}>{children}</View>;




// Replace the entire styles object with this corrected version:

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },  // Dark background
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingTop: Platform.OS === 'ios' ? 50 : 40, 
    paddingBottom: 16, 
    backgroundColor: '#0f172a',  // Dark background
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  title: { fontSize: 24, fontWeight: 'bold', color: '#fff' },  // White text
  subtitle: { fontSize: 12, color: '#94a3b8', marginTop: 2 },  // Light gray text
  addButton: { backgroundColor: '#f59e0b', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, shadowColor: '#f59e0b', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  addButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  
  filterContainer: { paddingHorizontal: 20, marginTop: 12, marginBottom: 8 },
  
  list: { flex: 1, paddingHorizontal: 20 },
  
  card: { 
    backgroundColor: '#1e293b',  // Dark card background
    borderRadius: 16, 
    marginBottom: 12, 
    padding: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 8, 
    elevation: 3,
    borderWidth: 0.5,
    borderColor: '#334155'
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  dateBadge: { backgroundColor: '#334155', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  cardDate: { color: '#94a3b8', fontSize: 12, fontWeight: '500' },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusChipText: { fontSize: 11, fontWeight: '600' },
  
  projectSection: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  projectIcon: { fontSize: 18 },
  projectName: { fontSize: 16, fontWeight: 'bold', color: '#fff', flex: 1 },  // White text
  
  workPreview: { fontSize: 13, color: '#cbd5e1', marginBottom: 12, lineHeight: 18 },  // Light gray text
  
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  statPill: { backgroundColor: '#0f172a', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 0.5, borderColor: '#334155' },
  statPillText: { fontSize: 11, color: '#f59e0b', fontWeight: '500' },
  
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155' },
  weatherIndicator: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#0f172a', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, borderWidth: 0.5, borderColor: '#334155' },
  weatherIndicatorIcon: { fontSize: 12 },
  weatherIndicatorTemp: { fontSize: 11, color: '#94a3b8' },
  actionButtons: { flexDirection: 'row', gap: 12 },
  actionBtn: { padding: 4 },
  exportBtnText: { fontSize: 16, color: '#10b981' },
  editBtnText: { fontSize: 16, color: '#3b82f6' },
  deleteBtnText: { fontSize: 16, color: '#ef4444' },
  
  emptyState: { alignItems: 'center', paddingVertical: 80 },
  emptyIcon: { fontSize: 64, marginBottom: 16, opacity: 0.5 },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 8 },  // White text
  emptyDesc: { fontSize: 14, color: '#94a3b8', marginBottom: 24, textAlign: 'center' },  // Light gray text
  emptyCta: { backgroundColor: '#f59e0b', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25, shadowColor: '#f59e0b', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  emptyCtaText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  
  modalContainer: { flex: 1 },
  modalGradient: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 50 : 40, paddingBottom: 16, borderBottomWidth: 0.5, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  modalCloseBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  modalClose: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  
  tabBar: { borderBottomWidth: 0.5, borderBottomColor: '#334155', backgroundColor: '#0f172a' },
  tabContainer: { flexDirection: 'row', paddingHorizontal: 12, gap: 4 },
  tab: { paddingVertical: 12, paddingHorizontal: 16, position: 'relative' },
  tabActive: {},
  tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  tabTextActive: { color: '#f59e0b', fontWeight: '600' },
  tabIndicator: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, backgroundColor: '#f59e0b', borderRadius: 1 },
  
  modalContentArea: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 20 },
  
  modalFooter: { flexDirection: 'row', gap: 12, padding: 16, borderTopWidth: 0.5, borderTopColor: '#334155', backgroundColor: '#0f172a' },
  
  label: { fontSize: 13, fontWeight: '600', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#1e293b', borderRadius: 10, padding: 12, color: '#fff', fontSize: 14, borderWidth: 0.5, borderColor: '#334155', marginBottom: 12 },
  inputSmall: { backgroundColor: '#1e293b', borderRadius: 10, padding: 10, color: '#fff', fontSize: 13, borderWidth: 0.5, borderColor: '#334155', marginBottom: 8 },
  textArea: { height: 80, textAlignVertical: 'top' },
  
  weatherGrid: { flexDirection: 'row', gap: 10, marginBottom: 12, flexWrap: 'wrap' },
  weatherCard: { alignItems: 'center', backgroundColor: '#1e293b', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 0.5, borderColor: '#334155' },
  weatherCardActive: { backgroundColor: '#f59e0b' },
  weatherCardIcon: { fontSize: 24, marginBottom: 4 },
  weatherCardLabel: { fontSize: 11, color: '#94a3b8' },
  weatherCardLabelActive: { color: '#fff', fontWeight: '600' },
  
  statusGrid: { flexDirection: 'row', gap: 10, marginTop: 8, marginBottom: 16 },
  statusCard: { flex: 1, backgroundColor: '#1e293b', padding: 12, borderRadius: 10, alignItems: 'center', borderWidth: 0.5, borderColor: '#334155' },
  statusCardActive: { backgroundColor: '#f59e0b' },
  statusCardText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  statusCardTextActive: { color: '#fff', fontWeight: '600' },
  
  sectionHeader: { marginBottom: 12, marginTop: 4 },
  sectionHeaderText: { fontSize: 15, fontWeight: 'bold', color: '#f59e0b' },
  
  itemCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1e293b', padding: 12, borderRadius: 10, marginBottom: 8, borderWidth: 0.5, borderColor: '#334155' },
  itemCardText: { color: '#cbd5e1', fontSize: 12, flex: 1 },
  removeIcon: { fontSize: 16, color: '#ef4444', paddingHorizontal: 8 },
  
  addCard: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#f59e0b', borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 12 },
  addCardText: { color: '#f59e0b', fontSize: 13, fontWeight: '600' },
  addFormCard: { marginTop: 12, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: '#334155' },
  
  timeRow: { flexDirection: 'row', gap: 10 },
  rowSmall: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  
  cancelSmallBtn: { flex: 1, backgroundColor: '#334155', padding: 10, borderRadius: 10, alignItems: 'center' },
  saveSmallBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 10, borderRadius: 10, alignItems: 'center' },
  
  dividerText: { textAlign: 'center', color: '#64748b', fontSize: 11, marginVertical: 8 },
  
  typeBtn: { flex: 1, backgroundColor: '#1e293b', padding: 10, borderRadius: 10, alignItems: 'center', borderWidth: 0.5, borderColor: '#334155' },
  typeBtnActive: { backgroundColor: '#f59e0b' },
  
  severityBtn: { flex: 1, backgroundColor: '#1e293b', padding: 8, borderRadius: 10, alignItems: 'center' },
  severityLowActive: { backgroundColor: '#10b981' },
  severityMediumActive: { backgroundColor: '#f59e0b' },
  severityHighActive: { backgroundColor: '#ef4444' },
  
  totalCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 0.5, borderColor: '#f59e0b' },
  totalLabel: { color: '#cbd5e1', fontSize: 14, fontWeight: '500' },
  totalValue: { color: '#f59e0b', fontSize: 24, fontWeight: 'bold' },
  
  cancelBtn: { flex: 1, backgroundColor: '#1e293b', padding: 14, borderRadius: 12, alignItems: 'center', borderWidth: 0.5, borderColor: '#334155' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 15, fontWeight: '500' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  
  viewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  viewDate: { color: '#f59e0b', fontSize: 16, fontWeight: 'bold' },
  viewStatusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  viewStatusText: { fontSize: 11, fontWeight: '600' },
  viewCard: { backgroundColor: '#1e293b', padding: 14, borderRadius: 12, marginBottom: 12, borderWidth: 0.5, borderColor: '#334155' },
  viewLabel: { color: '#64748b', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  viewValue: { color: '#fff', fontSize: 14 },
  viewButtonRow: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 20 },
  viewEditBtn: { flex: 1, backgroundColor: '#3b82f6', padding: 14, borderRadius: 12, alignItems: 'center' },
  viewEditBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  viewExportBtn: { flex: 1, backgroundColor: '#10b981', padding: 14, borderRadius: 12, alignItems: 'center' },
  viewExportBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});