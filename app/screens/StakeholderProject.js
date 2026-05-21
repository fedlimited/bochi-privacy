import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function StakeholderProject({ route, navigation }) {
  const { projectId, projectName } = route.params;
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: String(projectName || 'Project Details') });
    loadProjectData();
  }, [projectId]);

  const loadProjectData = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      
      if (response.ok) {
        setProject(data);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadProjectData();
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
        <Text style={{ color: '#fff' }}>Project not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ color: '#f59e0b', marginTop: 10 }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Convert all values to safe types
  const projectNameSafe = String(project.name || '');
  const clientSafe = String(project.client || 'N/A');
  const locationSafe = String(project.location || 'N/A');
  const progressSafe = Number(project.progress) || 0;
  const descriptionSafe = String(project.description || 'No description');
  const startDateSafe = project.startDate ? new Date(project.startDate).toLocaleDateString() : 'Not set';
  const endDateSafe = project.endDate ? new Date(project.endDate).toLocaleDateString() : 'Not set';
  const roleSafe = String(project.stakeholder_type || 'stakeholder').replace(/_/g, ' ');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: '#0f172a' }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
    >
      <View style={{ backgroundColor: '#1e293b', padding: 20 }}>
        <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 8 }}>{projectNameSafe}</Text>
        <Text style={{ fontSize: 14, color: '#94a3b8', marginBottom: 4 }}>📍 {locationSafe}</Text>
        <Text style={{ fontSize: 14, color: '#94a3b8', marginBottom: 16 }}>Client: {clientSafe}</Text>
        
        <Text style={{ fontSize: 12, color: '#94a3b8' }}>Progress</Text>
        <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#f59e0b', marginBottom: 6 }}>{progressSafe}%</Text>
        <View style={{ height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' }}>
          <View style={{ width: `${progressSafe}%`, height: '100%', backgroundColor: '#f59e0b' }} />
        </View>
      </View>

      <View style={{ padding: 20 }}>
        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 12 }}>Description</Text>
        <Text style={{ fontSize: 14, color: '#cbd5e1', marginBottom: 20 }}>{descriptionSafe}</Text>
        
        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 12 }}>Timeline</Text>
        <Text style={{ fontSize: 14, color: '#94a3b8' }}>Start: {startDateSafe}</Text>
        <Text style={{ fontSize: 14, color: '#94a3b8', marginBottom: 20 }}>End: {endDateSafe}</Text>
        
        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 12 }}>Your Role</Text>
        <View style={{ backgroundColor: '#f59e0b20', padding: 12, borderRadius: 8, alignItems: 'center' }}>
          <Text style={{ color: '#f59e0b', fontSize: 14, fontWeight: 'bold' }}>{roleSafe}</Text>
        </View>
      </View>
    </ScrollView>
  );
}