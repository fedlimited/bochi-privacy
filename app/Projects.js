import DatePicker from './components/DatePicker';
import React, { useState, useEffect } from 'react';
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
  Linking,
  FlatList,
} from 'react-native';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function Projects({ token, user }) {
  const [projects, setProjects] = useState([]);
  const [income, setIncome] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  
  // Link management state
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [linkType, setLinkType] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [projectLinks, setProjectLinks] = useState({
    documents: [],
    meetings: [],
    drawings: [],
    photos: [],
    reports: [],
  });
  
  // Stakeholders state
  const [stakeholders, setStakeholders] = useState([]);
  const [stakeholderModalVisible, setStakeholderModalVisible] = useState(false);
  const [newStakeholder, setNewStakeholder] = useState({ name: '', email: '', role: '', phone: '' });
  
  // Team members state
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamModalVisible, setTeamModalVisible] = useState(false);
  const [newTeamMember, setNewTeamMember] = useState({ name: '', role: '', email: '', phone: '' });
  
  // Location picker state
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [locationAddress, setLocationAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    client: '',
    contractSum: '',
    location: '',
    startDate: '',
    endDate: '',
    status: 'Active',
    projectManager: '',
    description: '',
    latitude: '',
    longitude: '',
  });

  const statusColors = {
    Active: '#10b981',
    Completed: '#6b7280',
    'On Hold': '#f59e0b',
    Cancelled: '#ef4444',
  };

  const linkTypes = [
    { id: 'documents', label: 'Documents', icon: '📄', placeholder: 'Google Drive link for documents' },
    { id: 'meetings', label: 'Meeting Minutes', icon: '📅', placeholder: 'Google Drive link for meeting minutes' },
    { id: 'drawings', label: 'Drawings', icon: '📐', placeholder: 'Google Drive link for drawings' },
    { id: 'photos', label: 'Photos', icon: '📸', placeholder: 'Google Drive link for photos' },
    { id: 'reports', label: 'Reports', icon: '📊', placeholder: 'Google Drive link for reports' },
  ];

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      console.log('Fetched projects:', data.map(p => ({ name: p.name, contract_sum: p.contract_sum })));
      setProjects(data);
      
      const incomeRes = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const incomeData = await incomeRes.json();
      setIncome(incomeData);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
      Alert.alert('Error', 'Failed to load projects');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchStakeholders = async (projectId) => {
    try {
      const response = await fetch(`${API_URL}/projects/${projectId}/stakeholders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setStakeholders(data);
    } catch (error) {
      console.error('Failed to fetch stakeholders:', error);
    }
  };

  const fetchTeamMembers = async (projectId) => {
    try {
      const response = await fetch(`${API_URL}/projects/${projectId}/team`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setTeamMembers(data);
    } catch (error) {
      console.error('Failed to fetch team:', error);
    }
  };

  const fetchLinks = async (projectId) => {
    try {
      const response = await fetch(`${API_URL}/projects/${projectId}/links`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjectLinks(data);
    } catch (error) {
      console.error('Failed to fetch links:', error);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProjects();
  };

  const getProgress = (project) => {
    const contractSum = project.contract_sum || project.contractSum || 0;
    if (!contractSum || contractSum === 0) return 0;
    const received = income.filter(i => i.projectId === project.id || i.project_id === project.id).reduce((s, i) => s + (i.amountReceived || i.amount_received || 0), 0);
    return Math.min(100, (received / contractSum) * 100);
  };

  const handleSaveProject = async () => {
    if (!formData.name || !formData.client || !formData.contractSum) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    try {
      const payload = {
        name: formData.name,
        client: formData.client,
        contract_sum: parseFloat(formData.contractSum),
        location: formData.location,
        start_date: formData.startDate,
        end_date: formData.endDate,
        status: formData.status,
        project_manager: formData.projectManager,
        description: formData.description,
        latitude: formData.latitude ? parseFloat(formData.latitude) : null,
        longitude: formData.longitude ? parseFloat(formData.longitude) : null,
      };

      console.log('Saving project with contract_sum:', payload.contract_sum);

      let response;
      if (editingProject) {
        response = await fetch(`${API_URL}/projects/${editingProject.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/projects`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingProject ? 'Project updated' : 'Project created');
        setModalVisible(false);
        resetForm();
        fetchProjects();
      } else {
        const error = await response.json();
        Alert.alert('Error', error.error || 'Failed to save project');
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Network error');
    }
  };

  const handleSaveLink = async () => {
    if (!linkUrl) {
      Alert.alert('Error', 'Please enter a link');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/projects/${selectedProject.id}/links/${linkType}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ url: linkUrl, title: linkTitle || linkType }),
      });

      if (response.ok) {
        Alert.alert('Success', `${linkType} link saved`);
        setLinkModalVisible(false);
        setLinkUrl('');
        setLinkTitle('');
        fetchLinks(selectedProject.id);
      } else {
        Alert.alert('Error', 'Failed to save link');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleAddStakeholder = async () => {
    if (!newStakeholder.name || !newStakeholder.email) {
      Alert.alert('Error', 'Please enter name and email');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/projects/${selectedProject.id}/stakeholders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newStakeholder),
      });

      if (response.ok) {
        Alert.alert('Success', 'Stakeholder added');
        setStakeholderModalVisible(false);
        setNewStakeholder({ name: '', email: '', role: '', phone: '' });
        fetchStakeholders(selectedProject.id);
      } else {
        Alert.alert('Error', 'Failed to add stakeholder');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleAddTeamMember = async () => {
    if (!newTeamMember.name || !newTeamMember.role) {
      Alert.alert('Error', 'Please enter name and role');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/projects/${selectedProject.id}/team`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newTeamMember),
      });

      if (response.ok) {
        Alert.alert('Success', 'Team member added');
        setTeamModalVisible(false);
        setNewTeamMember({ name: '', role: '', email: '', phone: '' });
        fetchTeamMembers(selectedProject.id);
      } else {
        Alert.alert('Error', 'Failed to add team member');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const saveProjectLocation = async () => {
    try {
      const updateData = {
        ...selectedProject,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        location: locationAddress || selectedProject.location,
      };

      const response = await fetch(`${API_URL}/projects/${selectedProject.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updateData),
      });

      if (response.ok) {
        Alert.alert('Success', 'Location saved');
        setLocationPickerVisible(false);
        fetchProjects();
        if (selectedProject) {
          setSelectedProject({ ...selectedProject, ...updateData });
        }
      } else {
        Alert.alert('Error', 'Failed to save location');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const handleDeleteProject = (projectId, projectName) => {
    Alert.alert(
      'Delete Project',
      `Are you sure you want to delete "${projectName}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_URL}/projects/${projectId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
              });
              if (response.ok) {
                Alert.alert('Success', 'Project deleted');
                fetchProjects();
                setDetailModalVisible(false);
              } else {
                Alert.alert('Error', 'Failed to delete project');
              }
            } catch (error) {
              Alert.alert('Error', 'Network error');
            }
          }
        }
      ]
    );
  };

  const openProjectDetail = async (project) => {
    setSelectedProject(project);
    setActiveTab('details');
    await Promise.all([
      fetchStakeholders(project.id),
      fetchTeamMembers(project.id),
      fetchLinks(project.id),
    ]);
    setDetailModalVisible(true);
  };

  const resetForm = () => {
    setEditingProject(null);
    setFormData({
      name: '',
      client: '',
      contractSum: '',
      location: '',
      startDate: '',
      endDate: '',
      status: 'Active',
      projectManager: '',
      description: '',
      latitude: '',
      longitude: '',
    });
  };

  const openNewProject = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditProject = (project) => {
    setEditingProject(project);
    setFormData({
      name: project.name,
      client: project.client,
      contractSum: (project.contract_sum || project.contractSum || 0).toString(),
      location: project.location || '',
      startDate: project.start_date || project.startDate || '',
      endDate: project.end_date || project.endDate || '',
      status: project.status || 'Active',
      projectManager: project.project_manager || project.projectManager || '',
      description: project.description || '',
      latitude: (project.latitude || '').toString(),
      longitude: (project.longitude || '').toString(),
    });
    setModalVisible(true);
  };

  const openLocationPicker = (project) => {
    setSelectedProject(project);
    setLocationAddress(project.location || '');
    setLatitude(project.latitude?.toString() || '');
    setLongitude(project.longitude?.toString() || '');
    setLocationPickerVisible(true);
  };

  const openLinkModal = (type) => {
    setLinkType(type);
    setLinkUrl('');
    setLinkTitle('');
    setLinkModalVisible(true);
  };

  const viewAsStakeholder = (project) => {
    Alert.alert('Stakeholder Portal', `Opening stakeholder view for ${project.name}`);
  };

  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return 'KES 0';
    return `KES ${amount.toLocaleString()}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not set';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const openGoogleMaps = (latitude, longitude, address) => {
    if (latitude && longitude) {
      Linking.openURL(`https://www.google.com/maps?q=${latitude},${longitude}`);
    } else if (address) {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`);
    } else {
      Alert.alert('No location', 'This project has no location set');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading projects...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Projects</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
            <Text style={styles.refreshButtonText}>⟳</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.stakeholderPortalButton} onPress={() => Alert.alert('Stakeholder Portal', 'View all projects')}>
            <Text style={styles.stakeholderPortalButtonText}>👥 Portal</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addButton} onPress={openNewProject}>
            <Text style={styles.addButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.projectCount}>{projects.length} project{projects.length !== 1 ? 's' : ''}</Text>

      {/* Projects List */}
      <ScrollView 
        style={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />
        }
      >
        {projects.map(project => {
          const progress = getProgress(project);
          const contractAmount = project.contract_sum || project.contractSum || 0;
          
          return (
            <TouchableOpacity 
              key={project.id} 
              style={styles.projectCard}
              onPress={() => openProjectDetail(project)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleContainer}>
                  <Text style={styles.projectName}>{project.name}</Text>
                  <Text style={styles.projectClient}>{project.client}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: statusColors[project.status] || '#64748b' }]}>
                  <Text style={styles.statusText}>{project.status}</Text>
                </View>
              </View>

              <TouchableOpacity onPress={() => openLocationPicker(project)}>
                <Text style={styles.projectLocation} numberOfLines={1}>
                  📍 {project.location || 'Tap to set location'}
                </Text>
              </TouchableOpacity>

              {/* Project Cost - FIXED: Display contract_sum properly */}
              <View style={styles.contractAmountContainer}>
                <Text style={styles.contractLabel}>Contract Amount:</Text>
                <Text style={styles.projectAmount}>{formatCurrency(contractAmount)}</Text>
              </View>

              {/* Progress Bar */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>Progress</Text>
                  <Text style={styles.progressValue}>{progress.toFixed(1)}%</Text>
                </View>
                <View style={styles.progressBar}>
                  <View style={[styles.progressFill, { width: `${progress}%` }]} />
                </View>
              </View>

              <View style={styles.cardDates}>
                <Text style={styles.dateText}>📅 {formatDate(project.start_date || project.startDate)}</Text>
                <Text style={styles.dateText}>→ {formatDate(project.end_date || project.endDate)}</Text>
              </View>

              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.editButton} onPress={() => openEditProject(project)}>
                  <Text style={styles.editButtonText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteProject(project.id, project.name)}>
                  <Text style={styles.deleteButtonText}>Delete</Text>
                </TouchableOpacity>
              </View>
              
              {/* Tap hint */}
              <View style={styles.tapHint}>
                <Text style={styles.tapHintText}>👆 Tap anywhere on this card for more details</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {projects.length === 0 && (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No projects yet</Text>
            <Text style={styles.emptySubtext}>Tap + to add your first project</Text>
          </View>
        )}
      </ScrollView>



{/* Add/Edit Project Modal */}
<Modal visible={modalVisible} animationType="slide" transparent={true}>
  <View style={styles.modalOverlay}>
    <ScrollView style={styles.modalContent}>
      <Text style={styles.modalTitle}>{editingProject ? 'Edit Project' : 'New Project'}</Text>

      <Text style={styles.label}>Project Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g., Nairobi Heights Tower"
        placeholderTextColor="#64748b"
        value={formData.name}
        onChangeText={(text) => setFormData({ ...formData, name: text })}
      />

      <Text style={styles.label}>Client *</Text>
      <TextInput
        style={styles.input}
        placeholder="Client name"
        placeholderTextColor="#64748b"
        value={formData.client}
        onChangeText={(text) => setFormData({ ...formData, client: text })}
      />

      <Text style={styles.label}>Contract Sum (KES) *</Text>
      <TextInput
        style={styles.input}
        placeholder="0.00"
        placeholderTextColor="#64748b"
        keyboardType="numeric"
        value={formData.contractSum}
        onChangeText={(text) => setFormData({ ...formData, contractSum: text })}
      />

      <Text style={styles.label}>Location</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g., Westlands, Nairobi"
        placeholderTextColor="#64748b"
        value={formData.location}
        onChangeText={(text) => setFormData({ ...formData, location: text })}
      />

      <Text style={styles.label}>Project Manager</Text>
      <TextInput
        style={styles.input}
        placeholder="Project manager name"
        placeholderTextColor="#64748b"
        value={formData.projectManager}
        onChangeText={(text) => setFormData({ ...formData, projectManager: text })}
      />

      <Text style={styles.label}>Start Date</Text>
      <DatePicker
        value={formData.startDate}
        onChange={(date) => setFormData({ ...formData, startDate: date })}
        label=""
      />

      <Text style={styles.label}>End Date</Text>
      <DatePicker
        value={formData.endDate}
        onChange={(date) => setFormData({ ...formData, endDate: date })}
        label=""
      />

      <Text style={styles.label}>Status</Text>
      <View style={styles.statusContainer}>
        {['Active', 'Completed', 'On Hold', 'Cancelled'].map(status => (
          <TouchableOpacity
            key={status}
            style={[styles.statusOption, formData.status === status && styles.statusOptionSelected]}
            onPress={() => setFormData({ ...formData, status })}
          >
            <Text style={[styles.statusOptionText, formData.status === status && styles.statusOptionTextSelected]}>
              {status}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Project description..."
        placeholderTextColor="#64748b"
        multiline
        numberOfLines={4}
        value={formData.description}
        onChangeText={(text) => setFormData({ ...formData, description: text })}
      />

      <View style={styles.modalButtons}>
        <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setModalVisible(false)}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={handleSaveProject}>
          <Text style={styles.saveButtonText}>{editingProject ? 'Update' : 'Create'}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  </View>
</Modal>


      {/* Location Picker Modal */}
      <Modal visible={locationPickerVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Set Project Location</Text>
            
            <Text style={styles.label}>Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Street address, city, country"
              placeholderTextColor="#64748b"
              value={locationAddress}
              onChangeText={setLocationAddress}
            />
            
            <Text style={styles.label}>Latitude</Text>
            <TextInput
              style={styles.input}
              placeholder="-1.286389"
              placeholderTextColor="#64748b"
              keyboardType="numeric"
              value={latitude}
              onChangeText={setLatitude}
            />
            
            <Text style={styles.label}>Longitude</Text>
            <TextInput
              style={styles.input}
              placeholder="36.817223"
              placeholderTextColor="#64748b"
              keyboardType="numeric"
              value={longitude}
              onChangeText={setLongitude}
            />
            
            <TouchableOpacity style={styles.mapHelpButton} onPress={() => Alert.alert('Get Coordinates', 'Use Google Maps to find coordinates:\n1. Open maps.google.com\n2. Right-click on location\n3. Select "What\'s here?"\n4. Copy coordinates')}>
              <Text style={styles.mapHelpButtonText}>📍 How to get coordinates?</Text>
            </TouchableOpacity>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setLocationPickerVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={saveProjectLocation}>
                <Text style={styles.saveButtonText}>Save Location</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Link Modal */}
      <Modal visible={linkModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add {linkType} Link</Text>
            
            <Text style={styles.label}>Title (optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Structural Drawings v2"
              placeholderTextColor="#64748b"
              value={linkTitle}
              onChangeText={setLinkTitle}
            />
            
            <Text style={styles.label}>Google Drive Link</Text>
            <TextInput
              style={styles.input}
              placeholder="https://drive.google.com/..."
              placeholderTextColor="#64748b"
              value={linkUrl}
              onChangeText={setLinkUrl}
              autoCapitalize="none"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setLinkModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={handleSaveLink}>
                <Text style={styles.saveButtonText}>Save Link</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Stakeholder Modal */}
      <Modal visible={stakeholderModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Stakeholder</Text>
            
            <Text style={styles.label}>Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor="#64748b"
              value={newStakeholder.name}
              onChangeText={(text) => setNewStakeholder({ ...newStakeholder, name: text })}
            />
            
            <Text style={styles.label}>Email *</Text>
            <TextInput
              style={styles.input}
              placeholder="email@example.com"
              placeholderTextColor="#64748b"
              keyboardType="email-address"
              autoCapitalize="none"
              value={newStakeholder.email}
              onChangeText={(text) => setNewStakeholder({ ...newStakeholder, email: text })}
            />
            
            <Text style={styles.label}>Role</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Client, Consultant, Architect"
              placeholderTextColor="#64748b"
              value={newStakeholder.role}
              onChangeText={(text) => setNewStakeholder({ ...newStakeholder, role: text })}
            />
            
            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone number"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
              value={newStakeholder.phone}
              onChangeText={(text) => setNewStakeholder({ ...newStakeholder, phone: text })}
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setStakeholderModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={handleAddStakeholder}>
                <Text style={styles.saveButtonText}>Add Stakeholder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Team Member Modal */}
      <Modal visible={teamModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Team Member</Text>
            
            <Text style={styles.label}>Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor="#64748b"
              value={newTeamMember.name}
              onChangeText={(text) => setNewTeamMember({ ...newTeamMember, name: text })}
            />
            
            <Text style={styles.label}>Role *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Project Engineer, Site Manager"
              placeholderTextColor="#64748b"
              value={newTeamMember.role}
              onChangeText={(text) => setNewTeamMember({ ...newTeamMember, role: text })}
            />
            
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="email@example.com"
              placeholderTextColor="#64748b"
              keyboardType="email-address"
              autoCapitalize="none"
              value={newTeamMember.email}
              onChangeText={(text) => setNewTeamMember({ ...newTeamMember, email: text })}
            />
            
            <Text style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              placeholder="Phone number"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
              value={newTeamMember.phone}
              onChangeText={(text) => setNewTeamMember({ ...newTeamMember, phone: text })}
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setTeamModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={handleAddTeamMember}>
                <Text style={styles.saveButtonText}>Add Team Member</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Project Detail Modal */}
      <Modal visible={detailModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.detailModalContent}>
            <TouchableOpacity style={styles.detailCloseButton} onPress={() => setDetailModalVisible(false)}>
              <Text style={styles.detailCloseText}>✕</Text>
            </TouchableOpacity>
            
            {selectedProject && (
              <>
                <Text style={styles.detailTitle}>{selectedProject.name}</Text>
                <Text style={styles.detailClient}>{selectedProject.client}</Text>
                
                {/* Tab Bar */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
                  <View style={styles.tabBar}>
                    {['details', 'location', 'stakeholders', 'team', 'documents', 'meetings', 'drawings', 'photos', 'reports', 'stakeholderView'].map(tab => (
                      <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === tab && styles.activeTab]}
                        onPress={() => setActiveTab(tab)}
                      >



<Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
  {tab === 'details' ? 'Details' :
   tab === 'location' ? '📍' :
   tab === 'stakeholders' ? '👥' :
   tab === 'team' ? '👷' :
   tab === 'documents' ? '📄' :
   tab === 'meetings' ? '📅' :
   tab === 'drawings' ? '📐' :
   tab === 'photos' ? '📸' :
   tab === 'reports' ? '📊' :
   tab === 'stakeholderView' ? '👁️' : '📋'}
</Text>
<Text style={[styles.tabLabel, activeTab === tab && styles.activeTabText]}>
  {tab === 'details' ? 'Details' :
   tab === 'location' ? 'Map' :
   tab === 'stakeholders' ? 'Stake' :
   tab === 'team' ? 'Team' :
   tab === 'documents' ? 'Docs' :
   tab === 'meetings' ? 'Minutes' :
   tab === 'drawings' ? 'Draw' :
   tab === 'photos' ? 'Photos' :
   tab === 'reports' ? 'Reports' :
   tab === 'stakeholderView' ? 'Stake' : ''}
</Text>



                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                {/* Details Tab */}
                {activeTab === 'details' && (
                  <ScrollView style={styles.detailTabContent}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status:</Text>
                      <View style={[styles.detailStatusBadge, { backgroundColor: statusColors[selectedProject.status] || '#64748b' }]}>
                        <Text style={styles.detailStatusText}>{selectedProject.status}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Contract Sum:</Text>
                      <Text style={styles.detailValue}>{formatCurrency(selectedProject.contract_sum || selectedProject.contractSum || 0)}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Project Manager:</Text>
                      <Text style={styles.detailValue}>{selectedProject.project_manager || selectedProject.projectManager || 'Not assigned'}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Timeline:</Text>
                      <Text style={styles.detailValue}>{formatDate(selectedProject.start_date || selectedProject.startDate)} - {formatDate(selectedProject.end_date || selectedProject.endDate)}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Progress:</Text>
                      <Text style={styles.detailValue}>{getProgress(selectedProject).toFixed(1)}%</Text>
                    </View>

                    {selectedProject.description ? (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Description:</Text>
                        <Text style={styles.detailDescription}>{selectedProject.description}</Text>
                      </View>
                    ) : null}
                    
                    <TouchableOpacity 
                      style={styles.detailEditButton}
                      onPress={() => {
                        setDetailModalVisible(false);
                        openEditProject(selectedProject);
                      }}
                    >
                      <Text style={styles.detailEditButtonText}>✏️ Edit Project</Text>
                    </TouchableOpacity>
                  </ScrollView>
                )}

                {/* Location Tab */}
                {activeTab === 'location' && (
                  <ScrollView style={styles.detailTabContent}>
                    <Text style={styles.detailLabel}>Address</Text>
                    <Text style={styles.detailAddress}>{selectedProject.location || 'Not set'}</Text>
                    
                    {selectedProject.latitude && selectedProject.longitude && (
                      <>
                        <Text style={styles.detailLabel}>Coordinates</Text>
                        <Text style={styles.detailAddress}>
                          {selectedProject.latitude.toFixed(6)}, {selectedProject.longitude.toFixed(6)}
                        </Text>
                      </>
                    )}
                    
                    <TouchableOpacity 
                      style={styles.mapButton}
                      onPress={() => openGoogleMaps(selectedProject.latitude, selectedProject.longitude, selectedProject.location)}
                    >
                      <Text style={styles.mapButtonText}>🗺️ Open in Google Maps</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity 
                      style={styles.setLocationButton}
                      onPress={() => {
                        setDetailModalVisible(false);
                        openLocationPicker(selectedProject);
                      }}
                    >
                      <Text style={styles.setLocationButtonText}>📍 Update Location</Text>
                    </TouchableOpacity>
                  </ScrollView>
                )}

                {/* Stakeholders Tab */}
                {activeTab === 'stakeholders' && (
                  <ScrollView style={styles.detailTabContent}>
                    <TouchableOpacity 
                      style={styles.addButtonSmall}
                      onPress={() => setStakeholderModalVisible(true)}
                    >
                      <Text style={styles.addButtonSmallText}>+ Add Stakeholder</Text>
                    </TouchableOpacity>
                    
                    {stakeholders.map((s, idx) => (
                      <View key={idx} style={styles.listItem}>
                        <View>
                          <Text style={styles.listItemTitle}>{s.name}</Text>
                          <Text style={styles.listItemSubtitle}>{s.email} • {s.role || 'No role'}</Text>
                        </View>
                      </View>
                    ))}
                    {stakeholders.length === 0 && (
                      <Text style={styles.emptySmallText}>No stakeholders added yet</Text>
                    )}
                  </ScrollView>
                )}

                {/* Team Tab */}
                {activeTab === 'team' && (
                  <ScrollView style={styles.detailTabContent}>
                    <TouchableOpacity 
                      style={styles.addButtonSmall}
                      onPress={() => setTeamModalVisible(true)}
                    >
                      <Text style={styles.addButtonSmallText}>+ Add Team Member</Text>
                    </TouchableOpacity>
                    
                    {teamMembers.map((m, idx) => (
                      <View key={idx} style={styles.listItem}>
                        <View>
                          <Text style={styles.listItemTitle}>{m.name}</Text>
                          <Text style={styles.listItemSubtitle}>{m.role} • {m.email || 'No email'}</Text>
                        </View>
                      </View>
                    ))}
                    {teamMembers.length === 0 && (
                      <Text style={styles.emptySmallText}>No team members added yet</Text>
                    )}
                  </ScrollView>
                )}

                {/* Documents, Meetings, Drawings, Photos, Reports Tabs */}
                {['documents', 'meetings', 'drawings', 'photos', 'reports'].includes(activeTab) && (
                  <ScrollView style={styles.detailTabContent}>
                    <TouchableOpacity 
                      style={styles.addButtonSmall}
                      onPress={() => openLinkModal(activeTab)}
                    >
                      <Text style={styles.addButtonSmallText}>+ Add {activeTab}</Text>
                    </TouchableOpacity>
                    
                    {(projectLinks[activeTab] || []).map((link, idx) => (
                      <TouchableOpacity 
                        key={idx} 
                        style={styles.linkItem}
                        onPress={() => Linking.openURL(link.url)}
                      >
                        <Text style={styles.linkItemTitle}>📎 {link.title || link.url.substring(0, 50)}</Text>
                        <Text style={styles.linkItemUrl}>{link.url}</Text>
                      </TouchableOpacity>
                    ))}
                    {(projectLinks[activeTab] || []).length === 0 && (
                      <Text style={styles.emptySmallText}>No {activeTab} added yet</Text>
                    )}
                  </ScrollView>
                )}


{/* Stakeholder View Tab - Preview what stakeholders see */}
{activeTab === 'stakeholderView' && (
  <View style={styles.detailTabContent}>
    <Text style={styles.previewTitle}>👁️ Stakeholder Preview</Text>
    <Text style={styles.previewText}>
      This is a preview of what stakeholders will see when they log in.
    </Text>
    <Text style={styles.previewSubtext}>
      Stakeholders can view project details, documents, and team information, 
      but cannot edit anything.
    </Text>
    <TouchableOpacity 
      style={styles.previewButton}
      onPress={() => Alert.alert('Stakeholder Portal', 
        'Stakeholders receive an email invitation and log in with their email address.\n\n' +
        'They will see:\n' +
        '• Project overview and status\n' +
        '• Documents and drawings\n' +
        '• Team members\n' +
        '• Meeting minutes\n\n' +
        'No edit permissions - read-only access.'
      )}
    >
      <Text style={styles.previewButtonText}>📧 How to invite stakeholders?</Text>
    </TouchableOpacity>
  </View>
)}

              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  headerButtons: { flexDirection: 'row', gap: 8 },
  refreshButton: { backgroundColor: '#334155', padding: 8, borderRadius: 8 },
  refreshButtonText: { color: '#cbd5e1', fontSize: 16 },
  stakeholderPortalButton: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  stakeholderPortalButtonText: { color: '#cbd5e1', fontSize: 12 },
  addButton: { backgroundColor: '#f59e0b', padding: 8, borderRadius: 8, width: 36, alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  projectCount: { color: '#64748b', fontSize: 12, paddingHorizontal: 20, marginBottom: 8 },
  list: { flex: 1, paddingHorizontal: 16 },
  projectCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardTitleContainer: { flex: 1 },
  projectName: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  projectClient: { fontSize: 12, color: '#94a3b8' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  statusText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  projectLocation: { fontSize: 12, color: '#64748b', marginBottom: 8 },
  contractAmountContainer: { marginBottom: 12 },
  contractLabel: { fontSize: 11, color: '#64748b', marginBottom: 2 },
  projectAmount: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b' },
  progressSection: { marginBottom: 12 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 12, color: '#94a3b8' },
  progressValue: { fontSize: 12, color: '#f59e0b', fontWeight: '600' },
  progressBar: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#f59e0b', borderRadius: 3 },
  cardDates: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  dateText: { fontSize: 11, color: '#64748b' },
  cardActions: { flexDirection: 'row', gap: 10 },
  editButton: { flex: 1, backgroundColor: '#334155', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  editButtonText: { color: '#cbd5e1', fontSize: 13 },
  deleteButton: { flex: 1, backgroundColor: '#7f1d1d', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  deleteButtonText: { color: '#fca5a5', fontSize: 13 },
  emptyContainer: { alignItems: 'center', paddingTop: 50 },
  emptyText: { color: '#94a3b8', fontSize: 16 },
  emptySubtext: { color: '#64748b', fontSize: 14, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center' },
  modalContent: { backgroundColor: '#1e293b', margin: 20, borderRadius: 16, padding: 20, maxHeight: '85%' },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 12, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 100, textAlignVertical: 'top' },
  statusContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  statusOption: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#334155' },
  statusOptionSelected: { backgroundColor: '#f59e0b' },
  statusOptionText: { color: '#cbd5e1', fontSize: 12 },
  statusOptionTextSelected: { color: '#fff', fontWeight: '600' },
  modalButtons: { flexDirection: 'row', gap: 12, marginTop: 24, marginBottom: 12 },
  modalButton: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
  cancelButton: { backgroundColor: '#334155' },
  saveButton: { backgroundColor: '#f59e0b' },
  cancelButtonText: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },
  saveButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  mapHelpButton: { marginTop: 12, padding: 10, backgroundColor: '#334155', borderRadius: 8, alignItems: 'center' },
  mapHelpButtonText: { color: '#cbd5e1', fontSize: 12 },
  detailModalContent: { backgroundColor: '#1e293b', margin: 20, borderRadius: 16, padding: 20, maxHeight: '85%' },
  detailCloseButton: { position: 'absolute', top: 12, right: 12, backgroundColor: '#334155', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  detailCloseText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  detailTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', marginBottom: 4, paddingRight: 30 },
  detailClient: { fontSize: 14, color: '#94a3b8', marginBottom: 16 },
  tabScroll: { flexGrow: 0 },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#334155', marginBottom: 16 },
  tab: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: '#f59e0b' },
  tabText: { fontSize: 18, color: '#94a3b8' },
  tabLabel: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  activeTabText: { color: '#f59e0b' },
  detailTabContent: { maxHeight: 500 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  detailLabel: { fontSize: 14, color: '#94a3b8', fontWeight: '600', marginBottom: 4 },
  detailValue: { fontSize: 14, color: '#cbd5e1', textAlign: 'right' },
  detailStatusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  detailStatusText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  detailDescription: { fontSize: 14, color: '#cbd5e1', marginTop: 4 },
  detailAddress: { fontSize: 14, color: '#cbd5e1', marginBottom: 12 },
  detailEditButton: { backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 16 },
  detailEditButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  mapButton: { backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  mapButtonText: { color: '#cbd5e1', fontSize: 14 },
  setLocationButton: { backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  setLocationButtonText: { color: '#cbd5e1', fontSize: 14 },
  addButtonSmall: { backgroundColor: '#f59e0b', padding: 10, borderRadius: 8, alignItems: 'center', marginBottom: 12 },
  addButtonSmallText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  listItem: { backgroundColor: '#334155', padding: 12, borderRadius: 8, marginBottom: 8 },
  listItemTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  listItemSubtitle: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  linkItem: { backgroundColor: '#334155', padding: 12, borderRadius: 8, marginBottom: 8 },
  linkItemTitle: { color: '#f59e0b', fontSize: 14 },
  linkItemUrl: { color: '#94a3b8', fontSize: 11, marginTop: 4 },
  emptySmallText: { color: '#64748b', textAlign: 'center', paddingVertical: 20, fontSize: 12 },
  tapHint: { marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155', alignItems: 'center' },
  tapHintText: { color: '#64748b', fontSize: 11, fontStyle: 'italic' },
 previewTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 12 },
  previewText: { fontSize: 14, color: '#94a3b8', marginBottom: 8, lineHeight: 20 },
  previewSubtext: { fontSize: 12, color: '#64748b', marginBottom: 20, lineHeight: 18 },
  previewButton: { backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  previewButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },

});