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
  SafeAreaView,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { stakeholderApi } from '../services/stakeholderApi';

export default function StakeholderDashboard({ navigation }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [user, setUser] = useState(null);

  const loadData = async () => {
    try {
      // Get user info
      const userStr = await AsyncStorage.getItem('authUser');
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
        console.log('👤 User loaded:', userData.name, 'Role:', userData.role);
      }
      
      // Get projects
      const result = await stakeholderApi.getStakeholderProjects();
      
      if (result.success) {
        setProjects(result.projects);
        console.log(`✅ Loaded ${result.projects.length} projects`);
      } else if (result.unauthorized) {
        console.log('❌ Unauthorized, redirecting to login');
        await AsyncStorage.multiRemove(['authToken', 'authUser']);
        navigation.replace('Login');
        Alert.alert('Session Expired', 'Please login again');
      } else {
        Alert.alert('Error', result.error);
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
      loadData();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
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
        },
      },
    ]);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active': return '#10b981';
      case 'completed': return '#3b82f6';
      case 'on hold': return '#f59e0b';
      default: return '#64748b';
    }
  };

  const getProgressColor = (progress) => {
    if (progress >= 70) return '#10b981';
    if (progress >= 30) return '#f59e0b';
    return '#ef4444';
  };

  const renderProjectCard = ({ item }) => (
    <TouchableOpacity
      style={styles.projectCard}
      onPress={() =>
        navigation.navigate('StakeholderProject', {
          projectId: item.id,
          projectName: item.name,
        })
      }
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.projectName}>{item.name}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{item.status || 'Active'}</Text>
        </View>
      </View>

      <Text style={styles.projectClient}>Client: {item.client || 'N/A'}</Text>
      <Text style={styles.projectLocation}>📍 {item.location || 'N/A'}</Text>

      <View style={styles.roleContainer}>
        <Text style={styles.roleLabel}>Your Role:</Text>
        <Text style={styles.roleValue}>
          {item.stakeholder_type?.replace(/_/g, ' ') || 'Stakeholder'}
        </Text>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressPercent}>{item.progress || 0}%</Text>
        </View>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${item.progress || 0}%`,
                backgroundColor: getProgressColor(item.progress || 0),
              },
            ]}
          />
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading your projects...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{getGreeting()},</Text>
          <Text style={styles.userName}>{user?.name?.split(' ')[0] || 'Stakeholder'}! 👋</Text>
          <Text style={styles.userRole}>{user?.stakeholder_type?.replace(/_/g, ' ') || 'Project Stakeholder'}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{projects.length}</Text>
          <Text style={styles.statLabel}>Projects Assigned</Text>
        </View>
      </View>

      <View style={styles.projectsHeader}>
        <Text style={styles.projectsTitle}>My Projects</Text>
        <Text style={styles.projectsSubtitle}>Projects you are assigned to</Text>
      </View>

      <FlatList
        data={projects}
        renderItem={renderProjectCard}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏗️</Text>
            <Text style={styles.emptyText}>No projects assigned yet</Text>
            <Text style={styles.emptySubtext}>When added to a project, it will appear here</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  greeting: { fontSize: 14, color: '#94a3b8' },
  userName: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginTop: 2 },
  userRole: { fontSize: 12, color: '#f59e0b', marginTop: 4, textTransform: 'capitalize' },
  logoutButton: { paddingVertical: 8, paddingHorizontal: 16, backgroundColor: '#ef4444', borderRadius: 8 },
  logoutText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  statsRow: { padding: 16 },
  statCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  statNumber: { fontSize: 28, fontWeight: 'bold', color: '#f59e0b' },
  statLabel: { fontSize: 12, color: '#94a3b8', marginTop: 4 },
  projectsHeader: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  projectsTitle: { fontSize: 18, fontWeight: '600', color: '#fff' },
  projectsSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  listContainer: { padding: 16, paddingTop: 0 },
  projectCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  projectName: { fontSize: 18, fontWeight: 'bold', color: '#fff', flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  projectClient: { fontSize: 13, color: '#94a3b8', marginBottom: 4 },
  projectLocation: { fontSize: 13, color: '#64748b', marginBottom: 8 },
  roleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155' },
  roleLabel: { fontSize: 12, color: '#94a3b8', marginRight: 8 },
  roleValue: { fontSize: 12, color: '#f59e0b', fontWeight: '500', textTransform: 'capitalize' },
  progressSection: { marginTop: 4 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 12, color: '#94a3b8' },
  progressPercent: { fontSize: 12, fontWeight: '600', color: '#cbd5e1' },
  progressBar: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyText: { fontSize: 16, color: '#94a3b8', textAlign: 'center' },
  emptySubtext: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 8 },
});