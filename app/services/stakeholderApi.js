import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export const stakeholderApi = {
  getToken: async () => {
    return await AsyncStorage.getItem('authToken');
  },

  // Get stakeholder projects
  getProjects: async () => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    return response.ok ? data.projects || [] : [];
  },

  // Get project details
  getProjectDetails: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : null;
  },

  // Get project documents/links by type
  getLinksByType: async (projectId, type) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}/links/${type}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : [];
  },

  // Get all documents
  getDocuments: async (projectId) => {
    return stakeholderApi.getLinksByType(projectId, 'document');
  },

  // Get drawings
  getDrawings: async (projectId) => {
    return stakeholderApi.getLinksByType(projectId, 'drawing');
  },

  // Get photos
  getPhotos: async (projectId) => {
    return stakeholderApi.getLinksByType(projectId, 'photo');
  },

  // Get reports
  getReports: async (projectId) => {
    return stakeholderApi.getLinksByType(projectId, 'report');
  },

  // Get meetings
  getMeetings: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}/meetings`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : [];
  },

  // Get meeting minutes
  getMeetingMinutes: async (minutesId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/minutes/${minutesId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : null;
  },

  // Get site diaries
  getSiteDiaries: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}/site-diaries`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : [];
  },

  // Get financial summary
  getFinancialSummary: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}/financial-summary`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : null;
  },

  // Get project team
  getTeam: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/projects/${projectId}/team`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : [];
  },

  // Get overdue tasks count
  getOverdueCount: async () => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/tasks/overdue-count`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    return response.ok ? data.overdue_count || 0 : 0;
  },

  // Update task status
  updateTaskStatus: async (taskId, status) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/stakeholder/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status })
    });
    return response.ok;
  },

  // Get Gantt chart data
  getGanttData: async (projectId) => {
    const token = await stakeholderApi.getToken();
    const response = await fetch(`${API_URL}/projects/${projectId}/gantt`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.ok ? await response.json() : null;
  }
};