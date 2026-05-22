import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Modal,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function GanttChart({ projectId, isStakeholder = false }) {
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [selectedTask, setSelectedTask] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    loadGanttData();
  }, [projectId]);

  const loadGanttData = async () => {
    try {
      const token = await AsyncStorage.getItem('authToken');
      const response = await fetch(`${API_URL}/projects/${projectId}/gantt`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.tasks && data.tasks.length > 0) {
          setTasks(data.tasks);
          const parentIds = new Set(data.tasks.filter(t => t.parentId === null).map(t => t.id));
          setExpandedTasks(parentIds);
        } else {
          loadSampleData();
        }
      } else {
        loadSampleData();
      }
    } catch (error) {
      console.error('Load error:', error);
      loadSampleData();
    } finally {
      setLoading(false);
    }
  };

  const loadSampleData = () => {
    const today = new Date();
    const formatDate = (daysOffset) => {
      const date = new Date(today);
      date.setDate(date.getDate() + daysOffset);
      return date.toISOString().split('T')[0];
    };

    const sampleTasks = [
      { id: 1, name: 'PROJECT INITIATION', startDate: formatDate(0), endDate: formatDate(14), duration: 14, progress: 100, parentId: null, priority: 'high', assignedTo: 'John M.', cost: 500000, status: 'completed' },
      { id: 2, name: '  Kickoff Meeting', startDate: formatDate(0), endDate: formatDate(1), duration: 1, progress: 100, parentId: 1, priority: 'high', assignedTo: 'John M.', cost: 50000, status: 'completed' },
      { id: 3, name: '  Requirements', startDate: formatDate(1), endDate: formatDate(8), duration: 7, progress: 100, parentId: 1, priority: 'high', assignedTo: 'Sarah K.', cost: 150000, status: 'completed' },
      { id: 4, name: '  Design Phase', startDate: formatDate(5), endDate: formatDate(15), duration: 10, progress: 85, parentId: 1, priority: 'high', assignedTo: 'Mike O.', cost: 200000, status: 'in-progress' },
      { id: 5, name: 'DEVELOPMENT', startDate: formatDate(10), endDate: formatDate(45), duration: 35, progress: 60, parentId: null, priority: 'high', assignedTo: 'Dev Team', cost: 2000000, status: 'in-progress' },
      { id: 6, name: '  Frontend', startDate: formatDate(10), endDate: formatDate(30), duration: 20, progress: 70, parentId: 5, priority: 'high', assignedTo: 'Frontend Team', cost: 600000, status: 'in-progress' },
      { id: 7, name: '  Backend', startDate: formatDate(15), endDate: formatDate(35), duration: 20, progress: 55, parentId: 5, priority: 'high', assignedTo: 'Backend Team', cost: 800000, status: 'in-progress' },
      { id: 8, name: '  Integration', startDate: formatDate(30), endDate: formatDate(45), duration: 15, progress: 30, parentId: 5, priority: 'medium', assignedTo: 'Integ Team', cost: 600000, status: 'in-progress' },
      { id: 9, name: 'TESTING', startDate: formatDate(40), endDate: formatDate(55), duration: 15, progress: 25, parentId: null, priority: 'high', assignedTo: 'QA Team', cost: 500000, status: 'in-progress' },
      { id: 10, name: '  QA Testing', startDate: formatDate(40), endDate: formatDate(50), duration: 10, progress: 30, parentId: 9, priority: 'high', assignedTo: 'QA Team', cost: 300000, status: 'in-progress' },
      { id: 11, name: '  Bug Fixes', startDate: formatDate(48), endDate: formatDate(55), duration: 7, progress: 15, parentId: 9, priority: 'high', assignedTo: 'Dev Team', cost: 200000, status: 'in-progress' },
      { id: 12, name: 'DEPLOYMENT', startDate: formatDate(55), endDate: formatDate(60), duration: 5, progress: 0, parentId: null, priority: 'high', assignedTo: 'Ops Team', cost: 100000, status: 'pending' },
      { id: 13, name: '🎉 Milestone', startDate: formatDate(60), endDate: formatDate(60), duration: 0, progress: 100, parentId: null, priority: 'high', isMilestone: true },
    ];
    setTasks(sampleTasks);
    const parentIds = new Set(sampleTasks.filter(t => t.parentId === null).map(t => t.id));
    setExpandedTasks(parentIds);
  };

  const toggleExpand = (taskId) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) {
      newExpanded.delete(taskId);
    } else {
      newExpanded.add(taskId);
    }
    setExpandedTasks(newExpanded);
  };

  const getProgressColor = (progress) => {
    if (progress >= 75) return '#10b981';
    if (progress >= 50) return '#f59e0b';
    if (progress >= 25) return '#f97316';
    return '#ef4444';
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent': return '#ef4444';
      case 'high': return '#f97316';
      case 'medium': return '#f59e0b';
      default: return '#10b981';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed': return 'DONE';
      case 'in-progress': return 'PROG';
      default: return 'PEND';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return '#10b981';
      case 'in-progress': return '#f59e0b';
      default: return '#64748b';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  const formatFullDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatCurrency = (amount) => {
    if (!amount) return '0';
    return amount.toLocaleString();
  };

  const calculateStats = () => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.progress === 100).length;
    const inProgress = tasks.filter(t => t.progress > 0 && t.progress < 100).length;
    const totalCost = tasks.reduce((sum, t) => sum + (t.cost || 0), 0);
    const avgProgress = total > 0 ? Math.round(tasks.reduce((sum, t) => sum + t.progress, 0) / total) : 0;
    return { total, completed, inProgress, totalCost, avgProgress };
  };

  const stats = calculateStats();

  const renderTask = (task, level = 0) => {
    const hasChildren = tasks.some(t => t.parentId === task.id);
    const isExpanded = expandedTasks.has(task.id);
    const progressColor = getProgressColor(task.progress);
    const priorityColor = getPriorityColor(task.priority);
    const statusColor = getStatusColor(task.status);
    const statusText = getStatusText(task.status);
    
    return (
      <View key={task.id}>
        <TouchableOpacity 
          style={[styles.taskRow, selectedTask === task.id && styles.taskRowSelected]}
          onPress={() => {
            setSelectedTask(task);
            setShowDetailModal(true);
          }}
          activeOpacity={0.7}
        >
          <View style={[styles.taskNameCell, { paddingLeft: 12 + (level * 16) }]}>
            {hasChildren && (
              <TouchableOpacity onPress={() => toggleExpand(task.id)} style={styles.expandBtn}>
                <Text style={styles.expandIcon}>{isExpanded ? '▼' : '▶'}</Text>
              </TouchableOpacity>
            )}
            {task.isMilestone && <Text style={styles.milestoneIcon}>⭐</Text>}
            <Text style={[styles.taskName, task.isMilestone && styles.milestoneName]} numberOfLines={1}>
              {task.name}
            </Text>
          </View>
          
          <View style={styles.dateCell}>
            <Text style={styles.dateText}>{formatDate(task.startDate)}</Text>
          </View>
          <View style={styles.dateCell}>
            <Text style={styles.dateText}>{formatDate(task.endDate)}</Text>
          </View>
          
          <View style={styles.durationCell}>
            <Text style={styles.durationText}>{task.duration}d</Text>
          </View>
          
          <View style={styles.progressCell}>
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBar, { width: `${task.progress}%`, backgroundColor: progressColor }]} />
              <Text style={styles.progressText}>{task.progress}%</Text>
            </View>
          </View>
          
          <View style={styles.priorityCell}>
            <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '20' }]}>
              <Text style={[styles.priorityText, { color: priorityColor }]}>{task.priority?.toUpperCase()}</Text>
            </View>
          </View>
          
          <View style={styles.assigneeCell}>
            <Text style={styles.assigneeText} numberOfLines={1}>{task.assignedTo || '-'}</Text>
          </View>
          
          <View style={styles.costCell}>
            <Text style={styles.costText}>KES {formatCurrency(task.cost || 0)}</Text>
          </View>
          
          <View style={styles.statusCell}>
            <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
              <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
            </View>
          </View>
        </TouchableOpacity>
        
        {isExpanded && hasChildren && (
          <View>
            {tasks.filter(t => t.parentId === task.id).map(child => renderTask(child, level + 1))}
          </View>
        )}
      </View>
    );
  };

  const selectedTaskData = selectedTask;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading Gantt Chart...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Gantt Chart</Text>
        <Text style={styles.subtitle}>Project Timeline</Text>
      </View>
      
      <View style={styles.statsContainer}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text style={styles.statLabel}>Tasks</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#10b98120' }]}>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{stats.completed}</Text>
          <Text style={styles.statLabel}>Done</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#f59e0b20' }]}>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{stats.inProgress}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#8b5cf620' }]}>
          <Text style={[styles.statValue, { color: '#8b5cf6' }]}>{stats.avgProgress}%</Text>
          <Text style={styles.statLabel}>Avg</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: '#f59e0b10' }]}>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>KES {(stats.totalCost / 1000000).toFixed(1)}M</Text>
          <Text style={styles.statLabel}>Budget</Text>
        </View>
      </View>
      
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#10b981' }]} />
          <Text style={styles.legendText}>Complete</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#f59e0b' }]} />
          <Text style={styles.legendText}>Progress</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#f97316' }]} />
          <Text style={styles.legendText}>Started</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#ef4444' }]} />
          <Text style={styles.legendText}>Not Started</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.milestoneLegend} />
          <Text style={styles.legendText}>Milestone</Text>
        </View>
      </View>
      
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={styles.tableContainer}>
          <View style={styles.headerRow}>
            <Text style={[styles.headerCell, styles.taskHeader]}>Task</Text>
            <Text style={[styles.headerCell, styles.dateHeader]}>Start</Text>
            <Text style={[styles.headerCell, styles.dateHeader]}>End</Text>
            <Text style={[styles.headerCell, styles.durationHeader]}>Dur</Text>
            <Text style={[styles.headerCell, styles.progressHeader]}>%</Text>
            <Text style={[styles.headerCell, styles.priorityHeader]}>Pri</Text>
            <Text style={[styles.headerCell, styles.assigneeHeader]}>Assignee</Text>
            <Text style={[styles.headerCell, styles.costHeader]}>Cost</Text>
            <Text style={[styles.headerCell, styles.statusHeader]}>Status</Text>
          </View>
          
          <ScrollView style={styles.tasksScroll}>
            {tasks.filter(t => t.parentId === null).map(task => renderTask(task, 0))}
            {tasks.length === 0 && (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No tasks available</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </ScrollView>
      
      <View style={styles.footer}>
        <Text style={styles.footerText}>Total Tasks: {stats.total}</Text>
        <Text style={styles.footerText}>Completed: {stats.completed}</Text>
        <Text style={styles.footerText}>In Progress: {stats.inProgress}</Text>
      </View>
      
      <Modal visible={showDetailModal} transparent={true} animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Task Details</Text>
              <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                <Text style={styles.modalClose}>X</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {selectedTaskData && (
                <View>
                  <Text style={styles.detailName}>{selectedTaskData.name}</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Start Date:</Text>
                    <Text style={styles.detailValue}>{formatFullDate(selectedTaskData.startDate)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>End Date:</Text>
                    <Text style={styles.detailValue}>{formatFullDate(selectedTaskData.endDate)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Duration:</Text>
                    <Text style={styles.detailValue}>{selectedTaskData.duration} days</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Progress:</Text>
                    <Text style={styles.detailValue}>{selectedTaskData.progress}%</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Priority:</Text>
                    <Text style={[styles.detailValue, { color: getPriorityColor(selectedTaskData.priority) }]}>
                      {selectedTaskData.priority?.toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Assigned To:</Text>
                    <Text style={styles.detailValue}>{selectedTaskData.assignedTo || 'Not assigned'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Cost:</Text>
                    <Text style={styles.detailValue}>KES {formatCurrency(selectedTaskData.cost || 0)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status:</Text>
                    <Text style={[styles.detailValue, { color: getStatusColor(selectedTaskData.status) }]}>
                      {selectedTaskData.status?.toUpperCase() || 'PENDING'}
                    </Text>
                  </View>
                  {selectedTaskData.isMilestone && (
                    <View style={styles.detailMilestone}>
                      <Text style={styles.detailMilestoneText}>Key Project Milestone</Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 12,
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
  },
  header: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f59e0b',
  },
  subtitle: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 8,
    padding: 6,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 8,
    color: '#94a3b8',
    marginTop: 2,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    gap: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#334155',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendColor: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 8,
    color: '#94a3b8',
  },
  milestoneLegend: {
    width: 8,
    height: 8,
    backgroundColor: '#8b5cf6',
    transform: [{ rotate: '45deg' }],
  },
  tableContainer: {
    minWidth: screenWidth - 30,
  },
  headerRow: {
    flexDirection: 'row',
    backgroundColor: '#334155',
    paddingVertical: 8,
  },
  headerCell: {
    paddingHorizontal: 6,
    fontSize: 9,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  taskHeader: { width: 140, textAlign: 'left' },
  dateHeader: { width: 45, textAlign: 'center' },
  durationHeader: { width: 40, textAlign: 'center' },
  progressHeader: { width: 50, textAlign: 'center' },
  priorityHeader: { width: 45, textAlign: 'center' },
  assigneeHeader: { width: 70, textAlign: 'center' },
  costHeader: { width: 70, textAlign: 'center' },
  statusHeader: { width: 50, textAlign: 'center' },
  tasksScroll: {
    maxHeight: screenHeight - 420,
  },
  taskRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
    backgroundColor: '#0f172a',
    minHeight: 38,
  },
  taskRowSelected: {
    backgroundColor: '#1e293b',
  },
  taskNameCell: {
    width: 140,
    paddingVertical: 6,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  expandBtn: {
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expandIcon: {
    fontSize: 7,
    color: '#94a3b8',
  },
  milestoneIcon: {
    fontSize: 8,
  },
  taskName: {
    fontSize: 9,
    color: '#cbd5e1',
    flex: 1,
  },
  milestoneName: {
    color: '#8b5cf6',
    fontWeight: '500',
  },
  dateCell: {
    width: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 8,
    color: '#94a3b8',
  },
  durationCell: {
    width: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationText: {
    fontSize: 8,
    color: '#94a3b8',
    fontWeight: '500',
  },
  progressCell: {
    width: 50,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  progressBarContainer: {
    height: 16,
    backgroundColor: '#334155',
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    borderRadius: 8,
  },
  progressText: {
    position: 'absolute',
    top: 2,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 7,
    fontWeight: 'bold',
    color: '#fff',
  },
  priorityCell: {
    width: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  priorityBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priorityText: {
    fontSize: 7,
    fontWeight: '600',
  },
  assigneeCell: {
    width: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
  assigneeText: {
    fontSize: 8,
    color: '#94a3b8',
  },
  costCell: {
    width: 70,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  costText: {
    fontSize: 8,
    color: '#10b981',
    fontWeight: '500',
  },
  statusCell: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 7,
    fontWeight: '600',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  footerText: {
    fontSize: 8,
    color: '#64748b',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  modalClose: {
    fontSize: 18,
    color: '#f59e0b',
    fontWeight: 'bold',
  },
  modalBody: {
    padding: 16,
  },
  detailName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
  },
  detailLabel: {
    fontSize: 12,
    color: '#94a3b8',
  },
  detailValue: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '500',
  },
  detailMilestone: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#8b5cf620',
    borderRadius: 8,
    alignItems: 'center',
  },
  detailMilestoneText: {
    fontSize: 12,
    color: '#8b5cf6',
  },
});