'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { 
  CreditCard, 
  CheckCircle, 
  Download,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { format } from 'date-fns';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';

export default function BillingPage() {
  // Add in cancelled subscription state (i.e. non-renewal)
  const { data: session } = useSession() || {};
  const [loading, setLoading] = useState(true);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [showUpdateDialog, setShowUpdateDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursorHistory, setCursorHistory] = useState<(string | null)[]>([null]);
  const [currentCursorIndex, setCurrentCursorIndex] = useState(0);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const pageSize = 10; // Number of invoices per page

  const [currentBillingInfo, setCurrentBillingInfo] = useState({
    plan: session?.user?.subscription?.tier || 'Free',
    status: session?.user?.subscription?.status || 'Inactive',
    nextBillingDate: new Date(Date.now()),
    cardBrand: 'Visa',
    last4: '****',
    expMonth: 12,
    expYear: 2035
  });

  useEffect(() => {
    // Fetch current billing info and payment method from API
    const fetchBillingInfo = async () => {
      if (!session?.user) return;

      try {
        const response = await fetch('/api/billing/payment-method');
        if (!response.ok) {
          console.error('Failed to fetch payment method');
          return;
        }

        const data = await response.json();
        let billingStatus = 'Inactive';
        if (data.subscription) {
          if (data.subscription.cancelAtPeriodEnd === true) {
            billingStatus = 'CANCELLED';
          } else {
            billingStatus = data.subscription.status || 'Active';
          }
        }

        setCurrentBillingInfo({
          plan: data.subscription?.tier || 'Free',
          status: billingStatus,
          nextBillingDate:
            (data.subscription?.currentPeriodEnd 
            ? new Date(data.subscription.currentPeriodEnd)
            : new Date(Date.now())),
          cardBrand: data.paymentMethod?.brand || 'Unknown',
          last4: data.paymentMethod?.last4 || '****',
          expMonth: data.paymentMethod?.expMonth || 12,
          expYear: data.paymentMethod?.expYear || 2024,
        });

        setLoading(false);
      } catch (error) {
        console.error('Error fetching billing info:', error);
      }
    };

    fetchBillingInfo();
  }, [session]);

  // Fetch invoices
  useEffect(() => {
    const fetchInvoices = async () => {
      if (!session?.user) return;

      setInvoicesLoading(true);
      try {
        const currentCursor = cursorHistory[currentCursorIndex];
        const url = currentCursor
          ? `/api/billing/invoices?limit=${pageSize}&starting_after=${currentCursor}`
          : `/api/billing/invoices?limit=${pageSize}`;
          
        const response = await fetch(url);
        if (!response.ok) {
          console.error('Failed to fetch invoices');
          return;
        }

        const data = await response.json();
        setInvoices(data.invoices);
        setNextCursor(data.nextCursor);
      } catch (error) {
        console.error('Error fetching invoices:', error);
      } finally {
        setInvoicesLoading(false);
      }
    };

    fetchInvoices();
  }, [session, currentCursorIndex, cursorHistory]);

  // Check for payment method update success
  useEffect(() => {
    if (searchParams.get('payment_method_updated') === 'true') {
      toast({
        title: "Payment Method Updated",
        description: "Your payment method has been successfully updated.",
      });
      // Remove query parameter
      router.replace('/dashboard/billing');
    }
  }, [searchParams, router, toast]);

  const handleUpdatePaymentMethod = async () => {
    setUpdateLoading(true);
    try {
      const response = await fetch('/api/billing/setup-payment-method', {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to create setup session');
      }

      const data = await response.json();
      
      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Error updating payment method:', error);
      toast({
        title: "Error",
        description: "Failed to initiate payment method update. Please try again.",
        variant: "destructive",
      });
      setUpdateLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    setCancelLoading(true);
    try {
      const res = await fetch('/api/billing/cancel-subscription', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel');
      toast({ title: 'Subscription Cancelled', description: 'Your subscription has been cancelled.' });
      // Optimistically update UI
      setCurrentBillingInfo(prev => ({ ...prev, status: 'CANCELLED' }));
      setShowCancelDialog(false);
    } catch (err) {
      console.error('Cancel error', err);
      toast({ title: 'Error', description: 'Failed to cancel subscription.', variant: 'destructive' });
    } finally {
      setCancelLoading(false);
    }
  };

  const pricingPlans = [
    {
      name: 'Basic',
      price: {
        monthly: '$9.99',
        quarterly: '$29.99',
        annual: '$119.99'
      },
      features: [
        '5 documents per month',
        'Up to 3 signers per document',
        'Basic templates',
        'Email support'
      ],
      isCurrent: session?.user?.subscription?.tier === 'BASIC'
    },
    {
      name: 'Pro',
      price: {
        monthly: '$29.99',
        quarterly: '$89.99',
        annual: '$359.99'
      },
      features: [
        'Unlimited documents',
        'Unlimited signers',
        'Advanced templates',
        'AI features',
        'Priority support',
        'Custom branding'
      ],
      isCurrent: session?.user?.subscription?.tier === 'PRO',
      popular: true
    },
    {
      name: 'Enterprise',
      price: {
        monthly: 'Custom',
        quarterly: 'Custom',
        annual: 'Custom'
      },
      features: [
        'Everything in Pro',
        'Dedicated account manager',
        'Custom integrations',
        'SLA guarantee',
        'Advanced analytics',
        'SSO authentication'
      ],
      isCurrent: session?.user?.subscription?.tier === 'ENTERPRISE'
    }
  ];

  const currentPlanIndex = pricingPlans.findIndex(plan => plan.isCurrent);

  const handleDownloadInvoice = async (invoiceId: string, invoicePdf: string | null, hostedUrl: string | null) => {
    if (invoicePdf) {
      window.open(invoicePdf, '_blank');
    } else if (hostedUrl) {
      window.open(hostedUrl, '_blank');
    } else {
      toast({
        title: 'Error',
        description: 'Invoice download not available',
        variant: 'destructive',
      });
    }
  };

  const handleNextPage = () => {
    if (nextCursor) {
      const newIndex = currentCursorIndex + 1;
      // If this is a new page we haven't visited, add the cursor to history
      if (newIndex >= cursorHistory.length) {
        setCursorHistory([...cursorHistory, nextCursor]);
      }
      setCurrentCursorIndex(newIndex);
    }
  };

  const handlePreviousPage = () => {
    if (currentCursorIndex > 0) {
      setCurrentCursorIndex(currentCursorIndex - 1);
    }
  };

  const handleUpgrade = (plan: string) => {
    if (plan === 'Enterprise') {
      router.push('/dashboard/billing/enterprise-contact');
    } else {
      router.push(`/dashboard/billing/upgrade?plan=${plan.toLowerCase()}&cycle=${billingCycle}`);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center space-x-4">
        <Link href="/dashboard">
          <Button variant="ghost" size="lg" className="mb-2">
            <ChevronLeft />
          </Button>
        </Link>
        <div className="flex flex-col">
          <h1 className="text-3xl font-bold text-gray-900">Billing & Subscription</h1>
          <p className="text-gray-600 mt-1">Manage your subscription and billing information</p>
        </div>
      </div>

      {/* Current Plan */}
      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>Your active subscription details</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center space-x-3">
                {loading ? (
                  <div className='animate-pulse bg-gray-300 w-20 h-6 rounded-xl'></div>
                ) : (
                  <h3 className="text-2xl font-bold text-gray-900">
                    {currentBillingInfo.plan} Plan
                  </h3>  
                )}
                {loading ? (
                  <div className='animate-pulse bg-gray-300 w-20 h-6 rounded-xl'></div>
                ) : (
                  <Badge className={currentBillingInfo.status === 'ACTIVE' ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-red-100 text-red-800 hover:bg-red-200'}>
                    {currentBillingInfo.status}
                  </Badge>
                )}
              </div>
              <div className="flex space-x-4 items-center">
                {currentBillingInfo.status === 'CANCELLED' ? (
                  <>
                  <p className="text-gray-600">
                    Subscription will end on: 
                  </p>
                  {loading ? (<div className='animate-pulse bg-gray-300 w-40 h-6 rounded-xl'></div>) : (<span>{format(currentBillingInfo.nextBillingDate, 'PPP')}</span>)}
                  </>
                ) : currentBillingInfo.status === 'ACTIVE' ? (
                  <>
                  <p className="text-gray-600">
                  Next billing date:
                  </p>
                  {loading ? (<div className='animate-pulse bg-gray-300 w-40 h-6 rounded-xl'></div>) : (<span>{format(currentBillingInfo.nextBillingDate, 'PPP')}</span>)}
                  </>
                ) : (
                  <p>No billing information available</p>
                )}

                
              </div>
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <CreditCard className="w-4 h-4" />
                {loading ? (
                  <span className='animate-pulse'>•••• •••• •••• ••••</span>
                ) : (
                  <span>•••• •••• •••• {currentBillingInfo.last4}</span>
                )}
              </div>
            </div>
            <div className="space-x-2">
              <Button 
                variant="outline" 
                onClick={() => setShowUpdateDialog(true)}
                disabled={loading || currentBillingInfo.status !== 'ACTIVE'}
              >
                Update Payment Method
              </Button>
              <Button 
                variant="outline"
                onClick={() => setShowCancelDialog(true)}
                disabled={loading || currentBillingInfo.status !== 'ACTIVE'}
              >
                Cancel Subscription
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Update Payment Method Dialog */}
      <AlertDialog open={showUpdateDialog} onOpenChange={setShowUpdateDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Update Payment Method</AlertDialogTitle>
            <AlertDialogDescription>
              You'll be redirected to Stripe's secure checkout page to update your payment method.
              Your new payment method will be used for all future billing on your active subscription.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleUpdatePaymentMethod}
              disabled={updateLoading}
            >
              {updateLoading ? 'Redirecting...' : 'Continue to Stripe'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel Subscription Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Subscription</AlertDialogTitle>
            <AlertDialogDescription>
              This will immediately cancel your active subscription. You may lose access to paid features right away along with access to your documents. Are you sure you want to proceed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelLoading}>Keep Subscription</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelSubscription}
              disabled={cancelLoading}
              className='bg-red-600 hover:bg-red-700 click:bg-red-700'
            >
              {cancelLoading ? 'Cancelling...' : 'Confirm Cancellation'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Available Plans */}
      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Available Plans</h2>
          
          {/* Billing Cycle Selector */}
          <div className="inline-flex rounded-lg border p-1 bg-gray-100">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                billingCycle === 'monthly'
                  ? 'bg-white shadow-sm text-gray-900'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('quarterly')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                billingCycle === 'quarterly'
                  ? 'bg-white shadow-sm text-gray-900'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Quarterly
            </button>
            <button
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                billingCycle === 'annual'
                  ? 'bg-white shadow-sm text-gray-900'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Annual
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pricingPlans.map((plan, index) => (
            <Card key={plan.name} className={plan.popular ? 'border-blue-600 border-2' : ''}>
              <div className="h-full flex flex-col justify-start">
                {plan.popular && (
                  <div className="bg-blue-600 text-white text-center py-2 text-sm font-medium">
                    Most Popular
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    {plan.name}
                    {plan.isCurrent && (
                      <Badge variant="outline">Current</Badge>
                    )}
                  </CardTitle>
                  <div className="mt-4">
                    <span className="text-4xl font-bold">{plan.price[billingCycle]}</span>
                    <span className="text-gray-600">{" / " + billingCycle}</span>
                  </div>
                </CardHeader>
                <CardContent className='flex-grow'>
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button 
                    className="w-full" 
                    variant={plan.isCurrent ? 'outline' : 'default'}
                    disabled={(plan.isCurrent || currentPlanIndex > index) && currentBillingInfo.status === 'ACTIVE'} //Provide the ability to downgrade or return after cancellation
                    onClick={() => handleUpgrade(plan.name)}
                  >
                    {plan.isCurrent ? 'Current Plan' : plan.name === 'Enterprise' ? 'Contact Sales' : 'Upgrade'}
                  </Button>
                </CardFooter>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Billing History */}
      <Card>
        <CardHeader>
          <CardTitle>Billing History</CardTitle>
          <CardDescription>View and download your past invoices</CardDescription>
        </CardHeader>
        <CardContent>
          {invoicesLoading ? (
            <div className="space-y-4">
              {[...Array(pageSize).keys()].map((i) => (
                <div key={i} className="flex items-center justify-between py-3">
                  <div className="flex items-center space-x-4">
                    <div className="animate-pulse bg-gray-200 w-10 h-10 rounded-lg"></div>
                    <div className="space-y-2">
                      <div className="animate-pulse bg-gray-200 w-40 h-4 rounded"></div>
                      <div className="animate-pulse bg-gray-200 w-60 h-3 rounded"></div>
                    </div>
                  </div>
                  <div className="animate-pulse bg-gray-200 w-20 h-8 rounded"></div>
                </div>
              ))}
            </div>
          ) : invoices.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No billing history available yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {invoices.map((invoice, index) => (
                <div key={invoice.id}>
                  {index > 0 && <Separator />}
                  <div className="flex items-center justify-between py-3">
                    <div className="flex items-center space-x-4">
                      <div className="bg-gray-100 p-2 rounded-lg">
                        <CreditCard className="w-5 h-5 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{invoice.description}</p>
                        <p className="text-sm text-gray-600">
                          {format(new Date(invoice.date), 'PPP')} • {invoice.number || invoice.id}
                        </p>
                        {invoice.type && invoice.type !== 'Payment' && (
                          <Badge variant="secondary" className="mt-1 text-xs">
                            {invoice.type}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="font-semibold text-gray-900">
                          ${invoice.amount} {invoice.currency}
                        </p>
                        <Badge 
                          variant="outline" 
                          className={invoice.paid 
                            ? "text-green-600 border-green-600" 
                            : "text-yellow-600 border-yellow-600"
                          }
                        >
                          {invoice.status}
                        </Badge>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleDownloadInvoice(
                          invoice.id, 
                          invoice.invoicePdf, 
                          invoice.hostedInvoiceUrl
                        )}
                        disabled={!invoice.invoicePdf && !invoice.hostedInvoiceUrl}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
        {!invoicesLoading && invoices.length > 0 && (
          <CardFooter className="flex justify-between items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreviousPage}
              disabled={currentCursorIndex === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <span className="text-sm text-gray-600">Page {currentCursorIndex + 1}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={!nextCursor}
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
