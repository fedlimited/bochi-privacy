import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
} from 'react-native';

export default function DatePicker({ value, onChange, label, required = false }) {
  const [modalVisible, setModalVisible] = useState(false);
  const [tempDate, setTempDate] = useState(value ? new Date(value) : new Date());

  const formatDate = (date) => {
    if (!date) return 'Select date';
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleConfirm = () => {
    onChange(tempDate.toISOString().split('T')[0]);
    setModalVisible(false);
  };

  const changeDate = (days) => {
    const newDate = new Date(tempDate);
    newDate.setDate(newDate.getDate() + days);
    setTempDate(newDate);
  };

  const changeMonth = (months) => {
    const newDate = new Date(tempDate);
    newDate.setMonth(newDate.getMonth() + months);
    setTempDate(newDate);
  };

  const changeYear = (years) => {
    const newDate = new Date(tempDate);
    newDate.setFullYear(newDate.getFullYear() + years);
    setTempDate(newDate);
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    return new Date(year, month + 1, 0).getDate();
  };

  const renderCalendar = () => {
    const year = tempDate.getFullYear();
    const month = tempDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = getDaysInMonth(tempDate);
    const today = new Date();
    
    const days = [];
    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    // Week day headers
    weekDays.forEach(day => {
      days.push(
        <View key={`header-${day}`} style={styles.calendarHeaderCell}>
          <Text style={styles.calendarHeaderText}>{day}</Text>
        </View>
      );
    });
    
    // Empty cells for days before month starts
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<View key={`empty-${i}`} style={styles.calendarCell} />);
    }
    
    // Days of month
    for (let day = 1; day <= daysInMonth; day++) {
      const currentDate = new Date(year, month, day);
      const isSelected = currentDate.toDateString() === tempDate.toDateString();
      const isToday = currentDate.toDateString() === today.toDateString();
      
      days.push(
        <TouchableOpacity
          key={`day-${day}`}
          style={[
            styles.calendarCell,
            isSelected && styles.selectedCell,
            isToday && styles.todayCell,
          ]}
          onPress={() => setTempDate(currentDate)}
        >
          <Text style={[
            styles.calendarCellText,
            isSelected && styles.selectedCellText,
            isToday && styles.todayCellText,
          ]}>
            {day}
          </Text>
        </TouchableOpacity>
      );
    }
    
    return days;
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <View style={styles.container}>
      {label && (
        <Text style={styles.label}>
          {label} {required && <Text style={styles.required}>*</Text>}
        </Text>
      )}
      
      <TouchableOpacity style={styles.input} onPress={() => setModalVisible(true)}>
        <Text style={value ? styles.inputText : styles.placeholderText}>
          {value ? formatDate(new Date(value)) : 'Select date'}
        </Text>
      </TouchableOpacity>
      
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Date</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            
            {/* Year/Month Navigation */}
            <View style={styles.navBar}>
              <TouchableOpacity onPress={() => changeYear(-1)} style={styles.navButton}>
                <Text style={styles.navButtonText}>«</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navButton}>
                <Text style={styles.navButtonText}>‹</Text>
              </TouchableOpacity>
              <View style={styles.monthYearDisplay}>
                <Text style={styles.monthYearText}>
                  {monthNames[tempDate.getMonth()]} {tempDate.getFullYear()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => changeMonth(1)} style={styles.navButton}>
                <Text style={styles.navButtonText}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => changeYear(1)} style={styles.navButton}>
                <Text style={styles.navButtonText}>»</Text>
              </TouchableOpacity>
            </View>
            
            {/* Quick Navigation Buttons */}
            <View style={styles.quickNav}>
              <TouchableOpacity 
                style={styles.quickNavButton} 
                onPress={() => {
                  const today = new Date();
                  setTempDate(today);
                }}
              >
                <Text style={styles.quickNavButtonText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickNavButton} 
                onPress={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  setTempDate(tomorrow);
                }}
              >
                <Text style={styles.quickNavButtonText}>Tomorrow</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickNavButton} 
                onPress={() => {
                  const nextWeek = new Date();
                  nextWeek.setDate(nextWeek.getDate() + 7);
                  setTempDate(nextWeek);
                }}
              >
                <Text style={styles.quickNavButtonText}>Next Week</Text>
              </TouchableOpacity>
            </View>
            
            {/* Calendar */}
            <View style={styles.calendarGrid}>
              {renderCalendar()}
            </View>
            
            {/* Selected Date Display */}
            <View style={styles.selectedDisplay}>
              <Text style={styles.selectedDisplayText}>
                Selected: {formatDate(tempDate)}
              </Text>
            </View>
            
            {/* Action Buttons */}
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]} 
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.confirmButton]} 
                onPress={handleConfirm}
              >
                <Text style={styles.confirmButtonText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#cbd5e1',
    marginBottom: 6,
  },
  required: {
    color: '#ef4444',
  },
  input: {
    backgroundColor: '#334155',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  inputText: {
    color: '#fff',
    fontSize: 14,
  },
  placeholderText: {
    color: '#64748b',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
    overflow: 'hidden',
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
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#334155',
  },
  navButton: {
    padding: 8,
    minWidth: 40,
    alignItems: 'center',
  },
  navButtonText: {
    color: '#f59e0b',
    fontSize: 18,
    fontWeight: 'bold',
  },
  monthYearDisplay: {
    flex: 1,
    alignItems: 'center',
  },
  monthYearText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  quickNav: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#334155',
  },
  quickNavButton: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  quickNavButtonText: {
    color: '#94a3b8',
    fontSize: 11,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  calendarHeaderCell: {
    width: '14.28%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  calendarHeaderText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
  },
  calendarCell: {
    width: '14.28%',
    paddingVertical: 10,
    alignItems: 'center',
  },
  calendarCellText: {
    color: '#cbd5e1',
    fontSize: 13,
  },
  selectedCell: {
    backgroundColor: '#f59e0b',
    borderRadius: 20,
  },
  selectedCellText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  todayCell: {
    borderWidth: 1,
    borderColor: '#f59e0b',
    borderRadius: 20,
  },
  todayCellText: {
    color: '#f59e0b',
    fontWeight: 'bold',
  },
  selectedDisplay: {
    padding: 12,
    backgroundColor: '#334155',
    marginHorizontal: 12,
    marginVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  selectedDisplayText: {
    color: '#f59e0b',
    fontSize: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#334155',
  },
  cancelButtonText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '500',
  },
  confirmButton: {
    backgroundColor: '#f59e0b',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});