import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  ScrollView,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { stakeholderApi } from '../../services/stakeholderApi';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Stakeholder labels mapping
const stakeholderLabels = {
  client: 'Client/Owner',
  consultant: 'Consultant',
  architect: 'Architect',
  structural_engineer: 'Structural Engineer',
  electrical_engineer: 'Electrical Engineer',
  mechanical_engineer: 'Mechanical Engineer',
  quantity_surveyor: 'Quantity Surveyor',
  project_manager: 'Project Manager'
};

// Stakeholder icons mapping
const stakeholderIcons = {
  client: '👑',
  consultant: '💼',
  architect: '📐',
  structural_engineer: '⛑️',
  electrical_engineer: '⚡',
  mechanical_engineer: '🔧',
  quantity_surveyor: '🧮',
  project_manager: '👥'
};

export default function StakeholderDashboard({ navigation }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    documentsCount: 0,
    meetingsCount: 0,
    tasksCount: 0
  });
  const [overdueCount, setOverdueCount] = useState(0);
  const [greeting, setGreeting] = useState('');
  const [recentActivity, setRecentActivity] = useState([]);

  const loadProjects = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      const userStr = await AsyncStorage.getItem('authUser');
      
      if (!token) {
        navigation.replace('Login');
        return;
      }
      
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
      }
      
      // Set greeting based on time of day
      const hour = new Date().getHours();
      if (hour < 12) setGreeting('Good morning');
      else if (hour < 18) setGreeting('Good afternoon');
      else setGreeting('Good evening');
      
      // Fetch projects
      const response = await fetch(`${API_URL}/stakeholder/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const data = await response.json();
      
      if (response.ok) {
        const projectsData = data.projects || [];
        setProjects(projectsData);
        
        // Calculate stats
        const active = projectsData.filter(p => p.status === 'Active' || (p.progress < 100 && p.progress > 0)).length;
        const completed = projectsData.filter(p => p.progress === 100).length;
        
        setStats({
          totalProjects: projectsData.length,
          activeProjects: active,
          completedProjects: completed,
          documentsCount: 0, // Will be populated from API
          meetingsCount: 0,
          tasksCount: 0
        });
      }
      
      // Fetch overdue tasks count
      try {
        const overdueResponse = await fetch(`${API_URL}/stakeholder/tasks/overdue-count`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const overdueData = await overdueResponse.json();
        if (overdueResponse.ok) {
          setOverdueCount(overdueData.overdue_count || 0);
        }
      } catch (e) {
        console.log('Overdue tasks fetch failed:', e);
      }
      
    } catch (error) {
      console.error('Load error:', error);
      Alert.alert('Error', 'Failed to load projects');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadProjects();
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Logout', 
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(['authToken', 'authUser']);
          navigation.replace('Login');
        }
      }
    ]);
  };

  const getProgressColor = (progress) => {
    if (progress >= 70) return '#10b981';
    if (progress >= 30) return '#f59e0b';
    return '#ef4444';
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': return '#10b981';
      case 'completed': return '#3b82f6';
      case 'on hold': return '#f59e0b';
      default: return '#64748b';
    }
  };

  const StatCard = ({ title, value, icon, color, onPress }) => (
    <TouchableOpacity 
      style={[styles.statCard, { borderLeftColor: color }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{title}</Text>
    </TouchableOpacity>
  );

  const ProjectCard = ({ item }) => {
    const progress = item.progress || 0;
    const roleLabel = stakeholderLabels[item.stakeholder_type] || item.stakeholder_type || 'Stakeholder';
    const roleIcon = stakeholderIcons[item.stakeholder_type] || '👤';
    const isActive = item.status === 'Active';
    
    return (
      <TouchableOpacity
        style={styles.projectCard}
        onPress={() => navigation.navigate('StakeholderProject', { 
          projectId: item.id, 
          projectName: item.name 
        })}
        activeOpacity={0.7}
      >
        <View style={styles.projectHeader}>
          <View style={styles.projectTitleContainer}>
            <Text style={styles.projectName}>{item.name}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleIcon}>{roleIcon}</Text>
              <Text style={styles.roleText}>{roleLabel}</Text>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: isActive ? '#10b98120' : '#64748b20' }]}>
            <Text style={[styles.statusText, { color: isActive ? '#10b981' : '#64748b' }]}>
              {item.status || 'Active'}
            </Text>
          </View>
        </View>
        
        <Text style={styles.projectClient}>Client: {item.client || 'N/A'}</Text>
        <Text style={styles.projectLocation}>📍 {item.location || 'N/A'}</Text>
        
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Progress</Text>
            <Text style={styles.progressPercent}>{progress}%</Text>
          </View>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { 
                  width: `${progress}%`,
                  backgroundColor: getProgressColor(progress)
                }
              ]} 
            />
          </View>
        </View>
        
        <View style={styles.cardFooter}>
          <Text style={styles.viewDetails}>View Details →</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Welcome Section */}
      <View style={styles.welcomeSection}>
        <Text style={styles.greeting}>{greeting},</Text>
        <Text style={styles.userName}>{user?.name?.split(' ')[0] || 'Stakeholder'}! 👋</Text>
        <Text style={styles.welcomeText}>
          Welcome to your project collaboration portal. Here you can track progress, access documents, and stay updated.
        </Text>
      </View>

      {/* Stats Cards Grid */}
      <View style={styles.statsGrid}>
        <StatCard 
          title="Projects" 
          value={stats.totalProjects} 
          icon="🏗️" 
          color="#3b82f6"
          onPress={() => {}}
        />
        <StatCard 
          title="Active" 
          value={stats.activeProjects} 
          icon="📈" 
          color="#10b981"
          onPress={() => {}}
        />
        <StatCard 
          title="Completed" 
          value={stats.completedProjects} 
          icon="✅" 
          color="#8b5cf6"
          onPress={() => {}}
        />
        <StatCard 
          title="Documents" 
          value={stats.documentsCount} 
          icon="📄" 
          color="#f59e0b"
          onPress={() => {}}
        />
      </View>

      {/* Overdue Tasks Warning */}
      {overdueCount > 0 && (
        <TouchableOpacity style={styles.warningCard}>
          <Text style={styles.warningIcon}>⚠️</Text>
          <View style={styles.warningContent}>
            <Text style={styles.warningTitle}>Overdue Tasks</Text>
            <Text style={styles.warningText}>You have {overdueCount} overdue {overdueCount === 1 ? 'task' : 'tasks'} that need attention.</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Projects Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Projects</Text>
          <Text style={styles.sectionSubtitle}>Projects you are assigned to or collaborating on</Text>
        </View>
        
        {projects.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏗️</Text>
            <Text style={styles.emptyText}>No projects assigned yet</Text>
            <Text style={styles.emptySubtext}>When added to a project, it will appear here</Text>
          </View>
        ) : (
          projects.map((project) => (
            <ProjectCard key={project.id} item={project} />
          ))
        )}
      </View>

      {/* Recent Activity Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <Text style={styles.sectionSubtitle}>Latest updates from your projects</Text>
        </View>
        <View style={styles.activityContainer}>
          <Text style={styles.activityIcon}>🔔</Text>
          <Text style={styles.activityText}>Activity feed coming soon</Text>
          <Text style={styles.activitySubtext}>You'll see document uploads, meeting notes, and task updates here.</Text>
        </View>
      </View>

      {/* Refresh Button */}
      <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
        <Text style={styles.refreshButtonText}>⟳ Refresh</Text>
      </TouchableOpacity>

      {/* Logout Button */}
      <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
    fontSize: 14,
  },
  welcomeSection: {
    padding: 20,
    paddingTop: 16,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  greeting: {
    fontSize: 14,
    color: '#94a3b8',
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  welcomeText: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 8,
    lineHeight: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: (width - 48) / 2 - 12,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: '#f59e0b',
  },
  statIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f59e0b',
  },
  statLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: '#ef444420',
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ef4444',
    alignItems: 'center',
  },
  warningIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: 'bold',
  },
  warningText: {
    color: '#fca5a5',
    fontSize: 12,
    marginTop: 2,
  },
  section: {
    padding: 20,
    paddingTop: 0,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
  },
  projectCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  projectTitleContainer: {
    flex: 1,
  },
  projectName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: '#f59e0b20',
    gap: 4,
  },
  roleIcon: {
    fontSize: 10,
  },
  roleText: {
    fontSize: 10,
    color: '#f59e0b',
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  projectClient: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 4,
  },
  projectLocation: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 12,
  },
  progressSection: {
    marginTop: 8,
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    color: '#94a3b8',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#334155',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  cardFooter: {
    alignItems: 'flex-end',
  },
  viewDetails: {
    fontSize: 12,
    color: '#f59e0b',
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 8,
  },
  activityContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  activityIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  activityText: {
    fontSize: 14,
    color: '#cbd5e1',
    marginBottom: 4,
  },
  activitySubtext: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  refreshButton: {
    backgroundColor: '#334155',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '600',
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    margin: 20,
    marginTop: 8,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});