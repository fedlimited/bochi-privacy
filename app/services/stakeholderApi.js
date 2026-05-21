// stakeholderApi.js - Matches web app exactly
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export const stakeholderApi = {
  // Get the auth token (same as web app)
  getToken: async () => {
    return await AsyncStorage.getItem('authToken');
  },

  // Get stakeholder projects - EXACT same as web app
  getStakeholderProjects: async () => {
    try {
      const token = await stakeholderApi.getToken();
      console.log('🔑 Token for stakeholder projects:', token ? `${token.substring(0, 50)}...` : 'No token');
      
      if (!token) {
        return { success: false, error: 'No token found', unauthorized: true };
      }

      console.log('📡 Calling: /api/stakeholder/projects');
      const response = await fetch(`${API_URL}/stakeholder/projects`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      console.log('📡 Response status:', response.status);
      console.log('📡 Response data:', JSON.stringify(data, null, 2));
      
      if (response.ok) {
        return {
          success: true,
          projects: data.projects || [],
        };
      }
      
      if (response.status === 401 || response.status === 403) {
        return { success: false, error: 'Session expired', unauthorized: true };
      }
      
      return {
        success: false,
        error: data.error || 'Failed to load projects',
      };
    } catch (error) {
      console.error('❌ Get projects error:', error);
      return { success: false, error: error.message };
    }
  },

  // Get single project details
  getStakeholderProject: async (projectId) => {
    try {
      const token = await stakeholderApi.getToken();
      console.log(`📡 Calling: /api/stakeholder/projects/${projectId}`);
      
      const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      
      const data = await response.json();
      
      if (response.ok) {
        return { success: true, project: data };
      }
      
      return { success: false, error: data.error || 'Failed to load project' };
    } catch (error) {
      console.error('❌ Get project error:', error);
      return { success: false, error: error.message };
    }
  },
};