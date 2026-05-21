import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Platform,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Helper function to format currency
const formatCurrency = (amount) => {
  if (!amount && amount !== 0) return 'KES 0';
  return `KES ${amount.toLocaleString('en-KE')}`;
};

// Helper function to format date
const formatDate = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Helper function to calculate VAT (16%)
const calculateVAT = (amount) => {
  return (amount || 0) * 0.16;
};

// Helper function to calculate retention (5% default)
const calculateRetention = (amount, percent = 5) => {
  return (amount || 0) * (percent / 100);
};

// Report Cards Data
const reportCards = [
  { id: 'pnl', title: 'Profit & Loss', description: 'Income vs expenses summary', icon: '💰' },
  { id: 'project', title: 'Project Summary', description: 'All projects with progress', icon: '📊' },
  { id: 'cashflow', title: 'Cash Flow', description: 'Monthly income and expenses', icon: '📈' },
  { id: 'expense-trade', title: 'Expenses by Category', description: 'Category-wise breakdown', icon: '🥧' },
  { id: 'vat', title: 'VAT Summary', description: 'Output, input, and net VAT', icon: '🧾' },
  { id: 'payroll-summary', title: 'Payroll Summary', description: 'Payroll totals by project', icon: '👥' },
  { id: 'orders', title: 'Orders Report', description: 'Purchase order summary', icon: '🛒' },
  { id: 'stores', title: 'Stores Ledger', description: 'Inventory levels & movements', icon: '🏪' },
  { id: 'subcontractors-ledger', title: 'Subcontractors Ledger', description: 'Contracted, paid & balances', icon: '🔨' },
  { id: 'suppliers-ledger', title: 'Suppliers Ledger', description: 'Orders, payments & balances', icon: '🚚' },
  { id: 'income-ledger', title: 'Income Ledger', description: 'Certificate-wise income tracking', icon: '📖' },
  { id: 'site-diary', title: 'Site Diary', description: 'Daily site activities & workers', icon: '📋' },
  { id: 'analytics', title: 'Analytics Dashboard', description: 'KPIs, charts, and business insights', icon: '📊' },
];

export default function Reports({ token, user }) {
  const [activeReport, setActiveReport] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const openReport = (reportId) => {
    setActiveReport(reportId);
    setModalVisible(true);
  };

  const renderReportContent = () => {
    switch (activeReport) {
      case 'pnl': return <PnLReport token={token} />;
      case 'project': return <ProjectReport token={token} />;
      case 'cashflow': return <CashFlowReport token={token} />;
      case 'expense-trade': return <ExpenseByCategoryReport token={token} />;
      case 'vat': return <VATReport token={token} />;
      case 'payroll-summary': return <PayrollSummaryReport token={token} />;
      case 'orders': return <OrdersReport token={token} />;
      case 'stores': return <StoresSummaryReport token={token} />;
      case 'subcontractors-ledger': return <SubcontractorsLedgerReport token={token} />;
      case 'suppliers-ledger': return <SuppliersLedgerReport token={token} />;
      case 'income-ledger': return <IncomeLedgerReport token={token} />;
      case 'site-diary': return <SiteDiaryReport token={token} />;
      case 'analytics': return <AnalyticsDashboard token={token} />;
      default: return null;
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.gridContainer}
        showsVerticalScrollIndicator={true}
      >
        {reportCards.map((card) => (
          <TouchableOpacity
            key={card.id}
            style={styles.reportCard}
            onPress={() => openReport(card.id)}
          >
            <Text style={styles.cardIcon}>{card.icon}</Text>
            <Text style={styles.cardTitle}>{card.title}</Text>
            <Text style={styles.cardDescription}>{card.description}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {reportCards.find(r => r.id === activeReport)?.title || 'Report'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView 
              style={styles.modalContentContainer}
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={true}
              nestedScrollEnabled={true}
            >
              {renderReportContent()}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}


// ========== PROFIT & LOSS REPORT (COMPLETELY REWRITTEN) ==========
function PnLReport({ token }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projectsList, setProjectsList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch everything in one go
  const fetchAllData = async () => {
    setLoading(true);
    try {
      // Fetch projects, income, and expenses in parallel
      const [projectsRes, incomeRes, expensesRes] = await Promise.all([
        fetch(`${API_URL}/projects`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_URL}/income`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_URL}/expenses`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      let projects = await projectsRes.json();
      let income = await incomeRes.json();
      let expenses = await expensesRes.json();

      // Filter by project if needed
      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        income = income.filter(i => parseInt(i.project_id) === projectIdNum);
        expenses = expenses.filter(e => parseInt(e.project_id) === projectIdNum);
        projects = projects.filter(p => p.id === projectIdNum);
      }

      // Filter by date range
      if (dateRange.start) {
        income = income.filter(i => i.date >= dateRange.start);
        expenses = expenses.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        income = income.filter(i => i.date <= dateRange.end);
        expenses = expenses.filter(e => e.date <= dateRange.end);
      }

      // Create a lookup map for project names
      const projectNameMap = {};
      projects.forEach(p => {
        projectNameMap[p.id] = p.name;
        projectNameMap[String(p.id)] = p.name;
        projectNameMap[parseInt(p.id)] = p.name;
      });

      console.log('Project map created:', projectNameMap);

      // Calculate totals
      const totalIncome = income.reduce((s, i) => s + (parseFloat(i.amount_received) || parseFloat(i.gross_amount) || 0), 0);
      const totalExpenses = expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
      const profit = totalIncome - totalExpenses;
      const profitMargin = totalIncome > 0 ? ((profit / totalIncome) * 100).toFixed(1) : 0;

      // Group by project using the map
      const projectBreakdown = {};

      // Process income
      income.forEach(i => {
        const projectId = i.project_id;
        // Try multiple ways to get the project name
        let projectName = projectNameMap[projectId] || 
                         projectNameMap[String(projectId)] || 
                         projectNameMap[parseInt(projectId)];
        
        // If still not found, try to find by converting to number
        if (!projectName) {
          const numId = parseInt(projectId);
          projectName = projectNameMap[numId];
        }
        
        // Last resort: use the project ID
        if (!projectName) {
          console.warn(`Could not find project name for ID: ${projectId} (type: ${typeof projectId})`);
          projectName = `Project ${projectId}`;
        }
        
        if (!projectBreakdown[projectName]) {
          projectBreakdown[projectName] = { income: 0, expenses: 0 };
        }
        projectBreakdown[projectName].income += (parseFloat(i.amount_received) || parseFloat(i.gross_amount) || 0);
      });

      // Process expenses
      expenses.forEach(e => {
        const projectId = e.project_id;
        let projectName = projectNameMap[projectId] || 
                         projectNameMap[String(projectId)] || 
                         projectNameMap[parseInt(projectId)];
        
        if (!projectName) {
          const numId = parseInt(projectId);
          projectName = projectNameMap[numId];
        }
        
        if (!projectName) {
          projectName = `Project ${projectId}`;
        }
        
        if (!projectBreakdown[projectName]) {
          projectBreakdown[projectName] = { income: 0, expenses: 0 };
        }
        projectBreakdown[projectName].expenses += (parseFloat(e.amount) || 0);
      });

      // Convert to array and calculate profit/margin
      const projectDetails = Object.entries(projectBreakdown).map(([name, values]) => ({
        project: name,
        income: values.income,
        expenses: values.expenses,
        profit: values.income - values.expenses,
        margin: values.income > 0 ? (((values.income - values.expenses) / values.income) * 100).toFixed(1) : 0
      })).sort((a, b) => b.profit - a.profit);

      console.log('Final project details:', projectDetails);

      setProjectsList(projects);
      setData({ totalIncome, totalExpenses, profit, profitMargin, projectDetails });
    } catch (err) {
      console.error('Error loading P&L data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [filterProject, dateRange.start, dateRange.end]);

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  if (!data) {
    return <Text style={styles.noDataText}>No data available</Text>;
  }

  const filteredProjects = data.projectDetails.filter(p =>
    p.project.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.filterRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search project..."
          placeholderTextColor="#64748b"
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Income</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(data.totalIncome)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ef444420' }]}>
          <Text style={styles.statLabel}>Total Expenses</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{formatCurrency(data.totalExpenses)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: data.profit >= 0 ? '#10b98120' : '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Net Profit/(Loss)</Text>
          <Text style={[styles.statValue, { color: data.profit >= 0 ? '#10b981' : '#f59e0b' }]}>
            {formatCurrency(Math.abs(data.profit))}{data.profit >= 0 ? '' : ' (Loss)'}
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#8b5cf620' }]}>
          <Text style={styles.statLabel}>Profit Margin</Text>
          <Text style={[styles.statValue, { color: '#8b5cf6' }]}>{data.profitMargin}%</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Breakdown by Project</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 150 }]}>Project Name</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Income (KES)</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Expenses (KES)</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Profit (KES)</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'right' }]}>Margin</Text>
          </View>
          {filteredProjects.length === 0 ? (
            <View style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 590, textAlign: 'center' }]}>No project data available</Text>
            </View>
          ) : (
            filteredProjects.map((item, idx) => (
              <View key={idx} style={styles.tableRow}>
                <Text style={[styles.rowCell, { width: 150, fontWeight: '500' }]} numberOfLines={2}>{item.project}</Text>
                <Text style={[styles.rowCell, { width: 120, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.income)}</Text>
                <Text style={[styles.rowCell, { width: 120, textAlign: 'right', color: '#ef4444' }]}>{formatCurrency(item.expenses)}</Text>
                <Text style={[styles.rowCell, { width: 120, textAlign: 'right', fontWeight: 'bold', color: item.profit >= 0 ? '#10b981' : '#f59e0b' }]}>{formatCurrency(Math.abs(item.profit))}{item.profit < 0 ? ' (Loss)' : ''}</Text>
                <Text style={[styles.rowCell, { width: 80, textAlign: 'right' }]}>{item.margin}%</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </ScrollView>
  );
}




// ========== PROJECT SUMMARY REPORT ==========
function ProjectReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
  }, [filterProject]);

  const loadData = async () => {
    setLoading(true);
    try {
      let projectsData = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let income = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        projectsData = projectsData.filter(p => p.id === projectIdNum);
      }

      const results = projectsData.map(p => {
        const pIncome = income.filter(i => i.project_id === p.id).reduce((s, i) => s + (i.amount_received || 0), 0);
        const pExpenses = expenses.filter(e => e.project_id === p.id).reduce((s, e) => s + (e.amount || 0), 0);
        const profit = pIncome - pExpenses;
        const progress = p.contract_sum > 0 ? ((pIncome / p.contract_sum) * 100).toFixed(1) : 0;
        const margin = pIncome > 0 ? ((profit / pIncome) * 100).toFixed(1) : 0;
        return {
          id: p.id,
          name: p.name,
          client: p.client,
          contract: p.contract_sum,
          income: pIncome,
          expenses: pExpenses,
          profit: profit,
          progress: progress,
          margin: margin,
          status: p.status,
        };
      });

      setProjects(projectsData.filter(p => p.status === 'Active'));
      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading project data:', err);
      setLoading(false);
    }
  };

  const filteredData = data.filter(item =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.client.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totals = filteredData.reduce((acc, d) => ({
    contract: acc.contract + d.contract,
    income: acc.income + d.income,
    expenses: acc.expenses + d.expenses,
    profit: acc.profit + d.profit,
  }), { contract: 0, income: 0, expenses: 0, profit: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.filterRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search project or client..."
          placeholderTextColor="#64748b"
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Contract</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{formatCurrency(totals.contract)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Total Income</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(totals.income)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ef444420' }]}>
          <Text style={styles.statLabel}>Total Expenses</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{formatCurrency(totals.expenses)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: totals.profit >= 0 ? '#10b98120' : '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Total Profit</Text>
          <Text style={[styles.statValue, { color: totals.profit >= 0 ? '#10b981' : '#f59e0b' }]}>{formatCurrency(Math.abs(totals.profit))}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 120 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Client</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Contract</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Income</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Expenses</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Profit</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Progress</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Status</Text>
          </View>
          {filteredData.map((item) => (
            <View key={item.id} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.rowCell, { width: 100 }]} numberOfLines={1}>{item.client}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right' }]}>{formatCurrency(item.contract)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.income)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#ef4444' }]}>{formatCurrency(item.expenses)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.profit >= 0 ? '#10b981' : '#f59e0b' }]}>{formatCurrency(item.profit)}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.progress}%</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>
                <View style={[styles.statusBadge, item.status === 'Active' ? styles.activeBadge : styles.completedBadge]}>
                  <Text style={styles.statusText}>{item.status}</Text>
                </View>
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== CASH FLOW REPORT ==========
function CashFlowReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject, dateRange.start, dateRange.end]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let income = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        income = income.filter(i => i.project_id === projectIdNum);
        expenses = expenses.filter(e => e.project_id === projectIdNum);
      }

      if (dateRange.start) {
        income = income.filter(i => i.date >= dateRange.start);
        expenses = expenses.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        income = income.filter(i => i.date <= dateRange.end);
        expenses = expenses.filter(e => e.date <= dateRange.end);
      }

      const monthsMap = new Map();
      [...income, ...expenses].forEach(trans => {
        if (trans.date) {
          const date = new Date(trans.date);
          const monthKey = date.toISOString().slice(0, 7);
          if (!monthsMap.has(monthKey)) {
            monthsMap.set(monthKey, { month: date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }), income: 0, expenses: 0 });
          }
        }
      });

      const sortedMonths = Array.from(monthsMap.keys()).sort();
      const results = sortedMonths.map(key => {
        const m = monthsMap.get(key);
        const monthIncome = income.filter(i => i.date.startsWith(key)).reduce((s, i) => s + (i.amount_received || 0), 0);
        const monthExpenses = expenses.filter(e => e.date.startsWith(key)).reduce((s, e) => s + (e.amount || 0), 0);
        return { month: m.month, income: monthIncome, expenses: monthExpenses, net: monthIncome - monthExpenses };
      });

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading cash flow data:', err);
      setLoading(false);
    }
  };

  const totals = data.reduce((acc, d) => ({
    income: acc.income + d.income,
    expenses: acc.expenses + d.expenses,
    net: acc.net + d.net
  }), { income: 0, expenses: 0, net: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Total Income</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(totals.income)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ef444420' }]}>
          <Text style={styles.statLabel}>Total Expenses</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{formatCurrency(totals.expenses)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: totals.net >= 0 ? '#3b82f620' : '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Net Cash Flow</Text>
          <Text style={[styles.statValue, { color: totals.net >= 0 ? '#3b82f6' : '#f59e0b' }]}>{formatCurrency(Math.abs(totals.net))}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 100 }]}>Month</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Income</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Expenses</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Net</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 100 }]}>{item.month}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.income)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#ef4444' }]}>{formatCurrency(item.expenses)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.net >= 0 ? '#10b981' : '#ef4444' }]}>{formatCurrency(item.net)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== EXPENSES BY CATEGORY REPORT ==========
function ExpenseByCategoryReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projects, setProjects] = useState([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject, dateRange.start, dateRange.end]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        expenses = expenses.filter(e => e.project_id === projectIdNum);
      }

      if (dateRange.start) {
        expenses = expenses.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        expenses = expenses.filter(e => e.date <= dateRange.end);
      }

      const cats = expenses.reduce((acc, e) => {
        const category = e.category || 'Uncategorized';
        acc[category] = (acc[category] || 0) + (e.amount || 0);
        return acc;
      }, {});

      const totalAmount = Object.values(cats).reduce((s, v) => s + v, 0);
      const results = Object.entries(cats)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, amount]) => ({
          category: cat,
          amount: amount,
          percentage: totalAmount > 0 ? ((amount / totalAmount) * 100).toFixed(1) : '0'
        }));

      setData(results);
      setTotal(totalAmount);
      setLoading(false);
    } catch (err) {
      console.error('Error loading expense data:', err);
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 150 }]}>Category</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Amount</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'right' }]}>%</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 150 }]}>{item.category}</Text>
              <Text style={[styles.rowCell, { width: 120, textAlign: 'right' }]}>{formatCurrency(item.amount)}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'right' }]}>{item.percentage}%</Text>
            </View>
          ))}
          <View style={[styles.tableRow, styles.totalRow]}>
            <Text style={[styles.rowCell, { width: 150, fontWeight: 'bold' }]}>TOTAL</Text>
            <Text style={[styles.rowCell, { width: 120, textAlign: 'right', fontWeight: 'bold' }]}>{formatCurrency(total)}</Text>
            <Text style={[styles.rowCell, { width: 80, textAlign: 'right', fontWeight: 'bold' }]}>100%</Text>
          </View>
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== VAT SUMMARY REPORT ==========
function VATReport({ token }) {
  const [output, setOutput] = useState(0);
  const [input, setInput] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject, dateRange.start, dateRange.end]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let income = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        income = income.filter(i => i.project_id === projectIdNum);
        expenses = expenses.filter(e => e.project_id === projectIdNum);
      }

      if (dateRange.start) {
        income = income.filter(i => i.date >= dateRange.start);
        expenses = expenses.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        income = income.filter(i => i.date <= dateRange.end);
        expenses = expenses.filter(e => e.date <= dateRange.end);
      }

      const outputVAT = income.reduce((s, i) => s + calculateVAT(i.gross_amount), 0);
      const inputVAT = expenses.reduce((s, e) => s + (e.vat || 0), 0);

      setOutput(outputVAT);
      setInput(inputVAT);
      setLoading(false);
    } catch (err) {
      console.error('Error loading VAT data:', err);
      setLoading(false);
    }
  };

  const netVAT = output - input;

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Output VAT (16% of gross income)</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{formatCurrency(output)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Input VAT (from expenses)</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(input)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: netVAT >= 0 ? '#f59e0b20' : '#8b5cf620' }]}>
          <Text style={styles.statLabel}>Net VAT</Text>
          <Text style={[styles.statValue, { color: netVAT >= 0 ? '#f59e0b' : '#8b5cf6' }]}>
            {formatCurrency(Math.abs(netVAT))} {netVAT >= 0 ? '(Payable)' : '(Refundable)'}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

// ========== PAYROLL SUMMARY REPORT ==========
function PayrollSummaryReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/payroll`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        console.error('Payroll API returned:', response.status);
        setData([]);
        setLoading(false);
        return;
      }
      
      const text = await response.text();
      let payrollData;
      try {
        payrollData = JSON.parse(text);
      } catch (e) {
        console.error('Failed to parse payroll JSON:', e);
        setData([]);
        setLoading(false);
        return;
      }
      
      if (!Array.isArray(payrollData)) {
        setData([]);
        setLoading(false);
        return;
      }

      let payroll = payrollData;
      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        payroll = payroll.filter(p => p.project_id === projectIdNum);
      }

      const grouped = {};
      payroll.forEach(p => {
        if (!grouped[p.project_name]) {
          grouped[p.project_name] = { paid: 0, pending: 0, count: 0 };
        }
        if (p.status === 'Paid') {
          grouped[p.project_name].paid += (p.total_gross_pay || 0);
        } else {
          grouped[p.project_name].pending += (p.total_gross_pay || 0);
        }
        grouped[p.project_name].count++;
      });

      const results = Object.entries(grouped).map(([name, values]) => ({
        project: name,
        weeks: values.count,
        totalPaid: values.paid,
        totalPending: values.pending,
      }));

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading payroll data:', err);
      setLoading(false);
    }
  };

  const totals = data.reduce((acc, d) => ({
    paid: acc.paid + d.totalPaid,
    pending: acc.pending + d.totalPending,
  }), { paid: 0, pending: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Total Paid</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(totals.paid)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Total Pending</Text>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{formatCurrency(totals.pending)}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 150 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Weeks</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Paid</Text>
            <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Pending</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 150 }]} numberOfLines={1}>{item.project}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.weeks}</Text>
              <Text style={[styles.rowCell, { width: 120, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.totalPaid)}</Text>
              <Text style={[styles.rowCell, { width: 120, textAlign: 'right', color: '#f59e0b' }]}>{formatCurrency(item.totalPending)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== ORDERS REPORT ==========
function OrdersReport({ token }) {
  const [ordered, setOrdered] = useState([]);
  const [supplied, setSupplied] = useState([]);
  const [unpaid, setUnpaid] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let orders = await fetch(`${API_URL}/purchase-orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        orders = orders.filter(o => o.project_id === projectIdNum);
      }

      setOrdered(orders.filter(o => o.status === 'Ordered'));
      setSupplied(orders.filter(o => o.status === 'Supplied'));
      setUnpaid(orders.filter(o => o.payment_status === 'Unpaid'));
      setLoading(false);
    } catch (err) {
      console.error('Error loading orders:', err);
      setLoading(false);
    }
  };

  const totals = {
    orderedValue: ordered.reduce((s, o) => s + (o.total || 0), 0),
    suppliedValue: supplied.reduce((s, o) => s + (o.total || 0), 0),
    unpaidValue: unpaid.reduce((s, o) => s + (o.total || 0), 0),
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Pending Delivery</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{ordered.length}</Text>
          <Text style={styles.statSubValue}>{formatCurrency(totals.orderedValue)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Supplied</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{supplied.length}</Text>
          <Text style={styles.statSubValue}>{formatCurrency(totals.suppliedValue)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ef444420' }]}>
          <Text style={styles.statLabel}>Unpaid</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{unpaid.length}</Text>
          <Text style={styles.statSubValue}>{formatCurrency(totals.unpaidValue)}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

// ========== STORES SUMMARY REPORT ==========
function StoresSummaryReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let transactions = await fetch(`${API_URL}/store-transactions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        transactions = transactions.filter(t => t.project_id === projectIdNum);
      }

      const map = new Map();
      transactions.forEach(t => {
        const key = `${t.project_id}-${t.item_id}`;
        if (!map.has(key)) {
          map.set(key, {
            item: `${t.item_name} (${t.project_name})`,
            supplied: 0,
            issued: 0,
            returned: 0,
          });
        }
        const b = map.get(key);
        b.supplied += t.quantity_supplied || 0;
        b.issued += t.quantity_issued || 0;
        b.returned += t.quantity_returned || 0;
      });

      const results = Array.from(map.values()).map(item => ({
        ...item,
        balance: item.supplied - item.issued + item.returned,
      }));

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading store data:', err);
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 180 }]}>Item (Project)</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Supplied</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Issued</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Returned</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Balance</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 180 }]} numberOfLines={1}>{item.item}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.supplied}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.issued}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.returned}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center', fontWeight: 'bold', color: item.balance <= 10 ? '#ef4444' : '#fff' }]}>{item.balance}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== SUBCONTRACTORS LEDGER REPORT ==========
function SubcontractorsLedgerReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let subcontractors = await fetch(`${API_URL}/subcontractors`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let quotations = await fetch(`${API_URL}/quotations`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        quotations = quotations.filter(q => q.project_id === projectIdNum);
        expenses = expenses.filter(e => e.project_id === projectIdNum);
      }

      const subExpenses = expenses.filter(e => e.category === 'Subcontractor' && e.status === 'Paid');

      const results = subcontractors.map(sub => {
        const subQuotes = quotations.filter(q => q.subcontractor_id === sub.id);
        const totalContracted = subQuotes.reduce((sum, q) => sum + (q.amount || 0), 0);
        const subPayments = subExpenses.filter(e => e.subcontractor_id === sub.id);
        const totalPaid = subPayments.reduce((sum, e) => sum + (e.amount || 0), 0);
        const balance = totalContracted - totalPaid;
        return {
          id: sub.id,
          name: sub.name,
          specialization: sub.specialization || '-',
          contracted: totalContracted,
          paid: totalPaid,
          balance: balance,
          quotes: subQuotes.length,
          payments: subPayments.length,
        };
      }).filter(d => d.contracted > 0 || d.paid > 0);

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading subcontractor ledger:', err);
      setLoading(false);
    }
  };

  const totals = data.reduce((acc, d) => ({
    contracted: acc.contracted + d.contracted,
    paid: acc.paid + d.paid,
    balance: acc.balance + d.balance,
  }), { contracted: 0, paid: 0, balance: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Contracted</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{formatCurrency(totals.contracted)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Total Paid</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{formatCurrency(totals.paid)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: totals.balance > 0 ? '#f59e0b20' : '#10b98120' }]}>
          <Text style={styles.statLabel}>Net Balance</Text>
          <Text style={[styles.statValue, { color: totals.balance > 0 ? '#f59e0b' : '#10b981' }]}>
            {formatCurrency(Math.abs(totals.balance))} {totals.balance > 0 ? '(Owed)' : '(Settled)'}
          </Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 120 }]}>Subcontractor</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Specialization</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Contracted</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Paid</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Balance</Text>
            <Text style={[styles.headerCell, { width: 70, textAlign: 'center' }]}>Quotes</Text>
            <Text style={[styles.headerCell, { width: 70, textAlign: 'center' }]}>Payments</Text>
          </View>
          {data.map((item) => (
            <View key={item.id} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.rowCell, { width: 100 }]} numberOfLines={1}>{item.specialization}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right' }]}>{formatCurrency(item.contracted)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.paid)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.balance > 0 ? '#f59e0b' : '#10b981' }]}>{formatCurrency(Math.abs(item.balance))}</Text>
              <Text style={[styles.rowCell, { width: 70, textAlign: 'center' }]}>{item.quotes}</Text>
              <Text style={[styles.rowCell, { width: 70, textAlign: 'center' }]}>{item.payments}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== SUPPLIERS LEDGER REPORT ==========
function SuppliersLedgerReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');

  useEffect(() => {
    loadData();
  }, [filterProject]);

  const loadData = async () => {
    setLoading(true);
    try {
      let suppliers = await fetch(`${API_URL}/suppliers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let purchaseOrders = await fetch(`${API_URL}/purchase-orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        purchaseOrders = purchaseOrders.filter(po => po.project_id === projectIdNum);
      }

      const results = suppliers.map(sup => {
        const orders = purchaseOrders.filter(o => o.supplier_id === sup.id);
        const totalOrdered = orders.reduce((s, o) => s + (o.total || 0), 0);
        const totalPaid = orders.filter(o => o.payment_status === 'Paid').reduce((s, o) => s + (o.total || 0), 0);
        const balance = totalOrdered - totalPaid;
        return {
          name: sup.name,
          phone: sup.phone,
          orders: orders.length,
          totalOrdered,
          totalPaid,
          balance,
        };
      }).filter(d => d.orders > 0);

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading suppliers ledger:', err);
      setLoading(false);
    }
  };

  const totals = data.reduce((acc, d) => ({
    ordered: acc.ordered + d.totalOrdered,
    paid: acc.paid + d.totalPaid,
    balance: acc.balance + d.balance,
  }), { ordered: 0, paid: 0, balance: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 120 }]}>Supplier</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Phone</Text>
            <Text style={[styles.headerCell, { width: 70, textAlign: 'center' }]}>Orders</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Ordered</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Paid</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Balance</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.rowCell, { width: 100 }]}>{item.phone}</Text>
              <Text style={[styles.rowCell, { width: 70, textAlign: 'center' }]}>{item.orders}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right' }]}>{formatCurrency(item.totalOrdered)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.totalPaid)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.balance > 0 ? '#f59e0b' : '#10b981' }]}>{formatCurrency(item.balance)}</Text>
            </View>
          ))}
          <View style={[styles.tableRow, styles.totalRow]}>
            <Text style={[styles.rowCell, { width: 220, fontWeight: 'bold' }]}>TOTALS</Text>
            <Text style={[styles.rowCell, { width: 70, textAlign: 'center', fontWeight: 'bold' }]}></Text>
            <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold' }]}>{formatCurrency(totals.ordered)}</Text>
            <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: '#10b981' }]}>{formatCurrency(totals.paid)}</Text>
            <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: totals.balance > 0 ? '#f59e0b' : '#10b981' }]}>{formatCurrency(totals.balance)}</Text>
          </View>
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== INCOME LEDGER REPORT ==========
function IncomeLedgerReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [projects, setProjects] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let income = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let allProjects = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        income = income.filter(i => i.project_id === projectIdNum);
      }

      const results = income.map(i => {
        const proj = allProjects.find(p => p.id === i.project_id);
        const vat = calculateVAT(i.gross_amount);
        const ret = calculateRetention(i.gross_amount, i.retention_percent);
        const net = (i.gross_amount + vat) - ret;
        return {
          project: proj?.name || 'Unknown Project',
          certificate: i.certificate_no,
          date: i.date,
          gross: i.gross_amount,
          vat: vat,
          retention: ret,
          netPayable: net,
          received: i.amount_received || 0,
          balance: net - (i.amount_received || 0),
        };
      });

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading income ledger:', err);
      setLoading(false);
    }
  };

  const filteredData = data.filter(item =>
    item.project.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (item.certificate && item.certificate.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const totals = filteredData.reduce((acc, d) => ({
    gross: acc.gross + d.gross,
    vat: acc.vat + d.vat,
    retention: acc.retention + d.retention,
    netPayable: acc.netPayable + d.netPayable,
    received: acc.received + d.received,
    balance: acc.balance + d.balance,
  }), { gross: 0, vat: 0, retention: 0, netPayable: 0, received: 0, balance: 0 });

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.filterRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search project or certificate..."
          placeholderTextColor="#64748b"
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Gross</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{formatCurrency(totals.gross)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#8b5cf620' }]}>
          <Text style={styles.statLabel}>Total VAT</Text>
          <Text style={[styles.statValue, { color: '#8b5cf6' }]}>{formatCurrency(totals.vat)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Total Retention</Text>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{formatCurrency(totals.retention)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Net Balance</Text>
          <Text style={[styles.statValue, { color: totals.balance > 0 ? '#f59e0b' : '#10b981' }]}>{formatCurrency(Math.abs(totals.balance))}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 120 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 80 }]}>Cert No</Text>
            <Text style={[styles.headerCell, { width: 90 }]}>Date</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Gross</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'right' }]}>VAT</Text>
            <Text style={[styles.headerCell, { width: 90, textAlign: 'right' }]}>Retention</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Net</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Received</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Balance</Text>
          </View>
          {filteredData.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={1}>{item.project}</Text>
              <Text style={[styles.rowCell, { width: 80 }]}>{item.certificate || '-'}</Text>
              <Text style={[styles.rowCell, { width: 90 }]}>{formatDate(item.date)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right' }]}>{formatCurrency(item.gross)}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'right' }]}>{formatCurrency(item.vat)}</Text>
              <Text style={[styles.rowCell, { width: 90, textAlign: 'right' }]}>{formatCurrency(item.retention)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right' }]}>{formatCurrency(item.netPayable)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.received)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.balance > 0 ? '#f59e0b' : '#10b981' }]}>{formatCurrency(Math.abs(item.balance))}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== SITE DIARY REPORT ==========
function SiteDiaryReport({ token }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject, dateRange.start, dateRange.end]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let entries = await fetch(`${API_URL}/site-diary-entries`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        entries = entries.filter(e => e.projectId === projectIdNum);
      }

      if (dateRange.start) {
        entries = entries.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        entries = entries.filter(e => e.date <= dateRange.end);
      }

      const results = entries.map(entry => ({
        date: entry.date,
        project: entry.projectName,
        weather: entry.weather?.condition || 'N/A',
        workers: entry.totalWorkers || 0,
        activities: entry.activities?.map(a => a.description).join(', ') || 'None',
        challenges: entry.challenges?.join(', ') || 'None',
      }));

      setData(results);
      setLoading(false);
    } catch (err) {
      console.error('Error loading site diary:', err);
      setLoading(false);
    }
  };

  const totalWorkers = data.reduce((sum, d) => sum + d.workers, 0);
  const avgWorkers = data.length > 0 ? (totalWorkers / data.length).toFixed(1) : 0;

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Days</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{data.length}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabel}>Total Worker Days</Text>
          <Text style={[styles.statValue, { color: '#10b981' }]}>{totalWorkers}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#8b5cf620' }]}>
          <Text style={styles.statLabel}>Avg Workers/Day</Text>
          <Text style={[styles.statValue, { color: '#8b5cf6' }]}>{avgWorkers}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Projects</Text>
          <Text style={[styles.statValue, { color: '#f59e0b' }]}>{[...new Set(data.map(d => d.project))].length}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 90 }]}>Date</Text>
            <Text style={[styles.headerCell, { width: 100 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Weather</Text>
            <Text style={[styles.headerCell, { width: 70, textAlign: 'center' }]}>Workers</Text>
            <Text style={[styles.headerCell, { width: 150 }]}>Activities</Text>
            <Text style={[styles.headerCell, { width: 120 }]}>Challenges</Text>
          </View>
          {data.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 90 }]}>{formatDate(item.date)}</Text>
              <Text style={[styles.rowCell, { width: 100 }]} numberOfLines={1}>{item.project}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.weather}</Text>
              <Text style={[styles.rowCell, { width: 70, textAlign: 'center' }]}>{item.workers}</Text>
              <Text style={[styles.rowCell, { width: 150 }]} numberOfLines={2}>{item.activities}</Text>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={2}>{item.challenges}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== ANALYTICS DASHBOARD ==========
function AnalyticsDashboard({ token }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    loadData();
    loadProjects();
  }, [filterProject, dateRange.start, dateRange.end]);

  const loadProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setProjects(data.filter(p => p.status === 'Active'));
    } catch (err) {
      console.error('Error loading projects:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      let income = await fetch(`${API_URL}/income`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let expenses = await fetch(`${API_URL}/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      let projectsData = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(res => res.json());

      if (filterProject !== 'all') {
        const projectIdNum = parseInt(filterProject);
        income = income.filter(i => i.project_id === projectIdNum);
        expenses = expenses.filter(e => e.project_id === projectIdNum);
        projectsData = projectsData.filter(p => p.id === projectIdNum);
      }

      if (dateRange.start) {
        income = income.filter(i => i.date >= dateRange.start);
        expenses = expenses.filter(e => e.date >= dateRange.start);
      }
      if (dateRange.end) {
        income = income.filter(i => i.date <= dateRange.end);
        expenses = expenses.filter(e => e.date <= dateRange.end);
      }

      const totalRevenue = income.reduce((sum, i) => sum + (i.amount_received || i.gross_amount || 0), 0);
      const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
      const profit = totalRevenue - totalExpenses;
      const profitMargin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

      const projectPerformance = projectsData.map(p => {
        const pIncome = income.filter(i => i.project_id === p.id).reduce((sum, i) => sum + (i.amount_received || 0), 0);
        const pExpenses = expenses.filter(e => e.project_id === p.id).reduce((sum, e) => sum + (e.amount || 0), 0);
        const pProfit = pIncome - pExpenses;
        const pMargin = pIncome > 0 ? (pProfit / pIncome) * 100 : 0;
        const progress = p.contract_sum > 0 ? (pIncome / p.contract_sum) * 100 : 0;
        return {
          name: p.name,
          revenue: pIncome,
          expenses: pExpenses,
          profit: pProfit,
          margin: pMargin,
          progress: Math.min(100, progress),
        };
      }).filter(p => p.revenue > 0 || p.expenses > 0).sort((a, b) => b.revenue - a.revenue);

      const topProject = projectPerformance[0] || null;

      setData({
        kpis: {
          totalRevenue,
          totalExpenses,
          profit,
          profitMargin: profitMargin.toFixed(1),
          activeProjects: projectsData.filter(p => p.status === 'Active').length,
          completionRate: projectsData.length > 0 ? (projectsData.filter(p => p.status === 'Completed').length / projectsData.length) * 100 : 0,
          avgProjectValue: projectsData.length > 0 ? projectsData.reduce((sum, p) => sum + (p.contract_sum || 0), 0) / projectsData.length : 0,
        },
        projects: projectPerformance,
        topPerformingProject: topProject,
      });
      setLoading(false);
    } catch (err) {
      console.error('Error loading analytics:', err);
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator size="large" color="#f59e0b" style={styles.loader} />;
  }

  if (!data) {
    return <Text style={styles.noDataText}>No data available</Text>;
  }

  return (
    <ScrollView 
      style={styles.reportContainer}
      showsVerticalScrollIndicator={true}
      nestedScrollEnabled={true}
    >
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f620' }]}>
          <Text style={styles.statLabel}>Total Revenue</Text>
          <Text style={[styles.statValue, { color: '#3b82f6' }]}>{formatCurrency(data.kpis.totalRevenue)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ef444420' }]}>
          <Text style={styles.statLabel}>Total Expenses</Text>
          <Text style={[styles.statValue, { color: '#ef4444' }]}>{formatCurrency(data.kpis.totalExpenses)}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: data.kpis.profit >= 0 ? '#10b98120' : '#f59e0b20' }]}>
          <Text style={styles.statLabel}>Net Profit</Text>
          <Text style={[styles.statValue, { color: data.kpis.profit >= 0 ? '#10b981' : '#f59e0b' }]}>{formatCurrency(Math.abs(data.kpis.profit))}</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#8b5cf620' }]}>
          <Text style={styles.statLabel}>Profit Margin</Text>
          <Text style={[styles.statValue, { color: '#8b5cf6' }]}>{data.kpis.profitMargin}%</Text>
        </View>
      </View>

      <View style={styles.statsGridSmall}>
        <View style={[styles.statCardSmall, { backgroundColor: '#06b6d420' }]}>
          <Text style={styles.statLabelSmall}>Active Projects</Text>
          <Text style={[styles.statValueSmall, { color: '#06b6d4' }]}>{data.kpis.activeProjects}</Text>
        </View>
        <View style={[styles.statCardSmall, { backgroundColor: '#10b98120' }]}>
          <Text style={styles.statLabelSmall}>Completion Rate</Text>
          <Text style={[styles.statValueSmall, { color: '#10b981' }]}>{data.kpis.completionRate}%</Text>
        </View>
        <View style={[styles.statCardSmall, { backgroundColor: '#f59e0b20' }]}>
          <Text style={styles.statLabelSmall}>Avg Project Value</Text>
          <Text style={[styles.statValueSmall, { color: '#f59e0b' }]}>{formatCurrency(data.kpis.avgProjectValue)}</Text>
        </View>
      </View>

      {data.topPerformingProject && (
        <View style={styles.topProjectCard}>
          <Text style={styles.topProjectIcon}>🏆</Text>
          <View>
            <Text style={styles.topProjectLabel}>Top Performing Project</Text>
            <Text style={styles.topProjectName}>{data.topPerformingProject.name}</Text>
            <Text style={styles.topProjectStats}>
              Revenue: {formatCurrency(data.topPerformingProject.revenue)} | Margin: {data.topPerformingProject.margin.toFixed(1)}%
            </Text>
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>Project Performance</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, { width: 120 }]}>Project</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Revenue</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Expenses</Text>
            <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>Profit</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'right' }]}>Margin</Text>
            <Text style={[styles.headerCell, { width: 80, textAlign: 'center' }]}>Progress</Text>
          </View>
          {data.projects.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={[styles.rowCell, { width: 120 }]} numberOfLines={1}>{item.name}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#10b981' }]}>{formatCurrency(item.revenue)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', color: '#ef4444' }]}>{formatCurrency(item.expenses)}</Text>
              <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontWeight: 'bold', color: item.profit >= 0 ? '#10b981' : '#f59e0b' }]}>{formatCurrency(item.profit)}</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'right' }]}>{item.margin.toFixed(1)}%</Text>
              <Text style={[styles.rowCell, { width: 80, textAlign: 'center' }]}>{item.progress.toFixed(0)}%</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

// ========== STYLES ==========
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  reportCard: {
    width: (Dimensions.get('window').width - 48) / 2,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    margin: 6,
    borderWidth: 0.5,
    borderColor: '#334155',
  },
  cardIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 11,
    color: '#64748b',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    width: Dimensions.get('window').width - 16,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalContentContainer: {
    maxHeight: '90%',
  },
  modalContent: {
    padding: 16,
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
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    padding: 6,
  },
  reportContainer: {
    flex: 1,
  },
  loader: {
    padding: 20,
  },
  noDataText: {
    textAlign: 'center',
    color: '#64748b',
    padding: 20,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#334155',
    borderRadius: 8,
    padding: 10,
    color: '#fff',
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statsGridSmall: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 100,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statCardSmall: {
    flex: 1,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    marginBottom: 4,
  },
  statLabelSmall: {
    fontSize: 9,
    color: '#64748b',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  statValueSmall: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  statSubValue: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b',
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  headerCell: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
    alignItems: 'center',
  },
  rowCell: {
    fontSize: 11,
    color: '#cbd5e1',
    paddingHorizontal: 4,
  },
  totalRow: {
    backgroundColor: '#334155',
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    alignSelf: 'center',
  },
  activeBadge: {
    backgroundColor: '#10b98120',
  },
  completedBadge: {
    backgroundColor: '#3b82f620',
  },
  statusText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#fff',
  },
  topProjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f59e0b20',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 0.5,
    borderColor: '#f59e0b',
  },
  topProjectIcon: {
    fontSize: 28,
  },
  topProjectLabel: {
    fontSize: 10,
    color: '#f59e0b',
  },
  topProjectName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  topProjectStats: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
});