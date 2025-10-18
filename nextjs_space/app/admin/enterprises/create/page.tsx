
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function CreateEnterprisePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    domain: '',
    contactEmail: '',
    customPricing: '',
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/admin/enterprises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          customPricing: formData.customPricing ? parseFloat(formData.customPricing) : null,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create enterprise');
      }

      toast({
        title: 'Success',
        description: 'Enterprise created successfully',
      });

      router.push('/admin/enterprises');
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create enterprise',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <Link href="/admin/enterprises">
        <Button variant="ghost" className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Enterprises
        </Button>
      </Link>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Create Enterprise Account</CardTitle>
          <CardDescription>Add a new enterprise customer to the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Enterprise Name *</Label>
              <Input
                id="name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Acme Corporation"
              />
            </div>

            <div>
              <Label htmlFor="domain">Email Domain *</Label>
              <Input
                id="domain"
                required
                value={formData.domain}
                onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                placeholder="acme.com"
              />
              <p className="text-sm text-gray-500 mt-1">
                Users with this email domain will automatically be assigned to this enterprise
              </p>
            </div>

            <div>
              <Label htmlFor="contactEmail">Contact Email *</Label>
              <Input
                id="contactEmail"
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                placeholder="contact@acme.com"
              />
            </div>

            <div>
              <Label htmlFor="customPricing">Custom Pricing ($/month)</Label>
              <Input
                id="customPricing"
                type="number"
                step="0.01"
                value={formData.customPricing}
                onChange={(e) => setFormData({ ...formData, customPricing: e.target.value })}
                placeholder="99.99"
              />
              <p className="text-sm text-gray-500 mt-1">Leave empty for standard Enterprise pricing</p>
            </div>

            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes about this enterprise..."
                rows={4}
              />
            </div>

            <div className="flex gap-4">
              <Button type="submit" disabled={loading}>
                {loading ? 'Creating...' : 'Create Enterprise'}
              </Button>
              <Link href="/admin/enterprises">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
