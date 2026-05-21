import React, { useState, useEffect, useMemo } from 'react';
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
  Platform,
  StatusBar,
} from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import SearchableDropdown from './components/SearchableDropdown';
import DatePicker from './components/DatePicker';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function Procurement({ token, user }) {
  const [activeTab, setActiveTab] = useState('purchaseorders');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  const [companySettings, setCompanySettings] = useState(null);
  
  // Search queries for each tab
  const [searchPO, setSearchPO] = useState('');
  const [searchSupply, setSearchSupply] = useState('');
  const [searchApproved, setSearchApproved] = useState('');
  const [searchSupplier, setSearchSupplier] = useState('');

  // Purchase Orders State
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poModalVisible, setPoModalVisible] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [viewingPO, setViewingPO] = useState(null);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [poForm, setPoForm] = useState({
    order_number: '',
    supplier_id: null,
    supplier_name: '',
    project_id: null,
    project_name: '',
    order_date: new Date().toISOString().split('T')[0],
    expected_date: '',
    items: [],
    subtotal: 0,
    vat: 0,
    total: 0,
    status: 'Ordered',
    payment_status: 'Unpaid',
    notes: '',
  });
  const [currentPoItem, setCurrentPoItem] = useState({ item_name: '', quantity: '1', unit: 'piece', unit_price: 0 });
  const [showItemModal, setShowItemModal] = useState(false);

  // Suppliers State
  const [suppliers, setSuppliers] = useState([]);
  const [supplierModalVisible, setSupplierModalVisible] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    kra_pin: '',
    phone: '',
    email: '',
    address: '',
    contact_person: '',
    payment_terms: '30 days',
    is_active: 1,
  });

  // Supplies State
  const [supplies, setSupplies] = useState([]);
  const [supplyModalVisible, setSupplyModalVisible] = useState(false);
  const [editingSupply, setEditingSupply] = useState(null);
  const [supplyForm, setSupplyForm] = useState({
    supplier_id: null,
    supplier_name: '',
    project_id: null,
    project_name: '',
    date: new Date().toISOString().split('T')[0],
    item_id: null,
    item_name: '',
    unit: 'piece',
    quantity: 0,
    unit_price: 0,
    total_amount: 0,
    vat: 0,
    status: 'Delivered',
    paid: 0,
    delivery_note: '',
    notes: '',
  });

  // Approved Items State
  const [approvedItems, setApprovedItems] = useState([]);
  const [approvedItemModalVisible, setApprovedItemModalVisible] = useState(false);
  const [editingApprovedItem, setEditingApprovedItem] = useState(null);
  const [approvedItemForm, setApprovedItemForm] = useState({
    name: '',
    category: '',
    unit: 'piece',
    default_price: 0,
    description: '',
    is_active: 1,
  });

  const [projects, setProjects] = useState([]);

  // Format helpers
  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Prepare dropdown data
  const supplierItems = suppliers.map(s => ({ value: s.id, label: s.name }));
  const projectItems = projects.filter(p => p.status === 'Active').map(p => ({ value: p.id, label: p.name }));
  const approvedItemItems = approvedItems.map(i => ({ value: i.id, label: i.name, item: i }));

  // Filter functions
  const filteredPO = useMemo(() => {
    if (!searchPO.trim()) return purchaseOrders;
    const query = searchPO.toLowerCase();
    return purchaseOrders.filter(po => 
      po.order_number?.toLowerCase().includes(query) ||
      po.supplier_name?.toLowerCase().includes(query) ||
      po.project_name?.toLowerCase().includes(query)
    );
  }, [purchaseOrders, searchPO]);

  const filteredSupplies = useMemo(() => {
    if (!searchSupply.trim()) return supplies;
    const query = searchSupply.toLowerCase();
    return supplies.filter(supply => 
      supply.item_name?.toLowerCase().includes(query) ||
      supply.supplier_name?.toLowerCase().includes(query) ||
      supply.project_name?.toLowerCase().includes(query)
    );
  }, [supplies, searchSupply]);

  const filteredApproved = useMemo(() => {
    if (!searchApproved.trim()) return approvedItems;
    const query = searchApproved.toLowerCase();
    return approvedItems.filter(item => 
      item.name?.toLowerCase().includes(query) ||
      item.category?.toLowerCase().includes(query)
    );
  }, [approvedItems, searchApproved]);

  const filteredSuppliers = useMemo(() => {
    if (!searchSupplier.trim()) return suppliers;
    const query = searchSupplier.toLowerCase();
    return suppliers.filter(supplier => 
      supplier.name?.toLowerCase().includes(query) ||
      supplier.phone?.toLowerCase().includes(query) ||
      supplier.contact_person?.toLowerCase().includes(query)
    );
  }, [suppliers, searchSupplier]);

  // Fetch data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [poRes, suppliersRes, suppliesRes, approvedRes, projectsRes, currencyRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/purchase-orders`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/suppliers`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/supplies`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/approved-items`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/currency/settings`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/company/settings`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);

      const poData = await poRes.json();
      const suppliersData = await suppliersRes.json();
      const suppliesData = await suppliesRes.json();
      const approvedData = await approvedRes.json();
      const projectsData = await projectsRes.json();

      setPurchaseOrders(poData);
      setSuppliers(suppliersData);
      setSupplies(suppliesData);
      setApprovedItems(approvedData);
      setProjects(projectsData);

      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        setCompanySettings(settingsData);
      }

      if (currencyRes.ok) {
        const currencyData = await currencyRes.json();
        setCurrencySymbol(currencyData.currency_symbol || 'KES');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      Alert.alert('Error', 'Failed to load procurement data');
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

  // PO Calculations
  const calculateTotals = (items) => {
    const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
    const vat = subtotal * 0.16;
    const total = subtotal + vat;
    return { subtotal, vat, total };
  };

  const addPoItem = () => {
    if (!currentPoItem.item_name || !currentPoItem.quantity || !currentPoItem.unit_price) {
      Alert.alert('Error', 'Please fill all item fields');
      return;
    }
    const newItem = {
      id: Date.now().toString(),
      item_name: currentPoItem.item_name,
      quantity: parseFloat(currentPoItem.quantity),
      unit: currentPoItem.unit,
      unit_price: parseFloat(currentPoItem.unit_price),
      amount: parseFloat(currentPoItem.quantity) * parseFloat(currentPoItem.unit_price)
    };
    const newItems = [...poForm.items, newItem];
    const { subtotal, vat, total } = calculateTotals(newItems);
    setPoForm(prev => ({
      ...prev,
      items: newItems,
      subtotal,
      vat,
      total
    }));
    setCurrentPoItem({ item_name: '', quantity: '1', unit: 'piece', unit_price: 0 });
    setShowItemModal(false);
  };

  const removePoItem = (itemId) => {
    const newItems = poForm.items.filter(i => i.id !== itemId);
    const { subtotal, vat, total } = calculateTotals(newItems);
    setPoForm(prev => ({
      ...prev,
      items: newItems,
      subtotal,
      vat,
      total
    }));
  };

  const handleSavePO = async () => {
    if (!poForm.supplier_id || !poForm.project_id || poForm.items.length === 0) {
      Alert.alert('Error', 'Please select supplier, project and add items');
      return;
    }

    const payload = {
      order_number: poForm.order_number || `PO-${Date.now()}`,
      supplier_id: poForm.supplier_id,
      supplier_name: poForm.supplier_name,
      project_id: poForm.project_id,
      project_name: poForm.project_name,
      order_date: poForm.order_date,
      expected_date: poForm.expected_date,
      items: poForm.items.map(i => ({
        item_name: i.item_name,
        quantity: i.quantity,
        unit: i.unit,
        unit_price: i.unit_price,
        amount: i.amount,
      })),
      subtotal: poForm.subtotal,
      vat: poForm.vat,
      total: poForm.total,
      status: poForm.status,
      payment_status: poForm.payment_status,
      notes: poForm.notes,
    };

    try {
      let response;
      if (editingPO) {
        response = await fetch(`${API_URL}/purchase-orders/${editingPO.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } else {
        response = await fetch(`${API_URL}/purchase-orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingPO ? 'PO updated' : 'PO created');
        setPoModalVisible(false);
        resetPOForm();
        fetchData();
      } else {
        const error = await response.json();
        Alert.alert('Error', error.error || 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const markPOAsSupplied = async (order) => {
    Alert.alert('Confirm', `Mark ${order.order_number} as SUPPLIED?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/purchase-orders/${order.id}/status`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ status: 'Supplied', payment_status: order.payment_status }),
            });
            if (response.ok) {
              Alert.alert('Success', 'Order marked as supplied');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to update status');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const markPOAsPaid = async (order) => {
    Alert.alert('Confirm', `Mark ${order.order_number} as PAID?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/purchase-orders/${order.id}/status`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ status: order.status, payment_status: 'Paid' }),
            });
            if (response.ok) {
              Alert.alert('Success', 'Order marked as paid');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to update payment status');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const deletePO = async (order) => {
    Alert.alert('Delete', `Delete order ${order.order_number}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/purchase-orders/${order.id}`, {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
              Alert.alert('Success', 'Order deleted');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to delete');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const clearAllOrders = async () => {
    Alert.alert(
      'WARNING!',
      'This will permanently delete ALL purchase orders. This action cannot be undone. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            try {
              for (const order of purchaseOrders) {
                await fetch(`${API_URL}/purchase-orders/${order.id}`, {
                  method: 'DELETE',
                  headers: { 'Authorization': `Bearer ${token}` },
                });
              }
              Alert.alert('Success', 'All purchase orders cleared');
              fetchData();
            } catch (error) {
              Alert.alert('Error', 'Failed to clear orders');
            }
          }
        }
      ]
    );
  };

  const printPO = async (order) => {
    const companyName = companySettings?.name || 'BOCHI Construction Suite';
    const companyAddress = companySettings?.address || '';
    const companyPhone = companySettings?.phone || '';
    const companyEmail = companySettings?.email || '';
    const kraPin = companySettings?.kraPin || '';
    
    const supplier = suppliers.find(s => s.id === order.supplier_id);
    
    const itemsHtml = order.items.map((item, idx) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${idx + 1}</td>
        <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.item_name}</td>
        <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">${item.unit}</td>
        <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatCurrency(item.unit_price)}</td>
        <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">${formatCurrency(item.amount)}</td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html>
    <html>
    <head>
      <title>Purchase Order - ${order.order_number}</title>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; margin: 0; background: white; }
        .container { max-width: 1100px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #1a365d; }
        .company-name { font-size: 18px; font-weight: bold; color: #1a365d; }
        .po-title { font-size: 24px; font-weight: bold; color: #1a365d; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th { background: #1a365d; color: white; padding: 10px; text-align: left; }
        td { padding: 8px; border-bottom: 1px solid #ddd; }
        .totals { text-align: right; margin-top: 20px; width: 300px; margin-left: auto; }
        .grand-total { font-size: 14px; font-weight: bold; margin-top: 10px; padding-top: 10px; border-top: 2px solid #1a365d; }
        .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #666; border-top: 1px solid #ddd; padding-top: 15px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div>
            <div class="company-name">${companyName}</div>
            <div style="font-size: 10px; color: #666;">${companyAddress}</div>
            <div style="font-size: 10px; color: #666;">Tel: ${companyPhone} | Email: ${companyEmail}</div>
            <div style="font-size: 10px; color: #666;">KRA PIN: ${kraPin}</div>
          </div>
          <div class="po-title">PURCHASE ORDER</div>
        </div>
        
        <div style="margin-bottom: 20px;">
          <p><strong>PO Number:</strong> ${order.order_number}</p>
          <p><strong>Supplier:</strong> ${order.supplier_name}</p>
          ${supplier?.phone ? `<p><strong>Supplier Phone:</strong> ${supplier.phone}</p>` : ''}
          <p><strong>Project:</strong> ${order.project_name}</p>
          <p><strong>Order Date:</strong> ${formatDate(order.order_date)}</p>
          <p><strong>Expected Delivery:</strong> ${formatDate(order.expected_date) || 'Not specified'}</p>
        </div>
        
        <table>
          <thead>
            <tr>
              <th style="width: 40px;">#</th>
              <th>Item</th>
              <th style="width: 60px;">Qty</th>
              <th style="width: 60px;">Unit</th>
              <th style="width: 100px;">Unit Price</th>
              <th style="width: 110px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div class="totals">
          <div>Subtotal: ${formatCurrency(order.subtotal)}</div>
          <div>VAT (16%): ${formatCurrency(order.vat)}</div>
          <div class="grand-total">TOTAL: ${formatCurrency(order.total)}</div>
        </div>
        
        ${order.notes ? `<div style="margin-top: 20px; padding: 10px; background: #f5f5f5;"><strong>Notes:</strong> ${order.notes}</div>` : ''}
        
        <div class="footer">
          <p>This is a computer-generated document. Please verify quantities upon delivery.</p>
          <p>Generated on ${new Date().toLocaleString()} | BOCHI Construction Suite</p>
        </div>
      </div>
    </body>
    </html>`;

    try {
      const fileName = `PO_${order.order_number}.html`;
      const filePath = FileSystem.documentDirectory + fileName;
      await FileSystem.writeAsStringAsync(filePath, html, { encoding: 'utf8' });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'text/html',
          dialogTitle: `Purchase Order ${order.order_number}`,
        });
      } else {
        Alert.alert('Error', 'Sharing not available');
      }
    } catch (error) {
      console.error('Print error:', error);
      Alert.alert('Error', 'Failed to generate document');
    }
  };

  const resetPOForm = () => {
    setEditingPO(null);
    setPoForm({
      order_number: '',
      supplier_id: null,
      supplier_name: '',
      project_id: null,
      project_name: '',
      order_date: new Date().toISOString().split('T')[0],
      expected_date: '',
      items: [],
      subtotal: 0,
      vat: 0,
      total: 0,
      status: 'Ordered',
      payment_status: 'Unpaid',
      notes: '',
    });
    setCurrentPoItem({ item_name: '', quantity: '1', unit: 'piece', unit_price: 0 });
  };

  const openNewPO = () => {
    resetPOForm();
    setPoModalVisible(true);
  };

  const openEditPO = (order) => {
    if (order.status !== 'Ordered') {
      Alert.alert('Info', 'Only orders with "Ordered" status can be edited');
      return;
    }
    setEditingPO(order);
    setPoForm({
      order_number: order.order_number,
      supplier_id: order.supplier_id,
      supplier_name: order.supplier_name,
      project_id: order.project_id,
      project_name: order.project_name,
      order_date: order.order_date,
      expected_date: order.expected_date || '',
      items: order.items.map(i => ({ ...i, id: Date.now() + Math.random() })),
      subtotal: order.subtotal,
      vat: order.vat,
      total: order.total,
      status: order.status,
      payment_status: order.payment_status,
      notes: order.notes || '',
    });
    setPoModalVisible(true);
  };

  const openViewPO = (order) => {
    setViewingPO(order);
    setViewModalVisible(true);
  };

  // Supplier functions
  const handleSaveSupplier = async () => {
    if (!supplierForm.name || !supplierForm.phone) {
      Alert.alert('Error', 'Please fill required fields');
      return;
    }

    try {
      let response;
      if (editingSupplier) {
        response = await fetch(`${API_URL}/suppliers/${editingSupplier.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(supplierForm),
        });
      } else {
        response = await fetch(`${API_URL}/suppliers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(supplierForm),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingSupplier ? 'Supplier updated' : 'Supplier added');
        setSupplierModalVisible(false);
        resetSupplierForm();
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const deleteSupplier = async (supplier) => {
    Alert.alert('Delete', `Delete supplier "${supplier.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/suppliers/${supplier.id}`, {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
              Alert.alert('Success', 'Supplier deleted');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to delete');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const resetSupplierForm = () => {
    setEditingSupplier(null);
    setSupplierForm({
      name: '',
      kra_pin: '',
      phone: '',
      email: '',
      address: '',
      contact_person: '',
      payment_terms: '30 days',
      is_active: 1,
    });
  };

  // Approved Item functions
  const handleSaveApprovedItem = async () => {
    if (!approvedItemForm.name || !approvedItemForm.category || !approvedItemForm.default_price) {
      Alert.alert('Error', 'Please fill required fields');
      return;
    }

    try {
      let response;
      if (editingApprovedItem) {
        response = await fetch(`${API_URL}/approved-items/${editingApprovedItem.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(approvedItemForm),
        });
      } else {
        response = await fetch(`${API_URL}/approved-items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(approvedItemForm),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingApprovedItem ? 'Item updated' : 'Item added');
        setApprovedItemModalVisible(false);
        resetApprovedItemForm();
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const deleteApprovedItem = async (item) => {
    Alert.alert('Delete', `Delete item "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/approved-items/${item.id}`, {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
              Alert.alert('Success', 'Item deleted');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to delete');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const resetApprovedItemForm = () => {
    setEditingApprovedItem(null);
    setApprovedItemForm({
      name: '',
      category: '',
      unit: 'piece',
      default_price: 0,
      description: '',
      is_active: 1,
    });
  };

  // Supply functions
  const handleSaveSupply = async () => {
    if (!supplyForm.supplier_id || !supplyForm.project_id || !supplyForm.item_id || supplyForm.quantity <= 0) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    try {
      let response;
      if (editingSupply) {
        response = await fetch(`${API_URL}/supplies/${editingSupply.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(supplyForm),
        });
      } else {
        response = await fetch(`${API_URL}/supplies`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(supplyForm),
        });
      }

      if (response.ok) {
        Alert.alert('Success', editingSupply ? 'Supply updated' : 'Supply added');
        setSupplyModalVisible(false);
        resetSupplyForm();
        fetchData();
      } else {
        Alert.alert('Error', 'Failed to save');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error');
    }
  };

  const deleteSupply = async (supply) => {
    Alert.alert('Delete', `Delete supply "${supply.item_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/supplies/${supply.id}`, {
              method: 'DELETE',
              headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
              Alert.alert('Success', 'Supply deleted');
              fetchData();
            } else {
              Alert.alert('Error', 'Failed to delete');
            }
          } catch (error) {
            Alert.alert('Error', 'Network error');
          }
        }
      }
    ]);
  };

  const resetSupplyForm = () => {
    setEditingSupply(null);
    setSupplyForm({
      supplier_id: null,
      supplier_name: '',
      project_id: null,
      project_name: '',
      date: new Date().toISOString().split('T')[0],
      item_id: null,
      item_name: '',
      unit: 'piece',
      quantity: 0,
      unit_price: 0,
      total_amount: 0,
      vat: 0,
      status: 'Delivered',
      paid: 0,
      delivery_note: '',
      notes: '',
    });
  };

  const tabs = [
    { id: 'purchaseorders', label: '📄 Purchase Orders' },
    { id: 'supplies', label: '📦 Supplies' },
    { id: 'approveditems', label: '✅ Approved Items' },
    { id: 'suppliers', label: '🏭 Suppliers' },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        <View style={styles.tabsContainer}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, activeTab === tab.id && styles.activeTab]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Text style={[styles.tabText, activeTab === tab.id && styles.activeTabText]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Purchase Orders Tab */}
      {activeTab === 'purchaseorders' && (
        <View style={styles.tabContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Purchase Orders</Text>
            <View style={styles.headerButtons}>
              <TouchableOpacity style={styles.clearButton} onPress={clearAllOrders}>
                <Text style={styles.clearButtonText}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addButton} onPress={openNewPO}>
                <Text style={styles.addButtonText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Search Bar for Purchase Orders */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search by PO#, supplier, project..."
                placeholderTextColor="#64748b"
                value={searchPO}
                onChangeText={setSearchPO}
              />
              {searchPO !== '' && (
                <TouchableOpacity onPress={() => setSearchPO('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.countText}>{filteredPO.length} orders</Text>

          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredPO.map(po => (
              <View key={po.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{po.order_number}</Text>
                  <View style={[styles.statusBadge,
                    po.status === 'Supplied' ? styles.suppliedBadge :
                    po.payment_status === 'Paid' ? styles.paidBadge :
                    styles.orderedBadge]}>
                    <Text style={styles.statusText}>{po.status === 'Supplied' ? 'Supplied' : (po.payment_status === 'Paid' ? 'Paid' : 'Ordered')}</Text>
                  </View>
                </View>
                <Text style={styles.cardDetail}>Supplier: {po.supplier_name}</Text>
                <Text style={styles.cardDetail}>Project: {po.project_name}</Text>
                <Text style={styles.cardDetail}>Date: {formatDate(po.order_date)}</Text>
                <Text style={styles.cardAmount}>Total: {formatCurrency(po.total)}</Text>
                
                <View style={styles.cardActions}>
                  <TouchableOpacity style={styles.viewBtn} onPress={() => openViewPO(po)}>
                    <Text style={styles.viewBtnText}>View</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.printBtn} onPress={() => printPO(po)}>
                    <Text style={styles.printBtnText}>Print</Text>
                  </TouchableOpacity>
                  {po.status === 'Ordered' && (
                    <>
                      <TouchableOpacity style={styles.editBtn} onPress={() => openEditPO(po)}>
                        <Text style={styles.editBtnText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.supplyBtn} onPress={() => markPOAsSupplied(po)}>
                        <Text style={styles.supplyBtnText}>Supplied</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => deletePO(po)}>
                        <Text style={styles.deleteBtnText}>Del</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {po.status === 'Supplied' && po.payment_status === 'Unpaid' && (
                    <TouchableOpacity style={styles.payBtn} onPress={() => markPOAsPaid(po)}>
                      <Text style={styles.payBtnText}>Mark Paid</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
            {filteredPO.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📄</Text>
                <Text style={styles.emptyText}>No purchase orders found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Supplies Tab */}
      {activeTab === 'supplies' && (
        <View style={styles.tabContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Supplies</Text>
            <TouchableOpacity style={styles.addButton} onPress={() => { resetSupplyForm(); setSupplyModalVisible(true); }}>
              <Text style={styles.addButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar for Supplies */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search by item, supplier, project..."
                placeholderTextColor="#64748b"
                value={searchSupply}
                onChangeText={setSearchSupply}
              />
              {searchSupply !== '' && (
                <TouchableOpacity onPress={() => setSearchSupply('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.countText}>{filteredSupplies.length} items</Text>

          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredSupplies.map(item => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{item.item_name}</Text>
                  <View style={styles.cardActionIcons}>
                    <TouchableOpacity onPress={() => { setEditingSupply(item); setSupplyForm(item); setSupplyModalVisible(true); }}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteSupply(item)}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.cardDetail}>Supplier: {item.supplier_name}</Text>
                <Text style={styles.cardDetail}>Project: {item.project_name}</Text>
                <Text style={styles.cardDetail}>Date: {formatDate(item.date)}</Text>
                <Text style={styles.cardDetail}>Quantity: {item.quantity} {item.unit}</Text>
                <Text style={styles.cardAmount}>Total: {formatCurrency(item.total_amount)}</Text>
                <View style={[styles.paidBadgeSmall, item.paid === 1 && styles.paidBadgeSmallActive]}>
                  <Text style={styles.paidBadgeText}>{item.paid === 1 ? 'Paid' : 'Unpaid'}</Text>
                </View>
              </View>
            ))}
            {filteredSupplies.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📦</Text>
                <Text style={styles.emptyText}>No supplies found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Approved Items Tab */}
      {activeTab === 'approveditems' && (
        <View style={styles.tabContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Approved Items</Text>
            <TouchableOpacity style={styles.addButton} onPress={() => { resetApprovedItemForm(); setApprovedItemModalVisible(true); }}>
              <Text style={styles.addButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar for Approved Items */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name or category..."
                placeholderTextColor="#64748b"
                value={searchApproved}
                onChangeText={setSearchApproved}
              />
              {searchApproved !== '' && (
                <TouchableOpacity onPress={() => setSearchApproved('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.countText}>{filteredApproved.length} items</Text>

          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredApproved.map(item => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{item.name}</Text>
                  <View style={styles.cardActionIcons}>
                    <TouchableOpacity onPress={() => { setEditingApprovedItem(item); setApprovedItemForm(item); setApprovedItemModalVisible(true); }}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteApprovedItem(item)}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.cardDetail}>Category: {item.category}</Text>
                <Text style={styles.cardDetail}>Unit: {item.unit}</Text>
                <Text style={styles.cardAmount}>Price: {formatCurrency(item.default_price)}</Text>
              </View>
            ))}
            {filteredApproved.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>✅</Text>
                <Text style={styles.emptyText}>No approved items found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Suppliers Tab */}
      {activeTab === 'suppliers' && (
        <View style={styles.tabContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Suppliers</Text>
            <TouchableOpacity style={styles.addButton} onPress={() => { resetSupplierForm(); setSupplierModalVisible(true); }}>
              <Text style={styles.addButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar for Suppliers */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search by name, phone, contact..."
                placeholderTextColor="#64748b"
                value={searchSupplier}
                onChangeText={setSearchSupplier}
              />
              {searchSupplier !== '' && (
                <TouchableOpacity onPress={() => setSearchSupplier('')}>
                  <Text style={styles.clearIcon}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.countText}>{filteredSuppliers.length} suppliers</Text>

          <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}>
            {filteredSuppliers.map(supplier => (
              <View key={supplier.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{supplier.name}</Text>
                  <View style={styles.cardActionIcons}>
                    <TouchableOpacity onPress={() => { setEditingSupplier(supplier); setSupplierForm(supplier); setSupplierModalVisible(true); }}>
                      <Text style={styles.editIcon}>✏️</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteSupplier(supplier)}>
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.cardDetail}>Contact: {supplier.contact_person || '-'}</Text>
                <Text style={styles.cardDetail}>Phone: {supplier.phone}</Text>
                <Text style={styles.cardDetail}>Email: {supplier.email || '-'}</Text>
                <Text style={styles.cardDetail}>KRA PIN: {supplier.kra_pin || '-'}</Text>
              </View>
            ))}
            {filteredSuppliers.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🏭</Text>
                <Text style={styles.emptyText}>No suppliers found</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Rest of the modals remain the same... */}
      {/* PO Modal */}
      <Modal visible={poModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingPO ? 'Edit' : 'New'} Purchase Order</Text>
              <TouchableOpacity onPress={() => setPoModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>PO Number</Text>
              <TextInput style={styles.input} value={poForm.order_number} onChangeText={t => setPoForm({ ...poForm, order_number: t })} />

              <SearchableDropdown
                items={supplierItems}
                selectedValue={poForm.supplier_id}
                selectedLabel={poForm.supplier_name}
                onSelect={(value, label) => setPoForm({ ...poForm, supplier_id: value, supplier_name: label })}
                placeholder="Select supplier..."
                label="Supplier"
                required={true}
              />

              <SearchableDropdown
                items={projectItems}
                selectedValue={poForm.project_id}
                selectedLabel={poForm.project_name}
                onSelect={(value, label) => setPoForm({ ...poForm, project_id: value, project_name: label })}
                placeholder="Select project..."
                label="Project"
                required={true}
              />

              <DatePicker
                value={poForm.order_date}
                onChange={(date) => setPoForm({ ...poForm, order_date: date })}
                label="Order Date"
              />

              <DatePicker
                value={poForm.expected_date}
                onChange={(date) => setPoForm({ ...poForm, expected_date: date })}
                label="Expected Delivery Date"
              />

              <Text style={styles.label}>Items *</Text>
              <TouchableOpacity style={styles.addItemButton} onPress={() => setShowItemModal(true)}>
                <Text style={styles.addItemButtonText}>+ Add Item</Text>
              </TouchableOpacity>

              {poForm.items.map(item => (
                <View key={item.id} style={styles.itemListRow}>
                  <Text style={styles.itemName}>{item.item_name}</Text>
                  <Text style={styles.itemQtyText}>{item.quantity} × {formatCurrency(item.unit_price)}</Text>
                  <TouchableOpacity onPress={() => removePoItem(item.id)}>
                    <Text style={styles.removeItemText}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}

              {poForm.items.length > 0 && (
                <View style={styles.totalsCard}>
                  <Text style={styles.totalLine}>Subtotal: {formatCurrency(poForm.subtotal)}</Text>
                  <Text style={styles.totalLine}>VAT (16%): {formatCurrency(poForm.vat)}</Text>
                  <Text style={styles.grandTotal}>Total: {formatCurrency(poForm.total)}</Text>
                </View>
              )}

              <Text style={styles.label}>Notes</Text>
              <TextInput style={[styles.input, styles.textArea]} multiline value={poForm.notes} onChangeText={t => setPoForm({ ...poForm, notes: t })} />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setPoModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSavePO}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Item Modal */}
      <Modal visible={showItemModal} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalWrapper, { width: width - 32 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Item</Text>
              <TouchableOpacity onPress={() => setShowItemModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <SearchableDropdown
                items={approvedItemItems}
                selectedValue={currentPoItem.item_name}
                selectedLabel={currentPoItem.item_name}
                onSelect={(value, label, item) => {
                  setCurrentPoItem({
                    item_name: label,
                    quantity: '1',
                    unit: item?.unit || 'piece',
                    unit_price: item?.default_price || 0,
                  });
                }}
                placeholder="Search item..."
                label="Item"
                required={true}
              />

              <Text style={styles.label}>Quantity *</Text>
              <TextInput 
                style={styles.input} 
                keyboardType="numeric" 
                value={currentPoItem.quantity} 
                onChangeText={t => setCurrentPoItem({ ...currentPoItem, quantity: t })} 
              />

              <Text style={styles.label}>Unit</Text>
              <TextInput 
                style={styles.input} 
                value={currentPoItem.unit} 
                onChangeText={t => setCurrentPoItem({ ...currentPoItem, unit: t })} 
              />

              <Text style={styles.label}>Unit Price *</Text>
              <TextInput 
                style={styles.input} 
                keyboardType="numeric" 
                value={currentPoItem.unit_price.toString()} 
                onChangeText={t => setCurrentPoItem({ ...currentPoItem, unit_price: t })} 
              />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowItemModal(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={addPoItem}>
                  <Text style={styles.saveBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* View Order Modal */}
      <Modal visible={viewModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order {viewingPO?.order_number}</Text>
              <TouchableOpacity onPress={() => setViewModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            {viewingPO && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.viewSection}><Text style={styles.viewLabel}>Supplier:</Text><Text style={styles.viewValue}>{viewingPO.supplier_name}</Text></View>
                <View style={styles.viewSection}><Text style={styles.viewLabel}>Project:</Text><Text style={styles.viewValue}>{viewingPO.project_name}</Text></View>
                <View style={styles.viewSection}><Text style={styles.viewLabel}>Order Date:</Text><Text style={styles.viewValue}>{formatDate(viewingPO.order_date)}</Text></View>
                <View style={styles.viewSection}><Text style={styles.viewLabel}>Expected Delivery:</Text><Text style={styles.viewValue}>{formatDate(viewingPO.expected_date) || 'Not specified'}</Text></View>
                
                <Text style={styles.viewSubtitle}>Items</Text>
                {viewingPO.items.map((item, idx) => (
                  <View key={idx} style={styles.viewItemRow}>
                    <Text style={styles.viewItemName}>{item.item_name}</Text>
                    <Text style={styles.viewItemDetail}>{item.quantity} × {formatCurrency(item.unit_price)} = {formatCurrency(item.amount)}</Text>
                  </View>
                ))}
                
                <View style={styles.viewTotals}>
                  <Text style={styles.viewTotalLine}>Subtotal: {formatCurrency(viewingPO.subtotal)}</Text>
                  <Text style={styles.viewTotalLine}>VAT: {formatCurrency(viewingPO.vat)}</Text>
                  <Text style={styles.viewGrandTotal}>Total: {formatCurrency(viewingPO.total)}</Text>
                </View>
                
                <TouchableOpacity style={styles.printModalBtn} onPress={() => printPO(viewingPO)}>
                  <Text style={styles.printModalBtnText}>🖨️ Print</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Supplier Modal */}
      <Modal visible={supplierModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSupplier ? 'Edit' : 'New'} Supplier</Text>
              <TouchableOpacity onPress={() => setSupplierModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Company Name *</Text><TextInput style={styles.input} value={supplierForm.name} onChangeText={t => setSupplierForm({ ...supplierForm, name: t })} />
              <Text style={styles.label}>KRA PIN</Text><TextInput style={styles.input} value={supplierForm.kra_pin} onChangeText={t => setSupplierForm({ ...supplierForm, kra_pin: t })} />
              <Text style={styles.label}>Phone *</Text><TextInput style={styles.input} keyboardType="phone-pad" value={supplierForm.phone} onChangeText={t => setSupplierForm({ ...supplierForm, phone: t })} />
              <Text style={styles.label}>Email</Text><TextInput style={styles.input} keyboardType="email-address" value={supplierForm.email} onChangeText={t => setSupplierForm({ ...supplierForm, email: t })} />
              <Text style={styles.label}>Address</Text><TextInput style={styles.input} value={supplierForm.address} onChangeText={t => setSupplierForm({ ...supplierForm, address: t })} />
              <Text style={styles.label}>Contact Person</Text><TextInput style={styles.input} value={supplierForm.contact_person} onChangeText={t => setSupplierForm({ ...supplierForm, contact_person: t })} />
              <Text style={styles.label}>Payment Terms</Text><TextInput style={styles.input} value={supplierForm.payment_terms} onChangeText={t => setSupplierForm({ ...supplierForm, payment_terms: t })} />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setSupplierModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSupplier}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Approved Item Modal */}
      <Modal visible={approvedItemModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingApprovedItem ? 'Edit' : 'New'} Approved Item</Text>
              <TouchableOpacity onPress={() => setApprovedItemModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Item Name *</Text><TextInput style={styles.input} value={approvedItemForm.name} onChangeText={t => setApprovedItemForm({ ...approvedItemForm, name: t })} />
              <Text style={styles.label}>Category *</Text><TextInput style={styles.input} value={approvedItemForm.category} onChangeText={t => setApprovedItemForm({ ...approvedItemForm, category: t })} />
              <Text style={styles.label}>Unit</Text>
              <TouchableOpacity style={styles.selectButton} onPress={() => {
                Alert.alert('Select Unit', 'Choose unit', ['piece', 'kg', 'liter', 'meter', 'box', 'pack'].map(u => ({ text: u, onPress: () => setApprovedItemForm({ ...approvedItemForm, unit: u }) })));
              }}><Text style={styles.selectedText}>{approvedItemForm.unit}</Text><Text style={styles.dropdownArrow}>▼</Text></TouchableOpacity>
              <Text style={styles.label}>Default Price ({currencySymbol}) *</Text><TextInput style={styles.input} keyboardType="numeric" value={approvedItemForm.default_price.toString()} onChangeText={t => setApprovedItemForm({ ...approvedItemForm, default_price: parseFloat(t) || 0 })} />
              <Text style={styles.label}>Description</Text><TextInput style={[styles.input, styles.textArea]} multiline value={approvedItemForm.description} onChangeText={t => setApprovedItemForm({ ...approvedItemForm, description: t })} />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setApprovedItemModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveApprovedItem}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Supply Modal */}
      <Modal visible={supplyModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingSupply ? 'Edit' : 'New'} Supply</Text>
              <TouchableOpacity onPress={() => setSupplyModalVisible(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <SearchableDropdown
                items={supplierItems}
                selectedValue={supplyForm.supplier_id}
                selectedLabel={supplyForm.supplier_name}
                onSelect={(value, label) => setSupplyForm({ ...supplyForm, supplier_id: value, supplier_name: label })}
                placeholder="Select supplier..."
                label="Supplier"
                required={true}
              />

              <SearchableDropdown
                items={projectItems}
                selectedValue={supplyForm.project_id}
                selectedLabel={supplyForm.project_name}
                onSelect={(value, label) => setSupplyForm({ ...supplyForm, project_id: value, project_name: label })}
                placeholder="Select project..."
                label="Project"
                required={true}
              />

              <DatePicker
                value={supplyForm.date}
                onChange={(date) => setSupplyForm({ ...supplyForm, date: date })}
                label="Date"
              />

              <SearchableDropdown
                items={approvedItemItems}
                selectedValue={supplyForm.item_id}
                selectedLabel={supplyForm.item_name}
                onSelect={(value, label, item) => {
                  setSupplyForm({ 
                    ...supplyForm, 
                    item_id: value, 
                    item_name: label,
                    unit: item?.unit || 'piece',
                    unit_price: item?.default_price || 0
                  });
                }}
                placeholder="Search item..."
                label="Item"
                required={true}
              />

              <Text style={styles.label}>Quantity *</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={supplyForm.quantity.toString()} onChangeText={t => {
                const qty = parseFloat(t) || 0;
                const total = qty * supplyForm.unit_price;
                setSupplyForm({ ...supplyForm, quantity: qty, total_amount: total, vat: total * 0.16 });
              }} />

              <Text style={styles.label}>Unit Price</Text>
              <TextInput style={styles.input} keyboardType="numeric" value={supplyForm.unit_price.toString()} onChangeText={t => {
                const price = parseFloat(t) || 0;
                const total = supplyForm.quantity * price;
                setSupplyForm({ ...supplyForm, unit_price: price, total_amount: total, vat: total * 0.16 });
              }} />

              {supplyForm.quantity > 0 && supplyForm.unit_price > 0 && (
                <View style={styles.totalsCard}>
                  <Text style={styles.totalLine}>Subtotal: {formatCurrency(supplyForm.total_amount)}</Text>
                  <Text style={styles.totalLine}>VAT: {formatCurrency(supplyForm.vat)}</Text>
                  <Text style={styles.grandTotal}>Total: {formatCurrency(supplyForm.total_amount + supplyForm.vat)}</Text>
                </View>
              )}

              <Text style={styles.label}>Delivery Note</Text>
              <TextInput style={styles.input} value={supplyForm.delivery_note} onChangeText={t => setSupplyForm({ ...supplyForm, delivery_note: t })} />
              
              <Text style={styles.label}>Notes</Text>
              <TextInput style={[styles.input, styles.textArea]} multiline value={supplyForm.notes} onChangeText={t => setSupplyForm({ ...supplyForm, notes: t })} />
              
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setSupplyModalVisible(false)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSupply}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  
  tabsScroll: { backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' },
  tabsContainer: { flexDirection: 'row', paddingHorizontal: 12, gap: 4 },
  tab: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: '#f59e0b' },
  tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  activeTabText: { color: '#f59e0b', fontWeight: '600' },

  tabContent: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  headerButtons: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
  clearButton: { backgroundColor: '#ef4444', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  clearButtonText: { color: '#fff', fontSize: 11, fontWeight: '500' },
  addButton: { backgroundColor: '#f59e0b', width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  addButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  countText: { color: '#64748b', fontSize: 12, marginBottom: 12 },

  searchContainer: { marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 12, marginRight: 6, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 7 },
  clearIcon: { color: '#64748b', fontSize: 12, paddingHorizontal: 6 },

  card: { backgroundColor: '#1e293b', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { color: '#fff', fontSize: 14, fontWeight: 'bold', flex: 1 },
  cardDetail: { color: '#64748b', fontSize: 12, marginBottom: 2 },
  cardAmount: { color: '#f59e0b', fontSize: 13, fontWeight: 'bold', marginTop: 4 },
  cardActions: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  cardActionIcons: { flexDirection: 'row', gap: 12 },
  editIcon: { fontSize: 14, color: '#3b82f6' },
  deleteIcon: { fontSize: 14, color: '#ef4444' },
  
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  orderedBadge: { backgroundColor: '#f59e0b20' },
  suppliedBadge: { backgroundColor: '#10b98120' },
  paidBadge: { backgroundColor: '#3b82f620' },
  statusText: { fontSize: 10, fontWeight: '600', color: '#fff' },
  
  viewBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  viewBtnText: { color: '#fff', fontSize: 11 },
  printBtn: { backgroundColor: '#64748b', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  printBtnText: { color: '#fff', fontSize: 11 },
  editBtn: { backgroundColor: '#334155', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  editBtnText: { color: '#94a3b8', fontSize: 11 },
  supplyBtn: { backgroundColor: '#10b981', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  supplyBtnText: { color: '#fff', fontSize: 11 },
  payBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  payBtnText: { color: '#fff', fontSize: 11 },
  deleteBtn: { backgroundColor: '#ef4444', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 },
  deleteBtnText: { color: '#fff', fontSize: 11 },

  paidBadgeSmall: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#ef444420', marginTop: 6 },
  paidBadgeSmallActive: { backgroundColor: '#10b98120' },
  paidBadgeText: { fontSize: 10, fontWeight: '500', color: '#ef4444' },

  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 8, opacity: 0.5 },
  emptyText: { color: '#64748b', fontSize: 12 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },

  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 10, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 60, textAlignVertical: 'top' },

  selectButton: { backgroundColor: '#334155', borderRadius: 8, padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#475569' },
  selectedText: { color: '#fff', fontSize: 14 },
  placeholderText: { color: '#64748b', fontSize: 14 },
  dropdownArrow: { color: '#94a3b8', fontSize: 12 },

  addItemButton: { backgroundColor: '#f59e0b', borderRadius: 8, padding: 12, alignItems: 'center', marginBottom: 12 },
  addItemButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },

  itemListRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#334155', padding: 10, borderRadius: 8, marginBottom: 6 },
  itemName: { color: '#fff', fontSize: 13, flex: 1 },
  itemQtyText: { color: '#94a3b8', fontSize: 12, fontFamily: 'monospace' },
  removeItemText: { color: '#ef4444', fontSize: 16, fontWeight: 'bold', paddingHorizontal: 10 },

  totalsCard: { backgroundColor: '#334155', borderRadius: 8, padding: 12, marginVertical: 12 },
  totalLine: { color: '#cbd5e1', fontSize: 12, marginBottom: 4 },
  grandTotal: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#475569' },

  modalActions: { flexDirection: 'row', gap: 12, marginTop: 16, marginBottom: 20 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14 },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  viewSection: { marginBottom: 12 },
  viewLabel: { color: '#64748b', fontSize: 11, marginBottom: 2 },
  viewValue: { color: '#fff', fontSize: 13 },
  viewSubtitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginTop: 12, marginBottom: 8 },
  viewItemRow: { backgroundColor: '#334155', padding: 10, borderRadius: 8, marginBottom: 6 },
  viewItemName: { color: '#fff', fontSize: 13, marginBottom: 4 },
  viewItemDetail: { color: '#94a3b8', fontSize: 11 },
  viewTotals: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#334155', alignItems: 'flex-end' },
  viewTotalLine: { color: '#cbd5e1', fontSize: 12, marginBottom: 4 },
  viewGrandTotal: { color: '#f59e0b', fontSize: 16, fontWeight: 'bold', marginTop: 4 },
  printModalBtn: { backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 16 },
  printModalBtnText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
});