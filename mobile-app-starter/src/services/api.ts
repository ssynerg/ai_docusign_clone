// SynergySign Mobile - API Service
// This service handles all API communication with the SynergySign backend

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

// Configuration
// For Android Emulator, use 10.0.2.2 to access localhost
// For iOS Simulator, use localhost
// For physical devices, use your actual server IP/domain
const getApiBaseUrl = (): string => {
  if (__DEV__) {
    // Development - Android Emulator
    return 'http://10.0.2.2:3000/api';
  }
  // Production - replace with your actual domain
  return 'https://your-synergysign-domain.com/api';
};

const API_BASE_URL = getApiBaseUrl();

// Types
export interface User {
  id: string;
  email: string;
  name: string | null;
  role: 'SENDER' | 'SIGNER' | 'ADMIN';
  verified: boolean;
  subscription?: {
    tier: 'FREE' | 'BASIC' | 'PRO' | 'ENTERPRISE';
    status: 'TRIAL' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
    currentPeriodEnd: string | null;
  };
  enterpriseId?: string | null;
  isEnterpriseAdmin?: boolean;
}

export interface SignupData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName?: string;
  referralCode?: string;
  invitationToken?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface Document {
  id: string;
  title: string;
  description: string | null;
  status: 'DRAFT' | 'SENT' | 'VIEWED' | 'SIGNED' | 'COMPLETED' | 'EXPIRED' | 'DECLINED';
  signingOrder: 'SEQUENTIAL' | 'PARALLEL';
  createdAt: string;
  updatedAt: string;
  deadline: string | null;
  sender: {
    id: string;
    name: string;
    email: string;
  };
  signers: DocumentSigner[];
  fields?: DocumentField[];
}

export interface DocumentSigner {
  id: string;
  email: string;
  name: string | null;
  userId: string | null;
  status: 'PENDING' | 'VIEWED' | 'COMPLETED' | 'DECLINED';
  signedAt: string | null;
  order: number;
}

export interface DocumentField {
  id: string;
  fieldType: string;
  label?: string;
  required?: boolean;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value?: string | null;
  assignedToId?: string | null;
}

export interface DocumentsResponse {
  documents: Document[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface DocumentQueryParams {
  status?: string;
  query?: string;
  page?: number;
  limit?: number;
  archived?: boolean;
}

export interface DashboardStats {
  totalDocuments: number;
  pendingSignatures: number;
  completedDocuments: number;
  activeSigners: number;
}

export interface UploadDocumentData {
  file: {
    uri: string;
    name: string;
    type: string;
  };
  title: string;
  description?: string;
}

export interface AddSignerData {
  email: string;
  name: string;
  order?: number;
}

export interface SignFieldData {
  fieldId: string;
  signatureImage: string; // Base64 encoded
}

// API Service Class
class ApiService {
  private client: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        if (!this.accessToken) {
          this.accessToken = await SecureStore.getItemAsync('accessToken');
        }
        if (this.accessToken && config.headers) {
          config.headers.Authorization = `Bearer ${this.accessToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired - clear auth state
          await this.clearAuth();
          // You might want to trigger a navigation to login here
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth methods
  async setToken(token: string): Promise<void> {
    this.accessToken = token;
    await SecureStore.setItemAsync('accessToken', token);
  }

  async getToken(): Promise<string | null> {
    if (!this.accessToken) {
      this.accessToken = await SecureStore.getItemAsync('accessToken');
    }
    return this.accessToken;
  }

  async clearAuth(): Promise<void> {
    this.accessToken = null;
    await SecureStore.deleteItemAsync('accessToken');
    await SecureStore.deleteItemAsync('userData');
  }

  // Authentication endpoints
  async signup(data: SignupData): Promise<AuthResponse> {
    const response = await this.client.post<AuthResponse>('/auth/signup', data);
    return response.data;
  }

  async login(data: LoginData): Promise<AuthResponse> {
    // This calls the NextAuth credentials endpoint on the server
    // The server handles session creation and returns the user with access token
    const response = await this.client.post('/auth/callback/credentials', {
      email: data.email,
      password: data.password,
    });
    return response.data;
  }

  async verifyEmail(code: string): Promise<{ success: boolean }> {
    const response = await this.client.post('/auth/verify', { code });
    return response.data;
  }

  // Document endpoints
  async getDocuments(params?: DocumentQueryParams): Promise<DocumentsResponse> {
    const response = await this.client.get<DocumentsResponse>('/documents', { params });
    return response.data;
  }

  async getDocument(id: string): Promise<Document> {
    const response = await this.client.get<Document>(`/documents/${id}`);
    return response.data;
  }

  async uploadDocument(data: UploadDocumentData): Promise<{ success: boolean; document: Document }> {
    const formData = new FormData();
    
    // Append file
    formData.append('file', {
      uri: data.file.uri,
      name: data.file.name,
      type: data.file.type,
    } as any);
    
    formData.append('title', data.title);
    if (data.description) {
      formData.append('description', data.description);
    }

    const response = await this.client.post('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }

  async getSecureUrl(documentId: string): Promise<{ url: string }> {
    const response = await this.client.get(`/documents/${documentId}/secure-url`);
    return response.data;
  }

  async archiveDocument(documentId: string): Promise<{ success: boolean }> {
    const response = await this.client.post(`/documents/${documentId}/archive`);
    return response.data;
  }

  async deleteDocument(documentId: string): Promise<{ success: boolean }> {
    const response = await this.client.delete(`/documents/${documentId}/delete`);
    return response.data;
  }

  // Signer endpoints
  async addSigners(documentId: string, signers: AddSignerData[]): Promise<{ signers: DocumentSigner[] }> {
    const response = await this.client.post(`/documents/${documentId}/signers`, { signers });
    return response.data;
  }

  async removeSigners(documentId: string, signerIds: string[]): Promise<{ success: boolean }> {
    const response = await this.client.delete(`/documents/${documentId}/signers`, {
      data: { signerIds },
    });
    return response.data;
  }

  // Field endpoints
  async getFields(documentId: string): Promise<{ fields: DocumentField[] }> {
    const response = await this.client.get(`/documents/${documentId}/fields`);
    return response.data;
  }

  async saveFields(documentId: string, fields: Partial<DocumentField>[]): Promise<{ fields: DocumentField[] }> {
    const response = await this.client.post(`/documents/${documentId}/fields`, { fields });
    return response.data;
  }

  async signField(documentId: string, data: SignFieldData): Promise<{ success: boolean }> {
    const response = await this.client.post(`/documents/${documentId}/sign`, data);
    return response.data;
  }

  // Dashboard
  async getDashboardStats(): Promise<DashboardStats> {
    const response = await this.client.get<DashboardStats>('/dashboard/stats');
    return response.data;
  }

  // Template endpoints
  async getTemplates(): Promise<{ templates: any[] }> {
    const response = await this.client.get('/templates');
    return response.data;
  }

  async createFromTemplate(templateId: string, title: string): Promise<Document> {
    const response = await this.client.post('/templates/create-document', {
      templateId,
      title,
    });
    return response.data;
  }

  // Utility
  get axios(): AxiosInstance {
    return this.client;
  }
}

// Export singleton instance
export const api = new ApiService();

// Export class for custom instances
export { ApiService };
