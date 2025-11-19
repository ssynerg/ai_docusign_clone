'use client';

import { useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Building2, Mail, Users, Calendar, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EnterpriseAccount {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  userLimit: number;
  contractStartDate: string | null;
  contractEndDate: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

type SortField = 'name' | 'contactName' | 'contractStartDate' | 'contractEndDate' | 'status';
type SortDirection = 'asc' | 'desc';

type AccountStatus = 'Active' | 'Suspended' | 'Inactive';

function getAccountStatus(account: EnterpriseAccount): AccountStatus {
  const now = new Date();
  
  if (!account.isActive) {
    return 'Suspended';
  }
  
  if (account.contractEndDate) {
    const endDate = new Date(account.contractEndDate);
    if (endDate < now) {
      return 'Inactive';
    }
  }
  
  return 'Active';
}

function isExpired(account: EnterpriseAccount): boolean {
  if (!account.contractEndDate) return false;
  return new Date(account.contractEndDate) < new Date();
}

export default function ActiveEnterprisesTable({ 
  initialEnterprises 
}: { 
  initialEnterprises?: EnterpriseAccount[] 
}) {
  const [enterprises, setEnterprises] = useState<EnterpriseAccount[]>(initialEnterprises || []);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch data from API only if not provided via props (for refresh/retry scenarios)
  const fetchEnterprises = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch('/api/admin/enterprises');
      
      if (!response.ok) {
        throw new Error('Failed to fetch enterprises');
      }
      
      const data = await response.json();
      
      // Serialize dates from API response
      const serializedData: EnterpriseAccount[] = data.map((enterprise: any) => ({
        id: enterprise.id,
        name: enterprise.name,
        contactName: enterprise.contactName,
        contactEmail: enterprise.contactEmail,
        userLimit: enterprise.userLimit,
        contractStartDate: enterprise.contractStartDate ? new Date(enterprise.contractStartDate).toISOString() : null,
        contractEndDate: enterprise.contractEndDate ? new Date(enterprise.contractEndDate).toISOString() : null,
        isActive: enterprise.isActive,
        createdAt: new Date(enterprise.createdAt).toISOString(),
        updatedAt: new Date(enterprise.updatedAt).toISOString(),
      }));
      
      setEnterprises(serializedData);
    } catch (err) {
      console.error('Error fetching enterprises:', err);
      setError('Failed to load enterprises');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredAndSortedEnterprises = useMemo(() => {
    let filtered = enterprises.filter((enterprise) => {
      const matchesSearch =
        enterprise.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        enterprise.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        enterprise.contactEmail.toLowerCase().includes(searchTerm.toLowerCase());
      
      const status = getAccountStatus(enterprise);
      const matchesStatus = statusFilter === 'all' || status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });

    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortField) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'contactName':
          aValue = a.contactName.toLowerCase();
          bValue = b.contactName.toLowerCase();
          break;
        case 'contractStartDate':
          aValue = a.contractStartDate ? new Date(a.contractStartDate).getTime() : Number.MAX_SAFE_INTEGER;
          bValue = b.contractStartDate ? new Date(b.contractStartDate).getTime() : Number.MAX_SAFE_INTEGER;
          break;
        case 'contractEndDate':
          aValue = a.contractEndDate ? new Date(a.contractEndDate).getTime() : Number.MAX_SAFE_INTEGER;
          bValue = b.contractEndDate ? new Date(b.contractEndDate).getTime() : Number.MAX_SAFE_INTEGER;
          break;
        case 'status':
          aValue = getAccountStatus(a);
          bValue = getAccountStatus(b);
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [enterprises, searchTerm, statusFilter, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getStatusBadge = (status: AccountStatus) => {
    const colors: Record<AccountStatus, string> = {
      Active: 'bg-green-100 text-green-800',
      Suspended: 'bg-yellow-100 text-yellow-800',
      Inactive: 'bg-red-100 text-red-800',
    };

    return (
      <Badge className={colors[status] || 'bg-gray-100 text-gray-800'}>
        {status}
      </Badge>
    );
  };

  const SortableHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead>
      <Button
        variant="ghost"
        size="sm"
        className="h-8 -ml-3 hover:bg-transparent"
        onClick={() => handleSort(field)}
      >
        {children}
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    </TableHead>
  );

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <span className="ml-3 text-gray-600">Loading enterprises...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={fetchEnterprises} variant="outline">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex gap-4 mb-6">
        <Input
          placeholder="Search enterprises..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="Suspended">Suspended</SelectItem>
            <SelectItem value="Inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader field="name">Company</SortableHeader>
              <SortableHeader field="contactName">Contact</SortableHeader>
              <TableHead>Email</TableHead>
              <TableHead>Licenses</TableHead>
              <SortableHeader field="contractStartDate">Subscription Start Date</SortableHeader>
              <SortableHeader field="contractEndDate">Expiry Date</SortableHeader>
              <SortableHeader field="status">Status</SortableHeader>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSortedEnterprises.map((enterprise) => {
              const status = getAccountStatus(enterprise);
              const expired = isExpired(enterprise);
              
              return (
                <TableRow 
                  key={enterprise.id}
                  className={expired ? 'bg-red-50 hover:bg-red-100' : ''}
                >
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-gray-400" />
                      <span className={`font-medium ${expired ? 'text-red-700' : ''}`}>
                        {enterprise.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>{enterprise.contactName}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-gray-400" />
                      <span className="text-sm">{enterprise.contactEmail}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span>{enterprise.userLimit} users</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {enterprise.contractStartDate ? (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        {new Date(enterprise.contractStartDate).toLocaleDateString()}
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {enterprise.contractEndDate ? (
                      <div className={`flex items-center gap-2 text-sm ${expired ? 'text-red-600 font-semibold' : 'text-gray-600'}`}>
                        <Calendar className={`h-4 w-4 ${expired ? 'text-red-500' : 'text-gray-400'}`} />
                        {new Date(enterprise.contractEndDate).toLocaleDateString()}
                        {expired && <span className="ml-2 text-xs text-red-600">(Expired)</span>}
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(status)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {filteredAndSortedEnterprises.length === 0 && (
        <div className="text-center py-12">
          <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">No enterprises found</p>
        </div>
      )}
    </div>
  );
}

