import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Linking,
  Platform,
} from 'react-native';

export default function Help({ token, user }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [helpfulFeedback, setHelpfulFeedback] = useState({});
  const [expandedSections, setExpandedSections] = useState([]);

  const toggleFaq = (id) => {
    setExpandedFaq(expandedFaq === id ? null : id);
  };

  const toggleSection = (section) => {
    if (expandedSections.includes(section)) {
      setExpandedSections(expandedSections.filter(s => s !== section));
    } else {
      setExpandedSections([...expandedSections, section]);
    }
  };

  // ========== COMPLETE FAQ DATABASE (50+ FAQs) ==========
  const faqs = [
    // CRITICAL SETUP ORDER (High Priority)
    { id: 1, category: "⭐ CRITICAL - Setup Order", question: "What is the CORRECT order to set up my data to avoid empty dropdowns?", answer: "⚠️ THIS IS THE MOST IMPORTANT THING TO KNOW! Follow this exact order to avoid empty dropdowns: 1️⃣ Subcontractors → 2️⃣ Suppliers → 3️⃣ Approved Items → 4️⃣ Worker Categories → 5️⃣ Workers → 6️⃣ Projects. Each step depends on the previous one. If you skip a step, dropdowns will be empty!", priority: "high" },
    { id: 2, category: "⭐ CRITICAL - Setup Order", question: "Why are my dropdown menus empty when I try to create a purchase order?", answer: "This happens when you haven't set up Suppliers first! Purchase orders need to select a supplier from a dropdown. Solution: Go to Procurement → Suppliers tab → Add your suppliers first.", priority: "high" },
    { id: 3, category: "⭐ CRITICAL - Setup Order", question: "Why can't I see any workers when processing payroll?", answer: "You need to set up in this order: 1) Worker Categories (define job roles and day rates), 2) Workers (add workers and assign them to categories and projects). Only then will workers appear in payroll.", priority: "high" },
    { id: 4, category: "⭐ CRITICAL - Setup Order", question: "Why is my project not showing in dropdowns?", answer: "Projects must be created AND have 'Active' status to appear in dropdown menus. Go to Projects module → Check if your project exists and status is 'Active'.", priority: "high" },
    { id: 5, category: "⭐ CRITICAL - Setup Order", question: "What is the 6-step setup sequence I must follow?", answer: "📋 THE 6-STEP SEQUENCE: Step 1 - SUBCONTRACTORS, Step 2 - SUPPLIERS, Step 3 - APPROVED ITEMS, Step 4 - WORKER CATEGORIES, Step 5 - WORKERS, Step 6 - PROJECTS. Complete all 6 steps before creating any financial transactions!", priority: "high" },

    // Getting Started
    { id: 6, category: "Getting Started", question: "How do I create my first project?", answer: "Go to Projects module, tap 'Add Project', fill in the project name, client details, contract sum, start date, end date, and project manager. Tap 'Create' to save.", priority: "medium" },
    { id: 7, category: "Getting Started", question: "How do I set up worker categories?", answer: "In Payroll module, go to 'Categories' tab, tap 'Add Category'. Enter category name (e.g., Foreman, Mason, Labourer), set day rate, and choose a color.", priority: "medium" },
    { id: 8, category: "Getting Started", question: "What is the fastest way to get started with BOCHI?", answer: "⚡ QUICK START (30 minutes): 1) Load sample data from Settings → Load Sample Data, 2) Explore all modules, 3) Replace sample data with your own information.", priority: "high" },

    // Subcontractors
    { id: 9, category: "Subcontractors", question: "How do I manage subcontractors and payments?", answer: "The Subcontractors module has three tabs: 📋 Subcontractors List, 📄 Quotations, 💰 Payments & Balances. Contracted amount = sum of all quotations. Paid amount = expenses with category 'Subcontractor'. Balance = Contracted - Paid.", priority: "high" },
    { id: 10, category: "Subcontractors", question: "How do I create a quotation for a subcontractor?", answer: "Go to Subcontractors → Quotations tab, tap 'Add Quotation'. Select subcontractor, select project, enter description, amount, and date.", priority: "medium" },

    // Suppliers & Procurement
    { id: 11, category: "Suppliers & Procurement", question: "How do I register suppliers?", answer: "Go to Procurement → Suppliers tab, tap 'Add Supplier'. Enter supplier name, KRA PIN, phone, email, address, and payment terms.", priority: "high" },
    { id: 12, category: "Suppliers & Procurement", question: "How do I create a purchase order?", answer: "Go to Procurement → Purchase Orders, tap 'New Order'. Select supplier, choose project, add items with quantities. The system automatically calculates subtotal, VAT (16%), and total.", priority: "high" },
    { id: 13, category: "Suppliers & Procurement", question: "What happens when I mark an order as supplied?", answer: "🔔 AUTOMATION! When you tap 'Mark Supplied', the system automatically: 1) Creates a supply record, 2) Updates store inventory, 3) Creates store transaction, 4) Updates order status.", priority: "high" },

    // Approved Items
    { id: 14, category: "Approved Items", question: "What are Approved Items and why set them up early?", answer: "Approved Items are materials you buy regularly (cement, sand, steel, etc.). They must be PRE-APPROVED before being added to supplies or purchase orders. This is STEP 3 of setup!", priority: "high" },
    { id: 15, category: "Approved Items", question: "How do I add approved items?", answer: "Go to Procurement → Approved Items tab, tap 'Add Item'. Enter item name, category, unit, default price, and description.", priority: "medium" },

    // Stores & Inventory
    { id: 16, category: "Stores & Inventory", question: "How do I manage store inventory?", answer: "In Stores module, view stock balances: 📦 Supplied, 📤 Issued, ↩️ Returned, 📊 Current Balance. Low stock items (≤10 units) are highlighted in RED.", priority: "high" },
    { id: 17, category: "Stores & Inventory", question: "How do I issue materials to a worker?", answer: "In Stores module → Issues tab, tap 'New Issue'. Select project, item, quantity, and enter requisition number.", priority: "medium" },
    { id: 18, category: "Stores & Inventory", question: "Why is my store balance showing negative?", answer: "⚠️ Negative balance = more items issued than supplied! Common causes: Unrecorded supply, Incorrect issue quantity. Solution: Create a 'Return' transaction to correct the balance.", priority: "high" },

    // Payroll
    { id: 19, category: "Payroll", question: "How do I process weekly payroll?", answer: "Step-by-step: 1) Payroll → Payroll tab, 2) Select project, 3) Choose week, 4) Mark attendance, 5) System calculates gross pay, 6) Save as DRAFT, 7) Review, then APPROVE, 8) MARK AS PAID.", priority: "high" },
    { id: 20, category: "Payroll", question: "How are worker day rates determined?", answer: "Worker day rates come from their CATEGORY! Go to Payroll → Categories tab to set day rates. When you add a worker and select a category, they inherit that category's day rate.", priority: "high" },

    // Site Diary
    { id: 21, category: "Site Diary", question: "How do I use the Site Diary?", answer: "Record daily site activities: 📅 Date, 🏗️ Project, ☀️ Weather, 👷 Total workers, 📝 Activities, 🚜 Equipment, 📦 Materials, ⚠️ Challenges.", priority: "high" },
    { id: 22, category: "Site Diary", question: "What should I include in a site diary entry?", answer: "📋 COMPLETE ENTRY: Date, Weather, Total workers, Activities (with times), Equipment used, Materials consumed, Incidents, Challenges, Next day's plan.", priority: "high" },

    // Financial Management
    { id: 23, category: "Financial Management", question: "How do I record income from payment certificates?", answer: "In Income module, tap 'Add Income'. Select project, enter certificate number, gross amount, retention percentage, and amount received. System calculates retention and net payable automatically.", priority: "high" },
    { id: 24, category: "Financial Management", question: "How do I track expenses?", answer: "In Expenses module, tap 'Add Expense'. Select category: Subcontractor, Supplier, Payroll, Equipment, Transport, or Other. Enter description, amount, payment method.", priority: "high" },

    // VAT & Tax
    { id: 25, category: "VAT & Tax", question: "How do I generate VAT reports for KRA filing?", answer: "Go to VAT module or Reports → VAT Summary. Select date range and project filter. System calculates OUTPUT VAT (16% of gross income) and INPUT VAT (16% of expenses). Export CSV for KRA filing.", priority: "high" },
    { id: 26, category: "VAT & Tax", question: "How is VAT calculated in BOCHI?", answer: "BOCHI automatically calculates VAT at 16% on all financial transactions as per KRA regulations. No manual calculation needed!", priority: "high" },

    // Reports & Analytics
    { id: 27, category: "Reports & Analytics", question: "What reports are available?", answer: "📊 12+ COMPREHENSIVE REPORTS: Profit & Loss, Project Summary, Cash Flow, Expenses by Category, VAT Summary, Payroll Summary, Orders Report, Stores Ledger, Subcontractors Ledger, Suppliers Ledger, Income Ledger, Site Diary, and Executive Dashboard!", priority: "high" },
    { id: 28, category: "Reports & Analytics", question: "How do I filter reports by project?", answer: "Two ways: 1) GLOBAL FILTER - top-right corner of app, 2) REPORT-SPECIFIC FILTER - 'Filter by Project' at top of each report.", priority: "medium" },
    { id: 29, category: "Reports & Analytics", question: "What is the Executive Dashboard?", answer: "The Executive Dashboard provides KPI cards (Revenue, Expenses, Profit, Margin), Revenue vs Expenses trend, Profit margin analysis, Expense distribution, and Top performing projects.", priority: "high" },

    // Data Management
    { id: 30, category: "Data Management", question: "How do I backup my data?", answer: "Go to Settings module → Backup tab → Tap 'Backup Data'. Downloads a JSON file of ALL your data. To restore, tap 'Restore Data' and select your backup file.", priority: "high" },
    { id: 31, category: "Data Management", question: "How do I load sample data?", answer: "Settings module → 'Load Sample Data' button. Populates ALL modules with demonstration records. Perfect for testing and learning!", priority: "medium" },

    // Troubleshooting
    { id: 32, category: "Troubleshooting", question: "Why can't I see my projects in dropdown menus?", answer: "Two requirements: 1) Project must exist, 2) Project status must be 'Active'. Edit project to change status to 'Active'.", priority: "high" },
    { id: 33, category: "Troubleshooting", question: "Why isn't my report showing any data?", answer: "CHECK THESE FILTERS: 1) Global project filter, 2) Report-specific project filter, 3) Date range filters, 4) Search box. Clear filters to see all data.", priority: "high" },

    // User Management
    { id: 34, category: "User Management", question: "How do I add new users to my company?", answer: "Only ADMIN users can add users. Go to Settings → Users → Add User. Enter name, email, password, role (Admin or User). Select module permissions for regular users.", priority: "high" },
    { id: 35, category: "User Management", question: "How do I set user permissions?", answer: "Settings → Users → Tap Edit on a user. For 'User' role, check/uncheck modules they can access. Admins have all permissions automatically.", priority: "medium" },

    // Stakeholder Portal
    { id: 36, category: "🔐 Stakeholder Portal", question: "What is the Stakeholder Portal and how do I access it?", answer: "The Stakeholder Portal is for stakeholders to view project progress, documents, meeting minutes, and financial summaries. ACCESS: Enter subdomain, email, then OTP code sent to your email. No password needed!", priority: "high" },
    { id: 37, category: "🔐 Stakeholder Portal", question: "I received an invitation email but no password - how do I login?", answer: "BOCHI uses OTP authentication! You NEVER need a password. Click login link, enter subdomain and email, click 'Send OTP', enter the 6-digit code from email.", priority: "high" },
    { id: 38, category: "🔐 Stakeholder Portal", question: "What can I see and do as a stakeholder?", answer: "View: Project progress, meeting minutes, documents, financial summary, team members, site diary. Do: Approve meeting minutes, update task status, download documents.", priority: "high" },
  ];

  // Filter FAQs based on search and category
  const filteredFaqs = useMemo(() => {
    let filtered = faqs;
    if (searchQuery) {
      filtered = filtered.filter(faq =>
        faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.category.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(faq => faq.category === selectedCategory);
    }
    return filtered;
  }, [searchQuery, selectedCategory]);

  // Get unique categories with counts
  const categoriesWithCount = useMemo(() => {
    const counts = {};
    faqs.forEach(faq => {
      counts[faq.category] = (counts[faq.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, []);

  // Group filtered FAQs by category
  const faqsByCategory = useMemo(() => {
    const grouped = {};
    filteredFaqs.forEach(faq => {
      if (!grouped[faq.category]) grouped[faq.category] = [];
      grouped[faq.category].push(faq);
    });
    return grouped;
  }, [filteredFaqs]);

  const handleHelpful = (id) => {
    setHelpfulFeedback(prev => ({ ...prev, [id]: true }));
    Alert.alert('Thanks!', 'Your feedback helps us improve.');
  };

  const criticalFaqs = faqs.filter(f => f.category === "⭐ CRITICAL - Setup Order");
  const stakeholderFaqs = faqs.filter(f => f.category === "🔐 Stakeholder Portal");
  const totalFaqs = faqs.length;

  const setupSteps = [
    { step: 1, name: "Subcontractors", icon: "🔨", what: "Required BEFORE: Quotations" },
    { step: 2, name: "Suppliers", icon: "🚚", what: "Required BEFORE: Purchase Orders" },
    { step: 3, name: "Approved Items", icon: "📦", what: "Required BEFORE: Supplies" },
    { step: 4, name: "Worker Categories", icon: "👥", what: "Required BEFORE: Workers" },
    { step: 5, name: "Workers", icon: "👷", what: "Required BEFORE: Payroll" },
    { step: 6, name: "Projects", icon: "🏗️", what: "Required BEFORE: Income/Expenses" },
  ];

  const reportsList = [
    { name: "Profit & Loss", icon: "💰", desc: "Income vs expenses summary" },
    { name: "Project Summary", icon: "📊", desc: "All projects with progress" },
    { name: "Cash Flow", icon: "💵", desc: "Monthly income/expenses" },
    { name: "Expenses by Category", icon: "🥧", desc: "Category breakdown" },
    { name: "VAT Summary", icon: "📋", desc: "Output/input VAT" },
    { name: "Payroll Summary", icon: "👷", desc: "Payroll totals" },
    { name: "Executive Dashboard", icon: "📈", desc: "KPIs & visual charts" },
  ];

  const quickTips = [
    "Follow setup order: Subcontractors → Suppliers → Approved Items → Worker Categories → Workers → Projects",
    "Use project filter to narrow down data",
    "Export any report to CSV",
    "Load sample data from Settings to test",
    "Purchase orders auto-update inventory when marked supplied",
  ];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Hero Header with Stats */}
      <View style={styles.heroHeader}>
        <View style={styles.heroHeaderRow}>
          <Text style={styles.heroIcon}>❓</Text>
          <Text style={styles.heroTitle}>Help & Support Center</Text>
        </View>
        <Text style={styles.heroSubtitle}>Everything you need to know about using BOCHI Construction Suite</Text>
        
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalFaqs}</Text>
            <Text style={styles.statLabel}>FAQs Available</Text>
          </View>
          <View style={[styles.statCard, styles.statCardWarning]}>
            <Text style={[styles.statNumber, { color: '#f59e0b' }]}>{criticalFaqs.length}</Text>
            <Text style={styles.statLabel}>Critical Guides</Text>
          </View>
          <View style={[styles.statCard, styles.statCardInfo]}>
            <Text style={[styles.statNumber, { color: '#3b82f6' }]}>{stakeholderFaqs.length}</Text>
            <Text style={styles.statLabel}>Stakeholder Guides</Text>
          </View>
        </View>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabBar}>
        {['critical', 'stakeholder', 'faq', 'gettingstarted', 'reports', 'quicktips', 'support'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, expandedSections.includes(tab) && styles.tabActive]}
            onPress={() => toggleSection(tab)}
          >
            <Text style={[styles.tabText, expandedSections.includes(tab) && styles.tabTextActive]}>
              {tab === 'critical' ? '⭐ Critical Setup' :
               tab === 'stakeholder' ? '🔐 Stakeholder Portal' :
               tab === 'faq' ? 'All FAQs' :
               tab === 'gettingstarted' ? 'Getting Started' :
               tab === 'reports' ? 'Reports' :
               tab === 'quicktips' ? 'Quick Tips' : 'Support'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ========== CRITICAL SETUP TAB ========== */}
      {expandedSections.includes('critical') && (
        <View style={styles.criticalSection}>
          <View style={styles.criticalHeader}>
            <Text style={styles.criticalIcon}>⚠️</Text>
            <Text style={styles.criticalTitle}>CRITICAL: You MUST Follow This Setup Order!</Text>
          </View>
          <Text style={styles.criticalSubtext}>These are the MOST IMPORTANT instructions. Following this order prevents empty dropdowns.</Text>

          {/* Setup Order Steps */}
          <View style={styles.stepsGrid}>
            {setupSteps.map((item) => (
              <View key={item.step} style={styles.stepCard}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{item.step}</Text></View>
                <Text style={styles.stepIcon}>{item.icon}</Text>
                <Text style={styles.stepName}>{item.name}</Text>
                <Text style={styles.stepWhat}>{item.what}</Text>
              </View>
            ))}
          </View>

          {/* Why This Order Matters */}
          <View style={styles.whyCard}>
            <Text style={styles.whyTitle}>✓ Why This Order Matters</Text>
            <Text style={styles.whyText}>• Each dropdown menu needs existing data to populate</Text>
            <Text style={styles.whyText}>• Transactions reference these foundational records</Text>
            <Text style={styles.whyText}>• Prevents frustrating "empty dropdown" errors</Text>
          </View>

          {/* Critical FAQs */}
          {criticalFaqs.map((faq) => (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity style={styles.faqQuestion} onPress={() => toggleFaq(faq.id)}>
                <View style={styles.faqQuestionLeft}>
                  <Text style={styles.faqIcon}>⚠️</Text>
                  <Text style={styles.faqQuestionText}>{faq.question}</Text>
                </View>
                <Text style={styles.faqChevron}>{expandedFaq === faq.id ? '▲' : '▼'}</Text>
              </TouchableOpacity>
              {expandedFaq === faq.id && (
                <View style={styles.faqAnswer}>
                  <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* ========== STAKEHOLDER PORTAL TAB ========== */}
      {expandedSections.includes('stakeholder') && (
        <View style={styles.stakeholderSection}>
          <View style={styles.criticalHeader}>
            <Text style={styles.criticalIcon}>🔐</Text>
            <Text style={styles.criticalTitle}>Stakeholder Portal Guide</Text>
          </View>
          <Text style={styles.criticalSubtext}>Everything stakeholders need to know about accessing and using the portal</Text>

          {/* Login Flow */}
          <View style={styles.loginFlow}>
            <Text style={styles.loginFlowTitle}>Stakeholder Login Flow (OTP - No Password!)</Text>
            <View style={styles.loginSteps}>
              {[
                { step: 1, text: "Receive Invitation Email", icon: "📧" },
                { step: 2, text: "Click Login URL", icon: "🔗" },
                { step: 3, text: "Enter Subdomain", icon: "🏢" },
                { step: 4, text: "Enter Email + Send OTP", icon: "📱" },
                { step: 5, text: "Enter OTP → Dashboard", icon: "✅" },
              ].map((item) => (
                <View key={item.step} style={styles.loginStep}>
                  <View style={styles.loginStepCircle}><Text style={styles.loginStepNumber}>{item.step}</Text></View>
                  <Text style={styles.loginStepIcon}>{item.icon}</Text>
                  <Text style={styles.loginStepText}>{item.text}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.loginFlowNote}>⚡ No password needed - secure OTP sent to your email each login!</Text>
          </View>

          {/* Stakeholder FAQs */}
          {stakeholderFaqs.map((faq) => (
            <View key={faq.id} style={styles.faqCard}>
              <TouchableOpacity style={styles.faqQuestion} onPress={() => toggleFaq(faq.id)}>
                <View style={styles.faqQuestionLeft}>
                  <Text style={styles.faqIcon}>🔐</Text>
                  <Text style={styles.faqQuestionText}>{faq.question}</Text>
                </View>
                <Text style={styles.faqChevron}>{expandedFaq === faq.id ? '▲' : '▼'}</Text>
              </TouchableOpacity>
              {expandedFaq === faq.id && (
                <View style={styles.faqAnswer}>
                  <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* ========== ALL FAQs TAB ========== */}
      {expandedSections.includes('faq') && (
        <View style={styles.faqSection}>
          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search FAQs..."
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

          {/* Category Filters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            <View style={styles.categoryRow}>
              <TouchableOpacity
                style={[styles.categoryChip, selectedCategory === 'all' && styles.categoryChipActive]}
                onPress={() => setSelectedCategory('all')}
              >
                <Text style={[styles.categoryChipText, selectedCategory === 'all' && styles.categoryChipTextActive]}>
                  All ({totalFaqs})
                </Text>
              </TouchableOpacity>
              {categoriesWithCount.map(cat => (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.categoryChip, selectedCategory === cat.name && styles.categoryChipActive]}
                  onPress={() => setSelectedCategory(cat.name)}
                >
                  <Text style={[styles.categoryChipText, selectedCategory === cat.name && styles.categoryChipTextActive]}>
                    {cat.name} ({cat.count})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* FAQs by Category */}
          {Object.entries(faqsByCategory).map(([category, categoryFaqs]) => (
            <View key={category} style={styles.categoryGroup}>
              <Text style={styles.categoryTitle}>{category}</Text>
              {categoryFaqs.map((faq) => (
                <View key={faq.id} style={styles.faqCard}>
                  <TouchableOpacity style={styles.faqQuestion} onPress={() => toggleFaq(faq.id)}>
                    <View style={styles.faqQuestionLeft}>
                      <Text style={styles.faqIcon}>❓</Text>
                      <Text style={styles.faqQuestionText}>{faq.question}</Text>
                      {faq.priority === 'high' && <View style={styles.priorityBadge}><Text style={styles.priorityBadgeText}>Important</Text></View>}
                    </View>
                    <Text style={styles.faqChevron}>{expandedFaq === faq.id ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {expandedFaq === faq.id && (
                    <View style={styles.faqAnswer}>
                      <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                      <View style={styles.faqFooter}>
                        <Text style={styles.faqCategory}>{faq.category}</Text>
                        {!helpfulFeedback[faq.id] && (
                          <TouchableOpacity onPress={() => handleHelpful(faq.id)}>
                            <Text style={styles.helpfulText}>👍 Helpful?</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}

          {filteredFaqs.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text style={styles.emptyText}>No matching FAQs found</Text>
              <Text style={styles.emptySubtext}>Try a different search term</Text>
            </View>
          )}
        </View>
      )}

      {/* ========== GETTING STARTED TAB ========== */}
      {expandedSections.includes('gettingstarted') && (
        <View style={styles.guideSection}>
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>🚀 Getting Started with BOCHI</Text>
            <Text style={styles.guideSubtitle}>Follow this guide to set up your account correctly</Text>

            <View style={styles.setupTracker}>
              <Text style={styles.setupTrackerTitle}>Setup Progress Tracker</Text>
              {["Subcontractors", "Suppliers", "Approved Items", "Worker Categories", "Workers", "Projects"].map((step, idx) => (
                <View key={step} style={styles.setupTrackerItem}>
                  <View style={styles.setupTrackerNumber}><Text style={styles.setupTrackerNumberText}>{idx + 1}</Text></View>
                  <Text style={styles.setupTrackerName}>{step}</Text>
                </View>
              ))}
            </View>

            <View style={styles.stepByStep}>
              <Text style={styles.stepByStepTitle}>Step-by-Step Onboarding:</Text>
              {[
                "Load sample data - Settings → Load Sample Data",
                "Register Subcontractors - Before any subcontractor payments",
                "Register Suppliers - Before creating purchase orders",
                "Create Approved Items - Before supplies or purchase orders",
                "Set up Worker Categories - Before adding workers",
                "Add Workers - Before processing payroll",
                "Create Projects - Before tracking income/expenses",
              ].map((step, idx) => (
                <View key={idx} style={styles.stepItem}>
                  <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{idx + 1}</Text></View>
                  <Text style={styles.stepItemText}>{step}</Text>
                </View>
              ))}
            </View>

            <View style={styles.proTips}>
              <Text style={styles.proTipsTitle}>💡 Pro Tips:</Text>
              <Text style={styles.proTipsText}>• Use project filter to focus on specific projects</Text>
              <Text style={styles.proTipsText}>• Export reports regularly for offline analysis</Text>
              <Text style={styles.proTipsText}>• Use dark mode for evening work</Text>
            </View>
          </View>
        </View>
      )}

      {/* ========== REPORTS TAB ========== */}
      {expandedSections.includes('reports') && (
        <View style={styles.reportsSection}>
          <View style={styles.reportsCard}>
            <Text style={styles.reportsTitle}>📊 Reports & Analytics Guide</Text>
            <Text style={styles.reportsSubtitle}>All reports with filtering and export</Text>

            <View style={styles.reportsGrid}>
              {reportsList.map((report) => (
                <View key={report.name} style={styles.reportItem}>
                  <Text style={styles.reportIcon}>{report.icon}</Text>
                  <View>
                    <Text style={styles.reportName}>{report.name}</Text>
                    <Text style={styles.reportDesc}>{report.desc}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.exportNote}>
              <Text style={styles.exportNoteText}>📥 All reports include CSV export!</Text>
            </View>
          </View>
        </View>
      )}

      {/* ========== QUICK TIPS TAB ========== */}
      {expandedSections.includes('quicktips') && (
        <View style={styles.tipsSection}>
          <View style={styles.tipsCard}>
            <Text style={styles.tipsTitle}>💡 Quick Tips</Text>
            {quickTips.map((tip, idx) => (
              <View key={idx} style={styles.tipItem}>
                <Text style={styles.tipIcon}>✓</Text>
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ========== SUPPORT TAB ========== */}
      {expandedSections.includes('support') && (
        <View style={styles.supportSection}>
          <View style={styles.supportCard}>
            <Text style={styles.supportTitle}>📞 Contact Support</Text>
            <Text style={styles.supportSubtitle}>We're here to help! Reach out anytime</Text>

            <View style={styles.contactRow}>
              <View style={styles.contactItem}>
                <Text style={styles.contactIcon}>📧</Text>
                <View>
                  <Text style={styles.contactLabel}>Email Support</Text>
                  <Text style={styles.contactValue}>info@bochi.ke</Text>
                  <Text style={styles.contactNote}>Response within 24 hours</Text>
                </View>
              </View>
              <View style={styles.contactItem}>
                <Text style={styles.contactIcon}>📞</Text>
                <View>
                  <Text style={styles.contactLabel}>Phone Support</Text>
                  <Text style={styles.contactValue}>+254 772 041 005</Text>
                  <Text style={styles.contactNote}>Mon-Fri: 8AM-6PM</Text>
                </View>
              </View>
            </View>

            <View style={styles.beforeContact}>
              <Text style={styles.beforeContactTitle}>📋 Before Contacting Support:</Text>
              <Text style={styles.beforeContactText}>• Check the FAQ and Critical Setup sections first</Text>
              <Text style={styles.beforeContactText}>• Ensure you've followed the 6-step setup order</Text>
              <Text style={styles.beforeContactText}>• Try loading sample data to test functionality</Text>
              <Text style={styles.beforeContactText}>• Clear filters if reports aren't showing data</Text>
            </View>
          </View>
        </View>
      )}

      {/* Dedication */}
      <View style={styles.dedication}>
        <Text style={styles.dedicationText}>❤️ To our daughter BOCHABERI NYABOE ❤️</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', paddingHorizontal: 16 },
  
  heroHeader: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginTop: 16, marginBottom: 16, borderWidth: 0.5, borderColor: '#f59e0b' },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  heroIcon: { fontSize: 32 },
  heroTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  heroSubtitle: { fontSize: 14, color: '#94a3b8', marginBottom: 16 },
  
  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, backgroundColor: '#0f172a', borderRadius: 8, padding: 8, alignItems: 'center' },
  statCardWarning: { backgroundColor: '#f59e0b10', borderWidth: 0.5, borderColor: '#f59e0b' },
  statCardInfo: { backgroundColor: '#3b82f610', borderWidth: 0.5, borderColor: '#3b82f6' },
  statNumber: { fontSize: 22, fontWeight: 'bold', color: '#f59e0b' },
  statLabel: { fontSize: 10, color: '#64748b', marginTop: 2 },
  
  tabBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tab: { backgroundColor: '#1e293b', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 0.5, borderColor: '#334155' },
  tabActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  tabText: { fontSize: 13, color: '#94a3b8' },
  tabTextActive: { color: '#fff', fontWeight: 'bold' },
  
  criticalSection: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#f59e0b' },
  criticalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  criticalIcon: { fontSize: 22 },
  criticalTitle: { fontSize: 16, fontWeight: 'bold', color: '#f59e0b', flex: 1 },
  criticalSubtext: { fontSize: 13, color: '#94a3b8', marginBottom: 16 },
  
  stepsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  stepCard: { width: '31%', backgroundColor: '#0f172a', borderRadius: 8, padding: 8, alignItems: 'center' },
  stepNumber: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  stepNumberText: { fontSize: 12, fontWeight: 'bold', color: '#fff' },
  stepIcon: { fontSize: 20, marginBottom: 4 },
  stepName: { fontSize: 11, fontWeight: 'bold', color: '#fff', marginBottom: 2, textAlign: 'center' },
  stepWhat: { fontSize: 9, color: '#94a3b8', textAlign: 'center' },
  
  whyCard: { backgroundColor: '#f59e0b10', borderRadius: 8, padding: 12, borderLeftWidth: 3, borderLeftColor: '#f59e0b', marginBottom: 16 },
  whyTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 6 },
  whyText: { fontSize: 11, color: '#cbd5e1', marginBottom: 2 },
  
  stakeholderSection: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 0.5, borderColor: '#3b82f6' },
  
  loginFlow: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12, marginBottom: 16 },
  loginFlowTitle: { fontSize: 14, fontWeight: 'bold', color: '#3b82f6', textAlign: 'center', marginBottom: 12 },
  loginSteps: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  loginStep: { alignItems: 'center', flex: 1 },
  loginStepCircle: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#3b82f6', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  loginStepNumber: { fontSize: 12, fontWeight: 'bold', color: '#fff' },
  loginStepIcon: { fontSize: 20, marginBottom: 2 },
  loginStepText: { fontSize: 9, color: '#94a3b8', textAlign: 'center' },
  loginFlowNote: { fontSize: 12, color: '#3b82f6', textAlign: 'center', fontWeight: 'bold' },
  
  faqSection: { marginBottom: 16 },
  searchContainer: { marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#334155' },
  searchIcon: { fontSize: 14, marginRight: 8, color: '#64748b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, paddingVertical: 8 },
  clearIcon: { color: '#64748b', fontSize: 14, padding: 4 },
  
  categoryScroll: { marginBottom: 12 },
  categoryRow: { flexDirection: 'row', gap: 8 },
  categoryChip: { backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 0.5, borderColor: '#334155' },
  categoryChipActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  categoryChipText: { fontSize: 12, color: '#94a3b8' },
  categoryChipTextActive: { color: '#fff', fontWeight: 'bold' },
  
  categoryGroup: { marginBottom: 20 },
  categoryTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 10 },
  
  faqCard: { backgroundColor: '#1e293b', borderRadius: 8, marginBottom: 8, borderWidth: 0.5, borderColor: '#334155', overflow: 'hidden' },
  faqQuestion: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  faqQuestionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, flexWrap: 'wrap' },
  faqIcon: { fontSize: 14 },
  faqQuestionText: { fontSize: 14, fontWeight: '500', color: '#fff', flex: 1 },
  faqChevron: { fontSize: 11, color: '#64748b' },
  faqAnswer: { paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: 0.5, borderTopColor: '#334155' },
  faqAnswerText: { fontSize: 13, color: '#94a3b8', lineHeight: 20 },
  faqFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  faqCategory: { fontSize: 10, color: '#64748b', backgroundColor: '#0f172a', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  helpfulText: { fontSize: 11, color: '#f59e0b' },
  priorityBadge: { backgroundColor: '#f59e0b', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, marginLeft: 8 },
  priorityBadgeText: { fontSize: 9, color: '#fff', fontWeight: 'bold' },
  
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 36, marginBottom: 8, opacity: 0.5 },
  emptyText: { color: '#64748b', fontSize: 14 },
  emptySubtext: { color: '#475569', fontSize: 12, marginTop: 4 },
  
  guideSection: { marginBottom: 16 },
  guideCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, borderWidth: 0.5, borderColor: '#334155' },
  guideTitle: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b', marginBottom: 4 },
  guideSubtitle: { fontSize: 12, color: '#94a3b8', marginBottom: 16 },
  
  setupTracker: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12, marginBottom: 16 },
  setupTrackerTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8 },
  setupTrackerItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  setupTrackerNumber: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center' },
  setupTrackerNumberText: { fontSize: 12, fontWeight: 'bold', color: '#fff' },
  setupTrackerName: { fontSize: 13, color: '#cbd5e1', flex: 1 },
  
  stepByStep: { marginBottom: 16 },
  stepByStepTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  stepNumber: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center' },
  stepItemText: { fontSize: 12, color: '#cbd5e1', flex: 1 },
  
  proTips: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12 },
  proTipsTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 6 },
  proTipsText: { fontSize: 11, color: '#94a3b8', marginBottom: 2 },
  
  reportsSection: { marginBottom: 16 },
  reportsCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, borderWidth: 0.5, borderColor: '#334155' },
  reportsTitle: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b', marginBottom: 4 },
  reportsSubtitle: { fontSize: 12, color: '#94a3b8', marginBottom: 16 },
  
  reportsGrid: { gap: 10, marginBottom: 16 },
  reportItem: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0f172a', padding: 12, borderRadius: 8 },
  reportIcon: { fontSize: 22 },
  reportName: { fontSize: 13, fontWeight: 'bold', color: '#fff' },
  reportDesc: { fontSize: 11, color: '#64748b' },
  
  exportNote: { backgroundColor: '#3b82f610', borderRadius: 8, padding: 10, alignItems: 'center' },
  exportNoteText: { fontSize: 12, color: '#3b82f6', fontWeight: 'bold' },
  
  tipsSection: { marginBottom: 16 },
  tipsCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, borderWidth: 0.5, borderColor: '#334155' },
  tipsTitle: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b', marginBottom: 12 },
  tipItem: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  tipIcon: { fontSize: 14, color: '#10b981' },
  tipText: { fontSize: 12, color: '#cbd5e1', flex: 1 },
  
  supportSection: { marginBottom: 16 },
  supportCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, borderWidth: 0.5, borderColor: '#334155' },
  supportTitle: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b', marginBottom: 4 },
  supportSubtitle: { fontSize: 12, color: '#94a3b8', marginBottom: 16 },
  
  contactRow: { gap: 12, marginBottom: 16 },
  contactItem: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0f172a', padding: 14, borderRadius: 8 },
  contactIcon: { fontSize: 24 },
  contactLabel: { fontSize: 13, fontWeight: 'bold', color: '#fff' },
  contactValue: { fontSize: 12, color: '#f59e0b' },
  contactNote: { fontSize: 10, color: '#64748b' },
  
  beforeContact: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12 },
  beforeContactTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 6 },
  beforeContactText: { fontSize: 11, color: '#94a3b8', marginBottom: 2 },
  
  dedication: { alignItems: 'center', paddingVertical: 16, marginBottom: 20 },
  dedicationText: { fontSize: 11, color: '#64748b', textAlign: 'center' },
});