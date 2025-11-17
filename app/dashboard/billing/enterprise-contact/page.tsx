"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Building2, Users, Shield, Sparkles, Plug, Lock, Phone, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface EnterpriseFormData {
    companyName: string;
    contactName: string;
    email: string;
    teamSize: string;
    message: string;
}

interface FormErrors {
    companyName?: string;
    contactName?: string;
    email?: string;
    teamSize?: string;
}

export default function EnterpriseContactPage() {
    const { toast } = useToast();
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<FormErrors>({});
    const [form, setForm] = useState<EnterpriseFormData>({
        companyName: "",
        contactName: "",
        email: "",
        teamSize: "",
        message: "",
    });

    const route = useRouter();
    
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

    const update = (field: keyof EnterpriseFormData, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        if (errors[field as keyof FormErrors]) {
            setErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    
    const validateForm = (): boolean => {
        const newErrors: FormErrors = {};

        if (!form.companyName.trim()) {
            newErrors.companyName = "Company name is required";
        }

        if (!form.contactName.trim()) {
            newErrors.contactName = "Contact name is required";
        }

        if (!form.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!validateEmail(form.email.trim())) {
            newErrors.email = "Please enter a valid email address";
        }

        if (!form.teamSize || form.teamSize.trim() === "") {
            newErrors.teamSize = "Team size is required";
        } else {
            const teamSizeNum = parseInt(form.teamSize.trim(), 10);
            if (isNaN(teamSizeNum) || teamSizeNum <= 25) {
                newErrors.teamSize = "Enterprise licensing is only available for teams with 25 or more users.";
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };
    
    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!validateForm()) {
            toast({ 
                title: "Validation Error", 
                description: "Please correct the errors in the form.",
                variant: "destructive"
            });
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
                                    <Label htmlFor="companyName" className={cn(errors.companyName && "text-destructive")}>
                                        Company Name *
                                    </Label>
                                    <Input 
                                        id="companyName" 
                                        value={form.companyName} 
                                        onChange={(e) => update("companyName", e.target.value)} 
                                        placeholder="Acme Corp" 
                                        className={cn(errors.companyName && "border-destructive focus-visible:ring-destructive")}
                                        aria-invalid={!!errors.companyName}
                                        aria-describedby={errors.companyName ? "companyName-error" : undefined}
                                    />
                                    {errors.companyName && (
                                        <p id="companyName-error" className="text-sm font-medium text-destructive">
                                            {errors.companyName}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="contactName" className={cn(errors.contactName && "text-destructive")}>
                                        Contact Name *
                                    </Label>
                                    <Input 
                                        id="contactName" 
                                        value={form.contactName} 
                                        onChange={(e) => update("contactName", e.target.value)} 
                                        placeholder="Jane Doe" 
                                        className={cn(errors.contactName && "border-destructive focus-visible:ring-destructive")}
                                        aria-invalid={!!errors.contactName}
                                        aria-describedby={errors.contactName ? "contactName-error" : undefined}
                                    />
                                    {errors.contactName && (
                                        <p id="contactName-error" className="text-sm font-medium text-destructive">
                                            {errors.contactName}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="grid md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email" className={cn(errors.email && "text-destructive")}>
                                        Email *
                                    </Label>
                                    <Input 
                                        id="email" 
                                        type="email" 
                                        value={form.email} 
                                        onChange={(e) => update("email", e.target.value)} 
                                        placeholder="jane@acme.com" 
                                        className={cn(errors.email && "border-destructive focus-visible:ring-destructive")}
                                        aria-invalid={!!errors.email}
                                        aria-describedby={errors.email ? "email-error" : undefined}
                                    />
                                    {errors.email && (
                                        <p id="email-error" className="text-sm font-medium text-destructive">
                                            {errors.email}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="teamSize" className={cn(errors.teamSize && "text-destructive")}>
                                        Team Size *
                                    </Label>
                                    <Input 
                                        id="teamSize" 
                                        type="number" 
                                        value={form.teamSize} 
                                        onChange={(e) => update("teamSize", e.target.value)}
                                        placeholder="Enter team size (minimum 26)" 
                                        className={cn(errors.teamSize && "border-destructive focus-visible:ring-destructive")}
                                        aria-invalid={!!errors.teamSize}
                                        aria-describedby={errors.teamSize ? "teamSize-error" : undefined}
                                    />
                                    {errors.teamSize && (
                                        <p id="teamSize-error" className="text-sm font-medium text-destructive">
                                            {errors.teamSize}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="message">Use Case / Message</Label>
                                <Textarea 
                                    id="message" 
                                    rows={5} 
                                    value={form.message} 
                                    onChange={(e) => update("message", e.target.value)} 
                                    placeholder="Describe primary workflows, integrations, volume, compliance needs..." 
                                />
                            </div>
                            <div className="text-xs text-muted-foreground">* Required fields</div>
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
                                    <p.icon className="w-5 h-5 text-purple-600 mt-0.5 flex-shrink-0" />
                                    <span className="text-sm text-foreground">{p.text}</span>
                                </div>
                            ))}
                        </div>
                        {enterpriseLongPoints.map((point, idx) => (
                            <div key={idx} className="space-y-2 text-sm">
                                <Badge 
                                    variant="outline" 
                                    className={cn(
                                        point.color === "blue" && "bg-blue-100 text-blue-800 border-blue-200",
                                        point.color === "green" && "bg-green-100 text-green-800 border-green-200"
                                    )}
                                >
                                    {point.text}
                                </Badge>
                                <p className="text-muted-foreground leading-relaxed">{point.description}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}