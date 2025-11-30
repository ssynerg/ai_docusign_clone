// SynergySign Mobile - Custom Hooks for Documents
// Provides data fetching and state management for documents

import { useState, useCallback, useEffect } from 'react';
import { api, Document, DocumentsResponse, DocumentQueryParams, DashboardStats } from '../services/api';

// Hook for fetching documents list
export function useDocuments(initialParams?: DocumentQueryParams) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useState<DocumentQueryParams>(initialParams || {});

  const fetchDocuments = useCallback(async (queryParams?: DocumentQueryParams, refresh = false) => {
    const fetchParams = queryParams || params;
    
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const response = await api.getDocuments(fetchParams);
      setDocuments(response.documents);
      setPagination(response.pagination);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch documents';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [params]);

  const refresh = useCallback(() => {
    fetchDocuments(params, true);
  }, [fetchDocuments, params]);

  const loadMore = useCallback(() => {
    if (pagination.page < pagination.totalPages && !isLoading) {
      const newParams = { ...params, page: pagination.page + 1 };
      setParams(newParams);
      fetchDocuments(newParams);
    }
  }, [pagination, isLoading, params, fetchDocuments]);

  const updateParams = useCallback((newParams: Partial<DocumentQueryParams>) => {
    const updatedParams = { ...params, ...newParams, page: 1 };
    setParams(updatedParams);
    fetchDocuments(updatedParams);
  }, [params, fetchDocuments]);

  // Fetch documents on initial mount only
  useEffect(() => {
    fetchDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    documents,
    pagination,
    isLoading,
    isRefreshing,
    error,
    refresh,
    loadMore,
    updateParams,
    hasMore: pagination.page < pagination.totalPages,
  };
}

// Hook for fetching single document
export function useDocument(documentId: string | null) {
  const [document, setDocument] = useState<Document | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDocument = useCallback(async () => {
    if (!documentId) return;

    setIsLoading(true);
    setError(null);

    try {
      const doc = await api.getDocument(documentId);
      setDocument(doc);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch document';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [documentId]);

  const refresh = useCallback(() => {
    fetchDocument();
  }, [fetchDocument]);

  // Fetch document when documentId changes
  useEffect(() => {
    fetchDocument();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  return {
    document,
    isLoading,
    error,
    refresh,
  };
}

// Hook for dashboard stats
export function useDashboardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch stats';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const refresh = useCallback(() => {
    fetchStats(true);
  }, [fetchStats]);

  useEffect(() => {
    fetchStats();
  }, []);

  return {
    stats,
    isLoading,
    isRefreshing,
    error,
    refresh,
  };
}

// Hook for document upload
export function useDocumentUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(async (
    file: { uri: string; name: string; type: string },
    title: string,
    description?: string
  ): Promise<Document | null> => {
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      // Simulate progress (actual progress would need axios config)
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const response = await api.uploadDocument({
        file,
        title,
        description,
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (response.success) {
        return response.document;
      } else {
        throw new Error('Upload failed');
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Upload failed';
      setError(errorMessage);
      return null;
    } finally {
      setIsUploading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setProgress(0);
    setError(null);
  }, []);

  return {
    upload,
    isUploading,
    progress,
    error,
    reset,
  };
}

// Hook for managing signers
export function useSigners(documentId: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addSigners = useCallback(async (signers: { email: string; name: string; order?: number }[]) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.addSigners(documentId, signers);
      return response.signers;
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to add signers';
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [documentId]);

  const removeSigners = useCallback(async (signerIds: string[]) => {
    setIsLoading(true);
    setError(null);

    try {
      await api.removeSigners(documentId, signerIds);
      return true;
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to remove signers';
      setError(errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [documentId]);

  return {
    addSigners,
    removeSigners,
    isLoading,
    error,
  };
}
