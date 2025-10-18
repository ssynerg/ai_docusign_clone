
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, Users, TrendingUp } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AffiliateUser {
  id: string;
  name: string;
  email: string;
  totalEarnings: number;
  pendingEarnings: number;
  totalReferrals: number;
  activeReferrals: number;
}

interface PendingPayout {
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
}

export default function AdminAffiliatesPage() {
  const { toast } = useToast();
  const [affiliates, setAffiliates] = useState<AffiliateUser[]>([]);
  const [pendingPayouts, setPendingPayouts] = useState<PendingPayout[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingPayout, setProcessingPayout] = useState(false);
  const [selectedUser, setSelectedUser] = useState<PendingPayout | null>(null);
  const [payoutData, setPayoutData] = useState({
    paymentMethod: "stripe",
    transactionId: "",
    notes: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/affiliates/overview");
      if (res.ok) {
        const data = await res.json();
        setAffiliates(data.affiliates || []);
        setPendingPayouts(data.pendingPayouts || []);
      }
    } catch (error) {
      console.error("Error fetching affiliate data:", error);
      toast({
        title: "Error",
        description: "Failed to load affiliate data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleProcessPayout = async () => {
    if (!selectedUser) return;

    try {
      setProcessingPayout(true);
      const res = await fetch("/api/admin/affiliates/process-payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: selectedUser.userId,
          amount: selectedUser.amount,
          paymentMethod: payoutData.paymentMethod,
          transactionId: payoutData.transactionId,
          notes: payoutData.notes,
        }),
      });

      if (res.ok) {
        toast({
          title: "Success",
          description: "Payout processed successfully",
        });
        setSelectedUser(null);
        setPayoutData({
          paymentMethod: "stripe",
          transactionId: "",
          notes: "",
        });
        fetchData();
      } else {
        throw new Error("Failed to process payout");
      }
    } catch (error) {
      console.error("Error processing payout:", error);
      toast({
        title: "Error",
        description: "Failed to process payout",
        variant: "destructive",
      });
    } finally {
      setProcessingPayout(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const totalPendingPayouts = pendingPayouts.reduce(
    (sum, payout) => sum + payout.amount,
    0
  );
  const totalAffiliates = affiliates.filter((a) => a.totalReferrals > 0).length;
  const totalEarnings = affiliates.reduce((sum, a) => sum + a.totalEarnings, 0);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Affiliate Management</h1>
        <p className="text-muted-foreground">
          Manage affiliate program, earnings, and payouts
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Affiliates</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAffiliates}</div>
            <p className="text-xs text-muted-foreground">
              Users with referrals
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalEarnings.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">All-time affiliate earnings</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Payouts</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalPendingPayouts.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              {pendingPayouts.length} pending payouts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Payouts */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Payouts</CardTitle>
          <CardDescription>Affiliates waiting for payment</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingPayouts.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No pending payouts
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingPayouts.map((payout) => (
                  <TableRow key={payout.userId}>
                    <TableCell className="font-medium">{payout.userName}</TableCell>
                    <TableCell>{payout.userEmail}</TableCell>
                    <TableCell className="text-right font-medium">
                      ${payout.amount.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            size="sm"
                            onClick={() => setSelectedUser(payout)}
                          >
                            Process Payout
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Process Affiliate Payout</DialogTitle>
                            <DialogDescription>
                              Process payout for {payout.userName} (${payout.amount.toFixed(2)})
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label htmlFor="paymentMethod">Payment Method</Label>
                              <Select
                                value={payoutData.paymentMethod}
                                onValueChange={(value) =>
                                  setPayoutData({ ...payoutData, paymentMethod: value })
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select method" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="stripe">Stripe</SelectItem>
                                  <SelectItem value="paypal">PayPal</SelectItem>
                                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="transactionId">Transaction ID</Label>
                              <Input
                                id="transactionId"
                                value={payoutData.transactionId}
                                onChange={(e) =>
                                  setPayoutData({
                                    ...payoutData,
                                    transactionId: e.target.value,
                                  })
                                }
                                placeholder="txn_1234567890"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="notes">Notes (Optional)</Label>
                              <Input
                                id="notes"
                                value={payoutData.notes}
                                onChange={(e) =>
                                  setPayoutData({ ...payoutData, notes: e.target.value })
                                }
                                placeholder="Additional notes..."
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button
                              onClick={handleProcessPayout}
                              disabled={processingPayout}
                            >
                              {processingPayout ? "Processing..." : "Confirm Payout"}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* All Affiliates */}
      <Card>
        <CardHeader>
          <CardTitle>All Affiliates</CardTitle>
          <CardDescription>Overview of all affiliate users</CardDescription>
        </CardHeader>
        <CardContent>
          {affiliates.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No affiliate data available
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Referrals</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                  <TableHead className="text-right">Total Earnings</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {affiliates.map((affiliate) => (
                  <TableRow key={affiliate.id}>
                    <TableCell className="font-medium">{affiliate.name}</TableCell>
                    <TableCell>{affiliate.email}</TableCell>
                    <TableCell className="text-right">
                      {affiliate.totalReferrals}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{affiliate.activeReferrals}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ${affiliate.totalEarnings.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      ${affiliate.pendingEarnings.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
