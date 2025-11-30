// SynergySign Mobile - TypeScript Type Definitions

// User Types
export type UserRole = 'SENDER' | 'SIGNER' | 'ADMIN';

export type SubscriptionTier = 'FREE' | 'BASIC' | 'PRO' | 'ENTERPRISE';

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED';

export interface User {
  id: string;
  email: string;
  name: string | null;
  firstName?: string;
  lastName?: string;
  role: UserRole;
  verified: boolean;
  subscription?: Subscription;
  enterpriseId?: string | null;
  isEnterpriseAdmin?: boolean;
  companyName?: string;
  referralCode?: string;
}

export interface Subscription {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  trialEndsAt?: string | null;
}

// Document Types
export type DocumentStatus = 
  | 'DRAFT' 
  | 'SENT' 
  | 'VIEWED' 
  | 'SIGNED' 
  | 'COMPLETED' 
  | 'EXPIRED' 
  | 'DECLINED';

export type SigningOrder = 'SEQUENTIAL' | 'PARALLEL';

export type SignerStatus = 'PENDING' | 'VIEWED' | 'COMPLETED' | 'DECLINED';

export type FieldType = 'SIGNATURE' | 'INITIALS' | 'DATE' | 'CHECKBOX' | 'DROPDOWN' | 'TEXT';

export interface Document {
  id: string;
  title: string;
  description: string | null;
  status: DocumentStatus;
  signingOrder: SigningOrder;
  createdAt: string;
  updatedAt: string;
  deadline: string | null;
  archived: boolean;
  sender: UserSummary;
  signers: DocumentSigner[];
  fields?: DocumentField[];
  aiSummary?: string | null;
  pageCount?: number;
  fileSize?: number;
  fileType?: string;
  originalFileName?: string;
}

export interface UserSummary {
  id: string;
  name: string | null;
  email: string;
}

export interface DocumentSigner {
  id: string;
  email: string;
  name: string | null;
  userId: string | null;
  status: SignerStatus;
  signedAt: string | null;
  order: number;
  accessCode?: string | null;
  message?: string | null;
}

export interface DocumentField {
  id: string;
  type: 'Signature' | 'Date' | 'Name' | 'Email' | 'Text' | 'Checkbox' | 'Initials';
  fieldType: FieldType;
  label: string;
  required: boolean;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value: string | null;
  assignedToId: string | null;
  signedAt?: string | null;
}

// API Response Types
export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiError {
  error: string;
  message?: string;
  details?: string;
  statusCode?: number;
}

export interface DashboardStats {
  totalDocuments: number;
  pendingSignatures: number;
  completedDocuments: number;
  activeSigners: number;
}

// Form Types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  companyName?: string;
  referralCode?: string;
  acceptTerms: boolean;
}

export interface UploadFormData {
  file: FileData | null;
  title: string;
  description?: string;
}

export interface FileData {
  uri: string;
  name: string;
  type: string;
  size?: number;
}

export interface AddSignerFormData {
  email: string;
  name: string;
  order?: number;
  message?: string;
}

// Navigation Types
export type RootStackParamList = {
  // Auth Stack
  Login: undefined;
  Signup: undefined;
  ForgotPassword: undefined;
  VerifyEmail: { email: string };
  
  // Main Stack
  MainTabs: undefined;
  
  // Document Stack
  DocumentDetail: { id: string };
  DocumentUpload: undefined;
  DocumentSign: { id: string; signerId?: string };
  AddSigners: { documentId: string };
  FieldEditor: { documentId: string };
  
  // Settings Stack
  Profile: undefined;
  Settings: undefined;
  Subscription: undefined;
  Help: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Documents: undefined;
  Templates: undefined;
  Profile: undefined;
};

// Component Props Types
export interface DocumentCardProps {
  document: Document;
  onPress?: () => void;
  onLongPress?: () => void;
}

export interface SignerCardProps {
  signer: DocumentSigner;
  onRemove?: () => void;
  editable?: boolean;
}

export interface FieldOverlayProps {
  field: DocumentField;
  selected?: boolean;
  onSelect?: () => void;
  onUpdate?: (field: Partial<DocumentField>) => void;
}

export interface StatCardProps {
  icon: string;
  label: string;
  value: number;
  color: string;
}

// Utility Types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
}

// Theme Types
export interface ThemeColors {
  primary: string;
  primaryDark: string;
  secondary: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  error: string;
  success: string;
  warning: string;
  info: string;
}

export interface Theme {
  colors: ThemeColors;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    full: number;
  };
  typography: {
    h1: { fontSize: number; fontWeight: string };
    h2: { fontSize: number; fontWeight: string };
    h3: { fontSize: number; fontWeight: string };
    body: { fontSize: number };
    caption: { fontSize: number };
  };
}
