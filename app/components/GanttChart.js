import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { stakeholderApi } from '../services/stakeholderApi';

const { width } = Dimensions.get('window');

export default function GanttChart({ projectId, isStakeholder = true }) {
  const [loading, setLoading] = useState(true);
  const [ganttData, setGanttData] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);

  useEffect(() => {
    loadGanttData();
  }, [projectId]);

  const loadGanttData = async () => {
    try {
      const data = await stakeholderApi.getGanttData(projectId);
      setGanttData(data);
    } catch (error) {
      console.error('Gantt load error:', error);
    } finally {
      setLoading(false);
    }
  };

  const getProgressColor = (progress) => {
    if (progress >= 75) return '#10b981';
    if (progress >= 50) return '#f59e0b';
    if (progress >= 25) return '#f97316';
    return '#ef4444';
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const calculateDuration = (startDate, endDate) => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading project timeline...</Text>
      </View>
    );
  }

  if (!ganttData || !ganttData.tasks || ganttData.tasks.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>📊</Text>
        <Text style={styles.emptyText}>No timeline data available</Text>
        <Text style={styles.emptySubtext}>Tasks and milestones will appear here once added</Text>
      </View>
    );
  }

  const tasks = ganttData.tasks;
  const startDate = new Date(ganttData.projectStartDate);
  const endDate = new Date(ganttData.projectEndDate);
  const totalDays = calculateDuration(ganttData.projectStartDate, ganttData.projectEndDate);

  const getTaskPosition = (taskStart, taskEnd) => {
    const taskStartDate = new Date(taskStart);
    const taskEndDate = new Date(taskEnd);
    const startOffset = Math.max(0, (taskStartDate - startDate) / (1000 * 60 * 60 * 24));
    const taskDuration = calculateDuration(taskStart, taskEnd);
    const leftPercent = (startOffset / totalDays) * 100;
    const widthPercent = (taskDuration / totalDays) * 100;
    return { leftPercent: Math.min(leftPercent, 95), widthPercent: Math.min(widthPercent, 95) };
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Project Gantt Chart</Text>
        <Text style={styles.subtitle}>
          {formatDate(ganttData.projectStartDate)} - {formatDate(ganttData.projectEndDate)}
        </Text>
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#10b981' }]} />
          <Text style={styles.legendText}>Completed (75-100%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#f59e0b' }]} />
          <Text style={styles.legendText}>In Progress (50-74%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#f97316' }]} />
          <Text style={styles.legendText}>Started (25-49%)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: '#ef4444' }]} />
          <Text style={styles.legendText}>Not Started (0-24%)</Text>
        </View>
      </View>

      {/* Timeline */}
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={styles.timelineContainer}>
          {/* Timeline Header */}
          <View style={styles.timelineHeader}>
            <View style={styles.taskNameHeader}>
              <Text style={styles.headerText}>Task Name</Text>
            </View>
            <View style={styles.timelineBarHeader}>
              <Text style={styles.headerText}>Timeline ({totalDays} days)</Text>
            </View>
          </View>

          {/* Task Rows */}
          {tasks.map((task, index) => {
            const { leftPercent, widthPercent } = getTaskPosition(task.startDate, task.endDate);
            const progress = task.progress || 0;
            const isOverdue = task.status === 'overdue';
            
            return (
              <TouchableOpacity
                key={task.id || index}
                style={[styles.taskRow, isOverdue && styles.overdueRow]}
                onPress={() => setSelectedTask(selectedTask?.id === task.id ? null : task)}
                activeOpacity={0.7}
              >
                <View style={styles.taskNameColumn}>
                  <Text style={styles.taskName} numberOfLines={2}>
                    {task.name}
                  </Text>
                  <Text style={styles.taskMeta}>
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </Text>
                  {task.assignedTo && (
                    <Text style={styles.taskAssigned}>👤 {task.assignedTo}</Text>
                  )}
                </View>
                
                <View style={styles.timelineBarColumn}>
                  <View style={styles.timelineBackground}>
                    <View
                      style={[
                        styles.taskBar,
                        {
                          left: `${leftPercent}%`,
                          width: `${widthPercent}%`,
                          backgroundColor: getProgressColor(progress),
                        },
                      ]}
                    >
                      <Text style={styles.taskBarText}>{progress}%</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Task Details Modal */}
      {selectedTask && (
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedTask(null)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedTask.name}</Text>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Status:</Text>
              <Text style={[styles.modalValue, { color: getProgressColor(selectedTask.progress) }]}>
                {selectedTask.progress}% Complete
              </Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Timeline:</Text>
              <Text style={styles.modalValue}>
                {formatDate(selectedTask.startDate)} → {formatDate(selectedTask.endDate)}
              </Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Duration:</Text>
              <Text style={styles.modalValue}>
                {calculateDuration(selectedTask.startDate, selectedTask.endDate)} days
              </Text>
            </View>
            {selectedTask.assignedTo && (
              <View style={styles.modalRow}>
                <Text style={styles.modalLabel}>Assigned to:</Text>
                <Text style={styles.modalValue}>{selectedTask.assignedTo}</Text>
              </View>
            )}
            {selectedTask.description && (
              <View style={styles.modalRow}>
                <Text style={styles.modalLabel}>Description:</Text>
                <Text style={styles.modalValue}>{selectedTask.description}</Text>
              </View>
            )}
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setSelectedTask(null)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      )}

      {/* Summary Stats */}
      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{tasks.length}</Text>
          <Text style={styles.summaryLabel}>Total Tasks</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {tasks.filter(t => t.progress >= 100).length}
          </Text>
          <Text style={styles.summaryLabel}>Completed</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {tasks.filter(t => t.status === 'overdue').length}
          </Text>
          <Text style={styles.summaryLabel}>Overdue</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {Math.round(tasks.reduce((sum, t) => sum + t.progress, 0) / tasks.length)}%
          </Text>
          <Text style={styles.summaryLabel}>Avg Progress</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 16,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    color: '#94a3b8',
    fontSize: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 10,
    color: '#94a3b8',
  },
  timelineContainer: {
    minWidth: width - 32,
  },
  timelineHeader: {
    flexDirection: 'row',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  taskNameHeader: {
    width: 180,
    paddingRight: 12,
  },
  timelineBarHeader: {
    flex: 1,
  },
  headerText: {
    color: '#f59e0b',
    fontSize: 12,
    fontWeight: '600',
  },
  taskRow: {
    flexDirection: 'row',
    marginBottom: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
  },
  overdueRow: {
    backgroundColor: '#ef444420',
    borderRadius: 8,
  },
  taskNameColumn: {
    width: 180,
    paddingRight: 12,
  },
  taskName: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 4,
  },
  taskMeta: {
    color: '#64748b',
    fontSize: 10,
  },
  taskAssigned: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2,
  },
  timelineBarColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  timelineBackground: {
    height: 32,
    backgroundColor: '#1e293b',
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#334155',
  },
  taskBar: {
    position: 'absolute',
    height: '100%',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskBarText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 20,
    width: '85%',
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  modalRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  modalLabel: {
    color: '#94a3b8',
    width: 100,
    fontSize: 13,
  },
  modalValue: {
    color: '#fff',
    flex: 1,
    fontSize: 13,
  },
  modalCloseBtn: {
    backgroundColor: '#f59e0b',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  modalCloseText: {
    color: '#fff',
    fontWeight: '600',
  },
  summary: {
    flexDirection: 'row',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    color: '#f59e0b',
    fontSize: 20,
    fontWeight: 'bold',
  },
  summaryLabel: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 4,
  },
});