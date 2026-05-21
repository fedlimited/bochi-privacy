import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function StakeholderDashboard({ navigation }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      const userStr = await AsyncStorage.getItem('authUser');
      
      if (userStr) {
        const user = JSON.parse(userStr);
        setUserName(user.name || '');
      }
      
      const response = await fetch(`${API_URL}/stakeholder/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setProjects(data.projects || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const renderItem = ({ item }) => {
    // Convert ALL values to strings/numbers safely
    const id = String(item.id);
    const name = String(item.name || 'Unnamed');
    const client = String(item.client || 'N/A');
    const location = String(item.location || 'N/A');
    const progress = Number(item.progress) || 0;
    
    return (
      <TouchableOpacity 
        onPress={() => navigation.navigate('StakeholderProject', { projectId: item.id, projectName: name })}
        style={{
          backgroundColor: '#1e293b',
          padding: 16,
          marginBottom: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#334155',
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 8 }}>{name}</Text>
        <Text style={{ fontSize: 14, color: '#94a3b8', marginBottom: 4 }}>Client: {client}</Text>
        <Text style={{ fontSize: 14, color: '#64748b', marginBottom: 12 }}>📍 {location}</Text>
        <View style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12, color: '#94a3b8' }}>Progress</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#f59e0b' }}>{progress}%</Text>
          </View>
          <View style={{ height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ width: `${progress}%`, height: '100%', backgroundColor: '#f59e0b', borderRadius: 3 }} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0f172a' }}>
      <View style={{ padding: 20, paddingTop: 16, backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' }}>
        <Text style={{ fontSize: 14, color: '#94a3b8' }}>Good day,</Text>
        <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#fff' }}>{userName || 'Stakeholder'}! 👋</Text>
      </View>
      
      <View style={{ padding: 16 }}>
        <View style={{ backgroundColor: '#1e293b', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#334155' }}>
          <Text style={{ fontSize: 28, fontWeight: 'bold', color: '#f59e0b' }}>{projects.length}</Text>
          <Text style={{ fontSize: 12, color: '#94a3b8' }}>Projects Assigned</Text>
        </View>
      </View>
      
      <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
        <Text style={{ fontSize: 18, fontWeight: '600', color: '#fff' }}>My Projects</Text>
        <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>Projects you are assigned to</Text>
      </View>
      
      <FlatList
        data={projects}
        renderItem={renderItem}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, paddingTop: 0 }}
      />
      
      {projects.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Text style={{ fontSize: 48, marginBottom: 16 }}>🏗️</Text>
          <Text style={{ fontSize: 16, color: '#94a3b8', textAlign: 'center' }}>No projects assigned yet</Text>
        </View>
      )}
    </SafeAreaView>
  );
}