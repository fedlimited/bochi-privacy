import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  SafeAreaView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function TestStakeholderApi({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [debug, setDebug] = useState('');

  const addLog = (msg) => {
    setDebug(prev => prev + '\n' + msg);
    console.log(msg);
  };

  const clearLogs = () => {
    setDebug('');
  };

  const testToken = async () => {
    setLoading(true);
    clearLogs();
    
    try {
      addLog('=== 🧪 TESTING STAKEHOLDER API ===');
      addLog(`Time: ${new Date().toLocaleTimeString()}`);
      
      // Get token from storage
      const token = await AsyncStorage.getItem('authToken');
      addLog(`\n📦 Token from AsyncStorage: ${token ? 'YES' : 'NO'}`);
      
      if (!token) {
        addLog('❌ No token found!');
        addLog('Please login as stakeholder first');
        Alert.alert('Error', 'No token found. Please login as stakeholder first.');
        setLoading(false);
        return;
      }
      
      addLog(`✅ Token length: ${token.length} characters`);
      addLog(`📝 Token preview: ${token.substring(0, 50)}...`);
      addLog(`📝 Token last 20: ...${token.substring(token.length - 20)}`);
      
      // Get user info
      const userStr = await AsyncStorage.getItem('authUser');
      if (userStr) {
        const user = JSON.parse(userStr);
        addLog(`\n👤 User from storage:`);
        addLog(`   Name: ${user.name}`);
        addLog(`   Email: ${user.email}`);
        addLog(`   Role: ${user.role}`);
        addLog(`   Stakeholder Type: ${user.stakeholder_type || 'N/A'}`);
      } else {
        addLog(`\n⚠️ No user data found in storage`);
      }
      
      // Test 1: Call stakeholder projects endpoint
      addLog(`\n📡 TEST 1: GET /api/stakeholder/projects`);
      addLog(`🔗 URL: ${API_URL}/stakeholder/projects`);
      addLog(`🔑 Headers: Authorization: Bearer ${token.substring(0, 30)}...`);
      
      const response = await fetch(`${API_URL}/stakeholder/projects`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      addLog(`📡 Response status: ${response.status} ${response.statusText}`);
      
      const data = await response.json();
      addLog(`📡 Response data: ${JSON.stringify(data, null, 2)}`);
      
      if (response.ok) {
        addLog(`\n✅ SUCCESS! Found ${data.projects?.length || 0} project(s)`);
        
        if (data.projects && data.projects.length > 0) {
          addLog(`\n📋 Project Details:`);
          data.projects.forEach((p, i) => {
            addLog(`\n   ${i + 1}. ${p.name}`);
            addLog(`      ID: ${p.id}`);
            addLog(`      Status: ${p.status}`);
            addLog(`      Progress: ${p.progress}%`);
            addLog(`      Client: ${p.client || 'N/A'}`);
            addLog(`      Location: ${p.location || 'N/A'}`);
            addLog(`      Stakeholder Type: ${p.stakeholder_type || 'N/A'}`);
          });
        } else {
          addLog(`\n⚠️ No projects found for this stakeholder`);
          addLog(`Possible reasons:`);
          addLog(`   - Stakeholder not assigned to any projects`);
          addLog(`   - Project assignments have is_active = 0`);
        }
      } else if (response.status === 401) {
        addLog(`\n❌ Unauthorized (401) - Token may be invalid or expired`);
        addLog(`   This could mean:`);
        addLog(`   - Token is malformed`);
        addLog(`   - Token has expired`);
        addLog(`   - User was deleted or deactivated`);
      } else if (response.status === 403) {
        addLog(`\n❌ Forbidden (403) - User doesn't have stakeholder role`);
        addLog(`   Check: User role in database should be 'stakeholder'`);
      } else {
        addLog(`\n❌ Failed with status ${response.status}`);
        addLog(`   Error: ${data.error || 'Unknown error'}`);
      }
      
      // Test 2: If we have projects, test the first project details
      if (response.ok && data.projects && data.projects.length > 0) {
        const firstProject = data.projects[0];
        addLog(`\n📡 TEST 2: GET /api/stakeholder/projects/${firstProject.id}`);
        
        const projectResponse = await fetch(`${API_URL}/stakeholder/projects/${firstProject.id}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        
        const projectData = await projectResponse.json();
        addLog(`📡 Response status: ${projectResponse.status}`);
        
        if (projectResponse.ok) {
          addLog(`✅ Project details retrieved successfully`);
          addLog(`   Description: ${projectData.description?.substring(0, 100)}...`);
          addLog(`   Start Date: ${projectData.startDate || 'N/A'}`);
          addLog(`   End Date: ${projectData.endDate || 'N/A'}`);
        } else {
          addLog(`❌ Failed to get project details: ${projectData.error || 'Unknown error'}`);
        }
      }
      
    } catch (error) {
      addLog(`\n❌ NETWORK ERROR: ${error.message}`);
      addLog(`   This could be a CORS issue or network connectivity problem`);
      Alert.alert('Network Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const clearToken = async () => {
    Alert.alert(
      'Clear Token',
      'This will remove the stored token. You will need to login again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear', 
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.multiRemove(['authToken', 'authUser']);
            addLog('\n🗑️ Token and user data cleared from storage');
            Alert.alert('Success', 'Token cleared. Please login again.');
            navigation.replace('Login');
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🧪 Stakeholder API Test</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.button, styles.buttonPrimary]} 
          onPress={testToken}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Test Stakeholder API</Text>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.button, styles.buttonDanger]} 
          onPress={clearToken}
        >
          <Text style={styles.buttonText}>Clear Token & Logout</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.button, styles.buttonSecondary]} 
          onPress={clearLogs}
        >
          <Text style={styles.buttonText}>Clear Logs</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.debugContainer}>
        <Text style={styles.debugTitle}>📋 Debug Output:</Text>
        <ScrollView 
          style={styles.debugScroll}
          contentContainerStyle={styles.debugContent}
          showsVerticalScrollIndicator={true}
        >
          <Text style={styles.debugText}>{debug || 'Press "Test Stakeholder API" to begin...'}</Text>
        </ScrollView>
      </View>
      
      <View style={styles.footer}>
        <Text style={styles.footerText}>Tip: Make sure you've logged in as a stakeholder first</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#334155',
    borderRadius: 8,
  },
  backText: {
    color: '#fff',
    fontSize: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f59e0b',
  },
  buttonContainer: {
    padding: 16,
    gap: 12,
  },
  button: {
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: '#f59e0b',
  },
  buttonSecondary: {
    backgroundColor: '#334155',
  },
  buttonDanger: {
    backgroundColor: '#ef4444',
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  debugContainer: {
    flex: 1,
    margin: 16,
    marginTop: 0,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  debugTitle: {
    padding: 12,
    color: '#10b981',
    fontSize: 12,
    fontWeight: 'bold',
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  debugScroll: {
    flex: 1,
  },
  debugContent: {
    padding: 12,
  },
  debugText: {
    color: '#94a3b8',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 16,
  },
  footer: {
    padding: 16,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  footerText: {
    color: '#64748b',
    fontSize: 11,
  },
});