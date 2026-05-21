import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';

export default function Legal() {
  const [expandedSection, setExpandedSection] = useState(null);

  const toggleSection = (section) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const currentYear = new Date().getFullYear();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>⚖️ Legal & Compliance</Text>
        <Text style={styles.headerSubtitle}>Terms of Service, Privacy Policy, and Legal Information</Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabBar}>
        {['terms', 'privacy', 'disclaimer', 'stakeholder', 'copyright', 'compliance'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, expandedSection === tab && styles.tabActive]}
            onPress={() => toggleSection(tab)}
          >
            <Text style={[styles.tabText, expandedSection === tab && styles.tabTextActive]}>
              {tab === 'terms' ? '📄 Terms' :
               tab === 'privacy' ? '🔒 Privacy' :
               tab === 'disclaimer' ? '⚠️ Disclaimer' :
               tab === 'stakeholder' ? '👥 Stakeholder' :
               tab === 'copyright' ? '© Copyright' : '📋 Compliance'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ========== TERMS OF SERVICE ========== */}
      {expandedSection === 'terms' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>📄</Text>
            <Text style={styles.cardTitle}>Terms of Service</Text>
          </View>
          <Text style={styles.cardDate}>Last updated: May 10, 2026 | Effective Date: May 10, 2026</Text>

          <View style={styles.legalNotice}>
            <Text style={styles.legalNoticeTitle}>⚠️ IMPORTANT LEGAL NOTICE</Text>
            <Text style={styles.legalNoticeText}>
              By accessing or using the BOCHI Construction Suite ("the Software"), you acknowledge that you have read, 
              understood, and agree to be bound by these Terms of Service. If you do not agree to these terms, you must 
              immediately cease using the Software.
            </Text>
          </View>

          <Text style={styles.legalSectionTitle}>1. DEFINITIONS</Text>
          <Text style={styles.legalText}>
            <Text style={styles.bold}>"Company"</Text> means Finite Element Designs Ltd, a company duly registered in the Republic of Kenya.{'\n\n'}
            <Text style={styles.bold}>"Software"</Text> means the BOCHI Construction Suite, including all source code, documentation, and related materials.{'\n\n'}
            <Text style={styles.bold}>"User"</Text> means any individual or entity accessing or using the Software.{'\n\n'}
            <Text style={styles.bold}>"Stakeholder"</Text> means any client, architect, engineer, consultant, or other third party invited to access project information.{'\n\n'}
            <Text style={styles.bold}>"OTP"</Text> means One-Time Password, a time-sensitive authentication code sent via email for secure login.
          </Text>

          <Text style={styles.legalSectionTitle}>2. LICENSE GRANT</Text>
          <Text style={styles.legalText}>
            Finite Element Designs Ltd grants you a non-exclusive, non-transferable, revocable license to use the Software 
            for your internal business operations only. This license does not permit:
          </Text>
          <Text style={styles.legalList}>• Commercial resale, sublicensing, or distribution of the Software</Text>
          <Text style={styles.legalList}>• Modification, reverse engineering, decompilation, or disassembly</Text>
          <Text style={styles.legalList}>• Use for any unlawful purpose or in violation of any applicable laws</Text>

          <Text style={styles.legalSectionTitle}>3. OTP AUTHENTICATION & SECURITY</Text>
          <Text style={styles.legalText}>
            The Software uses OTP (One-Time Password) authentication for secure, passwordless login:
          </Text>
          <Text style={styles.legalList}>• Each login requires a unique OTP sent to your registered email address</Text>
          <Text style={styles.legalList}>• OTPs expire within 5 minutes of generation</Text>
          <Text style={styles.legalList}>• You must not share your OTP with any third party</Text>
          <Text style={styles.legalList}>• The Company will never ask you for your OTP</Text>

          <Text style={styles.legalSectionTitle}>4. NO WARRANTY & DISCLAIMER</Text>
          <Text style={styles.legalText}>
            THE SOFTWARE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT ANY WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED.
          </Text>

          <Text style={styles.legalSectionTitle}>5. LIMITATION OF LIABILITY</Text>
          <Text style={styles.legalText}>
            TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL FINITE ELEMENT DESIGNS LTD BE LIABLE FOR ANY 
            DIRECT, INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES.
          </Text>

          <Text style={styles.legalSectionTitle}>6. GOVERNING LAW & JURISDICTION</Text>
          <Text style={styles.legalText}>
            These Terms of Service shall be governed by and construed in accordance with the laws of the Republic of Kenya. 
            Any dispute shall be subject to the exclusive jurisdiction of the courts of the Republic of Kenya.
          </Text>
        </View>
      )}

      {/* ========== PRIVACY POLICY ========== */}
      {expandedSection === 'privacy' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>🔒</Text>
            <Text style={styles.cardTitle}>Privacy Policy</Text>
          </View>
          <Text style={styles.cardDate}>Last updated: May 10, 2026</Text>

          <View style={styles.privacyNotice}>
            <Text style={styles.privacyNoticeTitle}>🔒 PRIVACY COMMITMENT</Text>
            <Text style={styles.privacyNoticeText}>
              Finite Element Designs Ltd is committed to protecting your privacy. This Privacy Policy explains how we handle 
              information collected through the BOCHI Construction Suite.
            </Text>
          </View>

          <Text style={styles.legalSectionTitle}>1. INFORMATION WE COLLECT</Text>
          <Text style={styles.legalText}>
            <Text style={styles.bold}>Business Information:</Text> Project details, financial records, worker information, subcontractor details{'\n\n'}
            <Text style={styles.bold}>Account Information:</Text> Name, email address, role, permissions, and subdomain{'\n\n'}
            <Text style={styles.bold}>Stakeholder Information:</Text> Name, email address, role in project, and invitation status{'\n\n'}
            <Text style={styles.bold}>Usage Data:</Text> Information about how you interact with the Software
          </Text>

          <Text style={styles.legalSectionTitle}>2. HOW WE USE YOUR INFORMATION</Text>
          <Text style={styles.legalList}>• Providing and maintaining the Software's functionality</Text>
          <Text style={styles.legalList}>• Sending OTP authentication codes to your email</Text>
          <Text style={styles.legalList}>• Sending project invitations and notifications to stakeholders</Text>
          <Text style={styles.legalList}>• Processing transactions and generating reports</Text>
          <Text style={styles.legalText} style={styles.importantText}>
            IMPORTANT: We do NOT sell, rent, or trade your data to third parties. Your data belongs to you.
          </Text>

          <Text style={styles.legalSectionTitle}>3. YOUR RIGHTS UNDER KENYAN LAW</Text>
          <Text style={styles.legalText}>
            Under the Kenya Data Protection Act, 2019, you have the right to access, rectify, and request erasure of your personal data.
          </Text>
        </View>
      )}

      {/* ========== DISCLAIMER & LIABILITY ========== */}
      {expandedSection === 'disclaimer' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>⚠️</Text>
            <Text style={styles.cardTitle}>Disclaimer & Limitation of Liability</Text>
          </View>

          <View style={styles.disclaimerNotice}>
            <Text style={styles.disclaimerNoticeTitle}>⚠️ IMPORTANT LIABILITY DISCLAIMER</Text>
            <Text style={styles.disclaimerNoticeText}>
              THE SOFTWARE IS PROVIDED FOR INFORMATIONAL AND ASSISTANCE PURPOSES ONLY. FINITE ELEMENT DESIGNS LTD 
              ACCEPTS NO LIABILITY FOR ANY DECISIONS MADE BASED ON INFORMATION PROVIDED BY THE SOFTWARE.
            </Text>
          </View>

          <Text style={styles.legalSectionTitle}>1. STAKEHOLDER INFORMATION DISCLAIMER</Text>
          <Text style={styles.legalList}>• Information is for informational purposes only</Text>
          <Text style={styles.legalList}>• Should not be relied upon as the sole basis for critical decisions</Text>
          <Text style={styles.legalList}>• May not reflect real-time site conditions</Text>

          <Text style={styles.legalSectionTitle}>2. MEETING MINUTES DISCLAIMER</Text>
          <Text style={styles.legalList}>• Should be reviewed and approved by authorized stakeholders</Text>
          <Text style={styles.legalList}>• Do not constitute legal documents unless explicitly stated</Text>

          <Text style={styles.legalSectionTitle}>3. OTP SECURITY DISCLAIMER</Text>
          <Text style={styles.legalList}>• You are responsible for keeping your email account secure</Text>
          <Text style={styles.legalList}>• OTP codes should never be shared with anyone</Text>
          <Text style={styles.legalList}>• Report any suspicious OTP requests immediately</Text>
        </View>
      )}

      {/* ========== STAKEHOLDER TERMS ========== */}
      {expandedSection === 'stakeholder' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>👥</Text>
            <Text style={styles.cardTitle}>Stakeholder Portal Terms</Text>
          </View>
          <Text style={styles.cardDate}>Last updated: May 10, 2026</Text>

          <View style={styles.stakeholderNotice}>
            <Text style={styles.stakeholderNoticeTitle}>🔐 STAKEHOLDER ACCESS AGREEMENT</Text>
            <Text style={styles.stakeholderNoticeText}>
              This section applies specifically to stakeholders invited to access project information through the Stakeholder Portal.
            </Text>
          </View>

          <Text style={styles.legalSectionTitle}>1. STAKEHOLDER DEFINITION</Text>
          <Text style={styles.legalList}>• Clients and property owners</Text>
          <Text style={styles.legalList}>• Architects and design professionals</Text>
          <Text style={styles.legalList}>• Engineers (structural, civil, mechanical, electrical)</Text>
          <Text style={styles.legalList}>• Quantity surveyors and cost consultants</Text>

          <Text style={styles.legalSectionTitle}>2. ACCESS RIGHTS & LIMITATIONS</Text>
          <Text style={styles.legalText}>Stakeholders may:</Text>
          <Text style={styles.legalList}>✓ View project progress and status updates</Text>
          <Text style={styles.legalList}>✓ Read meeting minutes and decisions</Text>
          <Text style={styles.legalList}>✓ Download project documents and reports</Text>
          <Text style={styles.legalList}>✓ Update status of assigned tasks</Text>
          <Text style={styles.legalText}>Stakeholders may NOT:</Text>
          <Text style={styles.legalList}>✗ Modify project data or financial records</Text>
          <Text style={styles.legalList}>✗ Delete any information</Text>
          <Text style={styles.legalList}>✗ Invite other users to the platform</Text>

          <Text style={styles.legalSectionTitle}>3. OTP AUTHENTICATION</Text>
          <Text style={styles.legalList}>• No permanent password is required or stored</Text>
          <Text style={styles.legalList}>• A new OTP is generated for each login attempt</Text>
          <Text style={styles.legalList}>• OTPs expire within 5 minutes for security</Text>
        </View>
      )}

      {/* ========== COPYRIGHT & IP ========== */}
      {expandedSection === 'copyright' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>©</Text>
            <Text style={styles.cardTitle}>Copyright & Intellectual Property Protection</Text>
          </View>

          <View style={styles.copyrightNotice}>
            <Text style={styles.copyrightNoticeTitle}>© COPYRIGHT NOTICE</Text>
            <Text style={styles.copyrightNoticeText}>
              Copyright © {currentYear} Finite Element Designs Ltd. All rights reserved. This software is protected by 
              copyright laws of the Republic of Kenya and international copyright treaties.
            </Text>
          </View>

          <Text style={styles.legalSectionTitle}>1. COPYRIGHT OWNERSHIP</Text>
          <Text style={styles.legalText}>
            The BOCHI Construction Suite is the exclusive property of <Text style={styles.bold}>Finite Element Designs Ltd</Text>, 
            a company registered in the Republic of Kenya.
          </Text>

          <Text style={styles.legalSectionTitle}>2. USER DATA COPYRIGHT</Text>
          <Text style={styles.legalText}>
            All data entered by users remains the property of the user or their organization. The Company claims no 
            ownership over user-generated content.
          </Text>

          <Text style={styles.legalSectionTitle}>3. PROHIBITED ACTIVITIES</Text>
          <Text style={styles.legalList}>• Unauthorized copying, reproduction, or duplication</Text>
          <Text style={styles.legalList}>• Reverse engineering, decompilation, or disassembly</Text>
          <Text style={styles.legalList}>• Modification or creation of derivative works</Text>
          <Text style={styles.legalList}>• Unauthorized distribution or sublicensing</Text>
        </View>
      )}

      {/* ========== LEGAL COMPLIANCE ========== */}
      {expandedSection === 'compliance' && (
        <View style={styles.legalCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>📋</Text>
            <Text style={styles.cardTitle}>Legal Compliance & Regulatory Information</Text>
          </View>

          <View style={styles.complianceGrid}>
            <View style={styles.complianceItem}>
              <Text style={styles.complianceItemTitle}>📚 Applicable Kenyan Laws</Text>
              <Text style={styles.complianceItemText}>✓ Copyright Act, 2001 (No. 12 of 2001)</Text>
              <Text style={styles.complianceItemText}>✓ Data Protection Act, 2019 (No. 24 of 2019)</Text>
              <Text style={styles.complianceItemText}>✓ Computer Misuse and Cybercrimes Act, 2018</Text>
            </View>
            <View style={styles.complianceItem}>
              <Text style={styles.complianceItemTitle}>🔐 Security Compliance</Text>
              <Text style={styles.complianceItemText}>✓ OTP-based passwordless authentication</Text>
              <Text style={styles.complianceItemText}>✓ Secure email communication</Text>
              <Text style={styles.complianceItemText}>✓ Role-based access control (RBAC)</Text>
            </View>
          </View>

          <View style={styles.companyCard}>
            <Text style={styles.companyTitle}>🏢 Company Registration Information</Text>
            <Text style={styles.companyText}>Company Name: Finite Element Designs Ltd</Text>
            <Text style={styles.companyText}>Address: Deep Blue Building, Thika Road, Nairobi, Kenya</Text>
            <Text style={styles.companyText}>Email: fedlimited@bochi.ke</Text>
            <Text style={styles.companyText}>Phone: +254 772 041 005</Text>
          </View>
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.footerBadge}>
          <Text style={styles.footerBadgeText}>© {currentYear} Finite Element Designs Ltd. All rights reserved.</Text>
        </View>
        <Text style={styles.footerText}>
          BOCHI Construction Suite v2.1.0 | Protected under Kenyan and International Copyright Law
        </Text>
        <Text style={styles.footerTextSmall}>
          Unauthorized reproduction, distribution, or modification of this software is strictly prohibited.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', paddingHorizontal: 16 },
  
  header: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginTop: 16, marginBottom: 16, alignItems: 'center', borderWidth: 0.5, borderColor: '#f59e0b' },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  headerSubtitle: { fontSize: 13, color: '#94a3b8', textAlign: 'center' },
  
  tabBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tab: { backgroundColor: '#1e293b', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 0.5, borderColor: '#334155' },
  tabActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  tabText: { fontSize: 12, color: '#94a3b8' },
  tabTextActive: { color: '#fff', fontWeight: 'bold' },
  
  legalCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 0.5, borderColor: '#334155' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cardIcon: { fontSize: 22 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#f59e0b' },
  cardDate: { fontSize: 11, color: '#64748b', marginBottom: 16 },
  
  legalNotice: { backgroundColor: '#f59e0b10', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#f59e0b' },
  legalNoticeTitle: { fontSize: 12, fontWeight: 'bold', color: '#f59e0b', marginBottom: 4 },
  legalNoticeText: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  
  privacyNotice: { backgroundColor: '#3b82f610', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#3b82f6' },
  privacyNoticeTitle: { fontSize: 12, fontWeight: 'bold', color: '#3b82f6', marginBottom: 4 },
  privacyNoticeText: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  
  disclaimerNotice: { backgroundColor: '#ef444410', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#ef4444' },
  disclaimerNoticeTitle: { fontSize: 12, fontWeight: 'bold', color: '#ef4444', marginBottom: 4 },
  disclaimerNoticeText: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  
  stakeholderNotice: { backgroundColor: '#10b98110', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#10b981' },
  stakeholderNoticeTitle: { fontSize: 12, fontWeight: 'bold', color: '#10b981', marginBottom: 4 },
  stakeholderNoticeText: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  
  copyrightNotice: { backgroundColor: '#8b5cf610', borderRadius: 8, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#8b5cf6' },
  copyrightNoticeTitle: { fontSize: 12, fontWeight: 'bold', color: '#8b5cf6', marginBottom: 4 },
  copyrightNoticeText: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  
  legalSectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginTop: 12, marginBottom: 6 },
  legalText: { fontSize: 12, color: '#cbd5e1', lineHeight: 18, marginBottom: 8 },
  legalList: { fontSize: 12, color: '#94a3b8', marginLeft: 16, marginBottom: 4, lineHeight: 16 },
  bold: { fontWeight: 'bold', color: '#fff' },
  importantText: { fontWeight: 'bold', color: '#f59e0b', marginTop: 8 },
  
  complianceGrid: { gap: 12, marginBottom: 16 },
  complianceItem: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12 },
  complianceItemTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 6 },
  complianceItemText: { fontSize: 11, color: '#cbd5e1', marginBottom: 3 },
  
  companyCard: { backgroundColor: '#0f172a', borderRadius: 8, padding: 12, marginTop: 8, borderWidth: 0.5, borderColor: '#334155' },
  companyTitle: { fontSize: 13, fontWeight: 'bold', color: '#f59e0b', marginBottom: 8 },
  companyText: { fontSize: 11, color: '#cbd5e1', marginBottom: 4 },
  
  footer: { alignItems: 'center', paddingVertical: 16, marginBottom: 20, borderTopWidth: 0.5, borderTopColor: '#334155', marginTop: 8 },
  footerBadge: { backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 8 },
  footerBadgeText: { fontSize: 10, color: '#64748b' },
  footerText: { fontSize: 9, color: '#64748b', textAlign: 'center', marginBottom: 4 },
  footerTextSmall: { fontSize: 8, color: '#475569', textAlign: 'center' },
});