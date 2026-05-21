import PaystackWebView from './components/PaystackWebView';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';

const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Fallback plans
const FALLBACK_PLANS = [
  { id: 1, name: 'free', display_name: 'Free', description: 'Basic features for small businesses', price_monthly_kes: 0, price_yearly_kes: 0, price_monthly_usd: 0, price_yearly_usd: 0, max_projects: 3, max_workers: 10, max_users: 1, max_stakeholders: 0 },
  { id: 2, name: 'pro', display_name: 'Professional', description: 'Advanced features for growing businesses', price_monthly_kes: 2500, price_yearly_kes: 25500, price_monthly_usd: 19, price_yearly_usd: 194, max_projects: 999999, max_workers: 999999, max_users: 10, max_stakeholders: 999999 },
  { id: 3, name: 'business', display_name: 'Business', description: 'Complete solution for large enterprises', price_monthly_kes: 5000, price_yearly_kes: 51000, price_monthly_usd: 39, price_yearly_usd: 398, max_projects: 999999, max_workers: 999999, max_users: 999999, max_stakeholders: 999999 },
];

const formatMpesaNumber = (value) => {
  let cleaned = value.replace(/\D/g, '');
  if (cleaned.startsWith('254') && cleaned.length === 12) cleaned = '0' + cleaned.substring(3);
  if (cleaned.length > 10) cleaned = cleaned.substring(0, 10);
  return cleaned;
};

const formatPriceWithCommas = (price) => {
  if (!price && price !== 0) return '0.00';
  const rounded = Math.round(price * 100) / 100;
  const parts = rounded.toString().split('.');
  const wholeWithCommas = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimal = parts[1] ? parts[1].padEnd(2, '0') : '00';
  return `${wholeWithCommas}.${decimal}`;
};

export default function Billing({ token, user }) {
  const [refreshing, setRefreshing] = useState(false);
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [currentPlan, setCurrentPlan] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedCycle, setSelectedCycle] = useState('monthly');
  const [paymentMethod, setPaymentMethod] = useState('mpesa');
  const [showModal, setShowModal] = useState(false);
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [paystackLoading, setPaystackLoading] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [paystackUrl, setPaystackUrl] = useState('');
  const [showPaystack, setShowPaystack] = useState(false);
  const [installmentProgress, setInstallmentProgress] = useState(null);
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [currentInstallment, setCurrentInstallment] = useState(null);
  const [installmentPaymentStatus, setInstallmentPaymentStatus] = useState('idle');
  const [installmentPlan, setInstallmentPlan] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    getUserEmail();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const plansRes = await fetch(`${API_URL}/subscription/plans`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (plansRes.ok) {
        const plansData = await plansRes.json();
        if (plansData && plansData.length > 0) setPlans(plansData);
      }

      const subRes = await fetch(`${API_URL}/subscription/current`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (subRes.ok) {
        const subData = await subRes.json();
        setCurrentPlan({ id: subData.id, planName: subData.plan_name, status: subData.status, isActive: subData.is_active === 1 });
      }

      const progressRes = await fetch(`${API_URL}/subscription/installment-progress`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (progressRes.ok) {
        const progressData = await progressRes.json();
        if (progressData.hasInstallmentPlan && !progressData.isComplete) {
          setInstallmentProgress(progressData);
        }
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const getUserEmail = async () => {
    try {
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const userData = await res.json();
        setUserEmail(userData.email);
      }
    } catch (err) {
      setUserEmail(user?.email || 'customer@example.com');
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const getPrice = (plan) => {
    if (!plan) return 0;
    if (paymentMethod === 'mpesa') {
      return selectedCycle === 'monthly' ? (plan.price_monthly_kes || 0) : (plan.price_yearly_kes || 0);
    }
    return selectedCycle === 'monthly' ? (plan.price_monthly_usd || 0) : (plan.price_yearly_usd || 0);
  };

  const getCurrencySymbol = () => paymentMethod === 'mpesa' ? 'KES' : 'USD';

  const handleUpgrade = (plan) => {
    setSelectedPlan(plan);
    setShowModal(true);
    setStatus('idle');
    setError('');
    setPhone('');
    setInstallmentPlan(null);
  };

  const createInstallmentPlan = async () => {
    setInstallmentPaymentStatus('processing');
    try {
      const res = await fetch(`${API_URL}/subscription/create-installment-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ planId: selectedPlan?.id, billingCycle: selectedCycle })
      });
      const data = await res.json();
      if (data.success && data.requiresSplit) {
        setInstallmentPlan(data);
        setShowInstallmentModal(true);
        setShowModal(false);
        setInstallmentPaymentStatus('idle');
      } else {
        setInstallmentPaymentStatus('error');
        setError(data.error || 'Could not create installment plan');
      }
    } catch (err) {
      setInstallmentPaymentStatus('error');
      setError(err.message);
    }
  };

  const payInstallment = async (installmentId, amount) => {
    let formattedPhone = phone;
    if (formattedPhone.startsWith('0')) formattedPhone = '254' + formattedPhone.substring(1);
    else if (!formattedPhone.startsWith('254') && formattedPhone.length >= 9) formattedPhone = '254' + formattedPhone;
    
    if (!phone || phone.length < 9) {
      setError('Enter valid M-Pesa number');
      return;
    }
    
    setInstallmentPaymentStatus('processing');
    setError('');
    
    try {
      const res = await fetch(`${API_URL}/subscription/pay-installment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ installmentId, phoneNumber: formattedPhone })
      });
      const data = await res.json();
      
      if (data.success) {
        setInstallmentPaymentStatus('sent');
        const interval = setInterval(async () => {
          const statusRes = await fetch(`${API_URL}/subscription/payment-status/${data.paymentId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const statusData = await statusRes.json();
          if (statusData.status === 'completed') {
            clearInterval(interval);
            setInstallmentPaymentStatus('completed');
            const progressData = await fetch(`${API_URL}/subscription/installment-progress`, {
              headers: { 'Authorization': `Bearer ${token}` }
            }).then(r => r.json());
            if (progressData.hasInstallmentPlan && !progressData.isComplete) {
              setInstallmentProgress(progressData);
              setCurrentInstallment(progressData.nextInstallment);
            } else if (progressData.isComplete) {
              setInstallmentProgress(null);
              setCurrentInstallment(null);
              setTimeout(() => {
                setShowInstallmentModal(false);
                setShowModal(false);
                fetchData();
              }, 2000);
            }
          } else if (statusData.status === 'failed') {
            clearInterval(interval);
            setInstallmentPaymentStatus('error');
            setError('Installment payment failed');
          }
        }, 3000);
      } else {
        setInstallmentPaymentStatus('error');
        setError(data.error || 'Payment initiation failed');
      }
    } catch (err) {
      setInstallmentPaymentStatus('error');
      setError(err.message);
    }
  };

  const handlePay = async () => {
    if (currentInstallment) {
      await payInstallment(currentInstallment.id, currentInstallment.amount);
      return;
    }

    // Paystack Payment
    if (paymentMethod === 'paystack') {
      setPaystackLoading(true);
      setError('');
      
      // Use KES prices for Paystack
      const amount = selectedCycle === 'monthly' 
        ? (selectedPlan?.price_monthly_kes || 0) 
        : (selectedPlan?.price_yearly_kes || 0);
      
      console.log('=== PAYSTACK PAYMENT ===');
      console.log('Plan:', selectedPlan?.display_name);
      console.log('Amount (KES):', amount);
      
      if (!amount || amount <= 0) {
        setError(`Invalid amount: ${amount}. Please select a valid plan.`);
        setPaystackLoading(false);
        return;
      }
      
      const amountInCents = Math.round(amount * 100);
      const reference = `BOCHI-${selectedPlan?.id}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      
      try {
        const res = await fetch(`${API_URL}/paystack/initialize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ 
            planId: selectedPlan?.id, 
            billingCycle: selectedCycle, 
            email: userEmail, 
            amount: amountInCents, 
            currency: 'KES', 
            reference 
          })
        });
        const data = await res.json();
        console.log('Paystack response:', data);
        
        if (data.success && data.authorization_url) {
          setPaystackUrl(data.authorization_url);
          setShowPaystack(true);
          setPaystackLoading(false);
        } else {
          setError(data.error || data.message || 'Payment initialization failed');
          setPaystackLoading(false);
        }
      } catch (err) {
        console.error('Paystack error:', err);
        setError(err.message || 'Payment failed');
        setPaystackLoading(false);
      }
      return;
    }

    // M-Pesa Payment
    if (paymentMethod === 'mpesa') {
      let formattedPhone = phone;
      if (formattedPhone.startsWith('0')) formattedPhone = '254' + formattedPhone.substring(1);
      else if (!formattedPhone.startsWith('254') && formattedPhone.length >= 9) formattedPhone = '254' + formattedPhone;
      
      if (!phone || phone.length < 9) {
        setError('Enter valid M-Pesa number');
        return;
      }
      
      setStatus('processing');
      setError('');
      
      try {
        const res = await fetch(`${API_URL}/subscription/pay`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ planId: selectedPlan?.id, phoneNumber: formattedPhone, billingCycle: selectedCycle })
        });
        const data = await res.json();
        console.log('=== M-PESA RESPONSE ===');
        console.log('requiresSplit:', data.requiresSplit);
        console.log('requires_split:', data.requires_split);
        
        if (data.requiresSplit || data.requires_split) {
          setStatus('idle');
          Alert.alert(
            'Large Payment Detected',
            `${data.message || 'Payment exceeds M-Pesa limit'}\n\nWould you like to pay in ${data.numberOfInstallments || data.number_of_installments || 3} installments?`,
            [
              { text: 'No', style: 'cancel' },
              { text: 'Yes, Split Payment', onPress: () => createInstallmentPlan() }
            ]
          );
          return;
        }
        
        if (data.success) {
          setStatus('sent');
          const interval = setInterval(async () => {
            const statusRes = await fetch(`${API_URL}/subscription/payment-status/${data.paymentId}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            const statusData = await statusRes.json();
            if (statusData.status === 'completed') {
              clearInterval(interval);
              setStatus('completed');
              setTimeout(() => { setShowModal(false); fetchData(); }, 2000);
            } else if (statusData.status === 'failed') {
              clearInterval(interval);
              setStatus('error');
              setError('Payment failed');
            }
          }, 3000);
        } else {
          setStatus('error');
          setError(data.error || 'Payment initiation failed');
        }
      } catch (err) {
        setStatus('error');
        setError(err.message);
      }
    }
  };

  const isCurrentPlan = (plan) => currentPlan?.planName === plan.name;
  const getButtonText = (plan) => {
    if (isCurrentPlan(plan)) return 'Current Plan';
    if (plan.name === 'free') return 'Start Free Trial';
    return 'Upgrade Now';
  };

  const getPlanBadge = (plan) => {
    const badgeColor = paymentMethod === 'mpesa' ? '#4CAF50' : '#f59e0b';
    if (isCurrentPlan(plan)) {
      return <View style={[styles.currentBadge, { backgroundColor: '#10b981' }]}><Text style={styles.currentBadgeText}>✓ Current</Text></View>;
    }
    if (plan.name === 'pro') {
      return <View style={[styles.popularBadge, { backgroundColor: badgeColor }]}><Text style={styles.popularBadgeText}>⭐ Most Popular</Text></View>;
    }
    return null;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={paymentMethod === 'mpesa' ? '#4CAF50' : '#f59e0b'} />
        <Text style={styles.loadingText}>Loading plans...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[paymentMethod === 'mpesa' ? '#4CAF50' : '#f59e0b']} />}>
        <View style={styles.headerSection}>
          <Text style={styles.headerTitle}>Subscription Plans</Text>
          <Text style={styles.headerSubtitle}>Choose the plan that fits your business</Text>
        </View>

        <View style={styles.controlsRow}>
          <View style={styles.methodSelector}>
            <TouchableOpacity 
              style={[styles.methodButton, paymentMethod === 'mpesa' && styles.methodButtonActiveMpesa]} 
              onPress={() => setPaymentMethod('mpesa')}
            >
              <Text style={[styles.methodButtonText, paymentMethod === 'mpesa' && styles.methodButtonTextActive]}>📱 M-Pesa (KES)</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.methodButton, paymentMethod === 'paystack' && styles.methodButtonActivePaystack]} 
              onPress={() => setPaymentMethod('paystack')}
            >
              <Text style={[styles.methodButtonText, paymentMethod === 'paystack' && styles.methodButtonTextActive]}>💳 Card / Paystack</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.cycleSelector}>
            <TouchableOpacity style={[styles.cycleButton, selectedCycle === 'monthly' && styles.cycleButtonActive]} onPress={() => setSelectedCycle('monthly')}>
              <Text style={[styles.cycleButtonText, selectedCycle === 'monthly' && styles.cycleButtonTextActive]}>Monthly</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.cycleButton, selectedCycle === 'yearly' && styles.cycleButtonActive]} onPress={() => setSelectedCycle('yearly')}>
              <Text style={[styles.cycleButtonText, selectedCycle === 'yearly' && styles.cycleButtonTextActive]}>Yearly</Text>
              <View style={styles.saveBadge}><Text style={styles.saveBadgeText}>Save 15%</Text></View>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.plansContainer}>
          {plans.map((plan) => {
            const price = getPrice(plan);
            const currencySymbol = getCurrencySymbol();
            const isPopular = plan.name === 'pro';
            const isMpesaMode = paymentMethod === 'mpesa';
            return (
              <View key={plan.id} style={[styles.planCard, isPopular && styles.popularPlanCard, isMpesaMode && styles.mpesaPlanCard]}>
                {getPlanBadge(plan)}
                <Text style={styles.planCardTitle}>{plan.display_name}</Text>
                <Text style={styles.planCardDesc}>{plan.description}</Text>
                <View style={styles.priceContainer}>
                  <Text style={styles.currencySymbol}>{currencySymbol}</Text>
                  <Text style={[styles.priceValue, isMpesaMode && styles.mpesaPriceValue]}>{formatPriceWithCommas(price)}</Text>
                  <Text style={styles.pricePeriod}>/{selectedCycle}</Text>
                </View>
                <View style={styles.featuresList}>
                  <Text style={styles.featureItem}>✓ {plan.max_projects === 999999 ? 'Unlimited' : plan.max_projects} Projects</Text>
                  <Text style={styles.featureItem}>✓ {plan.max_workers === 999999 ? 'Unlimited' : plan.max_workers} Workers</Text>
                  <Text style={styles.featureItem}>✓ {plan.max_users === 999999 ? 'Unlimited' : plan.max_users} Users</Text>
                  <Text style={styles.featureItem}>✓ {plan.max_stakeholders === 0 ? 'No' : plan.max_stakeholders === 999999 ? 'Unlimited' : plan.max_stakeholders} Stakeholders</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.upgradePlanButton, isCurrentPlan(plan) && styles.currentPlanButton, isMpesaMode && styles.mpesaUpgradeButton]} 
                  onPress={() => handleUpgrade(plan)} 
                  disabled={isCurrentPlan(plan)}
                >
                  <Text style={styles.upgradePlanButtonText}>{getButtonText(plan)}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {paymentMethod === 'mpesa' && installmentProgress && installmentProgress.hasInstallmentPlan && !installmentProgress.isComplete && (
          <View style={styles.installmentBanner}>
            <View style={styles.installmentBannerContent}>
              <Text style={styles.installmentBannerText}>📱 {installmentProgress.paidInstallments}/{installmentProgress.numberOfInstallments} paid</Text>
              <View style={styles.progressBar}><View style={[styles.progressFill, { width: `${(installmentProgress.paidInstallments / installmentProgress.numberOfInstallments) * 100}%` }]} /></View>
              <Text style={styles.installmentBannerAmount}>KES {installmentProgress.remainingAmount?.toLocaleString() || 0} left</Text>
            </View>
            {installmentProgress.nextInstallment && (
              <TouchableOpacity style={styles.installmentPayButton} onPress={() => {
                setSelectedPlan(plans.find(p => p.display_name === installmentProgress.planName));
                setCurrentInstallment(installmentProgress.nextInstallment);
                setShowModal(true);
                setStatus('idle');
                setPhone('');
                setError('');
              }}>
                <Text style={styles.installmentPayButtonText}>Pay KES {installmentProgress.nextInstallment.amount?.toLocaleString() || 0}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={styles.trustSection}>
          <Text style={styles.trustText}>🔒 Secure SSL • 24/7 Support • Cancel Anytime • Instant M-Pesa</Text>
        </View>
      </ScrollView>

      {/* Payment Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Complete Your Upgrade</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <View style={styles.selectedPlanCard}>
                <Text style={styles.selectedPlanLabel}>Selected Plan</Text>
                <Text style={styles.selectedPlanName}>{selectedPlan?.display_name}</Text>
                <Text style={[styles.selectedPlanPrice, paymentMethod === 'mpesa' && styles.mpesaPriceValue]}>{getCurrencySymbol()} {formatPriceWithCommas(getPrice(selectedPlan))}/{selectedCycle}</Text>
              </View>

              {status === 'idle' && paymentMethod === 'mpesa' && (
                <>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>M-Pesa Phone Number</Text>
                    <View style={styles.phoneInput}>
                      <Text style={styles.phonePrefix}>+254</Text>
                      <TextInput style={styles.phoneInputField} placeholder="712345678" placeholderTextColor="#64748b" keyboardType="phone-pad" value={phone} onChangeText={(text) => { setPhone(formatMpesaNumber(text)); if (error) setError(''); }} />
                    </View>
                    <Text style={styles.inputHint}>Enter number without leading zero (e.g., 712345678)</Text>
                  </View>
                  {error && <Text style={styles.errorText}>{error}</Text>}
                  <TouchableOpacity style={styles.mpesaPayButton} onPress={handlePay}><Text style={styles.payButtonText}>Pay Now</Text></TouchableOpacity>
                </>
              )}

              {status === 'idle' && paymentMethod === 'paystack' && (
                <>
                  <View style={styles.paystackInfo}>
                    <Text style={styles.paystackInfoText}>💳 Multiple Payment Options Available</Text>
                    <Text style={styles.paystackInfoSubtext}>Choose from: Card, M-Pesa, or Bank Transfer</Text>
                  </View>
                  {error && <Text style={styles.errorText}>{error}</Text>}
                  <TouchableOpacity style={styles.paystackButton} onPress={handlePay} disabled={paystackLoading}>
                    <Text style={styles.paystackButtonText}>{paystackLoading ? 'Opening payment window...' : 'Continue to Payment'}</Text>
                  </TouchableOpacity>
                </>
              )}

              {status === 'processing' && (
                <View style={styles.statusContainer}><ActivityIndicator size="large" color={paymentMethod === 'mpesa' ? '#4CAF50' : '#f59e0b'} /><Text style={styles.statusText}>Processing payment...</Text></View>
              )}
              {status === 'sent' && (
                <View style={styles.statusContainer}><Text style={styles.statusIcon}>📱</Text><Text style={styles.statusTitle}>Check your phone</Text><Text style={styles.statusSubtext}>Enter your M-Pesa PIN to complete payment</Text></View>
              )}
              {status === 'completed' && (
                <View style={styles.statusContainer}><View style={styles.successIcon}><Text style={styles.successIconText}>✓</Text></View><Text style={styles.successTitle}>Payment Successful!</Text><Text style={styles.successSubtext}>Your plan has been upgraded</Text></View>
              )}
              {status === 'error' && (
                <View style={styles.statusContainer}><Text style={styles.errorIcon}>!</Text><Text style={styles.errorTitle}>Payment Failed</Text><Text style={styles.errorSubtext}>{error}</Text><TouchableOpacity style={styles.retryButton} onPress={() => setStatus('idle')}><Text style={styles.retryButtonText}>Try Again</Text></TouchableOpacity></View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Installment Modal */}
      <Modal visible={showInstallmentModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Installment Payment Plan</Text>
              <TouchableOpacity onPress={() => { setShowInstallmentModal(false); setShowModal(true); }}><Text style={styles.modalClose}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <View style={styles.installmentTotalCard}>
                <Text style={styles.installmentTotalLabel}>Total Amount</Text>
                <Text style={styles.installmentTotalAmount}>KES {installmentPlan?.totalAmount?.toLocaleString() || '0'}</Text>
                <Text style={styles.installmentTotalHint}>Split into {installmentPlan?.numberOfInstallments} installments due to M-Pesa limit</Text>
              </View>

              <View style={styles.installmentsList}>
                <Text style={styles.installmentsTitle}>Installments:</Text>
                {installmentPlan?.installments?.map((inst, idx) => (
                  <View key={inst.id} style={styles.installmentItem}>
                    <View><Text style={styles.installmentItemTitle}>Installment {idx + 1} of {installmentPlan.numberOfInstallments}</Text><Text style={styles.installmentItemDue}>Due: {inst.dueDate}</Text></View>
                    <View style={styles.installmentItemRight}>
                      <Text style={styles.installmentItemAmount}>KES {formatPriceWithCommas(inst.amount)}</Text>
                      {inst.status === 'paid' ? <Text style={styles.installmentItemPaid}>✓ Paid</Text> : (
                        <TouchableOpacity style={styles.installmentItemButton} onPress={() => payInstallment(inst.id, inst.amount)} disabled={installmentPaymentStatus !== 'idle'}>
                          <Text style={styles.installmentItemButtonText}>Pay Now</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </View>

              {installmentPaymentStatus === 'processing' && (<View style={styles.statusContainer}><ActivityIndicator size="large" color="#4CAF50" /><Text style={styles.statusText}>Processing payment...</Text></View>)}
              {installmentPaymentStatus === 'sent' && (<View style={styles.statusContainer}><Text style={styles.statusIcon}>📱</Text><Text style={styles.statusTitle}>Check your phone</Text><Text style={styles.statusSubtext}>Enter your M-Pesa PIN</Text></View>)}
              {installmentPaymentStatus === 'completed' && (<View style={styles.statusContainer}><View style={styles.successIcon}><Text style={styles.successIconText}>✓</Text></View><Text style={styles.successTitle}>Installment Paid!</Text></View>)}
              {installmentPaymentStatus === 'error' && (<View style={styles.statusContainer}><Text style={styles.errorIcon}>!</Text><Text style={styles.errorTitle}>Payment Failed</Text><Text style={styles.errorSubtext}>{error}</Text><TouchableOpacity style={styles.retryButton} onPress={() => setInstallmentPaymentStatus('idle')}><Text style={styles.retryButtonText}>Try Again</Text></TouchableOpacity></View>)}

              <View style={styles.installmentFooter}><Text style={styles.installmentFooterText}>📱 Your subscription will be activated after all installments are paid</Text></View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Paystack WebView Modal */}
      <PaystackWebView
        visible={showPaystack}
        onClose={() => {
          setShowPaystack(false);
          setPaystackUrl('');
          setStatus('idle');
          setPaystackLoading(false);
        }}
        authorizationUrl={paystackUrl}
        onSuccess={() => {
          setStatus('completed');
          setShowPaystack(false);
          setPaystackUrl('');
          setTimeout(() => {
            setShowModal(false);
            fetchData();
          }, 2000);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12 },
  headerSection: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff', textAlign: 'center' },
  headerSubtitle: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 4 },
  controlsRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  methodSelector: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, padding: 4 },
  methodButton: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  methodButtonActiveMpesa: { backgroundColor: '#4CAF50' },
  methodButtonActivePaystack: { backgroundColor: '#f59e0b' },
  methodButtonText: { fontSize: 12, color: '#94a3b8', fontWeight: '500' },
  methodButtonTextActive: { color: '#fff' },
  cycleSelector: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, padding: 4 },
  cycleButton: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 },
  cycleButtonActive: { backgroundColor: '#f59e0b' },
  cycleButtonText: { fontSize: 12, color: '#94a3b8', fontWeight: '500' },
  cycleButtonTextActive: { color: '#fff' },
  saveBadge: { backgroundColor: '#10b981', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 },
  saveBadgeText: { fontSize: 9, color: '#fff', fontWeight: 'bold' },
  plansContainer: { paddingHorizontal: 16, gap: 16, paddingBottom: 16 },
  planCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 16, borderWidth: 0.5, borderColor: '#334155', position: 'relative' },
  mpesaPlanCard: { backgroundColor: '#0a2e1a', borderColor: '#4CAF50' },
  popularPlanCard: { borderWidth: 2 },
  currentBadge: { position: 'absolute', top: -10, left: '50%', transform: [{ translateX: -50 }], paddingHorizontal: 12, paddingVertical: 3, borderRadius: 20, zIndex: 1 },
  currentBadgeText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  popularBadge: { position: 'absolute', top: -10, left: '50%', transform: [{ translateX: -50 }], paddingHorizontal: 12, paddingVertical: 3, borderRadius: 20, zIndex: 1 },
  popularBadgeText: { fontSize: 10, color: '#fff', fontWeight: 'bold' },
  planCardTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff', marginTop: 8 },
  planCardDesc: { fontSize: 11, color: '#64748b', marginTop: 4 },
  priceContainer: { flexDirection: 'row', alignItems: 'baseline', marginTop: 12, marginBottom: 16 },
  currencySymbol: { fontSize: 14, color: '#94a3b8', marginRight: 2 },
  priceValue: { fontSize: 28, fontWeight: 'bold', color: '#f59e0b' },
  mpesaPriceValue: { color: '#4CAF50' },
  pricePeriod: { fontSize: 12, color: '#64748b', marginLeft: 4 },
  featuresList: { gap: 6, marginBottom: 16 },
  featureItem: { fontSize: 12, color: '#cbd5e1' },
  upgradePlanButton: { paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  mpesaUpgradeButton: { backgroundColor: '#4CAF50' },
  currentPlanButton: { backgroundColor: '#334155' },
  upgradePlanButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  installmentBanner: { marginHorizontal: 16, marginTop: 8, marginBottom: 16, backgroundColor: '#1e293b', borderRadius: 12, padding: 12, borderWidth: 0.5, borderColor: '#4CAF50' },
  installmentBannerContent: { gap: 8 },
  installmentBannerText: { fontSize: 12, color: '#4CAF50', fontWeight: '500' },
  progressBar: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#4CAF50', borderRadius: 3 },
  installmentBannerAmount: { fontSize: 12, color: '#4CAF50' },
  installmentPayButton: { marginTop: 8, backgroundColor: '#4CAF50', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  installmentPayButtonText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  trustSection: { paddingHorizontal: 16, paddingVertical: 16, alignItems: 'center' },
  trustText: { fontSize: 10, color: '#64748b', textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  modalContainer: { backgroundColor: '#1e293b', borderRadius: 16, width: '90%', maxHeight: '80%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#334155' },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  modalClose: { color: '#fff', fontSize: 18, fontWeight: 'bold', padding: 6 },
  modalBody: { padding: 16 },
  selectedPlanCard: { backgroundColor: '#334155', borderRadius: 12, padding: 16, marginBottom: 16 },
  selectedPlanLabel: { fontSize: 11, color: '#64748b', marginBottom: 4 },
  selectedPlanName: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  selectedPlanPrice: { fontSize: 20, fontWeight: 'bold', color: '#f59e0b' },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 6 },
  phoneInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#334155', borderRadius: 8, borderWidth: 1, borderColor: '#475569', overflow: 'hidden' },
  phonePrefix: { paddingHorizontal: 12, paddingVertical: 12, backgroundColor: '#1e293b', color: '#fff', fontSize: 14, borderRightWidth: 1, borderRightColor: '#475569' },
  phoneInputField: { flex: 1, padding: 12, color: '#fff', fontSize: 14 },
  inputHint: { fontSize: 10, color: '#64748b', marginTop: 4 },
  payButton: { backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  mpesaPayButton: { backgroundColor: '#4CAF50', paddingVertical: 14, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  payButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  paystackButton: { backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  paystackButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  paystackInfo: { backgroundColor: '#f59e0b20', borderRadius: 12, padding: 12, marginBottom: 16, alignItems: 'center' },
  paystackInfoText: { fontSize: 13, color: '#f59e0b', fontWeight: '500', marginBottom: 4 },
  paystackInfoSubtext: { fontSize: 11, color: '#94a3b8' },
  statusContainer: { alignItems: 'center', paddingVertical: 20 },
  statusIcon: { fontSize: 48, marginBottom: 12 },
  statusText: { fontSize: 14, color: '#cbd5e1', marginTop: 12 },
  statusTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff', marginBottom: 8 },
  statusSubtext: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  successIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#10b98120', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIconText: { fontSize: 28, color: '#10b981' },
  successTitle: { fontSize: 16, fontWeight: 'bold', color: '#10b981', marginBottom: 8 },
  successSubtext: { fontSize: 12, color: '#64748b' },
  errorIcon: { fontSize: 48, color: '#ef4444', marginBottom: 12 },
  errorTitle: { fontSize: 16, fontWeight: 'bold', color: '#ef4444', marginBottom: 8 },
  errorSubtext: { fontSize: 12, color: '#64748b', marginBottom: 12, textAlign: 'center' },
  errorText: { color: '#ef4444', fontSize: 12, textAlign: 'center', marginBottom: 12 },
  retryButton: { backgroundColor: '#334155', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8 },
  retryButtonText: { color: '#fff', fontSize: 12 },
  installmentTotalCard: { backgroundColor: '#4CAF5020', borderRadius: 12, padding: 16, marginBottom: 16, alignItems: 'center' },
  installmentTotalLabel: { fontSize: 11, color: '#64748b', marginBottom: 4 },
  installmentTotalAmount: { fontSize: 24, fontWeight: 'bold', color: '#4CAF50', marginBottom: 4 },
  installmentTotalHint: { fontSize: 10, color: '#64748b' },
  installmentsList: { marginBottom: 16 },
  installmentsTitle: { fontSize: 12, fontWeight: '500', color: '#cbd5e1', marginBottom: 8 },
  installmentItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#334155', borderRadius: 10, padding: 12, marginBottom: 8 },
  installmentItemTitle: { fontSize: 13, fontWeight: '500', color: '#fff' },
  installmentItemDue: { fontSize: 10, color: '#64748b', marginTop: 2 },
  installmentItemRight: { alignItems: 'flex-end' },
  installmentItemAmount: { fontSize: 14, fontWeight: 'bold', color: '#f59e0b', marginBottom: 4 },
  installmentItemPaid: { fontSize: 11, color: '#10b981' },
  installmentItemButton: { backgroundColor: '#4CAF50', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6 },
  installmentItemButtonText: { color: '#fff', fontSize: 11, fontWeight: '500' },
  installmentFooter: { marginTop: 12, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: '#334155' },
  installmentFooterText: { fontSize: 10, color: '#64748b', textAlign: 'center' },
});