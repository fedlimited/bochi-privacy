import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Payroll({ token, user }) {
  const [workers, setWorkers] = useState([]);
  const [workerCategories, setWorkerCategories] = useState([]);
  const [projects, setProjects] = useState([]);
  const [payrollRecords, setPayrollRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [attendanceData, setAttendanceData] = useState({});
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  const isFirstLoad = useRef(true);

  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  const getWeekDates = (offset) => {
    const now = new Date();
    now.setDate(now.getDate() + offset * 7);
    const day = now.getDay();
    const start = new Date(now);
    start.setDate(now.getDate() - day);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const weekNum = Math.ceil((((start.getTime() - new Date(start.getFullYear(), 0, 1).getTime()) / 86400000) + 1) / 7);
    return { start, end, weekNum, year: start.getFullYear() };
  };

  const { start: weekStart, end: weekEnd, weekNum, year } = getWeekDates(weekOffset);
  
  // Filter projects based on search query
  const filteredProjects = useMemo(() => {
    if (!searchQuery.trim()) return projects.filter(p => p.status === 'Active');
    const query = searchQuery.toLowerCase();
    return projects.filter(p => 
      p.status === 'Active' && 
      (p.name.toLowerCase().includes(query) || 
       (p.client && p.client.toLowerCase().includes(query)))
    );
  }, [projects, searchQuery]);

  const projectId = selectedProjectId;
  const activeWorkers = workers.filter(w => w.is_active === 1 && w.day_rate > 0);
  const projectWorkers = activeWorkers.filter(w => w.project_id === projectId);
  
  // Find existing payroll record
  const existingRecord = useMemo(() => {
    return payrollRecords.find(r => r.week_number === weekNum && r.year === year && r.project_id === projectId);
  }, [payrollRecords, weekNum, year, projectId]);

  // Load existing attendance data when record changes
  useEffect(() => {
    if (existingRecord) {
      let entries = existingRecord.entries;
      if (typeof entries === 'string') {
        try {
          entries = JSON.parse(entries);
        } catch (e) {
          entries = [];
        }
      }
      
      if (entries && entries.length > 0) {
        const newAttendanceData = {};
        entries.forEach(entry => {
          const key = `${entry.worker_id}_${weekNum}_${year}`;
          newAttendanceData[key] = entry.attendance;
        });
        setAttendanceData(newAttendanceData);
      }
    }
    isFirstLoad.current = false;
  }, [existingRecord, weekNum, year]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [workersRes, categoriesRes, projectsRes, payrollRes, currencyRes] = await Promise.all([
        fetch(`${API_URL}/workers`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/worker-categories`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/payroll-records`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/currency/settings`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      
      const workersData = await workersRes.json();
      const categoriesData = await categoriesRes.json();
      const projectsData = await projectsRes.json();
      const payrollData = await payrollRes.json();
      
      setWorkers(workersData);
      setWorkerCategories(categoriesData);
      setProjects(projectsData);
      setPayrollRecords(payrollData);
      
      if (!selectedProjectId && projectsData.length > 0) {
        const activeProject = projectsData.find(p => p.status === 'Active');
        if (activeProject) {
          setSelectedProjectId(activeProject.id);
        }
      }
      
      if (currencyRes.ok) {
        const currencyData = await currencyRes.json();
        setCurrencySymbol(currencyData.currency_symbol || 'KES');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      Alert.alert('Error', 'Failed to load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const toggleDay = (workerId, day) => {
    const key = `${workerId}_${weekNum}_${year}`;
    const current = attendanceData[key] || { sun: false, mon: false, tue: false, wed: false, thu: false, fri: false, sat: false };
    setAttendanceData({
      ...attendanceData,
      [key]: { ...current, [day]: !current[day] }
    });
  };

  const getWorkerAttendance = (workerId) => {
    const key = `${workerId}_${weekNum}_${year}`;
    return attendanceData[key] || { sun: false, mon: false, tue: false, wed: false, thu: false, fri: false, sat: false };
  };

  const getWorkerDaysWorked = (workerId) => {
    const att = getWorkerAttendance(workerId);
    return Object.values(att).filter(Boolean).length;
  };

  const getWorkerGrossPay = (workerId, dayRate) => {
    return getWorkerDaysWorked(workerId) * dayRate;
  };

  const getCategoryName = (categoryId) => {
    const category = workerCategories.find(c => c.id === categoryId);
    return category?.name || '-';
  };

  const getCategoryColor = (categoryId) => {
    const category = workerCategories.find(c => c.id === categoryId);
    return category?.color || '#3b82f6';
  };

  const totalDays = projectWorkers.reduce((sum, w) => sum + getWorkerDaysWorked(w.id), 0);
  const totalGross = projectWorkers.reduce((sum, w) => sum + getWorkerGrossPay(w.id, w.day_rate), 0);

  const selectProject = (project) => {
    setSelectedProjectId(project.id);
    setSearchQuery('');
  };

  const handleSave = async () => {
    if (!selectedProjectId) {
      Alert.alert('Error', 'Please select a project first');
      return;
    }

    if (projectWorkers.length === 0) {
      Alert.alert('Error', 'No workers assigned to this project');
      return;
    }

    const entries = projectWorkers.map(worker => ({
      worker_id: worker.id,
      worker_name: worker.name,
      category_id: worker.category_id,
      day_rate: worker.day_rate,
      attendance: getWorkerAttendance(worker.id),
      days_worked: getWorkerDaysWorked(worker.id),
      gross_pay: getWorkerGrossPay(worker.id, worker.day_rate)
    }));

    const projectName = projects.find(p => p.id === selectedProjectId)?.name || '';

    const payload = {
      week_number: weekNum,
      year: year,
      week_start: weekStart.toISOString().split('T')[0],
      week_end: weekEnd.toISOString().split('T')[0],
      project_id: selectedProjectId,
      project_name: projectName,
      entries: JSON.stringify(entries),
      total_gross_pay: totalGross,
      status: 'Draft'
    };

    setSaving(true);
    try {
      let response;
      if (existingRecord) {
        response = await fetch(`${API_URL}/payroll-records/${existingRecord.id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json', 
            'Authorization': `Bearer ${token}` 
          },
          body: JSON.stringify({ ...payload, status: existingRecord.status })
        });
      } else {
        response = await fetch(`${API_URL}/payroll-records`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json', 
            'Authorization': `Bearer ${token}` 
          },
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        Alert.alert('Success', 'Payroll saved successfully');
        fetchData();
      } else {
        const error = await response.json();
        Alert.alert('Error', error.error || 'Failed to save payroll');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!existingRecord) {
      Alert.alert('Error', 'No payroll record to approve');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/payroll-records/${existingRecord.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ ...existingRecord, status: 'Approved' })
      });

      if (response.ok) {
        Alert.alert('Success', 'Payroll approved successfully');
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to approve payroll');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    } finally {
      setSaving(false);
    }
  };

  const handlePay = async () => {
    if (!existingRecord) {
      Alert.alert('Error', 'No payroll record to process');
      return;
    }

    if (existingRecord.status !== 'Approved') {
      Alert.alert('Error', 'Payroll must be approved before payment');
      return;
    }

    setSaving(true);
    try {
      const projectName = projects.find(p => p.id === selectedProjectId)?.name || '';
      
      const expensePayload = {
        date: new Date().toISOString().split('T')[0],
        project_id: selectedProjectId,
        project_name: projectName,
        category: 'Payroll',
        description: `Week ${weekNum} payroll - ${projectName}`,
        amount: existingRecord.total_gross_pay || totalGross,
        vat: 0,
        payment_method: 'Bank Transfer',
        status: 'Paid',
        reference: `PR-W${weekNum}-${year}`,
        notes: `Payroll for week ${weekNum}, ${year}`
      };
      
      const expenseResponse = await fetch(`${API_URL}/expenses`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(expensePayload)
      });

      if (!expenseResponse.ok) {
        const error = await expenseResponse.json();
        Alert.alert('Error', 'Failed to create expense record');
        setSaving(false);
        return;
      }

      const updatePayload = {
        ...existingRecord,
        status: 'Paid',
        paid_at: new Date().toISOString()
      };

      const payrollResponse = await fetch(`${API_URL}/payroll-records/${existingRecord.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(updatePayload)
      });

      if (payrollResponse.ok) {
        Alert.alert('Success', 'Payroll marked as paid and expense created');
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to update payroll status');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const getProjectName = () => {
    const project = projects.find(p => p.id === selectedProjectId);
    return project?.name || '';
  };

  const getStatusBadge = () => {
    if (!existingRecord) return null;
    const status = existingRecord.status;
    const colors = {
      Draft: { bg: '#f59e0b20', color: '#f59e0b' },
      Approved: { bg: '#3b82f620', color: '#3b82f6' },
      Paid: { bg: '#10b98120', color: '#10b981' }
    };
    return (
      <View style={[styles.statusBadge, { backgroundColor: colors[status]?.bg || '#334155' }]}>
        <Text style={[styles.statusText, { color: colors[status]?.color || '#94a3b8' }]}>{status}</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Week Navigation */}
      <View style={styles.weekNav}>
        <TouchableOpacity style={styles.navArrow} onPress={() => setWeekOffset(w => w - 1)}>
          <Text style={styles.navArrowText}>◀</Text>
        </TouchableOpacity>
        <View style={styles.weekInfo}>
          <Text style={styles.weekTitle}>Week {weekNum}, {year}</Text>
          <Text style={styles.weekDates}>{formatDate(weekStart)} - {formatDate(weekEnd)}</Text>
        </View>
        <TouchableOpacity style={styles.navArrow} onPress={() => setWeekOffset(w => w + 1)}>
          <Text style={styles.navArrowText}>▶</Text>
        </TouchableOpacity>
      </View>

      {/* Single Search Bar for Projects */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search projects by name or client..."
            placeholderTextColor="#64748b"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={styles.clearIcon}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search Results */}
      {searchQuery ? (
        <ScrollView style={styles.searchResults} nestedScrollEnabled={true}>
          {filteredProjects.map(project => (
            <TouchableOpacity
              key={project.id}
              style={styles.searchResultItem}
              onPress={() => selectProject(project)}
            >
              <View style={styles.searchResultContent}>
                <Text style={styles.searchResultIcon}>🏗️</Text>
                <View style={styles.searchResultText}>
                  <Text style={styles.searchResultName}>{project.name}</Text>
                  {project.client && (
                    <Text style={styles.searchResultClient}>Client: {project.client}</Text>
                  )}
                </View>
                {selectedProjectId === project.id && (
                  <Text style={styles.selectedCheck}>✓</Text>
                )}
              </View>
            </TouchableOpacity>
          ))}
          {filteredProjects.length === 0 && (
            <View style={styles.noResults}>
              <Text style={styles.noResultsText}>No projects found</Text>
            </View>
          )}
        </ScrollView>
      ) : selectedProjectId ? (
        <>
          {/* Selected Project Header */}
          <View style={styles.selectedProjectHeader}>
            <View style={styles.selectedProjectInfo}>
              <Text style={styles.selectedProjectLabel}>Selected Project:</Text>
              <Text style={styles.selectedProjectName}>{getProjectName()}</Text>
            </View>
            {getStatusBadge()}
            <TouchableOpacity style={styles.clearProjectBtn} onPress={() => setSelectedProjectId(null)}>
              <Text style={styles.clearProjectBtnText}>Change</Text>
            </TouchableOpacity>
          </View>

          {/* Workers Summary */}
          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>👥 {projectWorkers.length} workers</Text>
            <Text style={styles.summaryText}>📊 Days: {totalDays}</Text>
            <Text style={styles.summaryText}>💰 Total: {formatCurrency(totalGross)}</Text>
          </View>

          {/* Attendance Table */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={true}
            style={styles.tableScrollView}
          >
            <View>
              {/* Header */}
              <View style={styles.headerRow}>
                <Text style={[styles.headerCell, { width: 110 }]}>Worker</Text>
                <Text style={[styles.headerCell, { width: 90 }]}>Category</Text>
                {DAY_LABELS.map((day, idx) => (
                  <Text key={`h-${idx}`} style={[styles.headerCell, { width: 42, textAlign: 'center' }]}>{day}</Text>
                ))}
                <Text style={[styles.headerCell, { width: 50, textAlign: 'center' }]}>Days</Text>
                <Text style={[styles.headerCell, { width: 85, textAlign: 'right' }]}>Rate</Text>
                <Text style={[styles.headerCell, { width: 95, textAlign: 'right' }]}>Gross Pay</Text>
              </View>

              {/* Rows */}
              <ScrollView 
                style={styles.workersScrollView}
                contentContainerStyle={styles.workersContentContainer}
                showsVerticalScrollIndicator={true}
              >
                {projectWorkers.map((worker) => {
                  const attendance = getWorkerAttendance(worker.id);
                  const daysWorked = getWorkerDaysWorked(worker.id);
                  const grossPay = getWorkerGrossPay(worker.id, worker.day_rate);
                  const categoryName = getCategoryName(worker.category_id);
                  const categoryColor = getCategoryColor(worker.category_id);
                  
                  return (
                    <View key={`w-${worker.id}`} style={styles.workerRow}>
                      <View style={[styles.workerCell, { width: 110 }]}>
                        <View style={styles.workerNameContainer}>
                          <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
                          <Text style={styles.workerName}>{worker.name}</Text>
                        </View>
                      </View>
                      <View style={[styles.workerCell, { width: 90 }]}>
                        <Text style={styles.categoryName}>{categoryName}</Text>
                      </View>
                      {DAYS.map((day) => (
                        <TouchableOpacity
                          key={`d-${worker.id}-${day}`}
                          style={[styles.dayCell, { width: 42 }]}
                          onPress={() => toggleDay(worker.id, day)}
                        >
                          <View style={[styles.checkbox, attendance[day] && styles.checkboxChecked]}>
                            {attendance[day] && <Text style={styles.checkmark}>✓</Text>}
                          </View>
                        </TouchableOpacity>
                      ))}
                      <Text style={[styles.workerCell, { width: 50, textAlign: 'center', fontWeight: 'bold', color: '#f59e0b' }]}>{daysWorked}</Text>
                      <Text style={[styles.workerCell, { width: 85, textAlign: 'right', fontFamily: 'monospace', fontWeight: '500', color: '#f59e0b' }]}>{formatCurrency(worker.day_rate)}</Text>
                      <Text style={[styles.workerCell, { width: 95, textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold', color: '#10b981' }]}>{formatCurrency(grossPay)}</Text>
                    </View>
                  );
                })}
                
                {projectWorkers.length === 0 && (
                  <View style={styles.emptyWorkers}>
                    <Text style={styles.emptyWorkersText}>No workers assigned to this project</Text>
                    <Text style={styles.emptyWorkersSubtext}>Add workers in the Workers tab</Text>
                  </View>
                )}

                {/* Footer */}
                {projectWorkers.length > 0 && (
                  <View style={styles.footerRow}>
                    <Text style={[styles.footerCell, { width: 110, fontWeight: 'bold' }]}>TOTALS</Text>
                    <Text style={[styles.footerCell, { width: 90 }]}>-</Text>
                    {DAYS.map((_, idx) => (
                      <Text key={`f-${idx}`} style={[styles.footerCell, { width: 42, textAlign: 'center' }]}>-</Text>
                    ))}
                    <Text style={[styles.footerCell, { width: 50, textAlign: 'center', fontWeight: 'bold', color: '#f59e0b' }]}>{totalDays}</Text>
                    <Text style={[styles.footerCell, { width: 85, textAlign: 'right' }]}>-</Text>
                    <Text style={[styles.footerCell, { width: 95, textAlign: 'right', fontWeight: 'bold', color: '#f59e0b', fontSize: 14 }]}>{formatCurrency(totalGross)}</Text>
                  </View>
                )}
              </ScrollView>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            {(!existingRecord || existingRecord.status === 'Draft') && projectWorkers.length > 0 && (
              <>
                <TouchableOpacity 
                  style={styles.saveButton} 
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Draft</Text>
                  )}
                </TouchableOpacity>
                {existingRecord && existingRecord.status === 'Draft' && (
                  <TouchableOpacity style={styles.approveButton} onPress={handleApprove}>
                    <Text style={styles.approveButtonText}>Approve</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
            {existingRecord?.status === 'Approved' && (
              <TouchableOpacity 
                style={styles.payButton} 
                onPress={handlePay}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.payButtonText}>Mark as Paid</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </>
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateIcon}>📂</Text>
          <Text style={styles.emptyStateTitle}>No Project Selected</Text>
          <Text style={styles.emptyStateText}>Search and select a project above to start payroll</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', borderRadius: 10, padding: 10, margin: 12, marginBottom: 8 },
  navArrow: { backgroundColor: '#334155', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  navArrowText: { color: '#f59e0b', fontSize: 16 },
  weekInfo: { alignItems: 'center' },
  weekTitle: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  weekDates: { color: '#64748b', fontSize: 10, marginTop: 2 },
  
  searchContainer: { paddingHorizontal: 12, marginBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 10 },
  clearIcon: { color: '#64748b', fontSize: 16, padding: 4 },
  
  searchResults: { flex: 1, paddingHorizontal: 12 },
  searchResultItem: { backgroundColor: '#1e293b', borderRadius: 8, marginBottom: 6, padding: 12, borderWidth: 1, borderColor: '#334155' },
  searchResultContent: { flexDirection: 'row', alignItems: 'center' },
  searchResultIcon: { fontSize: 20, marginRight: 12 },
  searchResultText: { flex: 1 },
  searchResultName: { color: '#fff', fontSize: 14, fontWeight: '500', marginBottom: 2 },
  searchResultClient: { color: '#64748b', fontSize: 11 },
  selectedCheck: { color: '#10b981', fontSize: 16, fontWeight: 'bold' },
  noResults: { padding: 40, alignItems: 'center' },
  noResultsText: { color: '#64748b', fontSize: 14 },
  
  selectedProjectHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', marginHorizontal: 12, marginBottom: 8, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#f59e0b' },
  selectedProjectInfo: { flex: 1 },
  selectedProjectLabel: { color: '#64748b', fontSize: 10 },
  selectedProjectName: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  clearProjectBtn: { backgroundColor: '#334155', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  clearProjectBtnText: { color: '#94a3b8', fontSize: 11 },
  
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginHorizontal: 8 },
  statusText: { fontSize: 10, fontWeight: '600' },
  
  summaryBar: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#1e293b', marginHorizontal: 12, marginBottom: 8, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  summaryText: { color: '#cbd5e1', fontSize: 11 },
  
  tableScrollView: { flex: 1, marginHorizontal: 12 },
  
  headerRow: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 8, marginBottom: 4 },
  headerCell: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  
  workersScrollView: { flex: 1 },
  workersContentContainer: { paddingBottom: 80 },
  
  workerRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#334155', alignItems: 'center', backgroundColor: '#0f172a' },
  workerCell: { color: '#cbd5e1', fontSize: 12 },
  workerNameContainer: { flexDirection: 'row', alignItems: 'center' },
  categoryDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  workerName: { color: '#fff', fontSize: 12, fontWeight: '500', flex: 1 },
  categoryName: { color: '#cbd5e1', fontSize: 11 },
  
  dayCell: { alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: '#475569', backgroundColor: '#1e293b', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  checkmark: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  
  footerRow: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 8, marginTop: 8 },
  footerCell: { color: '#cbd5e1', fontSize: 12 },
  
  actionButtons: { 
    flexDirection: 'row', 
    gap: 10, 
    marginHorizontal: 12, 
    marginBottom: 12,
    marginTop: 8,
    paddingVertical: 6,
  },
  saveButton: { 
    flex: 1, 
    backgroundColor: '#334155', 
    paddingVertical: 8, 
    borderRadius: 6, 
    alignItems: 'center',
    maxWidth: '40%',
  },
  saveButtonText: { color: '#cbd5e1', fontSize: 12, fontWeight: '500' },
  approveButton: { 
    flex: 1, 
    backgroundColor: '#3b82f6', 
    paddingVertical: 8, 
    borderRadius: 6, 
    alignItems: 'center',
    maxWidth: '30%',
  },
  approveButtonText: { color: '#fff', fontSize: 12, fontWeight: '500' },
  payButton: { 
    flex: 1, 
    backgroundColor: '#10b981', 
    paddingVertical: 8, 
    borderRadius: 6, 
    alignItems: 'center',
    maxWidth: '40%',
  },
  payButtonText: { color: '#fff', fontSize: 12, fontWeight: '500' },
  
  emptyWorkers: { padding: 40, alignItems: 'center' },
  emptyWorkersText: { color: '#64748b', fontSize: 14, marginBottom: 4 },
  emptyWorkersSubtext: { color: '#475569', fontSize: 12 },
  
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  emptyStateIcon: { fontSize: 48, marginBottom: 16 },
  emptyStateTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  emptyStateText: { fontSize: 14, color: '#64748b', textAlign: 'center' },
});