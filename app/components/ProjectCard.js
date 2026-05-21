import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function ProjectCard({ project, onPress }) {
  // Handle both snake_case and camelCase
  const projectName = project.name || project.ProjectName;
  const projectClient = project.client || project.Client;
  const projectProgress = project.progress || project.Progress || 0;
  const projectId = project.id || project.Id;
  
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Not set';
    return new Date(dateStr).toLocaleDateString('en-GB');
  };

  console.log('ProjectCard rendering:', { id: projectId, name: projectName, client: projectClient });

  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(project)}>
      <Text style={styles.name}>{projectName}</Text>
      <Text style={styles.client}>{projectClient}</Text>
      
      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressValue}>{projectProgress}%</Text>
        </View>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${projectProgress}%` }]} />
        </View>
      </View>
      
      <Text style={styles.viewDetails}>Tap to view details →</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { 
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 12 
  },
  name: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#fff', 
    marginBottom: 4 
  },
  client: { 
    fontSize: 12, 
    color: '#94a3b8', 
    marginBottom: 12 
  },
  progressSection: { 
    marginBottom: 8 
  },
  progressHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    marginBottom: 6 
  },
  progressLabel: { 
    fontSize: 11, 
    color: '#94a3b8' 
  },
  progressValue: { 
    fontSize: 11, 
    color: '#f59e0b', 
    fontWeight: 'bold' 
  },
  progressBar: { 
    height: 6, 
    backgroundColor: '#334155', 
    borderRadius: 3, 
    overflow: 'hidden' 
  },
  progressFill: { 
    height: '100%', 
    backgroundColor: '#f59e0b', 
    borderRadius: 3 
  },
  viewDetails: { 
    fontSize: 12, 
    color: '#f59e0b', 
    textAlign: 'center', 
    marginTop: 8 
  },
});