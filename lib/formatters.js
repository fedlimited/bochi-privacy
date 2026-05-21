export const formatCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) return 'KES 0';
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return '-';
  }
};

export const calculateVAT = (grossAmount, rate = 0.16) => {
  const amount = parseFloat(grossAmount) || 0;
  return amount * rate;
};

export const formatNumber = (num, decimals = 0) => {
  if (num === undefined || num === null || isNaN(num)) return '0';
  return num.toLocaleString('en-KE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

export const formatPercentage = (value, total) => {
  if (!total || total === 0) return '0%';
  return `${((value / total) * 100).toFixed(1)}%`;
};