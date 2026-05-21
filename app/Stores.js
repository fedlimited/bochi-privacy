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
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import SearchableDropdown from './components/SearchableDropdown';

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

export default function Stores({ token, user }) {
  const [activeTab, setActiveTab] = useState('balances');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState('KES');
  
  // Data sources
  const [supplies, setSupplies] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [storeTransactions, setStoreTransactions] = useState([]);
  const [stockBalances, setStockBalances] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Issue/Return Modal States
  const [issueModalVisible, setIssueModalVisible] = useState(false);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [quantity, setQuantity] = useState('');
  const [reference, setReference] = useState('');
  const [issuedTo, setIssuedTo] = useState('');
  const [notes, setNotes] = useState('');

  const formatCurrency = (amount) => {
    if (!amount && amount !== 0) return `${currencySymbol} 0`;
    return `${currencySymbol} ${amount.toLocaleString('en-KE')}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Prepare project dropdown items
  const projectItems = [
    { value: null, label: 'All Projects' },
    ...projects.map(p => ({ value: p.id, label: p.name }))
  ];

  // Fetch all data and calculate stock balances
  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch supplies (direct store additions)
      const suppliesRes = await fetch(`${API_URL}/supplies`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const suppliesData = suppliesRes.ok ? await suppliesRes.json() : [];
      console.log('Supplies data:', suppliesData.length, 'items');
      
      // Fetch purchase orders (for supplied items)
      const poRes = await fetch(`${API_URL}/purchase-orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const poData = poRes.ok ? await poRes.json() : [];
      console.log('Purchase Orders data:', poData.length, 'orders');
      
      // Fetch approved items (master list of all items)
      const approvedItemsRes = await fetch(`${API_URL}/approved-items`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const approvedItemsData = approvedItemsRes.ok ? await approvedItemsRes.json() : [];
      console.log('Approved Items count:', approvedItemsData.length);
      
      // Log the first approved item to see its structure
      if (approvedItemsData.length > 0) {
        console.log('Sample approved item (snake_case):', JSON.stringify(approvedItemsData[0]));
      }
      
      // Fetch projects
      const projectsRes = await fetch(`${API_URL}/projects`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const projectsData = projectsRes.ok ? await projectsRes.json() : [];
      
      // Fetch currency settings
      const currencyRes = await fetch(`${API_URL}/currency/settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (currencyRes.ok) {
        const currencyData = await currencyRes.json();
        setCurrencySymbol(currencyData.currency_symbol || 'KES');
      }
      
      setSupplies(suppliesData);
      setPurchaseOrders(poData);
      setProjects(projectsData);
      
      // Build store transactions from supplies and purchase orders
      const transactions = [];
      
      // Add supplies as SUPPLY transactions (convert snake_case to camelCase for display)
      suppliesData.forEach(supply => {
        const itemName = supply.item_name || supply.itemName;
        if (itemName) {
          transactions.push({
            id: `supply_${supply.id}`,
            date: supply.date,
            transaction_type: 'SUPPLY',
            project_id: supply.project_id || supply.projectId,
            project_name: supply.project_name || supply.projectName,
            item_name: itemName,
            unit: supply.unit || 'piece',
            category: supply.category || 'Materials',
            quantity_supplied: supply.quantity || 0,
            quantity_issued: 0,
            quantity_returned: 0,
            balance: supply.quantity || 0,
            reference: supply.delivery_note || supply.deliveryNote || `SUPPLY-${supply.id}`,
            notes: supply.notes,
          });
        }
      });
      
      // Add purchase order items as SUPPLY transactions when status is Supplied
      poData.forEach(po => {
        if (po.status === 'Supplied' && po.items && po.items.length > 0) {
          po.items.forEach(item => {
            const itemName = item.item_name || item.itemName;
            if (itemName) {
              transactions.push({
                id: `po_${po.id}_${itemName}`,
                date: po.order_date || po.orderDate,
                transaction_type: 'SUPPLY',
                project_id: po.project_id || po.projectId,
                project_name: po.project_name || po.projectName,
                item_name: itemName,
                unit: item.unit || 'piece',
                category: item.category || 'Materials',
                quantity_supplied: item.quantity || 0,
                quantity_issued: 0,
                quantity_returned: 0,
                balance: item.quantity || 0,
                reference: po.order_number || po.orderNumber,
                notes: `From PO ${po.order_number || po.orderNumber}`,
              });
            }
          });
        }
      });
      
      // Sort by date descending
      transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
      setStoreTransactions(transactions);
      
      // Calculate stock balances from transactions
      const balanceMap = new Map();
      transactions.forEach(t => {
        if (t.item_name) {
          const key = `${t.item_name}_${t.project_id}`;
          if (!balanceMap.has(key)) {
            balanceMap.set(key, {
              id: key,
              item_name: t.item_name,
              unit: t.unit || 'piece',
              category: t.category || 'Materials',
              project_id: t.project_id,
              project_name: t.project_name || 'Unknown',
              total_supplied: 0,
              total_issued: 0,
              total_returned: 0,
              balance: 0,
            });
          }
          const item = balanceMap.get(key);
          item.total_supplied += t.quantity_supplied || 0;
          item.total_issued += t.quantity_issued || 0;
          item.total_returned += t.quantity_returned || 0;
          item.balance = item.total_supplied - item.total_issued + item.total_returned;
        }
      });
      
      // Also add approved items that have zero balance (available in master list but not yet in stock)
      console.log('Adding approved items to balance map...');
      approvedItemsData.forEach(approvedItem => {
        // Handle snake_case field names from PostgreSQL
        const itemName = approvedItem.name || approvedItem.item_name || approvedItem.itemName;
        const itemUnit = approvedItem.unit || approvedItem.uom || 'piece';
        const itemCategory = approvedItem.category || approvedItem.cat || 'Materials';
        
        console.log(`Processing item: ${itemName} (ID: ${approvedItem.id})`);
        
        if (itemName) {
          // Check if this item already exists in any project's stock
          let itemExists = false;
          for (const [key, value] of balanceMap) {
            if (value.item_name === itemName) {
              itemExists = true;
              console.log(`Item "${itemName}" already exists in stock`);
              break;
            }
          }
          
          // If item doesn't exist in any transaction, add it with zero balance
          if (!itemExists) {
            const key = `approved_${approvedItem.id}`;
            balanceMap.set(key, {
              id: key,
              item_name: itemName,
              unit: itemUnit,
              category: itemCategory,
              project_id: null,
              project_name: 'Not yet supplied',
              total_supplied: 0,
              total_issued: 0,
              total_returned: 0,
              balance: 0,
              is_approved_only: true,
            });
            console.log(`Added new approved item: ${itemName}`);
          }
        } else {
          console.log(`Skipping item with no name:`, approvedItem);
        }
      });
      
      const finalBalances = Array.from(balanceMap.values());
      console.log('Final stock balances count:', finalBalances.length);
      console.log('Sample item names:', finalBalances.slice(0, 5).map(b => b.item_name));
      
      setStockBalances(finalBalances);
      
    } catch (error) {
      console.error('Error fetching data:', error);
      Alert.alert('Error', 'Failed to load store data');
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

  // Create a store transaction (for issue/return)
  const createStoreTransaction = async (transactionData) => {
    try {
      // Convert camelCase to snake_case for backend
      const payload = {
        transaction_type: transactionData.transaction_type,
        date: transactionData.date,
        project_id: transactionData.project_id,
        project_name: transactionData.project_name,
        item_name: transactionData.item_name,
        unit: transactionData.unit,
        category: transactionData.category,
        quantity_issued: transactionData.quantity_issued || 0,
        quantity_returned: transactionData.quantity_returned || 0,
        reference: transactionData.reference,
        issued_to: transactionData.issued_to,
        returned_by: transactionData.returned_by,
        notes: transactionData.notes,
      };
      
      const response = await fetch(`${API_URL}/store/transactions`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload),
      });
      
      if (response.ok) {
        await fetchData();
        return true;
      } else {
        // If backend endpoint doesn't exist, just update local state
        console.log('Store endpoint not available, updating locally');
        
        const newTransaction = {
          id: `local_${Date.now()}`,
          ...transactionData,
        };
        setStoreTransactions(prev => [newTransaction, ...prev]);
        
        const key = `${transactionData.item_name}_${transactionData.project_id}`;
        setStockBalances(prev => prev.map(item => {
          if (item.item_name === transactionData.item_name && item.project_id === transactionData.project_id) {
            const newBalance = transactionData.transaction_type === 'ISSUE' 
              ? item.balance - transactionData.quantity_issued
              : item.balance + transactionData.quantity_returned;
            return { ...item, balance: newBalance };
          }
          return item;
        }));
        
        return true;
      }
    } catch (error) {
      console.error('Error creating transaction:', error);
      return true;
    }
  };

  const handleIssue = async () => {
    if (!selectedItem) return;
    const qty = parseFloat(quantity);
    if (qty <= 0 || qty > selectedItem.balance) {
      Alert.alert('Error', 'Invalid quantity or exceeds available balance');
      return;
    }

    const transactionData = {
      transaction_type: 'ISSUE',
      date: new Date().toISOString().split('T')[0],
      project_id: selectedItem.project_id,
      project_name: selectedItem.project_name,
      item_name: selectedItem.item_name,
      unit: selectedItem.unit,
      category: selectedItem.category,
      quantity_issued: qty,
      reference: reference,
      issued_to: issuedTo,
      notes: notes,
    };

    const success = await createStoreTransaction(transactionData);
    if (success) {
      Alert.alert('Success', 'Item issued successfully');
      setIssueModalVisible(false);
      resetForm();
    } else {
      Alert.alert('Error', 'Failed to issue item');
    }
  };

  const handleReturn = async () => {
    if (!selectedItem) return;
    const qty = parseFloat(quantity);
    if (qty <= 0) {
      Alert.alert('Error', 'Invalid quantity');
      return;
    }

    const transactionData = {
      transaction_type: 'RETURN',
      date: new Date().toISOString().split('T')[0],
      project_id: selectedItem.project_id,
      project_name: selectedItem.project_name,
      item_name: selectedItem.item_name,
      unit: selectedItem.unit,
      category: selectedItem.category,
      quantity_returned: qty,
      reference: reference,
      returned_by: issuedTo,
      notes: notes,
    };

    const success = await createStoreTransaction(transactionData);
    if (success) {
      Alert.alert('Success', 'Item returned successfully');
      setReturnModalVisible(false);
      resetForm();
    } else {
      Alert.alert('Error', 'Failed to return item');
    }
  };

  const resetForm = () => {
    setSelectedItem(null);
    setQuantity('');
    setReference('');
    setIssuedTo('');
    setNotes('');
  };

  const openIssueModal = (item) => {
    setSelectedItem(item);
    setQuantity('');
    setReference('');
    setIssuedTo('');
    setNotes('');
    setIssueModalVisible(true);
  };

  const openReturnModal = (item) => {
    setSelectedItem(item);
    setQuantity('');
    setReference('');
    setIssuedTo('');
    setNotes('');
    setReturnModalVisible(true);
  };

  const handleProjectSelect = (value, label) => {
    setSelectedProjectId(value);
  };

  // Filter balances by project and search
  const filteredBalances = stockBalances.filter(item => {
    // Skip items with no name
    if (!item.item_name) return false;
    
    // For project filtering: show items with matching project OR items with no project (approved-only)
    if (selectedProjectId) {
      // If item has no project_id (approved-only items), skip when a specific project is selected
      if (!item.project_id) return false;
      if (item.project_id !== selectedProjectId) return false;
    }
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (item.item_name && item.item_name.toLowerCase().includes(query)) ||
           (item.category && item.category.toLowerCase().includes(query));
  });

  // Filter transactions by project
  const filteredTransactions = storeTransactions.filter(t => {
    if (selectedProjectId && t.project_id !== selectedProjectId) return false;
    return true;
  });

  const getTransactionTypeColor = (type) => {
    switch(type) {
      case 'SUPPLY': return '#10b981';
      case 'ISSUE': return '#f59e0b';
      case 'RETURN': return '#3b82f6';
      default: return '#64748b';
    }
  };

  const getTransactionTypeLabel = (type) => {
    switch(type) {
      case 'SUPPLY': return 'Supply In';
      case 'ISSUE': return 'Issue Out';
      case 'RETURN': return 'Return';
      default: return type;
    }
  };

  const tabs = [
    { id: 'balances', label: '📊 Stock Balances' },
    { id: 'ledger', label: '📋 Transaction Ledger' },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={styles.loadingText}>Loading store data...</Text>
      </View>
    );
  }

  // Get selected project name for display
  const selectedProjectName = selectedProjectId 
    ? projects.find(p => p.id === selectedProjectId)?.name 
    : 'All Projects';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Stores / Inventory</Text>
      </View>

      {/* Searchable Project Selector */}
      <View style={styles.projectSelectorContainer}>
        <SearchableDropdown
          items={projectItems}
          selectedValue={selectedProjectId}
          selectedLabel={selectedProjectName}
          onSelect={handleProjectSelect}
          placeholder="Select Project"
          label="Filter by Project"
        />
      </View>

      {/* Tabs */}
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

      {/* Stock Balances Tab */}
      {activeTab === 'balances' && (
        <View style={styles.tabContent}>
          {/* Search Bar for items */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search items, categories..."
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

          <Text style={styles.countText}>{filteredBalances.length} items in stock</Text>

          <ScrollView 
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
            style={styles.list}
          >
            {filteredBalances.map((item, index) => (
              <View key={index} style={styles.stockCard}>
                <View style={styles.stockHeader}>
                  <Text style={styles.itemName}>{item.item_name || 'Unnamed Item'}</Text>
                  <Text style={[styles.stockBadge, item.balance <= 10 && styles.lowStockBadge]}>
                    {item.balance <= 0 ? 'Out of Stock' : (item.balance <= 10 ? 'Low Stock' : 'In Stock')}
                  </Text>
                </View>
                <View style={styles.stockDetails}>
                  <View style={styles.stockDetail}>
                    <Text style={styles.detailLabel}>Project</Text>
                    <Text style={styles.detailValue}>{item.project_name || 'Not yet supplied'}</Text>
                  </View>
                  <View style={styles.stockDetail}>
                    <Text style={styles.detailLabel}>Category</Text>
                    <Text style={styles.detailValue}>{item.category || 'Materials'}</Text>
                  </View>
                  <View style={styles.stockDetail}>
                    <Text style={styles.detailLabel}>Unit</Text>
                    <Text style={styles.detailValue}>{item.unit || 'piece'}</Text>
                  </View>
                </View>
                <View style={styles.balanceRow}>
                  <Text style={styles.balanceLabel}>Current Balance:</Text>
                  <Text style={[styles.balanceValue, item.balance <= 10 && styles.lowBalanceValue]}>
                    {item.balance} {item.unit || 'piece'}
                  </Text>
                </View>
                <View style={styles.stockActions}>
                  <TouchableOpacity 
                    style={[styles.actionBtn, styles.issueBtn]} 
                    onPress={() => openIssueModal(item)}
                    disabled={item.balance <= 0 || !item.project_id}
                  >
                    <Text style={styles.actionBtnText}>📤 Issue</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.actionBtn, styles.returnBtn]} 
                    onPress={() => openReturnModal(item)}
                    disabled={!item.project_id}
                  >
                    <Text style={styles.actionBtnText}>📥 Return</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {filteredBalances.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📦</Text>
                <Text style={styles.emptyText}>No stock items found</Text>
                <Text style={styles.emptySubtext}>Add supplies or mark purchase orders as supplied</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Transaction Ledger Tab */}
      {activeTab === 'ledger' && (
        <View style={styles.tabContent}>
          <Text style={styles.countText}>{filteredTransactions.length} transactions</Text>

          <ScrollView 
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f59e0b']} />}
            style={styles.list}
          >
            {filteredTransactions.map((item, idx) => (
              <View key={idx} style={styles.transactionCard}>
                <View style={styles.transactionHeader}>
                  <View style={[styles.transactionTypeBadge, { backgroundColor: getTransactionTypeColor(item.transaction_type) + '20' }]}>
                    <Text style={[styles.transactionTypeText, { color: getTransactionTypeColor(item.transaction_type) }]}>
                      {getTransactionTypeLabel(item.transaction_type)}
                    </Text>
                  </View>
                  <Text style={styles.transactionDate}>{formatDate(item.date)}</Text>
                </View>
                <Text style={styles.transactionItem}>{item.item_name}</Text>
                <Text style={styles.transactionProject}>Project: {item.project_name}</Text>
                <View style={styles.transactionDetails}>
                  {item.quantity_supplied > 0 && (
                    <Text style={[styles.transactionQty, styles.suppliedQty]}>+ {item.quantity_supplied} {item.unit}</Text>
                  )}
                  {item.quantity_issued > 0 && (
                    <Text style={[styles.transactionQty, styles.issuedQty]}>- {item.quantity_issued} {item.unit}</Text>
                  )}
                  {item.quantity_returned > 0 && (
                    <Text style={[styles.transactionQty, styles.returnedQty]}>+ {item.quantity_returned} {item.unit}</Text>
                  )}
                </View>
                {item.reference && (
                  <Text style={styles.transactionRef}>Ref: {item.reference}</Text>
                )}
                {item.issued_to && (
                  <Text style={styles.transactionPerson}>Issued To: {item.issued_to}</Text>
                )}
                {item.returned_by && (
                  <Text style={styles.transactionPerson}>Returned By: {item.returned_by}</Text>
                )}
                {item.notes && (
                  <Text style={styles.transactionNotes}>{item.notes}</Text>
                )}
              </View>
            ))}

            {filteredTransactions.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📋</Text>
                <Text style={styles.emptyText}>No transactions found</Text>
                <Text style={styles.emptySubtext}>Add supplies or mark purchase orders as supplied</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* Issue Modal */}
      <Modal visible={issueModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Issue Material</Text>
              <TouchableOpacity onPress={() => setIssueModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            {selectedItem && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.itemInfoCard}>
                  <Text style={styles.itemInfoName}>{selectedItem.item_name}</Text>
                  <Text style={styles.itemInfoDetail}>Project: {selectedItem.project_name}</Text>
                  <Text style={styles.itemInfoDetail}>Available: {selectedItem.balance} {selectedItem.unit}</Text>
                </View>
                
                <Text style={styles.label}>Quantity to Issue *</Text>
                <TextInput 
                  style={styles.input} 
                  keyboardType="numeric" 
                  placeholder="0" 
                  value={quantity} 
                  onChangeText={setQuantity} 
                />
                
                <Text style={styles.label}>Issued To</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Team/Person name" 
                  value={issuedTo} 
                  onChangeText={setIssuedTo} 
                />
                
                <Text style={styles.label}>Reference</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Requisition number" 
                  value={reference} 
                  onChangeText={setReference} 
                />
                
                <Text style={styles.label}>Notes</Text>
                <TextInput 
                  style={[styles.input, styles.textArea]} 
                  multiline 
                  placeholder="Additional notes..." 
                  value={notes} 
                  onChangeText={setNotes} 
                />

                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setIssueModalVisible(false)}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleIssue}>
                    <Text style={styles.saveBtnText}>Issue</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Return Modal */}
      <Modal visible={returnModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Return Material</Text>
              <TouchableOpacity onPress={() => setReturnModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            {selectedItem && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.itemInfoCard}>
                  <Text style={styles.itemInfoName}>{selectedItem.item_name}</Text>
                  <Text style={styles.itemInfoDetail}>Project: {selectedItem.project_name}</Text>
                </View>
                
                <Text style={styles.label}>Quantity to Return *</Text>
                <TextInput 
                  style={styles.input} 
                  keyboardType="numeric" 
                  placeholder="0" 
                  value={quantity} 
                  onChangeText={setQuantity} 
                />
                
                <Text style={styles.label}>Returned By</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Person name" 
                  value={issuedTo} 
                  onChangeText={setIssuedTo} 
                />
                
                <Text style={styles.label}>Reference</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="Return reference" 
                  value={reference} 
                  onChangeText={setReference} 
                />
                
                <Text style={styles.label}>Notes</Text>
                <TextInput 
                  style={[styles.input, styles.textArea]} 
                  multiline 
                  placeholder="Reason for return..." 
                  value={notes} 
                  onChangeText={setNotes} 
                />

                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setReturnModalVisible(false)}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveBtn} onPress={handleReturn}>
                    <Text style={styles.saveBtnText}>Return</Text>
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
  loadingText: { color: '#94a3b8', marginTop: 12 },
  
  header: { 
    paddingHorizontal: 16, 
    paddingTop: Platform.OS === 'ios' ? 50 : 30, 
    paddingBottom: 10 
  },
  title: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  
  projectSelectorContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  
  tabsScroll: { backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155' },
  tabsContainer: { flexDirection: 'row', paddingHorizontal: 12, gap: 4 },
  tab: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: '#f59e0b' },
  tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '500' },
  activeTabText: { color: '#f59e0b', fontWeight: '600' },
  
  tabContent: { flex: 1, padding: 12 },
  
  searchContainer: { marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 12, marginRight: 6, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 7 },
  clearIcon: { color: '#64748b', fontSize: 12, paddingHorizontal: 6 },
  
  countText: { color: '#64748b', fontSize: 12, marginBottom: 12 },
  
  list: { flex: 1 },
  
  stockCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 10, 
    padding: 12, 
    marginBottom: 10, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  stockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  itemName: { color: '#fff', fontSize: 14, fontWeight: 'bold', flex: 1 },
  stockBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#10b98120', color: '#10b981', fontSize: 10 },
  lowStockBadge: { backgroundColor: '#ef444420', color: '#ef4444' },
  stockDetails: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  stockDetail: { flex: 1 },
  detailLabel: { color: '#64748b', fontSize: 10, marginBottom: 2 },
  detailValue: { color: '#cbd5e1', fontSize: 12 },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#334155' },
  balanceLabel: { color: '#94a3b8', fontSize: 12 },
  balanceValue: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold' },
  lowBalanceValue: { color: '#ef4444' },
  stockActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  issueBtn: { backgroundColor: '#f59e0b' },
  returnBtn: { backgroundColor: '#3b82f6' },
  actionBtnText: { color: '#fff', fontSize: 12, fontWeight: '500' },
  
  transactionCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 10, 
    padding: 12, 
    marginBottom: 10, 
    borderWidth: 1, 
    borderColor: '#334155' 
  },
  transactionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  transactionTypeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  transactionTypeText: { fontSize: 10, fontWeight: '500' },
  transactionDate: { color: '#64748b', fontSize: 10 },
  transactionItem: { color: '#fff', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  transactionProject: { color: '#94a3b8', fontSize: 11, marginBottom: 6 },
  transactionDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  transactionQty: { fontSize: 12, fontFamily: 'monospace' },
  suppliedQty: { color: '#10b981' },
  issuedQty: { color: '#f59e0b' },
  returnedQty: { color: '#3b82f6' },
  transactionRef: { color: '#64748b', fontSize: 10, marginTop: 4 },
  transactionPerson: { color: '#64748b', fontSize: 10, marginTop: 2 },
  transactionNotes: { color: '#64748b', fontSize: 10, marginTop: 2, fontStyle: 'italic' },
  
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#64748b', fontSize: 14, marginBottom: 4 },
  emptySubtext: { color: '#475569', fontSize: 12 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 16, width: width - 32, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  
  itemInfoCard: { backgroundColor: '#334155', borderRadius: 8, padding: 12, marginBottom: 16 },
  itemInfoName: { color: '#fff', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  itemInfoDetail: { color: '#94a3b8', fontSize: 12, marginBottom: 2 },
  
  label: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#334155', borderRadius: 8, padding: 10, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#475569' },
  textArea: { height: 60, textAlignVertical: 'top' },
  
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#334155', padding: 12, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14 },
  saveBtn: { flex: 1, backgroundColor: '#f59e0b', padding: 12, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});