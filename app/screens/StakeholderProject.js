import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
  Modal,
  FlatList,
  Image,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { stakeholderApi } from '../services/stakeholderApi';
import GanttChart from '../components/GanttChart';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Utility functions
const formatDate = (dateString) => {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  return date.toLocaleDateString();
};

const formatCurrency = (amount) => {
  if (!amount) return '0';
  return amount.toLocaleString();
};

// Tab Button Component
const TabButton = ({ title, active, onPress, count }) => (
  <TouchableOpacity 
    style={[styles.tab, active && styles.tabActive]} 
    onPress={onPress}
  >
    <Text style={[styles.tabText, active && styles.tabTextActive]}>
      {title} {count > 0 ? `(${count})` : ''}
    </Text>
  </TouchableOpacity>
);

export default function StakeholderProject({ route, navigation }) {
  const { projectId, projectName } = route.params;
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Data states
  const [documents, setDocuments] = useState([]);
  const [drawings, setDrawings] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [reports, setReports] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [siteDiaries, setSiteDiaries] = useState([]);
  const [financial, setFinancial] = useState(null);
  const [team, setTeam] = useState([]);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [showMinutesModal, setShowMinutesModal] = useState(false);
  const [minutesContent, setMinutesContent] = useState(null);

  useEffect(() => {
    navigation.setOptions({ title: projectName || 'Project Details' });
    loadAllData();
  }, [projectId]);

  const loadAllData = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      
      // Fetch project details
      const projectRes = await fetch(`${API_URL}/stakeholder/projects/${projectId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const projectData = await projectRes.json();
      if (projectRes.ok) setProject(projectData);
      
      // Fetch all data types in parallel
      const [docs, dwgs, phots, rpts, meets, diaries, fin, teamData] = await Promise.all([
        fetch(`${API_URL}/stakeholder/projects/${projectId}/links/document`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/links/drawing`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/links/photo`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/links/report`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/meetings`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/site-diaries`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/financial-summary`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : null),
        fetch(`${API_URL}/stakeholder/projects/${projectId}/team`, { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
      ]);
      
      setDocuments(docs);
      setDrawings(dwgs);
      setPhotos(phots);
      setReports(rpts);
      setMeetings(meets);
      setSiteDiaries(diaries);
      setFinancial(fin);
      setTeam(teamData);
      
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load project data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAllData();
  };

  const openMeetingMinutes = async (meeting) => {
    setSelectedMeeting(meeting);
    try {
      const token = await AsyncStorage.getItem('authToken');
      const response = await fetch(`${API_URL}/stakeholder/minutes/${meeting.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setMinutesContent(data);
      setShowMinutesModal(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to load meeting minutes');
    }
  };

  const getProgressColor = (progress) => {
    if (progress >= 70) return '#10b981';
    if (progress >= 30) return '#f59e0b';
    return '#ef4444';
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading project...</Text>
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Project not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Calculate days remaining
  const daysRemaining = project.endDate ? Math.ceil((new Date(project.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : 0;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
    >
      {/* Project Header */}
      <View style={styles.header}>
        <Text style={styles.projectName}>{project.name}</Text>
        <Text style={styles.projectLocation}>📍 {project.location || 'Not specified'}</Text>
        <Text style={styles.projectClient}>Client: {project.client || 'N/A'}</Text>
        
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Overall Progress</Text>
            <Text style={styles.progressPercent}>{project.progress || 0}%</Text>
          </View>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${project.progress || 0}%`, backgroundColor: getProgressColor(project.progress || 0) }]} />
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{daysRemaining}</Text>
            <Text style={styles.statLabel}>Days Left</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{documents.length + drawings.length + photos.length + reports.length}</Text>
            <Text style={styles.statLabel}>Documents</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{meetings.length}</Text>
            <Text style={styles.statLabel}>Meetings</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{team.length}</Text>
            <Text style={styles.statLabel}>Team</Text>
          </View>
        </View>
      </View>

      {/* Tabs - Horizontal Scroll */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBarScroll}>
        <View style={styles.tabBar}>
          <TabButton title="Overview" active={activeTab === 'overview'} onPress={() => setActiveTab('overview')} />
          <TabButton title="Documents" active={activeTab === 'documents'} onPress={() => setActiveTab('documents')} count={documents.length} />
          <TabButton title="Drawings" active={activeTab === 'drawings'} onPress={() => setActiveTab('drawings')} count={drawings.length} />
          <TabButton title="Photos" active={activeTab === 'photos'} onPress={() => setActiveTab('photos')} count={photos.length} />
          <TabButton title="Reports" active={activeTab === 'reports'} onPress={() => setActiveTab('reports')} count={reports.length} />
          <TabButton title="Meetings" active={activeTab === 'meetings'} onPress={() => setActiveTab('meetings')} count={meetings.length} />
          <TabButton title="Site Progress" active={activeTab === 'progress'} onPress={() => setActiveTab('progress')} />
          <TabButton title="Financial" active={activeTab === 'financial'} onPress={() => setActiveTab('financial')} />
          <TabButton title="Team" active={activeTab === 'team'} onPress={() => setActiveTab('team')} count={team.length} />
          <TabButton title="Gantt Chart" active={activeTab === 'gantt'} onPress={() => setActiveTab('gantt')} />
        </View>
      </ScrollView>

      {/* Tab Content */}
      <View style={styles.content}>
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <View>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{project.description || 'No description provided.'}</Text>
            
            <Text style={styles.sectionTitle}>Timeline</Text>
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Start Date:</Text>
                <Text style={styles.infoValue}>{formatDate(project.startDate)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>End Date:</Text>
                <Text style={styles.infoValue}>{formatDate(project.endDate)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Days Remaining:</Text>
                <Text style={styles.infoValue}>{daysRemaining} days</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Project Team</Text>
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Project Manager:</Text>
                <Text style={styles.infoValue}>{project.projectManager || 'Not assigned'}</Text>
              </View>
              {project.projectManagerEmail && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email:</Text>
                  <Text style={styles.infoValue}>{project.projectManagerEmail}</Text>
                </View>
              )}
              {project.projectManagerPhone && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Phone:</Text>
                  <Text style={styles.infoValue}>{project.projectManagerPhone}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <FlatList
            data={documents}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.listItem} onPress={() => Linking.openURL(item.url)}>
                <Text style={styles.listItemTitle}>📄 {item.title}</Text>
                {item.description && <Text style={styles.listItemDesc}>{item.description}</Text>}
                <Text style={styles.listItemMeta}>Added by {item.created_by_name} on {formatDate(item.created_at)}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No documents shared yet</Text>}
          />
        )}

        {/* Drawings Tab */}
        {activeTab === 'drawings' && (
          <FlatList
            data={drawings}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.listItem} onPress={() => Linking.openURL(item.url)}>
                <Text style={styles.listItemTitle}>📐 {item.title}</Text>
                {item.description && <Text style={styles.listItemDesc}>{item.description}</Text>}
                <Text style={styles.listItemMeta}>Added by {item.created_by_name} on {formatDate(item.created_at)}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No drawings shared yet</Text>}
          />
        )}

        {/* Photos Tab */}
        {activeTab === 'photos' && (
          <FlatList
            data={photos}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.photoItem} onPress={() => Linking.openURL(item.url)}>
                <View style={styles.photoPlaceholder}>
                  <Text style={styles.photoPlaceholderText}>🖼️</Text>
                </View>
                <Text style={styles.photoTitle}>{item.title}</Text>
                <Text style={styles.photoDate}>{formatDate(item.created_at)}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            numColumns={2}
            columnWrapperStyle={styles.photoGrid}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No photos shared yet</Text>}
          />
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <FlatList
            data={reports}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.listItem} onPress={() => Linking.openURL(item.url)}>
                <Text style={styles.listItemTitle}>📊 {item.title}</Text>
                {item.description && <Text style={styles.listItemDesc}>{item.description}</Text>}
                <Text style={styles.listItemMeta}>Added by {item.created_by_name} on {formatDate(item.created_at)}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No reports shared yet</Text>}
          />
        )}

        {/* Meetings Tab */}
        {activeTab === 'meetings' && (
          <FlatList
            data={meetings}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.listItem} onPress={() => openMeetingMinutes(item)}>
                <Text style={styles.listItemTitle}>📅 {item.title}</Text>
                <Text style={styles.listItemDesc}>{formatDate(item.meeting_date)} • {item.meeting_type || 'Regular Meeting'}</Text>
                {item.location && <Text style={styles.listItemDesc}>📍 {item.location}</Text>}
                {item.approval_status && item.approval_status !== 'approved' && (
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingText}>
                      {item.approval_status === 'pending_approval' ? 'Pending Approval' : item.approval_status}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No meetings scheduled yet</Text>}
          />
        )}

        {/* Site Progress Tab */}
        {activeTab === 'progress' && (
          <FlatList
            data={siteDiaries}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Text style={styles.listItemTitle}>📔 {formatDate(item.date)}</Text>
                <Text style={styles.listItemDesc}>Weather: {item.weather || 'N/A'} • Workers: {item.workers_count || 0}</Text>
                <Text style={styles.listItemDesc}>{item.summary}</Text>
              </View>
            )}
            keyExtractor={(item) => item.id.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No site diary entries yet</Text>}
          />
        )}

        {/* Financial Tab */}
        {activeTab === 'financial' && financial && (
          <View>
            <Text style={styles.sectionTitle}>Payment Summary</Text>
            <View style={styles.financialCard}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Contract Sum</Text>
                <Text style={styles.infoValue}>KES {formatCurrency(financial.contractSum)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Invoiced</Text>
                <Text style={[styles.infoValue, { color: '#3b82f6' }]}>KES {formatCurrency(financial.totalInvoiced)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Paid</Text>
                <Text style={[styles.infoValue, { color: '#10b981' }]}>KES {formatCurrency(financial.totalPaid)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Outstanding</Text>
                <Text style={[styles.infoValue, { color: financial.outstanding > 0 ? '#ef4444' : '#10b981', fontWeight: 'bold' }]}>
                  KES {formatCurrency(financial.outstanding)}
                </Text>
              </View>
            </View>
            
            <Text style={styles.sectionTitle}>Payment Progress</Text>
            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Paid: {((financial.totalPaid / financial.contractSum) * 100).toFixed(1)}%</Text>
                <Text style={styles.progressLabel}>Remaining: {((financial.outstanding / financial.contractSum) * 100).toFixed(1)}%</Text>
              </View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${(financial.totalPaid / financial.contractSum) * 100}%`, backgroundColor: '#10b981' }]} />
              </View>
            </View>
          </View>
        )}

        {/* Team Tab */}
        {activeTab === 'team' && (
          <FlatList
            data={team}
            renderItem={({ item }) => (
              <View style={styles.teamItem}>
                <View style={styles.teamAvatar}>
                  <Text style={styles.teamAvatarText}>{item.name?.charAt(0) || '👤'}</Text>
                </View>
                <View style={styles.teamContent}>
                  <Text style={styles.teamName}>{item.name}</Text>
                  <Text style={styles.teamRole}>{item.role}</Text>
                  {item.email && <Text style={styles.teamContact}>📧 {item.email}</Text>}
                  {item.phone && <Text style={styles.teamContact}>📞 {item.phone}</Text>}
                </View>
              </View>
            )}
            keyExtractor={(item, index) => index.toString()}
            scrollEnabled={false}
            ListEmptyComponent={<Text style={styles.emptyText}>No team members assigned yet</Text>}
          />
        )}

        {/* Gantt Chart Tab */}
        {activeTab === 'gantt' && (
          <GanttChart projectId={projectId} isStakeholder={true} />
        )}
      </View>

      {/* Meeting Minutes Modal */}
      <Modal visible={showMinutesModal} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedMeeting?.title}</Text>
              <TouchableOpacity onPress={() => setShowMinutesModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.minutesDate}>📅 {formatDate(selectedMeeting?.meeting_date)}</Text>
              {selectedMeeting?.location && <Text style={styles.minutesLocation}>📍 {selectedMeeting.location}</Text>}
              
              {minutesContent?.agenda && minutesContent.agenda.length > 0 && (
                <>
                  <Text style={styles.minutesSection}>Agenda</Text>
                  {minutesContent.agenda.map((item, idx) => (
                    <View key={idx} style={styles.agendaItem}>
                      <Text style={styles.agendaTitle}>{item.item_order}. {item.title}</Text>
                      {item.decision && <Text style={styles.agendaDecision}>✓ Decision: {item.decision}</Text>}
                    </View>
                  ))}
                </>
              )}
              
              {minutesContent?.topics && minutesContent.topics.map((topic, idx) => (
                <View key={idx}>
                  <Text style={styles.minutesSection}>{topic.title}</Text>
                  <Text style={styles.minutesText}>{topic.content}</Text>
                </View>
              ))}
              
              {minutesContent?.actionItems && minutesContent.actionItems.length > 0 && (
                <>
                  <Text style={styles.minutesSection}>Action Items</Text>
                  {minutesContent.actionItems.map((item, idx) => (
                    <View key={idx} style={styles.actionItem}>
                      <Text style={styles.actionText}>✓ {item.description}</Text>
                      <Text style={styles.actionMeta}>Assigned to: {item.assigned_to_name} | Due: {formatDate(item.due_date)}</Text>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  errorText: { color: '#ef4444', fontSize: 16, marginBottom: 20 },
  backButton: { backgroundColor: '#f59e0b', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  backButtonText: { color: '#fff', fontWeight: '600' },
  
  header: { backgroundColor: '#1e293b', padding: 20, borderBottomWidth: 1, borderBottomColor: '#334155' },
  projectName: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  projectLocation: { fontSize: 14, color: '#94a3b8', marginBottom: 4 },
  projectClient: { fontSize: 14, color: '#94a3b8', marginBottom: 16 },
  
  progressSection: { marginBottom: 16 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 12, color: '#94a3b8' },
  progressPercent: { fontSize: 12, fontWeight: '600', color: '#f59e0b' },
  progressBar: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155' },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b' },
  statLabel: { fontSize: 10, color: '#94a3b8', marginTop: 4 },
  
  tabBarScroll: { backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' },
  tabBar: { flexDirection: 'row', paddingHorizontal: 10 },
  tab: { paddingVertical: 12, paddingHorizontal: 14, marginRight: 4 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#f59e0b' },
  tabText: { color: '#94a3b8', fontSize: 12 },
  tabTextActive: { color: '#f59e0b', fontWeight: '600' },
  
  content: { padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#fff', marginBottom: 12, marginTop: 8 },
  description: { color: '#cbd5e1', fontSize: 14, lineHeight: 20, marginBottom: 20 },
  
  infoCard: { backgroundColor: '#1e293b', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#334155' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#334155' },
  infoLabel: { color: '#94a3b8', fontSize: 14 },
  infoValue: { color: '#fff', fontSize: 14, fontWeight: '500' },
  
  financialCard: { backgroundColor: '#1e293b', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#334155' },
  
  listItem: { backgroundColor: '#1e293b', padding: 12, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#334155' },
  listItemTitle: { color: '#fff', fontSize: 14, fontWeight: '500', marginBottom: 4 },
  listItemDesc: { color: '#94a3b8', fontSize: 12, marginBottom: 2 },
  listItemMeta: { color: '#64748b', fontSize: 10, marginTop: 4 },
  
  pendingBadge: { backgroundColor: '#f59e0b20', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, alignSelf: 'flex-start', marginTop: 6 },
  pendingText: { color: '#f59e0b', fontSize: 10, fontWeight: '500' },
  
  photoGrid: { justifyContent: 'space-between' },
  photoItem: { width: '48%', backgroundColor: '#1e293b', borderRadius: 8, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#334155', alignItems: 'center' },
  photoPlaceholder: { width: '100%', height: 100, backgroundColor: '#334155', borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  photoPlaceholderText: { fontSize: 40 },
  photoTitle: { color: '#fff', fontSize: 12, textAlign: 'center' },
  photoDate: { color: '#64748b', fontSize: 10, textAlign: 'center', marginTop: 4 },
  
  teamItem: { flexDirection: 'row', backgroundColor: '#1e293b', padding: 12, borderRadius: 8, marginBottom: 8, borderWidth: 1, borderColor: '#334155' },
  teamAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#f59e0b20', justifyContent: 'center', alignItems: 'center' },
  teamAvatarText: { fontSize: 20, color: '#f59e0b' },
  teamContent: { flex: 1, marginLeft: 12 },
  teamName: { color: '#fff', fontSize: 16, fontWeight: '500', marginBottom: 2 },
  teamRole: { color: '#f59e0b', fontSize: 12, marginBottom: 2 },
  teamContact: { color: '#64748b', fontSize: 11 },
  
  emptyText: { color: '#64748b', textAlign: 'center', paddingVertical: 40, fontSize: 14 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1e293b', borderRadius: 12, width: '90%', maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', flex: 1 },
  modalClose: { color: '#f59e0b', fontSize: 20, fontWeight: 'bold', padding: 5 },
  modalBody: { padding: 16 },
  minutesDate: { color: '#94a3b8', fontSize: 12, marginBottom: 8 },
  minutesLocation: { color: '#64748b', fontSize: 12, marginBottom: 16 },
  minutesSection: { color: '#f59e0b', fontSize: 16, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  minutesText: { color: '#cbd5e1', fontSize: 14, lineHeight: 20, marginBottom: 8 },
  agendaItem: { marginBottom: 12, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: '#f59e0b' },
  agendaTitle: { color: '#fff', fontSize: 14, fontWeight: '500', marginBottom: 4 },
  agendaDecision: { color: '#10b981', fontSize: 12 },
  actionItem: { marginBottom: 10, paddingLeft: 8, backgroundColor: '#0f172a', padding: 10, borderRadius: 8 },
  actionText: { color: '#cbd5e1', fontSize: 13 },
  actionMeta: { color: '#64748b', fontSize: 11, marginTop: 2 },
});