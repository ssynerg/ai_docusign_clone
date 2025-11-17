'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, MailCheck, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get('email') || '';
  const { toast } = useToast();

  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((s) => (s > 0 ? s - 1 : 0));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [resendCooldown]);

  const isCodeValid = useMemo(() => /^(\d){6}$/.test(code), [code]);
  const canSubmit = email.length > 3 && isCodeValid && !isVerifying;

  const simulateVerify = async () => {
    // Dummy API call simulation
    await new Promise((r) => setTimeout(r, 1200));
    // Consider any 6-digit code as success for the mock
    return { ok: true } as const;
  };

  const simulateResend = async () => {
    await new Promise((r) => setTimeout(r, 800));
    return { ok: true } as const;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsVerifying(true);
    try {
      const result = await simulateVerify();
      if (!result.ok) {
        setError('Invalid verification code. Please try again.');
        return;
      }
      toast({
        title: 'Email verified!',
        description: 'Your account is now verified. You can sign in.',
      });
      router.replace('/dashboard');
    } catch (err) {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  const onResend = async () => {
    if (resendCooldown > 0) return;
    if (!email) {
      setError('No email attached, please contact support.');
      return;
    }
    setError(null);
    setResendCooldown(30);
    const res = await simulateResend();
    if (res.ok) {
      toast({
        title: 'Verification code sent',
        description: `We emailed a new code to ${email}.`,
      });
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Alert className="bg-blue-50 border-blue-200">
        <MailCheck className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-blue-800">
          You must verify your email before you can use SynergySign services.
          Enter the 6-digit code we sent to your inbox.
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="code">Verification Code</Label>
        <Input
          id="code"
          inputMode="numeric"
          pattern="\\d{6}"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
          disabled={isVerifying}
          required
        />
        <p className="text-xs text-gray-500">Enter the 6-digit code from your email.</p>
      </div>

      <Button type="submit" className="w-full" disabled={!canSubmit}>
        {isVerifying ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Verifying...
          </>
        ) : (
          'Verify Account'
        )}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onResend}
          className="text-blue-600 hover:text-blue-500 disabled:text-gray-400"
          disabled={resendCooldown > 0 || isVerifying}
        >
          Resend code
        </button>
        <div className="flex items-center gap-2 text-gray-600">
          <Clock className="h-4 w-4" />
          {resendCooldown > 0 ? `You can resend in ${resendCooldown}s` : 'Ready to resend'}
        </div>
      </div>
    </form>
  );
}
