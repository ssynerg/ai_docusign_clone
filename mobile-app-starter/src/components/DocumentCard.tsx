// SynergySign Mobile - Document Card Component
// Displays a document in list view with status indicators

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Document, DocumentStatus } from '../types';

interface DocumentCardProps {
  document: Document;
  onPress?: () => void;
  onLongPress?: () => void;
}

// Status configuration
const statusConfig: Record<DocumentStatus, { color: string; icon: string; label: string }> = {
  DRAFT: { color: '#6b7280', icon: 'create-outline', label: 'Draft' },
  SENT: { color: '#3b82f6', icon: 'send-outline', label: 'Sent' },
  VIEWED: { color: '#8b5cf6', icon: 'eye-outline', label: 'Viewed' },
  SIGNED: { color: '#10b981', icon: 'checkmark-circle-outline', label: 'Signed' },
  COMPLETED: { color: '#059669', icon: 'checkmark-done-circle', label: 'Completed' },
  EXPIRED: { color: '#ef4444', icon: 'time-outline', label: 'Expired' },
  DECLINED: { color: '#dc2626', icon: 'close-circle-outline', label: 'Declined' },
};

export function DocumentCard({ document, onPress, onLongPress }: DocumentCardProps) {
  const status = statusConfig[document.status] || statusConfig.DRAFT;
  
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const pendingSigners = document.signers?.filter((s) => s.status === 'PENDING').length || 0;
  const completedSigners = document.signers?.filter((s) => s.status === 'COMPLETED').length || 0;
  const totalSigners = document.signers?.length || 0;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      {/* Status indicator bar */}
      <View style={[styles.statusBar, { backgroundColor: status.color }]} />

      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.title} numberOfLines={1}>
              {document.title}
            </Text>
            {document.archived && (
              <View style={styles.archivedBadge}>
                <Text style={styles.archivedText}>Archived</Text>
              </View>
            )}
          </View>
          <View style={[styles.statusBadge, { backgroundColor: `${status.color}20` }]}>
            <Ionicons name={status.icon as any} size={14} color={status.color} />
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        {/* Description */}
        {document.description && (
          <Text style={styles.description} numberOfLines={2}>
            {document.description}
          </Text>
        )}

        {/* Signers info */}
        {totalSigners > 0 && (
          <View style={styles.signersRow}>
            <Ionicons name="people-outline" size={16} color="#6b7280" />
            <Text style={styles.signersText}>
              {completedSigners} of {totalSigners} signed
            </Text>
            {pendingSigners > 0 && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingText}>{pendingSigners} pending</Text>
              </View>
            )}
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.senderInfo}>
            <Ionicons name="person-outline" size={14} color="#9ca3af" />
            <Text style={styles.senderText} numberOfLines={1}>
              {document.sender?.name || document.sender?.email || 'Unknown'}
            </Text>
          </View>
          <Text style={styles.dateText}>{formatDate(document.createdAt)}</Text>
        </View>

        {/* Deadline warning */}
        {document.deadline && new Date(document.deadline) > new Date() && (
          <View style={styles.deadlineRow}>
            <Ionicons name="calendar-outline" size={14} color="#f59e0b" />
            <Text style={styles.deadlineText}>
              Due: {formatDate(document.deadline)}
            </Text>
          </View>
        )}
      </View>

      {/* Chevron */}
      <View style={styles.chevronContainer}>
        <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 6,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statusBar: {
    width: 4,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
  },
  archivedBadge: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  archivedText: {
    fontSize: 10,
    color: '#6b7280',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
    lineHeight: 20,
  },
  signersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  signersText: {
    fontSize: 13,
    color: '#6b7280',
  },
  pendingBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pendingText: {
    fontSize: 11,
    color: '#d97706',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  senderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  senderText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  dateText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  deadlineText: {
    fontSize: 12,
    color: '#f59e0b',
    fontWeight: '500',
  },
  chevronContainer: {
    justifyContent: 'center',
    paddingRight: 12,
  },
});

export default DocumentCard;
