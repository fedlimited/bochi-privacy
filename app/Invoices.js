import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  FlatList,
  Share,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';


const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Status configuration matching web app
const INVOICE_STATUS = {
  Draft: { color: '#64748b', bg: '#64748b20', label: 'Draft' },
  Sent: { color: '#3b82f6', bg: '#3b82f620', label: 'Sent' },
  Paid: { color: '#10b981', bg: '#10b98120', label: 'Paid' },
  Overdue: { color: '#ef4444', bg: '#ef444420', label: 'Overdue' },
};

// Empty invoice template matching web app structure
const emptyInvoice = {
  id: null,
  invoiceNumber: '',
  projectId: null,
  projectName: '',
  clientName: '',
  date: new Date().toISOString().split('T')[0],
  dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  items: [],
  subtotal: 0,
  vat: 0,
  total: 0,
  status: 'Draft',
  notes: '',
};

// Empty line item matching web app
const emptyItem = {
  description: '',
  quantity: 1,
  unit: 'no.',
  unitPrice: 0,
  amount: 0,
};

export default function Invoices({ token, user }) {
  const [invoices, setInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [companySettings, setCompanySettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState(null);
  const [showStatusFilterDropdown, setShowStatusFilterDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  
  // Search modal states
  const [projectSearchModalVisible, setProjectSearchModalVisible] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  
  const [form, setForm] = useState({
    projectId: null,
    projectName: '',
    clientName: '',
    date: new Date().toISOString().split('T')[0],
    dueDate: '',
    notes: '',
    status: 'Draft',
  });
  const [items, setItems] = useState([]);

  // Format currency - matches web app
  const formatCurrency = useCallback((amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0.00`;
    const formatted = amount.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${currencySymbol} ${formatted}`;
  }, [currencySymbol]);

  // Format date - matches web app
  const formatDate = useCallback((dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }, []);

  // Get project name by ID
  const getProjectName = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.name : '';
  };

  // Get client name from project
  const getClientFromProject = (projectId) => {
    const project = projects.find(p => p.id === projectId);
    return project ? project.client || project.client_name || '' : '';
  };

  // Filter projects based on search query
  const filteredProjects = useMemo(() => {
    if (!projectSearchQuery.trim()) return projects;
    const query = projectSearchQuery.toLowerCase();
    return projects.filter(project => 
      project.name.toLowerCase().includes(query) ||
      (project.project_no && project.project_no.toLowerCase().includes(query)) ||
      (project.client && project.client.toLowerCase().includes(query))
    );
  }, [projects, projectSearchQuery]);

  // Calculate totals from items - matches web app (16% VAT)
  const calculateTotals = useCallback((itemsList) => {
    const subtotal = itemsList.reduce((sum, item) => sum + (item.amount || 0), 0);
    const vat = subtotal * 0.16;
    const total = subtotal + vat;
    return { subtotal, vat, total };
  }, []);

  // Statistics - matches web app
  const statistics = useMemo(() => {
    const totalInvoiced = invoices.reduce((sum, inv) => sum + (inv.total || 0), 0);
    const totalPaid = invoices.filter(i => i.status === 'Paid').reduce((sum, inv) => sum + (inv.total || 0), 0);
    const totalOutstanding = invoices.filter(i => i.status !== 'Paid').reduce((sum, inv) => sum + (inv.total || 0), 0);
    
    return {
      totalInvoiced: formatCurrency(totalInvoiced),
      totalPaid: formatCurrency(totalPaid),
      totalOutstanding: formatCurrency(totalOutstanding),
      count: invoices.length,
    };
  }, [invoices, formatCurrency]);




  // Fetch invoices from backend
  const fetchInvoices = async () => {
    try {
      const response = await fetch(`${API_URL}/invoices`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch invoices');
      const data = await response.json();
      
      // Debug log to see what data we're getting
      console.log('Fetched invoices count:', data.length);
      if (data.length > 0) {
        console.log('First invoice fields:', Object.keys(data[0]));
        console.log('First invoice sample:', data[0]);
      }
      
      setInvoices(data);
      setFilteredInvoices(data);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      Alert.alert('Error', 'Failed to load invoices');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };



  // Fetch projects
  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setProjects(data);
      }
    } catch (error) {}
  };




  // Fetch company settings - from the companies table
  const fetchCompanySettings = async () => {
    try {
      // First try to get company profile from the companies endpoint
      let response = await fetch(`${API_URL}/companies/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        // Try alternative endpoint
        response = await fetch(`${API_URL}/company`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }
      
      if (!response.ok) {
        // Try getting from user's company
        response = await fetch(`${API_URL}/auth/company`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }
      
      if (response.ok) {
        const data = await response.json();
        console.log('Company settings fetched successfully:', data);
        
        // Map the response to our settings structure
        setCompanySettings({
          name: data.name || data.company_name || '',
          address: data.address || '',
          phone: data.phone || '',
          email: data.email || '',
          kraPin: data.kra_pin || data.kraPin || '',
          logoUrl: data.logo_url || data.logoUrl || '',
          currency_symbol: data.currency_symbol || data.currency || 'KES',
          bank_name: data.bank_name || '',
          bank_account_number: data.bank_account_number || data.bank_account || '',
          bank_branch: data.bank_branch || '',
          bank_swift_code: data.bank_swift_code || data.swift_code || '',
          mpesa_paybill: data.mpesa_paybill || data.paybill || '',
          mpesa_account_number: data.mpesa_account_number || '',
          website: data.website || '',
        });
        setCurrencySymbol(data.currency_symbol || data.currency || 'KES');
      } else {
        console.error('Failed to fetch company settings, status:', response.status);
        // Don't set default - show error instead
        Alert.alert('Warning', 'Could not load company details. Please check your company profile.');
      }
    } catch (error) {
      console.error('Error fetching company settings:', error);
      Alert.alert('Error', 'Failed to load company details');
    }
  };



// Alternative: Get company info from user object - ADD THIS HERE
  const getCompanyFromUser = () => {
    if (user && user.company) {
      console.log('Company from user object:', user.company);
      setCompanySettings({
        name: user.company.name || user.company.company_name || '',
        address: user.company.address || '',
        phone: user.company.phone || '',
        email: user.company.email || '',
        kraPin: user.company.kra_pin || user.company.kraPin || '',
        currency_symbol: user.company.currency_symbol || 'KES',
      });
      setCurrencySymbol(user.company.currency_symbol || 'KES');
    } else if (user && user.company_name) {
      // If company data is directly on user object
      console.log('Company from user object (direct):', user);
      setCompanySettings({
        name: user.company_name || '',
        address: user.company_address || '',
        phone: user.company_phone || '',
        email: user.company_email || '',
        kraPin: user.kra_pin || '',
        currency_symbol: user.currency_symbol || 'KES',
      });
      setCurrencySymbol(user.currency_symbol || 'KES');
    }
  };




 useEffect(() => {
    fetchInvoices();
    fetchProjects();
    fetchCompanySettings();
    getCompanyFromUser(); // ADD THIS LINE
  }, []);


  // Filter and sort invoices
  useEffect(() => {
    let filtered = [...invoices];
    
    if (selectedStatusFilter) {
      filtered = filtered.filter(i => i.status === selectedStatusFilter);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(i => 
        i.invoiceNumber?.toLowerCase().includes(query) ||
        i.clientName?.toLowerCase().includes(query) ||
        i.projectName?.toLowerCase().includes(query)
      );
    }
    
    filtered.sort((a, b) => {
      switch(sortBy) {
        case 'date_asc': return new Date(a.date) - new Date(b.date);
        case 'date_desc': return new Date(b.date) - new Date(a.date);
        case 'amount_asc': return (a.total || 0) - (b.total || 0);
        case 'amount_desc': return (b.total || 0) - (a.total || 0);
        default: return 0;
      }
    });
    
    setFilteredInvoices(filtered);
  }, [invoices, selectedStatusFilter, searchQuery, sortBy]);

  const onRefresh = () => {
    setRefreshing(true);
    Promise.all([fetchInvoices(), fetchProjects(), fetchCompanySettings()]);
  };

  // Generate invoice number - matches web app pattern
  const generateInvoiceNumber = () => {
    const year = new Date().getFullYear();
    const count = invoices.length + 1;
    return `INV-${year}-${String(count).padStart(4, '0')}`;
  };

  // Add item - matches web app
  const addItem = () => {
    setItems([...items, { ...emptyItem, id: Date.now().toString() }]);
  };

  // Update item - matches web app
  const updateItem = (idx, field, value) => {
    setItems(prev => prev.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      if (field === 'quantity' || field === 'unitPrice') {
        const qty = field === 'quantity' ? Number(value) : updated.quantity;
        const price = field === 'unitPrice' ? Number(value) : updated.unitPrice;
        updated.amount = qty * price;
      }
      return updated;
    }));
  };

  // Remove item
  const removeItem = (idx) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  // Select project from search
  const selectProject = (project) => {
    setForm({ 
      ...form, 
      projectId: project.id, 
      projectName: project.name,
      clientName: project.client || project.client_name || ''
    });
    setProjectSearchModalVisible(false);
    setProjectSearchQuery('');
  };




  // Save invoice - matches web app structure
  const handleSave = async () => {
    if (!form.projectId || !form.clientName || items.length === 0) {
      Alert.alert('Error', 'Please fill in all required fields and add at least one line item');
      return;
    }

    const { subtotal, vat, total } = calculateTotals(items);
    const invoiceNumber = editingItem?.invoiceNumber || generateInvoiceNumber();

    // Convert camelCase to snake_case for backend compatibility
    const payload = {
      invoice_number: invoiceNumber,
      project_id: form.projectId,
      project_name: form.projectName,
      client_name: form.clientName,
      date: form.date,
      due_date: form.dueDate,
      items: items.map(item => ({
        description: item.description,
        quantity: item.quantity,
        unit: item.unit || 'no.',
        unit_price: item.unitPrice,
        amount: item.amount,
      })),
      subtotal: subtotal,
      vat: vat,
      total: total,
      status: form.status,
      notes: form.notes,
    };

    setLoading(true);
    
    try {
      let response;
      if (editingItem) {
        // UPDATE - include id in URL
        response = await fetch(`${API_URL}/invoices/${editingItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        // CREATE - no id
        response = await fetch(`${API_URL}/invoices`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingItem ? 'Invoice updated' : 'Invoice created');
        setModalVisible(false);
        resetForm();
        fetchInvoices();
      } else {
        const error = await response.json();
        console.error('Save error response:', error);
        Alert.alert('Error', error.error || 'Failed to save');
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };




  // Delete invoice
  const handleDelete = (itemId, invoiceNumber) => {
    Alert.alert('Delete', `Delete invoice "${invoiceNumber}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const response = await fetch(`${API_URL}/invoices/${itemId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            Alert.alert('Success', 'Invoice deleted');
            fetchInvoices();
          } else {
            Alert.alert('Error', 'Failed to delete');
          }
        } catch (error) {
          Alert.alert('Error', 'Network error');
        }
      }}
    ]);
  };

  // Update invoice status
  const updateStatus = async (invoiceId, newStatus) => {
    try {
      const response = await fetch(`${API_URL}/invoices/${invoiceId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      if (response.ok) {
        Alert.alert('Success', `Invoice status updated to ${newStatus}`);
        fetchInvoices();
      } else {
        Alert.alert('Error', 'Failed to update status');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  // Reset form - matches web app
  const resetForm = () => {
    setEditingItem(null);
    setForm({
      projectId: null,
      projectName: '',
      clientName: '',
      date: new Date().toISOString().split('T')[0],
      dueDate: '',
      notes: '',
      status: 'Draft',
    });
    setItems([]);
    setProjectSearchQuery('');
  };

  // Open new invoice modal
  const openNew = () => {
    resetForm();
    setModalVisible(true);
  };


  // Open edit invoice modal
  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      projectId: item.project_id,  // snake_case to camelCase
      projectName: item.project_name || '',
      clientName: item.client_name,  // snake_case to camelCase
      date: item.date,
      dueDate: item.due_date || '',  // snake_case to camelCase
      notes: item.notes || '',
      status: item.status,
    });
    setItems(Array.isArray(item.items) ? item.items.map(i => ({ 
      ...i, 
      id: Date.now() + Math.random(),
      unitPrice: i.unit_price,  // snake_case to camelCase
    })) : []);
    setModalVisible(true);
  };


// Open view invoice modal - ADD THIS RIGHT HERE
  const openView = (item) => {
    setViewingInvoice(item);
    setViewModalVisible(true);
  };



  // Print invoice - creates HTML file and shares it
  const printInvoice = async (inv) => {
    // Debug log to see what we have
    console.log('Company settings when printing:', companySettings);
    console.log('User object:', user);
    
    // Use company settings with fallbacks - DECLARE ONCE
    const compName = companySettings?.name || user?.company_name || user?.company?.name || 'BOCHI Construction Suite';
    const compAddress = companySettings?.address || user?.company_address || user?.company?.address || '';
    const compPhone = companySettings?.phone || user?.company_phone || user?.company?.phone || '';
    const compEmail = companySettings?.email || user?.company_email || user?.company?.email || '';
    const kraPinValue = companySettings?.kraPin || user?.kra_pin || user?.company?.kra_pin || '';
    const compLogo = companySettings?.logoUrl || '';
    
    // Banking details
    const bankName = companySettings?.bank_name || '';
    const bankAccount = companySettings?.bank_account_number || '';
    const bankBranch = companySettings?.bank_branch || '';
    const bankSwift = companySettings?.bank_swift_code || '';
    const mpesaPaybill = companySettings?.mpesa_paybill || '';
    const mpesaAccountNo = companySettings?.mpesa_account_number || inv.invoice_number || inv.invoiceNumber;
    
    console.log('Using company name:', compName);
    
    const html = `<!DOCTYPE html>
    <html>
    <head>
      <title>Invoice ${inv.invoice_number || inv.invoiceNumber}</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          padding: 40px 20px;
          margin: 0;
          color: #1a202c;
          background: white;
          font-size: 12pt;
        }
        .print-container { max-width: 1100px; margin: 0 auto; }
        .header { 
          display: flex; 
          justify-content: space-between; 
          margin-bottom: 30px; 
          padding-bottom: 20px; 
          border-bottom: 2px solid #1a365d; 
          flex-wrap: wrap; 
        }
        .company-section { max-width: 60%; }
        .company-name { font-size: 20px; font-weight: bold; color: #1a365d; margin-bottom: 8px; }
        .company-details { font-size: 10px; color: #4a5568; line-height: 1.4; }
        .company-details div { margin-top: 2px; }
        .invoice-title-section { text-align: right; }
        .invoice-title { font-size: 28px; font-weight: bold; color: #1a365d; }
        .invoice-number { font-size: 12px; color: #4a5568; margin-top: 5px; font-family: monospace; }
        .info-section { margin: 20px 0; display: flex; justify-content: space-between; flex-wrap: wrap; background: #f7fafc; padding: 15px; border-radius: 8px; }
        .info-block { margin: 5px 0; }
        .info-block p { margin: 3px 0; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th { background: #1a365d; color: white; padding: 10px; text-align: left; font-size: 11px; }
        td { padding: 8px; border-bottom: 1px solid #e2e8f0; font-size: 11px; }
        .text-right { text-align: right; }
        .totals { text-align: right; margin-top: 20px; width: 300px; margin-left: auto; }
        .total-line { margin: 5px 0; font-size: 11px; display: flex; justify-content: space-between; gap: 20px; }
        .grand-total { font-size: 14px; font-weight: bold; margin-top: 10px; padding-top: 10px; border-top: 2px solid #1a365d; }
        .payment-instructions { 
          margin-top: 30px; 
          padding: 15px; 
          background: #f7fafc; 
          border-radius: 8px; 
          font-size: 10px;
          border: 1px solid #e2e8f0;
        }
        .payment-title { font-size: 11px; font-weight: bold; color: #1a365d; margin-bottom: 8px; }
        .footer { margin-top: 30px; text-align: center; font-size: 9px; color: #a0aec0; border-top: 1px solid #e2e8f0; padding-top: 15px; }
        @media print { 
          body { padding: 20px; }
        }
        @media (max-width: 600px) {
          .header { flex-direction: column; }
          .company-section { max-width: 100%; margin-bottom: 15px; }
          .invoice-title-section { text-align: left; }
          table { font-size: 9px; }
          th, td { padding: 5px; }
        }
      </style>
    </head>
    <body>
      <div class="print-container">
        <div class="header">
          <div class="company-section">
            ${compLogo ? `<img src="${compLogo}" style="max-height: 50px; margin-bottom: 8px;" />` : ''}
            <div class="company-name">${compName}</div>
            <div class="company-details">
              ${compAddress ? `<div>📍 ${compAddress}</div>` : ''}
              ${compPhone ? `<div>📞 ${compPhone}</div>` : ''}
              ${compEmail ? `<div>✉️ ${compEmail}</div>` : ''}
              ${kraPinValue ? `<div>📄 KRA PIN: ${kraPinValue}</div>` : ''}
            </div>
          </div>
          <div class="invoice-title-section">
            <div class="invoice-title">INVOICE</div>
            <div class="invoice-number">${inv.invoice_number || inv.invoiceNumber}</div>
          </div>
        </div>
        
        <div class="info-section">
          <div class="info-block">
            <strong>📋 BILL TO:</strong>
            <p><strong>${inv.client_name || inv.clientName || 'N/A'}</strong></p>
            ${inv.project_name || inv.projectName ? `<p>🏗️ Project: ${inv.project_name || inv.projectName}</p>` : ''}
          </div>
          <div class="info-block">
            <strong>📅 INVOICE DETAILS:</strong>
            <p>📆 Date: ${formatDate(inv.date)}</p>
            <p>⏰ Due Date: ${formatDate(inv.due_date || inv.dueDate)}</p>
            <p>💰 Status: <strong>${inv.status || 'Draft'}</strong></p>
          </div>
        </div>
        
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th class="text-right">Qty</th>
              <th class="text-right">Unit</th>
              <th class="text-right">Unit Price</th>
              <th class="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${(inv.items || []).map(item => `
              <tr>
                <td>${item.description || ''}</td>
                <td class="text-right">${item.quantity || 0}</td>
                <td class="text-right">${item.unit || 'no.'}</td>
                <td class="text-right">${formatCurrency(item.unit_price || item.unitPrice || 0)}</td>
                <td class="text-right">${formatCurrency(item.amount || 0)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="totals">
          <div class="total-line"><span><strong>Subtotal:</strong></span><span>${formatCurrency(inv.subtotal || 0)}</span></div>
          <div class="total-line"><span><strong>VAT (16%):</strong></span><span>${formatCurrency(inv.vat || 0)}</span></div>
          <div class="grand-total"><span><strong>TOTAL:</strong></span><span>${formatCurrency(inv.total || 0)}</span></div>
        </div>
        
        ${bankName || mpesaPaybill ? `
        <div class="payment-instructions">
          <div class="payment-title">💳 PAYMENT INSTRUCTIONS</div>
          ${bankName ? `
            <p><strong>Bank Transfer:</strong></p>
            <p>Bank: ${bankName}</p>
            <p>Account Name: ${compName}</p>
            <p>Account Number: ${bankAccount}</p>
            ${bankBranch ? `<p>Branch: ${bankBranch}</p>` : ''}
            ${bankSwift ? `<p>Swift Code: ${bankSwift}</p>` : ''}
          ` : ''}
          ${mpesaPaybill ? `
            <p style="margin-top: 10px;"><strong>M-Pesa:</strong></p>
            <p>Paybill Number: ${mpesaPaybill}</p>
            <p>Account Number: ${mpesaAccountNo}</p>
          ` : ''}
        </div>
        ` : ''}
        
        ${inv.notes ? `
        <div style="margin-top: 20px; padding: 10px; background: #f7fafc; border-radius: 8px;">
          <strong>📝 Notes:</strong><br/>${inv.notes}
        </div>
        ` : ''}
        
        <div class="footer">
          <p>Thank you for your business! For any inquiries, please contact us at ${compEmail || compName}</p>
          <p>Generated on ${new Date().toLocaleString()} | ${compName}</p>
        </div>
      </div>
    </body>
    </html>`;

    try {
      const fileName = `invoice_${inv.invoice_number || inv.invoiceNumber}.html`;
      const filePath = FileSystem.documentDirectory + fileName;
      
      await FileSystem.writeAsStringAsync(filePath, html, {
        encoding: 'utf8',
      });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/html',
          dialogTitle: `Invoice ${inv.invoice_number || inv.invoiceNumber}`,
        });
      } else {
        Alert.alert('Error', 'Sharing is not available on this device');
      }
    } catch (error) {
      console.error('Error sharing invoice:', error);
      Alert.alert('Error', 'Failed to share invoice: ' + error.message);
    }
  };



  // Render project search item
  const renderProjectItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.projectSearchItem}
      onPress={() => selectProject(item)}
    >
      <View style={styles.projectItemContent}>
        <Text style={styles.projectIcon}>🏗️</Text>
        <View style={styles.projectItemText}>
          <Text style={styles.projectName}>{item.name}</Text>
          {item.project_no && (
            <Text style={styles.projectCode}>{item.project_no}</Text>
          )}
          {item.client && (
            <Text style={styles.projectClient}>Client: {item.client}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  // Get status style
  const getStatusStyle = (status) => {
    switch(status) {
      case 'Paid': return { color: '#10b981', bg: '#10b98120' };
      case 'Overdue': return { color: '#ef4444', bg: '#ef444420' };
      case 'Sent': return { color: '#3b82f6', bg: '#3b82f620' };
      default: return { color: '#64748b', bg: '#64748b20' };
    }
  };

  if (loading && invoices.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading invoices...</Text>
      </View>
    );
  }

  // Calculate preview totals for modal
  const previewTotals = calculateTotals(items);
  const currentSubtotal = previewTotals.subtotal;
  const currentVat = previewTotals.vat;
  const currentTotal = previewTotals.total;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Invoices</Text>
        <TouchableOpacity style={styles.addButton} onPress={openNew}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Bar */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statsScroll}>
        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>{statistics.totalInvoiced}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Paid</Text>
            <Text style={[styles.statValue, { color: '#10b981' }]}>{statistics.totalPaid}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Due</Text>
            <Text style={[styles.statValue, { color: '#ef4444' }]}>{statistics.totalOutstanding}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Count</Text>
            <Text style={[styles.statValue, { color: '#cbd5e1' }]}>{statistics.count}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Search and Filter Bar */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search invoices..."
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
        
        <TouchableOpacity 
          style={styles.filterChip} 
          onPress={() => setShowStatusFilterDropdown(!showStatusFilterDropdown)}
        >
          <Text style={styles.filterChipText}>
            {selectedStatusFilter || 'Status'}
          </Text>
          <Text style={styles.filterChipArrow}>▼</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.sortChip} onPress={() => setShowSortDropdown(!showSortDropdown)}>
          <Text style={styles.sortChipText}>
            {sortBy === 'date_desc' ? 'Latest' : sortBy === 'date_asc' ? 'Oldest' : sortBy === 'amount_desc' ? 'High' : 'Low'}
          </Text>
          <Text style={styles.sortChipArrow}>▼</Text>
        </TouchableOpacity>
        
        {showStatusFilterDropdown && (
          <View style={styles.dropdownList}>
            <TouchableOpacity style={styles.dropdownItem} onPress={() => { setSelectedStatusFilter(null); setShowStatusFilterDropdown(false); }}>
              <Text style={styles.dropdownText}>All Status</Text>
            </TouchableOpacity>
            {Object.keys(INVOICE_STATUS).map(status => (
              <TouchableOpacity key={status} style={styles.dropdownItem} onPress={() => {
                setSelectedStatusFilter(status);
                setShowStatusFilterDropdown(false);
              }}>
                <Text style={styles.dropdownText}>{status}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        
        {showSortDropdown && (
          <View style={[styles.dropdownList, { top: 80 }]}>
            <TouchableOpacity style={[styles.dropdownItem, sortBy === 'date_desc' && styles.dropdownItemSelected]} onPress={() => { setSortBy('date_desc'); setShowSortDropdown(false); }}>
              <Text style={[styles.dropdownText, sortBy === 'date_desc' && styles.dropdownTextSelected]}>Latest First</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.dropdownItem, sortBy === 'date_asc' && styles.dropdownItemSelected]} onPress={() => { setSortBy('date_asc'); setShowSortDropdown(false); }}>
              <Text style={[styles.dropdownText, sortBy === 'date_asc' && styles.dropdownTextSelected]}>Oldest First</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.dropdownItem, sortBy === 'amount_desc' && styles.dropdownItemSelected]} onPress={() => { setSortBy('amount_desc'); setShowSortDropdown(false); }}>
              <Text style={[styles.dropdownText, sortBy === 'amount_desc' && styles.dropdownTextSelected]}>Highest Amount</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.dropdownItem, sortBy === 'amount_asc' && styles.dropdownItemSelected]} onPress={() => { setSortBy('amount_asc'); setShowSortDropdown(false); }}>
              <Text style={[styles.dropdownText, sortBy === 'amount_asc' && styles.dropdownTextSelected]}>Lowest Amount</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>









      {/* Results Count */}
      <Text style={styles.countText}>{filteredInvoices.length} invoice{filteredInvoices.length !== 1 ? 's' : ''}</Text>


      {/* Invoices List - HORIZONTAL SCROLLABLE TABLE */}
      <ScrollView 
        style={styles.listContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
      >
        {/* Horizontal ScrollView for the table */}
        <ScrollView horizontal showsHorizontalScrollIndicator={true}>
          <View>
            {/* Table Header */}
            <View style={styles.tableHeader}>
              <Text style={[styles.headerCell, { width: 120 }]}>Invoice #</Text>
              <Text style={[styles.headerCell, { width: 100 }]}>Date</Text>
              <Text style={[styles.headerCell, { width: 180 }]}>Client</Text>
              <Text style={[styles.headerCell, { width: 180 }]}>Project</Text>
              <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Subtotal</Text>
              <Text style={[styles.headerCell, { width: 100, textAlign: 'right' }]}>VAT</Text>
              <Text style={[styles.headerCell, { width: 120, textAlign: 'right' }]}>Total</Text>
              <Text style={[styles.headerCell, { width: 100 }]}>Status</Text>
              <Text style={[styles.headerCell, { width: 120 }]}>Actions</Text>
            </View>

            {/* Table Body */}
            {filteredInvoices.map((invoice) => {
              const statusStyle = getStatusStyle(invoice.status);
              
              return (
                <View key={invoice.id} style={styles.tableRow}>
                  <Text style={[styles.rowCell, { width: 120, fontFamily: 'monospace', fontWeight: 'bold', color: '#f59e0b' }]} numberOfLines={1}>
                    {invoice.invoice_number || invoice.invoiceNumber || 'N/A'}
                  </Text>
                  <Text style={[styles.rowCell, { width: 100 }]}>{formatDate(invoice.date)}</Text>
                  <Text style={[styles.rowCell, { width: 180 }]} numberOfLines={2}>
                    {invoice.client_name || invoice.clientName || 'N/A'}
                  </Text>
                  <Text style={[styles.rowCell, { width: 180 }]} numberOfLines={2}>
                    {invoice.project_name || invoice.projectName || 'N/A'}
                  </Text>
                  <Text style={[styles.rowCell, { width: 120, textAlign: 'right', fontFamily: 'monospace' }]}>
                    {formatCurrency(invoice.subtotal || 0)}
                  </Text>
                  <Text style={[styles.rowCell, { width: 100, textAlign: 'right', fontFamily: 'monospace', color: '#f59e0b' }]}>
                    {formatCurrency(invoice.vat || 0)}
                  </Text>
                  <Text style={[styles.rowCell, { width: 120, textAlign: 'right', fontFamily: 'monospace', fontWeight: 'bold' }]}>
                    {formatCurrency(invoice.total || 0)}
                  </Text>
                  <View style={[styles.rowCell, { width: 100 }]}>
                    <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.statusText, { color: statusStyle.color }]}>{invoice.status || 'Draft'}</Text>
                    </View>
                  </View>
                  <View style={[styles.rowCell, { width: 120, flexDirection: 'row', gap: 12 }]}>
                    <TouchableOpacity onPress={() => openView(invoice)}>
                      <Text style={styles.viewIcon}>👁️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => printInvoice(invoice)}>
                      <Text style={styles.printIcon}>🖨️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => openEdit(invoice)}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    {invoice.status === 'Draft' && (
                      <TouchableOpacity onPress={() => handleDelete(invoice.id, invoice.invoice_number || invoice.invoiceNumber)}>
                        <Text style={styles.deleteIcon}>🗑️</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
            
            {filteredInvoices.length === 0 && !loading && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📄</Text>
                <Text style={styles.emptyText}>No invoices found</Text>
                <TouchableOpacity style={styles.emptyButton} onPress={openNew}>
                  <Text style={styles.emptyButtonText}>+ Create Invoice</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      </ScrollView>




      {/* Create/Edit Invoice Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingItem ? 'Edit Invoice' : 'New Invoice'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Project Selection - Search Bar instead of Dropdown */}
              <View style={styles.field}>
                <Text style={styles.label}>Project *</Text>
                <TouchableOpacity 
                  style={styles.searchableProjectButton}
                  onPress={() => setProjectSearchModalVisible(true)}
                >
                  <Text style={form.projectName ? styles.selectedProjectText : styles.placeholderProjectText}>
                    {form.projectName || '🔍 Search and select project...'}
                  </Text>
                  <Text style={styles.searchIcon}>🔍</Text>
                </TouchableOpacity>
              </View>

              {/* Client Name */}
              <View style={styles.field}>
                <Text style={styles.label}>Client Name *</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Client name"
                  placeholderTextColor="#64748b"
                  value={form.clientName} 
                  onChangeText={(text) => setForm({ ...form, clientName: text })} 
                />
              </View>

              {/* Dates and Status */}
              <View style={styles.row}>
                <View style={styles.third}>
                  <Text style={styles.label}>Date</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#64748b"
                    value={form.date} 
                    onChangeText={(text) => setForm({ ...form, date: text })} 
                  />
                </View>
                <View style={styles.third}>
                  <Text style={styles.label}>Due Date</Text>
                  <TextInput 
                    style={styles.input} 
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#64748b"
                    value={form.dueDate} 
                    onChangeText={(text) => setForm({ ...form, dueDate: text })} 
                  />
                </View>
                <View style={styles.third}>
                  <Text style={styles.label}>Status</Text>
                  <TouchableOpacity 
                    style={styles.projectSelectButton}
                    onPress={() => {
                      Alert.alert('Select Status', 'Choose status',
                        ['Draft', 'Sent', 'Paid', 'Overdue'].map(status => ({
                          text: status,
                          onPress: () => setForm({ ...form, status })
                        }))
                      );
                    }}
                  >
                    <Text style={styles.selectedProjectText}>{form.status}</Text>
                    <Text style={styles.dropdownArrow}>▼</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Line Items Section */}
              <View style={styles.itemsSection}>
                <View style={styles.itemsHeader}>
                  <Text style={styles.sectionTitle}>Line Items</Text>
                  <TouchableOpacity style={styles.addItemButton} onPress={addItem}>
                    <Text style={styles.addItemButtonText}>+ Add Item</Text>
                  </TouchableOpacity>
                </View>

                {items.map((item, idx) => (
                  <View key={item.id || idx} style={styles.itemRow}>
                    <View style={styles.itemRowContent}>
                      <TextInput
                        style={[styles.itemInput, styles.itemDescInput]}
                        placeholder="Description"
                        placeholderTextColor="#64748b"
                        value={item.description}
                        onChangeText={(text) => updateItem(idx, 'description', text)}
                      />
                      <View style={styles.itemRowSmall}>
                        <TextInput
                          style={[styles.itemInput, styles.itemSmallInput]}
                          placeholder="Qty"
                          placeholderTextColor="#64748b"
                          keyboardType="numeric"
                          value={item.quantity?.toString()}
                          onChangeText={(text) => updateItem(idx, 'quantity', Number(text) || 0)}
                        />
                        <TextInput
                          style={[styles.itemInput, styles.itemSmallInput]}
                          placeholder="Unit"
                          placeholderTextColor="#64748b"
                          value={item.unit}
                          onChangeText={(text) => updateItem(idx, 'unit', text)}
                        />
                        <TextInput
                          style={[styles.itemInput, styles.itemSmallInput]}
                          placeholder="Price"
                          placeholderTextColor="#64748b"
                          keyboardType="numeric"
                          value={item.unitPrice?.toString()}
                          onChangeText={(text) => updateItem(idx, 'unitPrice', Number(text) || 0)}
                        />
                        <Text style={styles.itemAmount}>{formatCurrency(item.amount || 0)}</Text>
                        <TouchableOpacity onPress={() => removeItem(idx)}>
                          <Text style={styles.removeItemBtn}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}

                {/* Totals Preview */}
                {items.length > 0 && (
                  <View style={styles.totalsCard}>
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>Subtotal:</Text>
                      <Text style={styles.totalValue}>{formatCurrency(currentSubtotal)}</Text>
                    </View>
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>VAT (16%):</Text>
                      <Text style={[styles.totalValue, { color: '#f59e0b' }]}>{formatCurrency(currentVat)}</Text>
                    </View>
                    <View style={[styles.totalRow, styles.grandTotalRow]}>
                      <Text style={styles.grandTotalLabel}>Total:</Text>
                      <Text style={styles.grandTotalValue}>{formatCurrency(currentTotal)}</Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Notes */}
              <View style={styles.field}>
                <Text style={styles.label}>Notes</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Additional notes..."
                  placeholderTextColor="#64748b"
                  multiline
                  numberOfLines={2}
                  value={form.notes}
                  onChangeText={(text) => setForm({ ...form, notes: text })}
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
                  {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>{editingItem ? 'Update' : 'Create'}</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Project Search Modal */}
      <Modal 
        visible={projectSearchModalVisible} 
        animationType="slide" 
        transparent={true}>
        <View style={styles.projectSearchOverlay}>
          <View style={styles.projectSearchContainer}>
            <View style={styles.projectSearchHeader}>
              <Text style={styles.projectSearchTitle}>Select Project</Text>
              <TouchableOpacity onPress={() => {
                setProjectSearchModalVisible(false);
                setProjectSearchQuery('');
              }}>
                <Text style={styles.projectSearchClose}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.projectSearchInputContainer}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.projectSearchInput}
                placeholder="Search by project name or code..."
                placeholderTextColor="#64748b"
                value={projectSearchQuery}
                onChangeText={setProjectSearchQuery}
                autoFocus={true}
              />
              {projectSearchQuery !== '' && (
                <TouchableOpacity onPress={() => setProjectSearchQuery('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            
            <FlatList
              data={filteredProjects}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderProjectItem}
              ListEmptyComponent={
                <View style={styles.emptyProjectsState}>
                  <Text style={styles.emptyProjectsIcon}>🏗️</Text>
                  <Text style={styles.emptyProjectsText}>
                    {projectSearchQuery ? 'No projects found' : 'No projects available'}
                  </Text>
                </View>
              }
              style={styles.projectSearchList}
            />
          </View>
        </View>
      </Modal>








      {/* View Invoice Modal */}
      <Modal visible={viewModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalWrapper, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Invoice {viewingInvoice?.invoice_number || viewingInvoice?.invoiceNumber}</Text>
              <TouchableOpacity onPress={() => setViewModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {viewingInvoice && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.viewHeader}>
                  <View>
                    <Text style={styles.viewCompanyName}>{companySettings?.name || 'BOCHI'}</Text>
                  </View>
                  <View style={styles.viewDates}>
                    <Text style={styles.viewDateText}>Date: {formatDate(viewingInvoice.date)}</Text>
                    <Text style={styles.viewDateText}>Due: {formatDate(viewingInvoice.due_date || viewingInvoice.dueDate)}</Text>
                  </View>
                </View>

                <View style={styles.viewClientSection}>
                  <Text style={styles.viewLabel}>Bill To:</Text>
                  <Text style={styles.viewClientName}>{viewingInvoice.client_name || viewingInvoice.clientName}</Text>
                  <Text style={styles.viewProjectName}>Project: {viewingInvoice.project_name || viewingInvoice.projectName}</Text>
                </View>

                <View style={styles.viewTable}>
                  <View style={styles.viewTableHeader}>
                    <Text style={[styles.viewHeaderCell, { flex: 3 }]}>Description</Text>
                    <Text style={[styles.viewHeaderCell, { flex: 1, textAlign: 'center' }]}>Qty</Text>
                    <Text style={[styles.viewHeaderCell, { flex: 1, textAlign: 'right' }]}>Unit</Text>
                    <Text style={[styles.viewHeaderCell, { flex: 1.5, textAlign: 'right' }]}>Price</Text>
                    <Text style={[styles.viewHeaderCell, { flex: 1.5, textAlign: 'right' }]}>Amount</Text>
                  </View>
                  {(viewingInvoice.items || []).map((item, idx) => (
                    <View key={idx} style={styles.viewTableRow}>
                      <Text style={[styles.viewCell, { flex: 3 }]}>{item.description}</Text>
                      <Text style={[styles.viewCell, { flex: 1, textAlign: 'center' }]}>{item.quantity}</Text>
                      <Text style={[styles.viewCell, { flex: 1, textAlign: 'right' }]}>{item.unit || 'no.'}</Text>
                      <Text style={[styles.viewCell, { flex: 1.5, textAlign: 'right', fontFamily: 'monospace' }]}>{formatCurrency(item.unit_price || item.unitPrice || 0)}</Text>
                      <Text style={[styles.viewCell, { flex: 1.5, textAlign: 'right', fontFamily: 'monospace' }]}>{formatCurrency(item.amount || 0)}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.viewTotals}>
                  <Text style={styles.viewTotalLine}>Subtotal: {formatCurrency(viewingInvoice.subtotal || 0)}</Text>
                  <Text style={styles.viewTotalLine}>VAT (16%): {formatCurrency(viewingInvoice.vat || 0)}</Text>
                  <Text style={styles.viewGrandTotal}>TOTAL: {formatCurrency(viewingInvoice.total || 0)}</Text>
                </View>

                {viewingInvoice.notes ? (
                  <View style={styles.viewNotes}>
                    <Text style={styles.viewLabel}>Notes:</Text>
                    <Text style={styles.viewNotesText}>{viewingInvoice.notes}</Text>
                  </View>
                ) : null}

                <View style={styles.viewActionButtons}>
                  <TouchableOpacity style={styles.printButton} onPress={() => printInvoice(viewingInvoice)}>
                    <Text style={styles.printButtonText}>🖨️ Share/Print Invoice</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.closeButton} onPress={() => setViewModalVisible(false)}>
                    <Text style={styles.closeButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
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
  
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingTop: Platform.OS === 'ios' ? 50 : 30, 
    paddingBottom: 10 
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  addButton: { backgroundColor: '#f59e0b', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  
  statsScroll: { marginHorizontal: 16, marginBottom: 10 },
  statsBar: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 10, padding: 8 },
  statItem: { alignItems: 'center', paddingHorizontal: 8, flex: 1 },
  statDivider: { width: 1, height: 30, backgroundColor: '#334155', marginHorizontal: 4 },
  statLabel: { color: '#64748b', fontSize: 9 },
  statValue: { fontSize: 12, fontWeight: 'bold', marginTop: 2 },
  
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8, position: 'relative' },
  searchBox: { flex: 2, flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 12, marginRight: 6, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 7 },
  clearIcon: { color: '#64748b', fontSize: 12, paddingHorizontal: 6 },
  filterChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  filterChipText: { color: '#cbd5e1', fontSize: 11 },
  filterChipArrow: { color: '#94a3b8', fontSize: 9 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#1e293b', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: '#334155' },
  sortChipText: { color: '#cbd5e1', fontSize: 11 },
  sortChipArrow: { color: '#94a3b8', fontSize: 9 },
  
  dropdownList: { position: 'absolute', top: 45, left: 16, right: 16, backgroundColor: '#1e293b', borderRadius: 8, borderWidth: 1, borderColor: '#334155', zIndex: 100, maxHeight: 200 },
  dropdownItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  dropdownItemSelected: { backgroundColor: '#f59e0b' },
  dropdownText: { color: '#cbd5e1', fontSize: 12 },
  dropdownTextSelected: { color: '#fff', fontWeight: 'bold' },
  
  countText: { color: '#64748b', fontSize: 10, paddingHorizontal: 16, paddingBottom: 6 },
  
  listContainer: { flex: 1, paddingHorizontal: 16 },
  
  // Table styles
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e293b', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, marginBottom: 4 },
  headerCell: { fontSize: 10, fontWeight: '600', color: '#94a3b8' },
  tableRow: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#334155', alignItems: 'center' },
  rowCell: { fontSize: 11, color: '#cbd5e1' },
  
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, alignSelf: 'flex-start' },
  statusText: { fontSize: 10, fontWeight: '600' },
  
  viewIcon: { fontSize: 16, color: '#3b82f6' },
  printIcon: { fontSize: 16, color: '#f59e0b' },
  editIcon: { fontSize: 16, color: '#94a3b8' },
  deleteIcon: { fontSize: 16, color: '#ef4444' },
  
  emptyState: { paddingVertical: 60, alignItems: 'center' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#64748b', fontSize: 14, marginBottom: 16 },
  emptyButton: { backgroundColor: '#f59e0b', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  emptyButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8 },
  
  field: { marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  third: { flex: 1 },
  label: { fontSize: 11, fontWeight: '500', color: '#cbd5e1', marginBottom: 4 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 10, color: '#fff', fontSize: 12, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 60, textAlignVertical: 'top' },
  
  searchableProjectButton: { 
    backgroundColor: '#334155', 
    borderRadius: 8, 
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1, 
    borderColor: '#475569' 
  },
  selectedProjectText: { color: '#fff', fontSize: 12 },
  placeholderProjectText: { color: '#64748b', fontSize: 12 },
  
  projectSelectButton: { 
    backgroundColor: '#334155', 
    borderRadius: 8, 
    padding: 10, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    borderWidth: 1, 
    borderColor: '#475569' 
  },
  dropdownArrow: { color: '#94a3b8', fontSize: 12 },
  
  itemsSection: { marginBottom: 12 },
  itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  addItemButton: { backgroundColor: '#f59e0b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  addItemButtonText: { color: '#fff', fontSize: 11, fontWeight: '500' },
  
  itemRow: { marginBottom: 8, backgroundColor: '#334155', borderRadius: 8, padding: 8 },
  itemRowContent: { gap: 6 },
  itemInput: { backgroundColor: '#1e293b', borderRadius: 6, padding: 8, color: '#fff', fontSize: 11, borderWidth: 1, borderColor: '#475569' },
  itemDescInput: { marginBottom: 6 },
  itemRowSmall: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemSmallInput: { flex: 1, textAlign: 'center' },
  itemAmount: { fontSize: 11, color: '#f59e0b', fontFamily: 'monospace', minWidth: 80, textAlign: 'right' },
  removeItemBtn: { color: '#ef4444', fontSize: 16, fontWeight: 'bold', paddingHorizontal: 8 },
  
  totalsCard: { backgroundColor: '#334155', borderRadius: 8, padding: 12, marginTop: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  totalLabel: { color: '#cbd5e1', fontSize: 11 },
  totalValue: { color: '#cbd5e1', fontSize: 11 },
  grandTotalRow: { borderTopWidth: 1, borderTopColor: '#475569', marginTop: 4, paddingTop: 8 },
  grandTotalLabel: { color: '#fff', fontSize: 13, fontWeight: 'bold' },
  grandTotalValue: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold' },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16, marginBottom: 20 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  
  // Project Search Modal Styles
  projectSearchOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.95)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  projectSearchContainer: { 
    backgroundColor: '#1e293b', 
    borderRadius: 16, 
    width: width - 32, 
    maxHeight: '80%',
    overflow: 'hidden'
  },
  projectSearchHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingVertical: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  projectSearchTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  projectSearchClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  projectSearchInputContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#334155', 
    margin: 12, 
    paddingHorizontal: 10, 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#475569'
  },
  projectSearchInput: { 
    flex: 1, 
    color: '#fff', 
    fontSize: 12, 
    paddingVertical: 8,
    paddingHorizontal: 6
  },
  projectSearchList: { maxHeight: 400 },
  projectSearchItem: { 
    padding: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  projectItemContent: { flexDirection: 'row', alignItems: 'center' },
  projectIcon: { fontSize: 20, marginRight: 12 },
  projectItemText: { flex: 1 },
  projectName: { fontSize: 13, fontWeight: '500', color: '#fff', marginBottom: 2 },
  projectCode: { fontSize: 11, color: '#94a3b8', marginBottom: 2 },
  projectClient: { fontSize: 10, color: '#64748b' },
  emptyProjectsState: { padding: 40, alignItems: 'center' },
  emptyProjectsIcon: { fontSize: 36, marginBottom: 8 },
  emptyProjectsText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  
  // View Modal Styles
  viewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#334155' },
  viewCompanyName: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  viewDates: { alignItems: 'flex-end' },
  viewDateText: { color: '#94a3b8', fontSize: 11, marginBottom: 4 },
  
  viewClientSection: { marginBottom: 16, padding: 12, backgroundColor: '#334155', borderRadius: 8 },
  viewLabel: { color: '#64748b', fontSize: 10, marginBottom: 4 },
  viewClientName: { color: '#fff', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  viewProjectName: { color: '#94a3b8', fontSize: 12 },
  
  viewTable: { marginBottom: 16 },
  viewTableHeader: { flexDirection: 'row', backgroundColor: '#334155', padding: 10, borderRadius: 8 },
  viewHeaderCell: { fontSize: 10, fontWeight: 'bold', color: '#94a3b8' },
  viewTableRow: { flexDirection: 'row', padding: 10, borderBottomWidth: 1, borderBottomColor: '#334155' },
  viewCell: { fontSize: 11, color: '#cbd5e1' },
  
  viewTotals: { alignItems: 'flex-end', marginBottom: 16, padding: 12, backgroundColor: '#334155', borderRadius: 8 },
  viewTotalLine: { fontSize: 11, color: '#cbd5e1', marginBottom: 4 },
  viewGrandTotal: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#475569' },
  
  viewNotes: { marginBottom: 16, padding: 12, backgroundColor: '#334155', borderRadius: 8 },
  viewNotesText: { color: '#cbd5e1', fontSize: 12, marginTop: 4 },

viewActionButtons: { 
    flexDirection: 'row', 
    gap: 12, 
    marginTop: 16, 
    marginBottom: 20 
  },
  closeButton: { 
    flex: 1, 
    backgroundColor: '#334155', 
    padding: 12, 
    borderRadius: 8, 
    alignItems: 'center' 
  },
  closeButtonText: { 
    color: '#cbd5e1', 
    fontSize: 14, 
    fontWeight: 'bold' 
  },

  
  printButton: { backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 8, marginBottom: 16 },
  printButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },





});