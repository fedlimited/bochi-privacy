import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SupportHub from './app/SupportHub';
import OperationsHub from './app/OperationsHub';
import PayrollHub from './app/PayrollHub';
import StakeholderDashboard from './app/screens/stakeholder/StakeholderDashboard';
import StakeholderProject from './app/screens/StakeholderProject';
import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  Dimensions,
  Image,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Income from './app/Income';
import Expenses from './app/Expenses';
import Projects from './app/Projects';
import FinanceHub from './app/FinanceHub';
import AdminHub from './app/AdminHub';
import TestStakeholderApi from './app/screens/TestStakeholderApi';


import { LogBox } from 'react-native';
LogBox.ignoreLogs(['Warning: ...']);


const Stack = createNativeStackNavigator();

const { width } = Dimensions.get('window');
const API_URL = 'https://buildify-backend-kye8.onrender.com/api';

// Helper function to safely convert string to boolean
const safeBoolean = (value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true';
  }
  return false;
};





const sanitizeUser = (user) => {
  if (!user) return user;
  const cleanUser = { ...user };
  
  // Handle database boolean fields (integer 0/1 and boolean true/false)
  // is_active from DB is integer 0/1
  if (cleanUser.is_active !== undefined) {
    cleanUser.isActive = cleanUser.is_active === 1 || cleanUser.is_active === true;
    cleanUser.is_active = cleanUser.isActive;
  }
  
  // is_super_admin from DB is boolean
  if (cleanUser.is_super_admin !== undefined) {
    cleanUser.isSuperAdmin = cleanUser.is_super_admin === true;
    cleanUser.is_super_admin = cleanUser.isSuperAdmin;
  }
  
  // Handle string boolean fields
  const stringBooleanFields = ['canLogin', 'passwordChanged', 'isStakeholder', 'is_approved', 'is_verified'];
  stringBooleanFields.forEach(field => {
    if (cleanUser[field] !== undefined && typeof cleanUser[field] === 'string') {
      cleanUser[field] = cleanUser[field].toLowerCase() === 'true';
    }
  });
  
  return cleanUser;
};



// ========== LOGIN COMPONENT ==========
function LoginComponent({ onBack, onRegister, onLoginSuccess }) {
  const loginEmailRef = useRef('');
  const isMounted = useRef(true);
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [subdomain, setSubdomain] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [shouldRedirect, setShouldRedirect] = useState(false);

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleSubdomainChange = (text) => {
    const formatted = text.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setSubdomain(formatted);
  };

  const handleOtpChange = (text) => {
    const numbers = text.replace(/\D/g, '').slice(0, 6);
    setOtpCode(numbers);
  };

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleSendOTP = async () => {
    if (!subdomain) {
      setError('Please enter your company subdomain');
      return;
    }
    if (!email) {
      setError('Please enter your email address');
      return;
    }

    loginEmailRef.current = email;

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${API_URL}/auth/send-login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, subdomain }),
      });
      
      const data = await response.json();
      
      if (response.ok && isMounted.current) {
        setStep('otp');
        setResendCooldown(60);
        console.log('Verification code sent to your email');
      } else if (isMounted.current) {
        setError(data.error || 'Failed to send OTP. Check your email and subdomain.');
      }
    } catch (err) {
      if (isMounted.current) {
        setError('Network error. Please check your internet connection.');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  };

  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length < 6) {
      setError('Please enter the 6-digit verification code');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${API_URL}/auth/verify-login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: otpCode, subdomain }),
      });
      
      const data = await response.json();
      
      if (response.ok && data.token && isMounted.current) {
        // Sanitize the user object
        const cleanUser = sanitizeUser(data.user);
        const cleanData = { ...data, user: cleanUser };
        
        setShouldRedirect(true);
        
        if (onLoginSuccess) {
          requestAnimationFrame(() => {
            if (isMounted.current) {
              onLoginSuccess(cleanData);
            }
          });
        }
      } else if (isMounted.current) {
        setError(data.error || 'Invalid verification code');
      }
    } catch (err) {
      if (isMounted.current) {
        setError('Network error. Please try again.');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  };

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/send-login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, subdomain }),
      });
      
      if (response.ok) {
        setResendCooldown(60);
        console.log('New verification code sent');
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to resend code');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  if (shouldRedirect) {
    return (
      <View style={stylesLogin.container}>
        <View style={[stylesLogin.content, { justifyContent: 'center', alignItems: 'center', paddingTop: 200 }]}>
          <ActivityIndicator size="large" color="#f59e0b" />
          <Text style={{ color: '#fff', marginTop: 20 }}>Redirecting to dashboard...</Text>
        </View>
      </View>
    );
  }

  if (step === 'email') {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={stylesLogin.container}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <TouchableOpacity style={stylesLogin.backButton} onPress={onBack}>
            <Text style={stylesLogin.backText}>← Back</Text>
          </TouchableOpacity>
          
          <View style={stylesLogin.content}>
            <View style={stylesLogin.logoContainer}>
              <Image 
                source={require('./assets/logo.png')} 
                style={stylesLogin.logoImage}
                resizeMode="contain"
              />
              <Text style={stylesLogin.logoText}>BOCHI</Text>
              <Text style={stylesLogin.logoSubtext}>Construction Suite</Text>
            </View>
            
            <Text style={stylesLogin.title}>Welcome back</Text>
            <Text style={stylesLogin.subtitle}>Please enter your details to sign in</Text>
            
            <Text style={stylesLogin.label}>Company Domain</Text>
            <View style={stylesLogin.subdomainContainer}>
              <TextInput
                style={stylesLogin.subdomainInput}
                placeholder="acme"
                placeholderTextColor="#64748b"
                value={subdomain}
                onChangeText={handleSubdomainChange}
                autoCapitalize="none"
              />
              <Text style={stylesLogin.subdomainSuffix}>.bochi.ke</Text>
            </View>
            
            <Text style={stylesLogin.label}>Email Address</Text>
            <TextInput
              style={stylesLogin.input}
              placeholder="name@company.com"
              placeholderTextColor="#64748b"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            
            {error ? <Text style={stylesLogin.errorText}>{error}</Text> : null}
            
            <TouchableOpacity style={stylesLogin.button} onPress={handleSendOTP} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={stylesLogin.buttonText}>Send verification code</Text>}
            </TouchableOpacity>
            
            <View style={stylesLogin.divider}>
              <View style={stylesLogin.dividerLine} />
              <Text style={stylesLogin.dividerText}>New to BOCHI?</Text>
              <View style={stylesLogin.dividerLine} />
            </View>
            
            <TouchableOpacity style={stylesLogin.trialButton} onPress={onRegister}>
              <Text style={stylesLogin.trialButtonText}>Start Free Trial →</Text>
            </TouchableOpacity>
            <Text style={stylesLogin.trialNote}>No credit card required • 14-day trial</Text>
            
            <View style={stylesLogin.statsFooter}>
              <View style={stylesLogin.statsRow}>
                <View style={stylesLogin.statItem}>
                  <Text style={stylesLogin.statValue}>500+</Text>
                  <Text style={stylesLogin.statLabel}>Companies</Text>
                </View>
                <View style={stylesLogin.statItem}>
                  <Text style={stylesLogin.statValue}>10k+</Text>
                  <Text style={stylesLogin.statLabel}>Users</Text>
                </View>
                <View style={stylesLogin.statItem}>
                  <Text style={stylesLogin.statValue}>4.9</Text>
                  <Text style={stylesLogin.statLabel}>Rating</Text>
                </View>
              </View>
              <Text style={stylesLogin.statsFooterText}>Trusted by construction companies across the globe</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={stylesLogin.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={stylesLogin.backButton} onPress={() => setStep('email')}>
          <Text style={stylesLogin.backText}>← Back</Text>
        </TouchableOpacity>
        
        <View style={stylesLogin.content}>
          <View style={stylesLogin.logoContainer}>
            <Image 
              source={require('./assets/logo.png')} 
              style={stylesLogin.logoImage}
              resizeMode="contain"
            />
            <Text style={stylesLogin.logoText}>BOCHI</Text>
            <Text style={stylesLogin.logoSubtext}>Construction Suite</Text>
          </View>
          
          <Text style={stylesLogin.title}>Verification</Text>
          <Text style={stylesLogin.subtitle}>
            We sent a 6-digit code to {'\n'}
            <Text style={stylesLogin.emailHighlight}>{email}</Text>
          </Text>
          
          <Text style={stylesLogin.label}>Verification Code</Text>
          <TextInput
            style={stylesLogin.otpInput}
            placeholder="000000"
            placeholderTextColor="#64748b"
            value={otpCode}
            onChangeText={handleOtpChange}
            keyboardType="number-pad"
            maxLength={6}
            textAlign="center"
          />
          
          {error ? <Text style={stylesLogin.errorText}>{error}</Text> : null}
          
          <TouchableOpacity style={stylesLogin.button} onPress={handleVerifyOTP} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={stylesLogin.buttonText}>Verify & Login</Text>}
          </TouchableOpacity>
          
          <View style={stylesLogin.otpActions}>
            <TouchableOpacity onPress={handleResendOTP} disabled={resendCooldown > 0}>
              <Text style={[stylesLogin.resendText, resendCooldown > 0 && stylesLogin.resendDisabled]}>
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('email')}>
              <Text style={stylesLogin.backToEmailText}>Back to email</Text>
            </TouchableOpacity>
          </View>
          
          <View style={stylesLogin.divider}>
            <View style={stylesLogin.dividerLine} />
            <Text style={stylesLogin.dividerText}>New to BOCHI?</Text>
            <View style={stylesLogin.dividerLine} />
          </View>
          
          <TouchableOpacity style={stylesLogin.trialButton} onPress={onRegister}>
            <Text style={stylesLogin.trialButtonText}>Start Free Trial →</Text>
          </TouchableOpacity>
          <Text style={stylesLogin.trialNote}>No credit card required • 14-day trial</Text>
          
          <View style={stylesLogin.statsFooter}>
            <View style={stylesLogin.statsRow}>
              <View style={stylesLogin.statItem}>
                <Text style={stylesLogin.statValue}>500+</Text>
                <Text style={stylesLogin.statLabel}>Companies</Text>
              </View>
              <View style={stylesLogin.statItem}>
                <Text style={stylesLogin.statValue}>10k+</Text>
                <Text style={stylesLogin.statLabel}>Users</Text>
              </View>
              <View style={stylesLogin.statItem}>
                <Text style={stylesLogin.statValue}>4.9</Text>
                <Text style={stylesLogin.statLabel}>Rating</Text>
              </View>
            </View>
            <Text style={stylesLogin.statsFooterText}>Trusted by construction companies across the globe</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const stylesLogin = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  backButton: { position: 'absolute', top: 50, left: 20, zIndex: 10 },
  backText: { color: '#f59e0b', fontSize: 16 },
  content: { paddingHorizontal: 24, paddingTop: 80, paddingBottom: 40 },
  logoContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  logoImage: { width: 40, height: 40, marginRight: 8 },
  logoText: { fontSize: 20, fontWeight: 'bold', color: '#f59e0b' },
  logoSubtext: { fontSize: 10, color: '#64748b', marginLeft: 4 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginBottom: 32 },
  emailHighlight: { color: '#f59e0b', fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '600', color: '#cbd5e1', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155' },
  subdomainContainer: { flexDirection: 'row', alignItems: 'center' },
  subdomainInput: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155', borderRightWidth: 0, borderTopRightRadius: 0, borderBottomRightRadius: 0 },
  subdomainSuffix: { backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 14, color: '#64748b', fontSize: 14, borderWidth: 1, borderColor: '#334155', borderLeftWidth: 0, borderTopRightRadius: 10, borderBottomRightRadius: 10 },
  otpInput: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, color: '#fff', fontSize: 32, fontWeight: 'bold', letterSpacing: 8, borderWidth: 1, borderColor: '#334155', textAlign: 'center' },
  button: { backgroundColor: '#f59e0b', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 24 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  errorText: { color: '#ef4444', textAlign: 'center', marginTop: 16, fontSize: 14 },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  resendText: { color: '#f59e0b', fontSize: 14 },
  resendDisabled: { color: '#64748b' },
  backToEmailText: { color: '#94a3b8', fontSize: 14 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#334155' },
  dividerText: { color: '#64748b', fontSize: 12, marginHorizontal: 16 },
  trialButton: { borderWidth: 2, borderColor: '#f59e0b', borderRadius: 10, padding: 16, alignItems: 'center', backgroundColor: 'transparent' },
  trialButtonText: { color: '#f59e0b', fontSize: 16, fontWeight: '600' },
  trialNote: { color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 12 },
  statsFooter: { marginTop: 32, alignItems: 'center' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginBottom: 12 },
  statItem: { alignItems: 'center' },
  statValue: { color: '#f59e0b', fontSize: 18, fontWeight: 'bold' },
  statLabel: { color: '#64748b', fontSize: 10, marginTop: 2 },
  statsFooterText: { color: '#475569', fontSize: 10, textAlign: 'center' },
});

// ========== REGISTER COMPONENT ==========
function RegisterComponent({ onBack, onLogin, onRegisterSuccess }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [companyData, setCompanyData] = useState({
    name: '', subdomain: '', email: '', phone: '', address: '', kra_pin: '',
  });
  const [adminData, setAdminData] = useState({
    admin_name: '', admin_email: '', admin_password: '', confirm_password: '',
  });

  const handleCompanyChange = (field, value) => {
    if (field === 'subdomain') {
      const formatted = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
      setCompanyData({ ...companyData, subdomain: formatted });
    } else {
      setCompanyData({ ...companyData, [field]: value });
    }
    setError('');
  };

  const handleAdminChange = (field, value) => {
    setAdminData({ ...adminData, [field]: value });
    setError('');
  };

  const validateStep1 = () => {
    if (!companyData.name) { setError('Company name is required'); return false; }
    if (!companyData.subdomain) { setError('Subdomain is required'); return false; }
    if (companyData.subdomain.length < 3) { setError('Subdomain must be at least 3 characters'); return false; }
    return true;
  };

  const validateStep2 = () => {
    if (!adminData.admin_name) { setError('Admin name is required'); return false; }
    if (!adminData.admin_email) { setError('Admin email is required'); return false; }
    if (!adminData.admin_password) { setError('Password is required'); return false; }
    if (adminData.admin_password.length < 6) { setError('Password must be at least 6 characters'); return false; }
    if (adminData.admin_password !== adminData.confirm_password) { setError('Passwords do not match'); return false; }
    return true;
  };

  const handleCompanySubmit = () => {
    if (validateStep1()) setStep(2);
  };

  const handleFinalSubmit = async () => {
    if (!validateStep2()) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`${API_URL}/companies/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: companyData.name,
          subdomain: companyData.subdomain,
          email: companyData.email,
          phone: companyData.phone,
          address: companyData.address,
          kra_pin: companyData.kra_pin.toUpperCase(),
          admin_name: adminData.admin_name,
          admin_email: adminData.admin_email,
          admin_password: adminData.admin_password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const errorMsg = data.error || '';
        if (errorMsg.includes('subdomain')) throw new Error('Subdomain already taken');
        if (errorMsg.includes('email')) throw new Error('Email already registered');
        throw new Error(errorMsg || 'Registration failed');
      }
      setSuccess(`Welcome to BOCHI! ${companyData.name} has been successfully registered.`);
      setTimeout(() => {
        if (onRegisterSuccess) onRegisterSuccess(data);
        else if (onLogin) onLogin();
      }, 3000);
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (step === 1) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={stylesReg.container}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <TouchableOpacity style={stylesReg.backButton} onPress={onBack}><Text style={stylesReg.backText}>← Back</Text></TouchableOpacity>
          <View style={stylesReg.content}>
            <View style={stylesReg.stepIndicator}>
              <View style={[stylesReg.stepCircle, stylesReg.stepActive]}><Text style={stylesReg.stepNumber}>1</Text></View>
              <View style={stylesReg.stepLine} /><View style={stylesReg.stepCircle}><Text style={stylesReg.stepNumber}>2</Text></View>
            </View>
            <Text style={stylesReg.stepLabel}>Step 1 of 2: Company Details</Text>
            <Text style={stylesReg.title}>Start Your Free Trial</Text>
            <Text style={stylesReg.subtitle}>Join thousands of construction companies using BOCHI</Text>
            
            <Text style={stylesReg.label}>🏢 Company Name *</Text>
            <TextInput style={stylesReg.input} placeholder="e.g., Acme Construction Ltd" placeholderTextColor="#64748b" value={companyData.name} onChangeText={(text) => handleCompanyChange('name', text)} />
            
            <Text style={stylesReg.label}>🌐 Company URL (Subdomain) *</Text>
            <View style={stylesReg.subdomainContainer}>
              <TextInput style={stylesReg.subdomainInput} placeholder="acme" placeholderTextColor="#64748b" value={companyData.subdomain} onChangeText={(text) => handleCompanyChange('subdomain', text)} autoCapitalize="none" />
              <Text style={stylesReg.subdomainSuffix}>.bochi.ke</Text>
            </View>
            
            <Text style={stylesReg.label}>📧 Company Email</Text>
            <TextInput style={stylesReg.input} placeholder="info@acme.com" placeholderTextColor="#64748b" value={companyData.email} onChangeText={(text) => handleCompanyChange('email', text)} autoCapitalize="none" keyboardType="email-address" />
            
            <Text style={stylesReg.label}>📞 Phone</Text>
            <TextInput style={stylesReg.input} placeholder="+254 700 000 000" placeholderTextColor="#64748b" value={companyData.phone} onChangeText={(text) => handleCompanyChange('phone', text)} keyboardType="phone-pad" />
            
            <Text style={stylesReg.label}>📍 Address</Text>
            <TextInput style={stylesReg.input} placeholder="Nairobi, Kenya" placeholderTextColor="#64748b" value={companyData.address} onChangeText={(text) => handleCompanyChange('address', text)} />
            
            <Text style={stylesReg.label}>📄 KRA PIN (Optional)</Text>
            <TextInput style={stylesReg.input} placeholder="P051012345Z" placeholderTextColor="#64748b" value={companyData.kra_pin} onChangeText={(text) => handleCompanyChange('kra_pin', text)} autoCapitalize="characters" />
            
            {error ? <Text style={stylesReg.errorText}>{error}</Text> : null}
            
            <TouchableOpacity style={stylesReg.button} onPress={handleCompanySubmit}><Text style={stylesReg.buttonText}>Continue to Admin Account →</Text></TouchableOpacity>
            <TouchableOpacity onPress={onLogin}><Text style={stylesReg.linkText}>Already have an account? Sign in</Text></TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={stylesReg.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={stylesReg.backButton} onPress={() => setStep(1)}><Text style={stylesReg.backText}>← Back</Text></TouchableOpacity>
        <View style={stylesReg.content}>
          <View style={stylesReg.stepIndicator}>
            <View style={[stylesReg.stepCircle, stylesReg.stepCompleted]}><Text style={stylesReg.stepNumber}>✓</Text></View>
            <View style={stylesReg.stepLine} /><View style={[stylesReg.stepCircle, stylesReg.stepActive]}><Text style={stylesReg.stepNumber}>2</Text></View>
          </View>
          <Text style={stylesReg.stepLabel}>Step 2 of 2: Admin Account</Text>
          <Text style={stylesReg.title}>Create Admin Account</Text>
          <Text style={stylesReg.subtitle}>Set up your administrator credentials</Text>
          
          <Text style={stylesReg.label}>👤 Admin Name *</Text>
          <TextInput style={stylesReg.input} placeholder="John Doe" placeholderTextColor="#64748b" value={adminData.admin_name} onChangeText={(text) => handleAdminChange('admin_name', text)} />
          
          <Text style={stylesReg.label}>📧 Admin Email *</Text>
          <TextInput style={stylesReg.input} placeholder="admin@acme.com" placeholderTextColor="#64748b" value={adminData.admin_email} onChangeText={(text) => handleAdminChange('admin_email', text)} autoCapitalize="none" keyboardType="email-address" />
          
          <Text style={stylesReg.label}>🔒 Password *</Text>
          <TextInput style={stylesReg.input} placeholder="Minimum 6 characters" placeholderTextColor="#64748b" value={adminData.admin_password} onChangeText={(text) => handleAdminChange('admin_password', text)} secureTextEntry />
          
          <Text style={stylesReg.label}>🔒 Confirm Password *</Text>
          <TextInput style={stylesReg.input} placeholder="Re-enter password" placeholderTextColor="#64748b" value={adminData.confirm_password} onChangeText={(text) => handleAdminChange('confirm_password', text)} secureTextEntry />
          
          {error ? <Text style={stylesReg.errorText}>{error}</Text> : null}
          {success ? <Text style={stylesReg.successText}>{success}</Text> : null}
          
          <View style={stylesReg.buttonRow}>
            <TouchableOpacity style={[stylesReg.button, stylesReg.buttonOutline]} onPress={() => setStep(1)}><Text style={stylesReg.buttonOutlineText}>Back</Text></TouchableOpacity>
            <TouchableOpacity style={[stylesReg.button, stylesReg.buttonPrimary]} onPress={handleFinalSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={stylesReg.buttonText}>Start Free Trial</Text>}
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={onLogin}><Text style={stylesReg.linkText}>Already have an account? Sign in</Text></TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const stylesReg = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
  backButton: { position: 'absolute', top: 50, left: 20, zIndex: 10 },
  backText: { color: '#f59e0b', fontSize: 16 },
  stepIndicator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  stepCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' },
  stepActive: { backgroundColor: '#f59e0b' },
  stepCompleted: { backgroundColor: '#10b981' },
  stepNumber: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  stepLine: { width: 50, height: 2, backgroundColor: '#334155', marginHorizontal: 8 },
  stepLabel: { textAlign: 'center', color: '#94a3b8', fontSize: 12, marginBottom: 24 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginBottom: 32 },
  label: { fontSize: 14, fontWeight: '600', color: '#cbd5e1', marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1e293b', borderRadius: 10, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155' },
  subdomainContainer: { flexDirection: 'row', alignItems: 'center' },
  subdomainInput: { flex: 1, backgroundColor: '#1e293b', borderRadius: 10, padding: 14, color: '#fff', fontSize: 16, borderWidth: 1, borderColor: '#334155', borderRightWidth: 0, borderTopRightRadius: 0, borderBottomRightRadius: 0 },
  subdomainSuffix: { backgroundColor: '#1e293b', paddingHorizontal: 12, paddingVertical: 14, color: '#64748b', fontSize: 14, borderWidth: 1, borderColor: '#334155', borderLeftWidth: 0, borderTopRightRadius: 10, borderBottomRightRadius: 10 },
  button: { backgroundColor: '#f59e0b', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 24 },
  buttonPrimary: { flex: 2 },
  buttonOutline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#334155', flex: 1 },
  buttonOutlineText: { color: '#cbd5e1', fontSize: 16, fontWeight: '600' },
  buttonRow: { flexDirection: 'row', gap: 12, marginTop: 24 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  linkText: { color: '#f59e0b', textAlign: 'center', marginTop: 20, fontSize: 14 },
  errorText: { color: '#ef4444', textAlign: 'center', marginTop: 16, fontSize: 14 },
  successText: { color: '#10b981', textAlign: 'center', marginTop: 16, fontSize: 14 },
  hint: { fontSize: 11, color: '#64748b', marginTop: 4 },
});

const stylesTopBar = StyleSheet.create({
  container: { 
    backgroundColor: '#1e293b', 
    paddingTop: Platform.OS === 'ios' ? 45 : 25,
    paddingBottom: 6,
    paddingHorizontal: 16,
    borderBottomWidth: 1, 
    borderBottomColor: '#334155' 
  },
  topRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    marginBottom: 6,
  },
  title: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  themeButton: { backgroundColor: '#334155', width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  themeIcon: { fontSize: 16 },
  planRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    marginBottom: 6,
  },
  planBadge: { flexDirection: 'row', alignItems: 'center' },
  planText: { fontSize: 12, fontWeight: '600' },
  trialText: { fontSize: 10, color: '#f59e0b', marginLeft: 4 },
  upgradeButton: { backgroundColor: '#f59e0b', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  upgradeText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  limitsRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  limitItem: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 4,
    backgroundColor: '#334155',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  limitIcon: { fontSize: 10 },
  limitBarContainer: { flex: 1, height: 3, backgroundColor: '#1e293b', borderRadius: 1.5, overflow: 'hidden' },
  limitBar: { height: '100%', borderRadius: 1.5 },
  limitText: { fontSize: 9, color: '#cbd5e1', minWidth: 32 },
  searchContainer: { marginTop: 8, zIndex: 100 },
  searchBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#334155', 
    borderRadius: 8, 
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#475569',
  },
  searchIcon: { fontSize: 14, color: '#64748b', marginRight: 6 },
  searchInput: { 
    flex: 1, 
    color: '#fff', 
    fontSize: 13,
    paddingVertical: 8,
  },
  clearFilterBtn: { 
    backgroundColor: '#ef4444', 
    paddingHorizontal: 8, 
    paddingVertical: 4, 
    borderRadius: 6,
    marginLeft: 6,
  },
  clearFilterText: { color: '#fff', fontSize: 10, fontWeight: '500' },
  closeResultsBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 6,
  },
  closeResultsText: { color: '#94a3b8', fontSize: 12, fontWeight: 'bold' },
  searchResults: { 
    marginTop: 8,
    backgroundColor: '#1e293b', 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#334155',
    maxHeight: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    overflow: 'hidden',
  },
  resultsList: { 
    maxHeight: 360,
  },
  resultItem: { 
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
  },
  resultContent: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultIcon: { fontSize: 16 },
  resultInfo: { flex: 1 },
  resultText: { color: '#cbd5e1', fontSize: 13 },
  resultTextActive: { color: '#f59e0b', fontWeight: '600' },
  resultSubtext: { color: '#64748b', fontSize: 10, marginTop: 2 },
  checkIcon: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold' },
  noResults: { padding: 20, alignItems: 'center' },
  noResultsText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  resultsFooter: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    backgroundColor: '#1e293b',
    alignItems: 'center',
  },
  resultsFooterText: {
    color: '#64748b',
    fontSize: 10,
  },
  activeFilterBadge: { 
    marginTop: 8,
    backgroundColor: '#f59e0b20',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: '#f59e0b',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeFilterText: { color: '#f59e0b', fontSize: 11 },
  clearFilterBadgeText: { color: '#f59e0b', fontSize: 10, marginLeft: 10, fontWeight: '500' },
});

function TopBarComponent({ activeModule, projectOptions, selectedProjectId, onProjectChange, onThemeToggle, onUpgrade, theme, subscription, limits }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (showResults) {
      if (searchQuery.trim()) {
        const filtered = projectOptions.filter(p => 
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.client && p.client.toLowerCase().includes(searchQuery.toLowerCase()))
        );
        setFilteredProjects(filtered);
      } else {
        setFilteredProjects(projectOptions);
      }
    }
  }, [searchQuery, projectOptions, showResults]);

  const getModuleTitle = () => {
    const titles = {
      dashboard: 'Dashboard',
      projects: 'Projects',
      finance: 'Finance',
      operations: 'Operations',
      admin: 'Admin Hub',
      support: 'Support',
    };
    return titles[activeModule] || 'BOCHI';
  };

  const getPlanInfo = () => {
    if (!subscription) return { name: 'Free', color: '#64748b' };
    const planName = subscription.plan_name || 'free';
    return {
      name: planName === 'free' ? 'Free' : planName === 'basic' ? 'Basic' : planName === 'pro' ? 'Pro' : 'Premier',
      color: planName === 'free' ? '#64748b' : planName === 'basic' ? '#10b981' : planName === 'pro' ? '#f59e0b' : '#8b5cf6',
    };
  };

  const plan = getPlanInfo();
  const selectedProject = projectOptions.find(p => p.id === selectedProjectId);

  const handleSelectProject = (projectId) => {
    onProjectChange(projectId);
    setSearchQuery('');
    setShowResults(false);
  };

  const handleFocus = () => {
    setFilteredProjects(projectOptions);
    setShowResults(true);
  };

  return (
    <View style={stylesTopBar.container}>
      <View style={stylesTopBar.topRow}>
        <Text style={stylesTopBar.title}>{getModuleTitle()}</Text>
        <TouchableOpacity style={stylesTopBar.themeButton} onPress={onThemeToggle}>
          <Text style={stylesTopBar.themeIcon}>☀️</Text>
        </TouchableOpacity>
      </View>

      <View style={stylesTopBar.planRow}>
        <View style={stylesTopBar.planBadge}>
          <Text style={[stylesTopBar.planText, { color: plan.color }]}>🏆 {plan.name}</Text>
          {subscription?.status === 'trial' && subscription?.trial_days_remaining > 0 && (
            <Text style={stylesTopBar.trialText}> • {subscription.trial_days_remaining}d</Text>
          )}
        </View>
        {subscription && subscription.plan_name !== 'premier' && (
          <TouchableOpacity style={stylesTopBar.upgradeButton} onPress={onUpgrade}>
            <Text style={stylesTopBar.upgradeText}>Upgrade</Text>
          </TouchableOpacity>
        )}
      </View>

      {limits && (
        <View style={stylesTopBar.limitsRow}>
          <View style={stylesTopBar.limitItem}>
            <Text style={stylesTopBar.limitIcon}>📁</Text>
            <View style={stylesTopBar.limitBarContainer}>
              <View style={[stylesTopBar.limitBar, { width: `${Math.min((limits.projects?.current / limits.projects?.max) * 100, 100)}%`, backgroundColor: (limits.projects?.current >= limits.projects?.max) ? '#ef4444' : '#10b981' }]} />
            </View>
            <Text style={stylesTopBar.limitText}>{limits.projects?.current || 0}/{limits.projects?.max || 0}</Text>
          </View>
          <View style={stylesTopBar.limitItem}>
            <Text style={stylesTopBar.limitIcon}>👷</Text>
            <View style={stylesTopBar.limitBarContainer}>
              <View style={[stylesTopBar.limitBar, { width: `${Math.min((limits.workers?.current / limits.workers?.max) * 100, 100)}%`, backgroundColor: (limits.workers?.current >= limits.workers?.max) ? '#ef4444' : '#10b981' }]} />
            </View>
            <Text style={stylesTopBar.limitText}>{limits.workers?.current || 0}/{limits.workers?.max || 0}</Text>
          </View>
          <View style={stylesTopBar.limitItem}>
            <Text style={stylesTopBar.limitIcon}>👥</Text>
            <View style={stylesTopBar.limitBarContainer}>
              <View style={[stylesTopBar.limitBar, { width: `${Math.min((limits.users?.current / limits.users?.max) * 100, 100)}%`, backgroundColor: (limits.users?.current >= limits.users?.max) ? '#ef4444' : '#10b981' }]} />
            </View>
            <Text style={stylesTopBar.limitText}>{limits.users?.current || 0}/{limits.users?.max || 0}</Text>
          </View>
        </View>
      )}

      {(activeModule === 'dashboard' || activeModule === 'projects' || activeModule === 'finance' || activeModule === 'operations') && projectOptions.length > 0 && (
        <View style={stylesTopBar.searchContainer}>
          <View style={stylesTopBar.searchBox}>
            <Text style={stylesTopBar.searchIcon}>🔍</Text>
            <TextInput
              style={stylesTopBar.searchInput}
              placeholder={selectedProject ? `Filtering: ${selectedProject.name}` : "Search projects..."}
              placeholderTextColor="#64748b"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={handleFocus}
            />
            {selectedProjectId && (
              <TouchableOpacity onPress={() => handleSelectProject(null)} style={stylesTopBar.clearFilterBtn}>
                <Text style={stylesTopBar.clearFilterText}>✕ Clear</Text>
              </TouchableOpacity>
            )}
            {showResults && (
              <TouchableOpacity onPress={() => setShowResults(false)} style={stylesTopBar.closeResultsBtn}>
                <Text style={stylesTopBar.closeResultsText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {showResults && (
            <View style={stylesTopBar.searchResults}>
              <ScrollView 
                style={stylesTopBar.resultsList} 
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
              >
                <TouchableOpacity 
                  style={stylesTopBar.resultItem} 
                  onPress={() => handleSelectProject(null)}
                >
                  <View style={stylesTopBar.resultContent}>
                    <Text style={stylesTopBar.resultIcon}>📁</Text>
                    <View style={stylesTopBar.resultInfo}>
                      <Text style={[stylesTopBar.resultText, !selectedProjectId && stylesTopBar.resultTextActive]}>
                        All Projects
                      </Text>
                      <Text style={stylesTopBar.resultSubtext}>{projectOptions.length} projects total</Text>
                    </View>
                    {!selectedProjectId && (
                      <Text style={stylesTopBar.checkIcon}>✓</Text>
                    )}
                  </View>
                </TouchableOpacity>
                
                {filteredProjects.map(p => (
                  <TouchableOpacity 
                    key={p.id} 
                    style={stylesTopBar.resultItem} 
                    onPress={() => handleSelectProject(p.id)}
                  >
                    <View style={stylesTopBar.resultContent}>
                      <Text style={stylesTopBar.resultIcon}>🏗️</Text>
                      <View style={stylesTopBar.resultInfo}>
                        <Text style={[stylesTopBar.resultText, selectedProjectId === p.id && stylesTopBar.resultTextActive]}>
                          {p.name}
                        </Text>
                        {p.client && (
                          <Text style={stylesTopBar.resultSubtext}>{p.client}</Text>
                        )}
                      </View>
                      {selectedProjectId === p.id && (
                        <Text style={stylesTopBar.checkIcon}>✓</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
                
                {filteredProjects.length === 0 && searchQuery.trim() !== '' && (
                  <View style={stylesTopBar.noResults}>
                    <Text style={stylesTopBar.noResultsText}>No projects matching "{searchQuery}"</Text>
                  </View>
                )}
              </ScrollView>
              
              {filteredProjects.length > 0 && (
                <View style={stylesTopBar.resultsFooter}>
                  <Text style={stylesTopBar.resultsFooterText}>
                    {filteredProjects.length} of {projectOptions.length} projects
                  </Text>
                </View>
              )}
            </View>
          )}
          
          {selectedProjectId && !showResults && (
            <View style={stylesTopBar.activeFilterBadge}>
              <Text style={stylesTopBar.activeFilterText}>📂 Filtering: {selectedProject?.name}</Text>
              <TouchableOpacity onPress={() => handleSelectProject(null)}>
                <Text style={stylesTopBar.clearFilterBadgeText}>✕ Clear</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ========== BOTTOM TAB NAVIGATION ==========
const stylesBottomTab = StyleSheet.create({
  container: { flexDirection: 'row', backgroundColor: '#1e293b', borderTopWidth: 1, borderTopColor: '#334155', paddingVertical: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabActive: { borderTopWidth: 2, borderTopColor: '#f59e0b', marginTop: -2 },
  tabIcon: { fontSize: 22, color: '#64748b' },
  tabIconActive: { color: '#f59e0b' },
  tabLabel: { fontSize: 11, color: '#64748b', marginTop: 4 },
  tabLabelActive: { color: '#f59e0b' },
});

function BottomTabNav({ activeModule, onModuleChange }) {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: '💻' },
    { id: 'projects', label: 'Projects', icon: '🏠' },
    { id: 'finance', label: 'Finance', icon: '💰' },
    { id: 'operations', label: 'Operations', icon: '🛠️' },
    { id: 'admin', label: 'Admin', icon: '🏛️' },
    { id: 'support', label: 'Support', icon: '❓' },
  ];

  return (
    <View style={stylesBottomTab.container}>
      {tabs.map(tab => (
        <TouchableOpacity 
          key={tab.id} 
          style={[stylesBottomTab.tab, activeModule === tab.id && stylesBottomTab.tabActive]}
          onPress={() => onModuleChange(tab.id)}
        >
          <Text style={[stylesBottomTab.tabIcon, activeModule === tab.id && stylesBottomTab.tabIconActive]}>{tab.icon}</Text>
          <Text style={[stylesBottomTab.tabLabel, activeModule === tab.id && stylesBottomTab.tabLabelActive]}>{tab.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ========== DASHBOARD COMPONENT ==========
const stylesDashboard = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  content: { flex: 1 },
  compactHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 16, 
    paddingTop: 8, 
    paddingBottom: 8,
    backgroundColor: '#1e293b',
  },
  compactWelcome: { color: '#94a3b8', fontSize: 11 },
  compactUserName: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginTop: 2 },
  compactLogoutBtn: { backgroundColor: '#ef4444', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
  compactLogoutText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  compactCardsScroll: { paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row' },
  compactCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 10, 
    paddingHorizontal: 14, 
    paddingVertical: 8, 
    marginRight: 10,
    minWidth: 100,
    borderWidth: 1,
    borderColor: '#334155',
  },
  compactCardLabel: { color: '#94a3b8', fontSize: 10, textTransform: 'uppercase' },
  compactCardValue: { fontSize: 16, fontWeight: 'bold', marginTop: 4 },
  chartCard: { backgroundColor: '#1e293b', borderRadius: 12, marginHorizontal: 16, marginTop: 4, marginBottom: 8, padding: 12, borderWidth: 1, borderColor: '#334155' },
  chartTitle: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  chartSubtitle: { color: '#64748b', fontSize: 10, marginBottom: 10 },
  barChartContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 160, marginBottom: 12 },
  barColumn: { alignItems: 'center', flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 130 },
  barIncome: { width: 12, backgroundColor: '#10b981', borderRadius: 4, minHeight: 4 },
  barExpense: { width: 12, backgroundColor: '#ef4444', borderRadius: 4, minHeight: 4 },
  barLabel: { color: '#64748b', fontSize: 10, marginTop: 6 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendColor: { width: 10, height: 10, borderRadius: 3 },
  legendText: { color: '#94a3b8', fontSize: 11 },
  categoryContainer: { gap: 12 },
  categoryItem: { gap: 6 },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoryLabelContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryDot: { width: 10, height: 10, borderRadius: 5 },
  categoryName: { color: '#cbd5e1', fontSize: 13 },
  categoryValue: { color: '#94a3b8', fontSize: 12 },
  progressBarContainer: { height: 6, backgroundColor: '#334155', borderRadius: 3, overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: 3 },
  transactionsCard: { backgroundColor: '#1e293b', borderRadius: 12, margin: 16, marginTop: 4, padding: 12, borderWidth: 1, borderColor: '#334155', marginBottom: 20 },
  transactionsList: { gap: 12 },
  transactionItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#334155' },
  transactionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  transactionDate: { color: '#64748b', fontSize: 12, minWidth: 55 },
  transactionTypeBadge: { fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  incomeBadge: { color: '#10b981', backgroundColor: 'rgba(16, 185, 129, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  expenseBadge: { color: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  transactionDesc: { color: '#cbd5e1', fontSize: 13, maxWidth: 130 },
  transactionAmount: { fontSize: 14, fontWeight: '600' },
  incomeAmount: { color: '#10b981' },
  expenseAmount: { color: '#ef4444' },
  emptyText: { color: '#64748b', textAlign: 'center', paddingVertical: 40, fontSize: 14 },
  placeholderContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
  placeholderText: { color: '#cbd5e1', fontSize: 18, fontWeight: '600', marginBottom: 8 },
  placeholderSubtext: { color: '#64748b', fontSize: 14, textAlign: 'center' },
});

function DashboardComponent({ user, token, onLogout, theme = 'dark', onThemeToggle }) {
  // Sanitize user booleans at the component level
  const sanitizedUser = user ? sanitizeUser({ ...user }) : null;
  
  const [projects, setProjects] = useState([]);
  const [income, setIncome] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectOptions, setProjectOptions] = useState([]);
  const [activeModule, setActiveModule] = useState('dashboard');
  const [subscription, setSubscription] = useState(null);
  const [limits, setLimits] = useState({
    projects: { current: 0, max: 0 },
    workers: { current: 0, max: 0 },
    users: { current: 0, max: 0 }
  });

  const isDark = theme === 'dark';
  const bgColor = isDark ? '#0f172a' : '#f8fafc';
  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const textColor = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#94a3b8' : '#475569';
  const textMuted = isDark ? '#64748b' : '#6c757d';
  const borderColor = isDark ? '#334155' : '#e2e8f0';
  
  const filteredIncome = selectedProjectId ? income.filter(i => i.projectId === selectedProjectId) : income;
  const filteredExpenses = selectedProjectId ? expenses.filter(e => e.projectId === selectedProjectId) : expenses;
  
  const totalIncome = filteredIncome.reduce((s, i) => s + (i.amountReceived || 0), 0);
  const totalExpenses = filteredExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const cashFlow = totalIncome - totalExpenses;
  const activeProjects = projects.filter(p => p.status === 'Active').length;
  
  const getMonthlyData = () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthName = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
      const monthIncome = filteredIncome.filter(i => i.paymentDate?.startsWith(monthKey)).reduce((s, i) => s + (i.amountReceived || 0), 0);
      const monthExpense = filteredExpenses.filter(e => e.date?.startsWith(monthKey)).reduce((s, e) => s + (e.amount || 0), 0);
      months.push({ name: monthName, income: monthIncome / 1000000, expenses: monthExpense / 1000000 });
    }
    return months;
  };
  
  const getCategoryData = () => {
    const catMap = {};
    filteredExpenses.forEach(e => { catMap[e.category] = (catMap[e.category] || 0) + (e.amount || 0); });
    return Object.entries(catMap).map(([name, value]) => ({ name, value }));
  };
  
  const pieColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
  
  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const tokenAuth = token;
      const [projectsRes, incomeRes, expensesRes] = await Promise.all([
        fetch(`${API_URL}/projects`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/income`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/expenses`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } })
      ]);
      const projectsData = await projectsRes.json();
      const incomeData = await incomeRes.json();
      const expensesData = await expensesRes.json();
      
      setProjects(projectsData);
      setIncome(incomeData);
      setExpenses(expensesData);
      setProjectOptions(projectsData);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscriptionAndLimits = async () => {
    try {
      const tokenAuth = token;
      const [subRes, projectsRes, workersRes, usersRes] = await Promise.all([
        fetch(`${API_URL}/subscription/current`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/subscription/check-limit?type=project`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/subscription/check-limit?type=worker`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } }),
        fetch(`${API_URL}/subscription/check-limit?type=user`, { headers: { 'Authorization': `Bearer ${tokenAuth}` } })
      ]);
      const subscriptionData = await subRes.json();
      setSubscription(subscriptionData);
      setLimits({
        projects: await projectsRes.json(),
        workers: await workersRes.json(),
        users: await usersRes.json()
      });
    } catch (error) {
      console.error('Error fetching subscription:', error);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchSubscriptionAndLimits();
  }, []);

  const cards = [
    { label: 'Active Projects', value: activeProjects.toString(), icon: '📁', color: '#3b82f6' },
    { label: 'Total Income', value: `KES ${(totalIncome / 1000000).toFixed(1)}M`, icon: '📈', color: '#10b981' },
    { label: 'Total Expenses', value: `KES ${(totalExpenses / 1000000).toFixed(1)}M`, icon: '📉', color: '#ef4444' },
    { label: 'Cash Flow', value: `KES ${(Math.abs(cashFlow) / 1000000).toFixed(1)}M`, icon: '💰', color: cashFlow >= 0 ? '#10b981' : '#ef4444' },
  ];
  
  const monthlyData = getMonthlyData();
  const categoryData = getCategoryData();
  const maxBarValue = Math.max(...monthlyData.flatMap(m => [m.income, m.expenses]), 1);

  const recentTransactions = [
    ...filteredIncome.map(i => ({ 
      date: i.payment_date || i.paymentDate || i.date, 
      type: 'Income', 
      desc: i.certificate_no || i.certificateNo || `Income #${i.id}`, 
      amount: i.amount_received || i.amountReceived || i.gross_amount || i.grossAmount || 0 
    })),
    ...filteredExpenses.map(e => ({ 
      date: e.date, 
      type: 'Expense', 
      desc: e.description?.substring(0, 30) || e.category || `Expense #${e.id}`, 
      amount: -(e.amount || 0) 
    })),
  ].filter(t => t.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);
  
  if (loading) {
    return (
      <View style={stylesDashboard.loadingContainer}>
        <ActivityIndicator size="large" color="#f59e0b" />
        <Text style={stylesDashboard.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }
  
  return (
    <View style={[stylesDashboard.container, { backgroundColor: bgColor }]}>
      <TopBarComponent 
        activeModule={activeModule}
        projectOptions={projectOptions}
        selectedProjectId={selectedProjectId}
        onProjectChange={(id) => setSelectedProjectId(id)}
        onThemeToggle={onThemeToggle}
        onUpgrade={() => {}}
        theme={theme}
        subscription={subscription}
        limits={limits}
      />
      
      <ScrollView style={stylesDashboard.content} showsVerticalScrollIndicator={false}>
        {activeModule === 'dashboard' && (
          <>
            <View style={stylesDashboard.compactHeader}>
              <View>
                <Text style={stylesDashboard.compactWelcome}>Welcome,</Text>
                <Text style={stylesDashboard.compactUserName}>{sanitizedUser?.name?.split(' ')[0] || 'User'}</Text>
              </View>
              <TouchableOpacity style={stylesDashboard.compactLogoutBtn} onPress={onLogout}>
                <Text style={stylesDashboard.compactLogoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={stylesDashboard.compactCardsScroll}>
              {cards.map((card, idx) => (
                <View key={idx} style={stylesDashboard.compactCard}>
                  <Text style={stylesDashboard.compactCardLabel}>{card.label}</Text>
                  <Text style={[stylesDashboard.compactCardValue, { color: card.color }]}>{card.value}</Text>
                </View>
              ))}
            </ScrollView>
            
            <View style={stylesDashboard.chartCard}>
              <Text style={stylesDashboard.chartTitle}>Monthly Cash Flow</Text>
              <Text style={stylesDashboard.chartSubtitle}>(in millions KES)</Text>
              <View style={stylesDashboard.barChartContainer}>
                {monthlyData.map((item, idx) => (
                  <View key={idx} style={stylesDashboard.barColumn}>
                    <View style={stylesDashboard.bars}>
                      <View style={[stylesDashboard.barIncome, { height: Math.max((item.income / maxBarValue) * 120, 4) }]} />
                      <View style={[stylesDashboard.barExpense, { height: Math.max((item.expenses / maxBarValue) * 120, 4) }]} />
                    </View>
                    <Text style={stylesDashboard.barLabel}>{item.name}</Text>
                  </View>
                ))}
              </View>
              <View style={stylesDashboard.legend}>
                <View style={stylesDashboard.legendItem}><View style={[stylesDashboard.legendColor, { backgroundColor: '#10b981' }]} /><Text style={stylesDashboard.legendText}>Income</Text></View>
                <View style={stylesDashboard.legendItem}><View style={[stylesDashboard.legendColor, { backgroundColor: '#ef4444' }]} /><Text style={stylesDashboard.legendText}>Expenses</Text></View>
              </View>
            </View>

            <View style={stylesDashboard.chartCard}>
              <Text style={stylesDashboard.chartTitle}>Expenses by Category</Text>
              {categoryData.length > 0 ? (
                <View style={stylesDashboard.categoryContainer}>
                  {categoryData.map((item, idx) => {
                    const percentage = (item.value / totalExpenses) * 100;
                    const formattedAmount = item.value.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                    return (
                      <View key={idx} style={stylesDashboard.categoryItem}>
                        <View style={stylesDashboard.categoryHeader}>
                          <View style={stylesDashboard.categoryLabelContainer}>
                            <View style={[stylesDashboard.categoryDot, { backgroundColor: pieColors[idx % pieColors.length] }]} />
                            <Text style={stylesDashboard.categoryName}>{item.name}</Text>
                          </View>
                          <Text style={stylesDashboard.categoryValue}>KES {formattedAmount}</Text>
                        </View>
                        <View style={stylesDashboard.progressBarContainer}>
                          <View style={[stylesDashboard.progressBar, { width: `${percentage}%`, backgroundColor: pieColors[idx % pieColors.length] }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={stylesDashboard.emptyText}>No expense data</Text>
              )}
            </View>
            
            <View style={stylesDashboard.transactionsCard}>
              <Text style={stylesDashboard.chartTitle}>Recent Transactions</Text>
              {recentTransactions.length > 0 ? (
                <View style={stylesDashboard.transactionsList}>
                  {recentTransactions.map((t, idx) => {
                    const amountValue = Math.abs(t.amount) || 0;
                    const formattedAmount = amountValue.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                    return (
                      <View key={idx} style={stylesDashboard.transactionItem}>
                        <View style={stylesDashboard.transactionLeft}>
                          <Text style={stylesDashboard.transactionDate}>
                            {t.date ? new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'No date'}
                          </Text>
                          <View>
                            <Text style={[stylesDashboard.transactionTypeBadge, t.type === 'Income' ? stylesDashboard.incomeBadge : stylesDashboard.expenseBadge]}>
                              {t.type}
                            </Text>
                            <Text style={stylesDashboard.transactionDesc} numberOfLines={1}>
                              {t.desc || 'No description'}
                            </Text>
                          </View>
                        </View>
                        <Text style={[stylesDashboard.transactionAmount, t.type === 'Income' ? stylesDashboard.incomeAmount : stylesDashboard.expenseAmount]}>
                          {t.type === 'Income' ? '+' : '-'} KES {formattedAmount}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={stylesDashboard.emptyText}>No transactions yet</Text>
              )}
            </View>
          </>
        )}

        {activeModule === 'projects' && <Projects token={token} user={sanitizedUser} />}
        {activeModule === 'finance' && <FinanceHub token={token} user={sanitizedUser} />}
        {activeModule === 'operations' && <OperationsHub token={token} user={sanitizedUser} />}
        {activeModule === 'admin' && <AdminHub token={token} user={sanitizedUser} />}
        {activeModule === 'support' && <SupportHub token={token} user={sanitizedUser} />}
      </ScrollView>
      
      <BottomTabNav activeModule={activeModule} onModuleChange={(module) => setActiveModule(module)} />
    </View>
  );
}

// ========== MAIN APP ==========
export default function App() {
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [testimonialModalVisible, setTestimonialModalVisible] = useState(false);
  const [heroWordIndex, setHeroWordIndex] = useState(0);
  const [testimonials, setTestimonials] = useState([]);
  const [formData, setFormData] = useState({ name: '', role: '', company: '', text: '', rating: 5 });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [authToken, setAuthToken] = useState(null);
  const navigationRef = useNavigationContainerRef();
  
  const spinValue = useRef(new Animated.Value(0)).current;
  const pulseValue = useRef(new Animated.Value(1)).current;
  const isSpinning = useRef(true);
  const stopTimeoutRef = useRef(null);
  const startTimeoutRef = useRef(null);
  const animationRef = useRef(null);
  const pulseAnimationRef = useRef(null);
  const currentRotationRef = useRef(0);

  const getRandomDuration = () => Math.floor(Math.random() * (7000 - 1000 + 1) + 1000);
  const getRandomPause = () => Math.floor(Math.random() * (8000 - 3000 + 1) + 3000);
  const getRandomEasing = () => {
    const easings = [Easing.linear, Easing.ease, Easing.inOut(Easing.quad), Easing.inOut(Easing.cubic), Easing.in(Easing.back()), Easing.out(Easing.elastic(0.8))];
    return easings[Math.floor(Math.random() * easings.length)];
  };

  const startSubtlePulse = () => {
    if (pulseAnimationRef.current) pulseAnimationRef.current.stop();
    pulseAnimationRef.current = Animated.loop(Animated.sequence([
      Animated.timing(pulseValue, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
      Animated.timing(pulseValue, { toValue: 1, duration: 2000, useNativeDriver: true }),
    ])).start();
  };

  const stopSubtlePulse = () => {
    if (pulseAnimationRef.current) pulseAnimationRef.current.stop();
    pulseValue.setValue(1);
  };

  const performRandomSpin = () => {
    if (!isSpinning.current) return;
    stopSubtlePulse();
    const duration = getRandomDuration();
    const easing = getRandomEasing();
    const targetValue = currentRotationRef.current + 1;
    const animation = Animated.timing(spinValue, { toValue: targetValue, duration, useNativeDriver: true, easing });
    animation.start(({ finished }) => {
      if (finished && isSpinning.current) {
        currentRotationRef.current = targetValue;
        if (Math.random() > 0.3) {
          const pauseDuration = getRandomPause();
          startSubtlePulse();
          stopTimeoutRef.current = setTimeout(() => { if (isSpinning.current) performRandomSpin(); }, pauseDuration);
        } else {
          performRandomSpin();
        }
      }
    });
    animationRef.current = animation;
  };

  const startUnpredictableSpin = () => {
    if (!isSpinning.current) return;
    if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
    startSubtlePulse();
    spinValue.setValue(0);
    currentRotationRef.current = 0;
    startTimeoutRef.current = setTimeout(() => { if (isSpinning.current) performRandomSpin(); }, Math.random() * 3000 + 2000);
  };

  useEffect(() => {
    startUnpredictableSpin();
    loadTestimonials();
    const heroInterval = setInterval(() => setHeroWordIndex(prev => (prev + 1) % heroMovingWords.length), 2500);
    return () => {
      clearInterval(heroInterval);
      if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
      if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
      if (animationRef.current) animationRef.current.stop();
    };
  }, []);

  const rotateY = spinValue.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '90deg', '180deg', '270deg', '360deg'], extrapolate: 'extend' });
  const heroMovingWords = ['✅ Save 20+ hours weekly', '✅ Reduce costs by 40%', '✅ Real-time insights', '✅ KRA compliant', '✅ 99.9% uptime', '✅ 500+ happy clients'];

  const features = [
    { icon: '👷🏿', title: 'Subcontractor Management', desc: 'Track quotations, payments, and balances.', benefit: 'Save 10+ hours weekly' },
    { icon: '👥', title: 'Workforce Management', desc: 'Manage workers, attendance, and payroll.', benefit: 'Reduce errors by 95%' },
    { icon: '📦', title: 'Store & Inventory', desc: 'Track materials across multiple projects.', benefit: 'Prevent stockouts' },
    { icon: '🚚', title: 'Procurement', desc: 'Purchase orders and supplier management.', benefit: '40% faster cycle' },
    { icon: '💰', title: 'Financial Tracking', desc: 'Income, expenses, VAT, and P&L reporting.', benefit: 'Real-time visibility' },
    { icon: '📔', title: 'Site Diary', desc: 'Daily records, activities, and incidents.', benefit: 'Complete audit trail' },
  ];

  const portalFeatures = [
    'Live Gantt Charts', 'Dark/Light Mode toggle', 'Collapsible Sidebar',
    'Smart Notifications', 'Document Library', 'Meeting Minutes',
  ];

  const defaultTestimonials = [
    { name: 'John Mwangi', role: 'Project Manager', company: 'Nairobi Heights', text: 'BOCHI has transformed how we manage subcontractor payments. Saves us 5+ hours every week!', rating: 5 },
    { name: 'Mary Wanjiku', role: 'Site Supervisor', company: 'Kisii Hospital Project', text: 'The site diary feature is brilliant. Game changer!', rating: 5 },
    { name: 'James Otieno', role: 'Quantity Surveyor', company: 'Mombasa Port Road', text: 'Project profitability at a glance. Highly recommended!', rating: 5 },
  ];

  const loadTestimonials = async () => {
    try {
      const response = await fetch(`${API_URL}/testimonials/approved?location=landing`);
      const data = await response.json();
      setTestimonials(data.success && data.testimonials?.length > 0 ? data.testimonials : defaultTestimonials);
    } catch (error) {
      setTestimonials(defaultTestimonials);
    }
  };

  const handleSubmitTestimonial = async () => {
    if (!formData.name || !formData.text) { Alert.alert('Error', 'Please enter your name and testimonial'); return; }
    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/testimonials/submit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData) });
      if (response.ok) {
        setSubmitted(true);
        setTimeout(() => { setTestimonialModalVisible(false); setSubmitted(false); setFormData({ name: '', role: '', company: '', text: '', rating: 5 }); loadTestimonials(); }, 2000);
      } else { Alert.alert('Error', 'Failed to submit testimonial'); }
    } catch (error) { Alert.alert('Error', 'Network error'); }
    finally { setSubmitting(false); }
  };






if (authToken && loggedInUser) {
  const isStakeholder = loggedInUser.role === 'stakeholder';
  
  console.log('🔍 === ROUTING CHECK ===');
  console.log('hasToken:', !!authToken);
  console.log('hasUser:', !!loggedInUser);
  console.log('userRole:', loggedInUser?.role);
  console.log('isStakeholder:', isStakeholder);
  console.log('userName:', loggedInUser?.name);
  console.log('userEmail:', loggedInUser?.email);
  
  if (isStakeholder) {
    console.log('✅ ROUTING TO STAKEHOLDER DASHBOARD');
    console.log('Token length:', authToken?.length);
    return (
      <NavigationContainer>




<Stack.Navigator screenOptions={{ headerShown: false }}>
  <Stack.Screen name="StakeholderDashboard" options={{ title: 'Stakeholder Portal' }}>
    {props => <StakeholderDashboard {...props} token={authToken} email={loggedInUser.email} />}
  </Stack.Screen>
  <Stack.Screen name="StakeholderProject" options={{ title: 'Project Details', headerShown: true, headerStyle: { backgroundColor: '#1e293b' }, headerTintColor: '#f59e0b' }} component={StakeholderProject} />
  <Stack.Screen name="TestStakeholderApi" component={TestStakeholderApi} options={{ title: 'API Test', headerShown: true }} />
</Stack.Navigator>

      </NavigationContainer>
    );
  }
  
  console.log('✅ ROUTING TO TENANT DASHBOARD (Role:', loggedInUser?.role, ')');
  return <DashboardComponent user={loggedInUser} token={authToken} onLogout={() => { setAuthToken(null); setLoggedInUser(null); }} />;
}




  if (showLogin) {
    return <LoginComponent onBack={() => setShowLogin(false)} onRegister={() => { setShowLogin(false); setShowRegister(true); }} 


onLoginSuccess={async (data) => { 
  console.log('=== 🟢 LOGIN SUCCESS CALLBACK ===');
  console.log('User role:', data.user?.role);
  console.log('Is stakeholder?', data.user?.role === 'stakeholder');
  console.log('Token received:', data.token ? `Yes (length: ${data.token.length})` : 'No');
  
  const cleanUser = sanitizeUser(data.user);
  
  console.log('Clean user role:', cleanUser.role);
  
  // CRITICAL: Save to AsyncStorage FIRST
  console.log('💾 Saving token and user to AsyncStorage...');
  await AsyncStorage.setItem('authToken', data.token);
  await AsyncStorage.setItem('authUser', JSON.stringify(cleanUser));
  console.log('✅ Saved to AsyncStorage');
  
  // Then set state
  console.log('Setting authToken and loggedInUser state...');
  setAuthToken(data.token); 
  setLoggedInUser(cleanUser); 
  setShowLogin(false);
}}


    />;
  }




  if (showRegister) {
    return <RegisterComponent onBack={() => setShowRegister(false)} onLogin={() => { setShowRegister(false); setShowLogin(true); }} onRegisterSuccess={() => { setShowRegister(false); Alert.alert('Success', 'Account created! Please log in.'); setShowLogin(true); }} />;
  }

  // Landing Page
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => {
          if (!isSpinning.current) return;
          if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
          if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
          if (animationRef.current) animationRef.current.stop();
          stopSubtlePulse();
          Animated.sequence([Animated.timing(pulseValue, { toValue: 0.95, duration: 100, useNativeDriver: true }), Animated.timing(pulseValue, { toValue: 1, duration: 100, useNativeDriver: true })]).start();
          const duration = getRandomDuration();
          const easing = getRandomEasing();
          const targetValue = currentRotationRef.current + 1;
          spinValue.setValue(currentRotationRef.current);
          const animation = Animated.timing(spinValue, { toValue: targetValue, duration, useNativeDriver: true, easing });
          animation.start(({ finished }) => {
            if (finished && isSpinning.current) {
              currentRotationRef.current = targetValue;
              setTimeout(() => {
                if (isSpinning.current) { startSubtlePulse(); startTimeoutRef.current = setTimeout(() => { if (isSpinning.current) performRandomSpin(); }, Math.random() * 2000 + 1000); }
              }, 500);
            }
          });
          animationRef.current = animation;
        }}>
          <View style={styles.logoContainer}>
            <Animated.Image source={require('./assets/logo.png')} style={[styles.logoImage, { transform: [{ perspective: 1000 }, { rotateY: rotateY }, { scale: pulseValue }] }]} resizeMode="contain" />
            <Text style={styles.logoText}>BOCHI</Text><Text style={styles.logoSubtext}>Construction Suite</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.loginBtnAmber} onPress={() => setShowLogin(true)}><Text style={styles.loginBtnAmberText}>Log in</Text></TouchableOpacity>
        </View>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroBadge}><Text style={styles.heroBadgeIcon}>⛑️</Text><Text style={styles.heroBadgeText}>Trusted by 500+ Construction Companies</Text></View>
        <Text style={styles.heroTitle}>Manage Your Construction<Text style={styles.heroHighlight}> Projects Smarter</Text></Text>
        <Text style={styles.heroSubtitle}>From subcontractors and payroll to stores and site diary — plus a dedicated Stakeholder Portal for clients.</Text>
        <TouchableOpacity style={styles.heroPrimaryBtn} onPress={() => setShowRegister(true)}><Text style={styles.heroPrimaryText}>Start Free Trial</Text></TouchableOpacity>
        <View style={styles.heroMarquee}><Text style={styles.heroMarqueeText}>✨ {heroMovingWords[heroWordIndex]}</Text></View>
      </View>

      <View style={styles.stats}>
        <View style={styles.statRow}>
          <View style={styles.statCompact}><Text style={styles.statValueCompact}>500+</Text><Text style={styles.statLabelCompact}>Companies</Text></View>
          <View style={styles.statCompact}><Text style={styles.statValueCompact}>10k+</Text><Text style={styles.statLabelCompact}>Users</Text></View>
          <View style={styles.statCompact}><Text style={styles.statValueCompact}>12+</Text><Text style={styles.statLabelCompact}>Reports</Text></View>
          <View style={styles.statCompact}><Text style={styles.statValueCompact}>99.9%</Text><Text style={styles.statLabelCompact}>Uptime</Text></View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Powerful Features</Text>
        <View style={styles.featuresGrid}>
          {features.slice(0, 6).map((feature, idx) => (
            <View key={idx} style={styles.featureCard}>
              <Text style={styles.featureIcon}>{feature.icon}</Text>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureDesc}>{feature.desc}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.portalSection}>
        <View style={styles.portalBadge}><Text style={styles.portalBadgeIcon}>👁️</Text><Text style={styles.portalBadgeText}>NEW - Client Portal</Text></View>
        <Text style={styles.portalTitle}>Stakeholder Portal<Text style={styles.portalHighlight}> Real-Time Visibility</Text></Text>
        <Text style={styles.portalSubtitle}>Give clients secure access to track progress without edit permissions.</Text>
        <View style={styles.portalFeatures}>
          {portalFeatures.map((feature, idx) => (
            <View key={idx} style={styles.portalFeatureItem}>
              <Text style={styles.portalFeatureCheck}>✅</Text>
              <Text style={styles.portalFeatureText}>{feature}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity style={styles.portalButton} onPress={() => setShowRegister(true)}><Text style={styles.portalButtonText}>Start Free Trial →</Text></TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Trusted by Leaders</Text>
        <View style={styles.testimonialsGrid}>
          {testimonials.slice(0, 3).map((t, idx) => (
            <View key={idx} style={styles.testimonialCard}>
              <View style={styles.testimonialStars}>{[...Array(t.rating || 5)].map((_, i) => <Text key={i} style={styles.starSmall}>★</Text>)}</View>
              <Text style={styles.testimonialText}>"{t.text.substring(0, 80)}..."</Text>
              <Text style={styles.testimonialName}>{t.name}</Text>
              <Text style={styles.testimonialRole}>{t.role}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity style={styles.testimonialButton} onPress={() => setTestimonialModalVisible(true)}><Text style={styles.testimonialButtonText}>✨ Share Your Experience</Text></TouchableOpacity>
      </View>

      <View style={styles.ctaSection}>
        <Text style={styles.ctaTitle}>Ready to Transform Your Construction Management?</Text>
        <TouchableOpacity style={styles.ctaButton} onPress={() => setShowRegister(true)}><Text style={styles.ctaButtonText}>Start Free Trial →</Text></TouchableOpacity>
        <Text style={styles.ctaNote}>No credit card • 14-day trial • Cancel anytime</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerLogo}>🏗️ BOCHI Construction Suite</Text>
        <Text style={styles.footerCopyright}>© 2026 All rights reserved</Text>
        <Text style={styles.footerCredit}>Built with ❤️ in Nairobi, Kenya</Text>
      </View>

      <Modal visible={testimonialModalVisible} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalWrapper}>
            <TouchableOpacity style={styles.modalClose} onPress={() => setTestimonialModalVisible(false)}><Text style={styles.modalCloseText}>✕</Text></TouchableOpacity>
            {submitted ? (
              <View style={styles.modalContainer}>
                <Text style={styles.successIcon}>✅</Text>
                <Text style={styles.successTitle}>Thank You!</Text>
                <Text style={styles.successText}>Your testimonial has been submitted for review.</Text>
              </View>
            ) : (
              <ScrollView style={styles.modalContainer}>
                <Text style={styles.modalTitle}>Share Your Experience</Text>
                <TextInput style={styles.modalInput} placeholder="Your Name *" placeholderTextColor="#64748b" value={formData.name} onChangeText={(text) => setFormData({ ...formData, name: text })} />
                <TextInput style={styles.modalInput} placeholder="Your Role" placeholderTextColor="#64748b" value={formData.role} onChangeText={(text) => setFormData({ ...formData, role: text })} />
                <TextInput style={styles.modalInput} placeholder="Company Name" placeholderTextColor="#64748b" value={formData.company} onChangeText={(text) => setFormData({ ...formData, company: text })} />
                <TextInput style={[styles.modalInput, styles.modalTextArea]} placeholder="Your Testimonial *" placeholderTextColor="#64748b" multiline numberOfLines={4} value={formData.text} onChangeText={(text) => setFormData({ ...formData, text: text })} />
                <View style={styles.ratingContainer}>
                  <Text style={styles.ratingLabel}>Rating:</Text>
                  <View style={styles.starsContainer}>
                    {[1,2,3,4,5].map(star => (<TouchableOpacity key={star} onPress={() => setFormData({ ...formData, rating: star })}><Text style={[styles.star, star <= formData.rating && styles.starActive]}>★</Text></TouchableOpacity>))}
                  </View>
                </View>
                <TouchableOpacity style={styles.modalSubmit} onPress={handleSubmitTestimonial} disabled={submitting}>
                  <Text style={styles.modalSubmitText}>{submitting ? 'Submitting...' : '✨ Submit Testimonial'}</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// Only ONE styles declaration - keep this one
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 50, paddingBottom: 16 },
  logoContainer: { flexDirection: 'row', alignItems: 'center' },
  logoImage: { width: 32, height: 32, marginRight: 4 },
  logoText: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b', marginLeft: 4 },
  logoSubtext: { fontSize: 10, color: '#64748b', marginLeft: 4 },
  headerButtons: { flexDirection: 'row', gap: 12 },
  loginBtnAmber: { backgroundColor: '#f59e0b', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  loginBtnAmberText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  hero: { paddingHorizontal: 20, paddingVertical: 30, alignItems: 'center' },
  heroBadge: { flexDirection: 'row', backgroundColor: 'rgba(245,158,11,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 20 },
  heroBadgeIcon: { fontSize: 12, marginRight: 6 },
  heroBadgeText: { color: '#fbbf24', fontSize: 11 },
  heroTitle: { fontSize: 32, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 12 },
  heroHighlight: { color: '#f59e0b' },
  heroSubtitle: { fontSize: 16, color: '#94a3b8', textAlign: 'center', marginBottom: 24, lineHeight: 24, paddingHorizontal: 20 },
  heroPrimaryBtn: { backgroundColor: '#f59e0b', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 10 },
  heroPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  heroMarquee: { backgroundColor: 'rgba(51,65,85,0.5)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  heroMarqueeText: { color: '#fbbf24', fontSize: 12 },
  stats: { paddingHorizontal: 20, paddingVertical: 20, backgroundColor: 'rgba(30,41,59,0.5)', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#334155' },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statCompact: { alignItems: 'center', flex: 1 },
  statValueCompact: { fontSize: 18, fontWeight: 'bold', color: '#f59e0b' },
  statLabelCompact: { fontSize: 10, color: '#94a3b8', marginTop: 2, textAlign: 'center' },
  section: { paddingHorizontal: 20, paddingVertical: 40 },
  sectionTitle: { fontSize: 28, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 12 },
  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  featureCard: { width: width/2 - 25, backgroundColor: 'rgba(30,41,59,0.5)', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#334155' },
  featureIcon: { fontSize: 32, marginBottom: 8 },
  featureTitle: { fontSize: 14, fontWeight: '600', color: '#fff', marginBottom: 6 },
  featureDesc: { fontSize: 12, color: '#94a3b8', lineHeight: 16 },
  portalSection: { backgroundColor: 'rgba(30,41,59,0.3)', marginHorizontal: 20, borderRadius: 20, padding: 20, marginVertical: 20 },
  portalBadge: { flexDirection: 'row', alignSelf: 'center', backgroundColor: 'rgba(245,158,11,0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginBottom: 12 },
  portalBadgeIcon: { fontSize: 12, marginRight: 6 },
  portalBadgeText: { color: '#f59e0b', fontSize: 11, fontWeight: '500' },
  portalTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 12 },
  portalHighlight: { color: '#f59e0b' },
  portalSubtitle: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginBottom: 24, paddingHorizontal: 20 },
  portalFeatures: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginBottom: 24 },
  portalFeatureItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(51,65,85,0.5)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  portalFeatureCheck: { fontSize: 12, marginRight: 6 },
  portalFeatureText: { fontSize: 12, color: '#cbd5e1' },
  portalButton: { backgroundColor: '#f59e0b', padding: 14, borderRadius: 10, alignItems: 'center', marginHorizontal: 20 },
  portalButtonText: { color: '#fff', fontWeight: '600' },
  testimonialsGrid: { gap: 16 },
  testimonialCard: { backgroundColor: 'rgba(30,41,59,0.5)', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  testimonialStars: { flexDirection: 'row', marginBottom: 12 },
  starSmall: { color: '#fbbf24', fontSize: 14, marginRight: 2 },
  testimonialText: { color: '#cbd5e1', fontSize: 14, lineHeight: 20, marginBottom: 12, fontStyle: 'italic' },
  testimonialName: { color: '#fff', fontWeight: '600', fontSize: 14 },
  testimonialRole: { color: '#94a3b8', fontSize: 12 },
  testimonialButton: { marginTop: 20, alignSelf: 'center', backgroundColor: 'rgba(245,158,11,0.1)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#f59e0b' },
  testimonialButtonText: { color: '#f59e0b', fontWeight: '500' },
  ctaSection: { backgroundColor: '#f59e0b', paddingHorizontal: 24, paddingVertical: 48, alignItems: 'center' },
  ctaTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 12 },
  ctaButton: { backgroundColor: '#fff', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 10 },
  ctaButtonText: { color: '#f59e0b', fontWeight: '600', fontSize: 16 },
  ctaNote: { fontSize: 11, color: '#fef3c7', marginTop: 16 },
  footer: { backgroundColor: '#0f172a', borderTopWidth: 1, borderTopColor: '#334155', paddingHorizontal: 20, paddingVertical: 30, alignItems: 'center' },
  footerLogo: { color: '#f59e0b', fontWeight: 'bold', fontSize: 14, marginBottom: 12 },
  footerCopyright: { color: '#64748b', fontSize: 12, marginBottom: 6 },
  footerCredit: { color: '#475569', fontSize: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalWrapper: { backgroundColor: '#1e293b', borderRadius: 20, width: width - 40, maxHeight: '80%' },
  modalClose: { position: 'absolute', top: 12, right: 12, zIndex: 10, backgroundColor: '#334155', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalCloseText: { color: '#fff', fontSize: 16 },
  modalContainer: { padding: 20 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 20 },
  modalInput: { backgroundColor: '#334155', borderRadius: 10, padding: 12, marginBottom: 12, color: '#fff', fontSize: 14 },
  modalTextArea: { height: 100, textAlignVertical: 'top' },
  ratingContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  ratingLabel: { color: '#94a3b8', fontSize: 14, marginRight: 12 },
  starsContainer: { flexDirection: 'row' },
  star: { fontSize: 28, color: '#334155' },
  starActive: { color: '#fbbf24' },
  modalSubmit: { backgroundColor: '#f59e0b', padding: 14, borderRadius: 10, alignItems: 'center' },
  modalSubmitText: { color: '#fff', fontWeight: '600' },
  successIcon: { fontSize: 48, textAlign: 'center', marginBottom: 16 },
  successTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 8 },
  successText: { fontSize: 14, color: '#94a3b8', textAlign: 'center' },
});