"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea"; // if not present, swap for <textarea>
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Building2, Users, Shield, Sparkles, Plug, Lock, Phone, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface EnterpriseFormData {
    companyName: string;
    contactName: string;
    email: string;
    teamSize: string; // now stores a range label like "<10" / "11-25" / etc.
    message: string;
}

export default function EnterpriseContactPage() {
    const { toast } = useToast();
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState<EnterpriseFormData>({
        companyName: "",
        contactName: "",
        email: "",
        teamSize: "",
        message: "",
    });

    const route = useRouter();
    
    // Changable points
    const enterpriseTalkingPoints = [
        { icon: Building2, text: "Dedicated account manager" },
        { icon: Plug, text: "Custom integrations" },
        { icon: Shield, text: "SLA & compliance (SOC2 / GDPR)" },
        { icon: Lock, text: "SSO / advanced authentication" },
        { icon: Sparkles, text: "Advanced analytics & reporting" },
        { icon: Users, text: "Scalable team management" },
        { icon: Phone, text: "Dedicated account manager" },
    ];
    const enterpriseLongPoints = [
        { color: "blue", text: "Security First", description: "We support strict compliance workflows and can align with your procurement & vendor security review process." },
        { color: "green", text: "Future Seeking", description: "We are always evolving to meet the needs of growing teams and enterprises into the future." },
    ];
    const validRanges = [">25", "26-50", "51-100", ">100"];

    const update = (field: keyof EnterpriseFormData, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    // Team size is selected from predefined ranges; ensure selection exists
    
    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.companyName || !form.contactName || !form.email || !form.teamSize) {
            toast({ title: "Missing fields", description: "Please fill all required fields." });
            return;
        }
        if (!validateEmail(form.email)) {
            toast({ title: "Invalid email", description: "Please enter a valid email address." });
            return;
        }
        if (!validRanges.includes(form.teamSize)) {
            toast({ title: "Invalid team size", description: "Select a team size range." });
            return;
        }
        if (form.teamSize === validRanges[0]) {
            toast({ title: "Team size too small", description: "Please select a team size greater than 25 for enterprise inquiries. Otherwise, use our standard billing plan." });
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/enterprise/request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    companyName: form.companyName,
                    contactName: form.contactName,
                    email: form.email,
                    teamSizeRange: form.teamSize,
                    message: form.message,
                }),
            });
            if (res.ok) {
                window.location.href = "/dashboard";
                toast({ title: "Request submitted", description: "Our team will reach out shortly." });
            } else {
                const data = await res.json().catch(() => ({}));
                toast({ title: "Submission failed", description: data.error || "Please try again later." });
            }
        } catch (err) {
            console.error(err);
            toast({ title: "Network error", description: "Unable to submit request." });
        } finally {
            setSubmitting(false);
        }
    };


    return (
        <div className="p-6 max-w-6xl mx-auto space-y-6">
            <div className="flex items-center space-x-4">
                <Link href="/dashboard/billing">
                    <Button variant="ghost" size="lg" className="mb-2">
                        <ChevronLeft />
                    </Button>
                </Link>
                <div className='flex flex-col'>
                    <h1 className="text-3xl font-bold text-gray-900">Enterprise Inquiry</h1>
                    <p className="text-gray-600 mt-1">Tell us about your organization and we'll tailor a solution.</p>
                </div>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
                {/* Form Card */}
                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle>Contact Information</CardTitle>
                        <CardDescription>Provide details so we can prepare a custom proposal.</CardDescription>
                    </CardHeader>
                    <form onSubmit={onSubmit}>
                        <CardContent className="space-y-6">
                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="companyName">Company Name *</Label>
                                    <Input id="companyName" value={form.companyName} onChange={(e) => update("companyName", e.target.value)} placeholder="Acme Corp" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="contactName">Contact Name *</Label>
                                    <Input id="contactName" value={form.contactName} onChange={(e) => update("contactName", e.target.value)} placeholder="Jane Doe" required />
                                </div>
                            </div>
                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email *</Label>
                                    <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="jane@acme.com" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="teamSize">Team Size *</Label>
                                    <Select value={form.teamSize} onValueChange={(val) => update("teamSize", val)} required>
                                        <SelectTrigger id="teamSize">
                                            <SelectValue placeholder="Select range" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {validRanges.map((range) => (
                                                <SelectItem key={range+"employeecount"} value={range}>
                                                    {range}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="message">Use Case / Message</Label>
                                {Textarea ? (
                                    <Textarea id="message" rows={5} value={form.message} onChange={(e) => update("message", e.target.value)} placeholder="Describe primary workflows, integrations, volume, compliance needs..." />
                                ) : (
                                    <textarea id="message" className="w-full rounded-md border p-2 text-sm" rows={5} value={form.message} onChange={(e) => update("message", e.target.value)} />
                                )}
                            </div>
                            <div className="text-xs text-gray-500">* Required fields</div>
                        </CardContent>
                        <CardFooter>
                            <Button type="submit" disabled={submitting} className="w-full md:w-auto">
                                {submitting ? "Submitting..." : "Submit Enterprise Request"}
                            </Button>
                        </CardFooter>
                    </form>
                </Card>
                {/* Side Panel */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">Why Enterprise?</CardTitle>
                        <CardDescription>All Pro features plus:</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-3">
                            {enterpriseTalkingPoints.map((p, i) => (
                                <div key={i} className="flex items-start gap-3">
                                    <p.icon className="w-5 h-5 text-purple-600 mt-0.5" />
                                    <span className="text-sm text-gray-700">{p.text}</span>
                                </div>
                            ))}
                        </div>
                        {enterpriseLongPoints.map((point, idx) => (
                            <div key={idx} className="space-y-2 text-sm">
                                <Badge variant="outline" className={`bg-${point.color}-100`}>{point.text}</Badge>
                                <p className="text-gray-600 leading-relaxed">{point.description}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}