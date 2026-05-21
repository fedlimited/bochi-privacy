import * as FileSystem from 'expo-file-system';
import { Share } from 'react-native';

export const exportToCSV = async (data, filename, headers) => {
  try {
    let csvContent = headers.join(',') + '\n';
    
    data.forEach(row => {
      const rowData = headers.map(header => {
        let value = row[header] || '';
        if (value.toString().includes(',')) {
          value = `"${value}"`;
        }
        return value;
      });
      csvContent += rowData.join(',') + '\n';
    });

    const fileUri = FileSystem.documentDirectory + `${filename}.csv`;
    await FileSystem.writeAsStringAsync(fileUri, csvContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    await Share.share({
      url: fileUri,
      message: `Export ${filename}`,
    });

    return true;
  } catch (error) {
    console.error('Export error:', error);
    return false;
  }
};