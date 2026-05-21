import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// This is for TENANTS to manage stakeholders on their projects
// Not to be confused with StakeholderProject (which is for stakeholder users)

const TenantStakeholderManager = ({ projectId, token }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Project Stakeholders</Text>
      <Text style={styles.placeholder}>Manage stakeholders invited to this project</Text>
      {/* Add your stakeholder invitation UI here */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 12 },
  placeholder: { color: '#64748b' },
});

export default TenantStakeholderManager;