// Upgrade page content
// TODO LIST
// Create UI for taking payment details and processing payment
// Include plan selling points and offer to upsell
// Take in information and process payment via Stripe API
// Handle success and failure states appropriately
// Update user subscription status upon successful payment
// Add to recurring billing system?

"use client";

import { useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, Plus, Signpost, Phone, Bot, FileText, Mail, BookDashed, Signature, Users, Files } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "@radix-ui/react-navigation-menu";

type BillingForm = {
	fullName: string;
	email: string;
	cardNumber: string; // may contain spaces; we sanitize on submit
	expiry: string; // MM/YY
	cvc: string;
	line1: string;
	line2?: string;
	city: string;
	state: string;
	postalCode: string;
	country: string;
};

const COUNTRIES = [
	"United States",
	"Canada",
	"United Kingdom",
	"Australia",
	"Other",
];

type PlanKey = 'basic' | 'pro';

const PLAN_DETAILS: Record<PlanKey, {
  label: string;
  price: number; // monthly USD
  color: string;
}> = {
  basic: {
    label: 'Basic',
    price: 9.99,
    color: 'green',
  },
  pro: {
    label: 'Pro',
    price: 29.99,
    color: 'blue',
  },
};

// Selling points shown on the right panel
const SELLING_POINTS: Record<PlanKey, { icon: JSX.Element; text: string }[]> = {
  basic: [
    { icon: <Files className="w-5 h-5 text-green-500 mt-0.5" />, text: '5 documents per month' },
    { icon: <Signature className="w-5 h-5 text-green-500 mt-0.5" />, text: 'Up to 3 signers per document' },
    { icon: <BookDashed className="w-5 h-5 text-green-500 mt-0.5" />, text: 'Core templates' },
    { icon: <Mail className="w-5 h-5 text-green-500 mt-0.5" />, text: 'Email support' },
  ],
  pro: [
    { icon: <FileText className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Unlimited documents' },
    { icon: <Users className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Unlimited document signers' },
    { icon: <BookDashed className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Advanced templates' },
    { icon: <Bot className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'AI features' },
    { icon: <Phone className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Priority support' },
    { icon: <Signpost className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Custom branding' },
    { icon: <Plus className="w-5 h-5 text-blue-500 mt-0.5" />, text: 'Everything from Basic' },
  ],
};

function luhnCheck(num: string): boolean {
	const value = num.replace(/\D/g, "");
	if (value.length < 12) return false;
	let sum = 0;
	let shouldDouble = false;
	for (let i = value.length - 1; i >= 0; i--) {
		let digit = parseInt(value.charAt(i), 10);
		if (shouldDouble) {
			digit *= 2;
			if (digit > 9) digit -= 9;
		}
		sum += digit;
		shouldDouble = !shouldDouble;
	}
	return sum % 10 === 0;
}

function isValidExpiry(mmYY: string): boolean {
	const m = mmYY.match(/^(\d{2})\/(\d{2})$/);
	if (!m) return false;
	const month = parseInt(m[1], 10);
	const year = 2000 + parseInt(m[2], 10);
	if (month < 1 || month > 12) return false;
	const now = new Date();
	// Set to the last day of the expiry month
	const exp = new Date(year, month, 0);
	// Compare end of month vs now
	return exp >= new Date(now.getFullYear(), now.getMonth(), 1);
}

function isEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function UpgradeAccount() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const { toast } = useToast();

	const param = (searchParams.get("plan") || "").toLowerCase();
	const validPlan: PlanKey = param === "pro" ? "pro" : "basic";
	const isParamInvalid = param !== "" && param !== "basic" && param !== "pro";

	const [submitting, setSubmitting] = useState(false);
	const [form, setForm] = useState<BillingForm>({
		fullName: "",
		email: "",
		cardNumber: "",
		expiry: "",
		cvc: "",
		line1: "",
		line2: "",
		city: "",
		state: "",
		postalCode: "",
		country: COUNTRIES[0],
	});

	// Auto-format card number as groups of 4
	const onCardChange = (v: string) => {
		const digits = v.replace(/\D/g, "").slice(0, 19);
		const grouped = digits.replace(/(.{4})/g, "$1 ").trim();
		setForm((f) => ({ ...f, cardNumber: grouped }));
	};

	const onExpiryChange = (v: string) => {
		const digits = v.replace(/\D/g, "").slice(0, 4);
		let formatted = digits;
		if (digits.length > 2) formatted = digits.slice(0, 2) + "/" + digits.slice(2);
		setForm((f) => ({ ...f, expiry: formatted }));
	};

	const update = (k: keyof BillingForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

	const plan = useMemo(() => PLAN_DETAILS[validPlan], [validPlan]);
	const points = SELLING_POINTS[validPlan];

	const onSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		// Front-end validation only
		if (!form.fullName.trim()) {
			toast({ title: "Missing name", description: "Please enter the cardholder's full name." });
			return;
		}
		if (!isEmail(form.email)) {
			toast({ title: "Invalid email", description: "Please enter a valid email address." });
			return;
		}
		const cardDigits = form.cardNumber.replace(/\D/g, "");
		if (!luhnCheck(cardDigits)) {
			toast({ title: "Invalid card number", description: "Please check the card number and try again." });
			return;
		}
		if (!isValidExpiry(form.expiry)) {
			toast({ title: "Invalid expiry", description: "Use MM/YY and ensure the card isn't expired." });
			return;
		}
		if (!/^\d{3,4}$/.test(form.cvc)) {
			toast({ title: "Invalid CVC", description: "CVC must be 3 or 4 digits." });
			return;
		}
		if (!form.line1 || !form.city || !form.state || !form.postalCode || !form.country) {
			toast({ title: "Address incomplete", description: "Please fill all required billing address fields." });
			return;
		}

		setSubmitting(true);
		try {
			// TODO: Integrate with Stripe to create payment method and subscription.
			// This fetch is intentionally placed AFTER validation per requirements.
			const res = await fetch("/api/billing/upgrade", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					plan: validPlan,
					billing: {
						fullName: form.fullName,
						email: form.email,
						line1: form.line1,
						line2: form.line2,
						city: form.city,
						state: form.state,
						postalCode: form.postalCode,
						country: form.country,
					},
					// Note: Card data should be handled via Stripe Elements/Payment Intents in production.
					// Sent here only as a placeholder for backend integration.
					card: {
						number: cardDigits,
						expiry: form.expiry,
						cvc: form.cvc,
					},
				}),
			});

			if (!res.ok) {
				// Backend not implemented yet; surface a friendly message
				toast({
					title: "Subscription pending",
					description: "We validated your info. Backend integration will complete the upgrade.",
				});
			} else {
				toast({ title: "Upgrade successful", description: "Your subscription has been updated." });
			}

			// Navigate back to Billing overview either way for now
			router.replace("/dashboard/billing");
		} catch (err) {
			console.error(err);
			toast({ title: "Network error", description: "Unable to submit at this time." });
		} finally {
			setSubmitting(false);
		}
	};

	const accent = plan.color; // 'emerald' | 'blue'

	return (
		<div className="p-6 max-w-6xl mx-auto space-y-6 bg-gray-50">
			<div className="space-y-1">
				<h1 className="text-3xl font-bold text-gray-900">Upgrade to {plan.label}</h1>
				<p className="text-gray-600">Complete your billing details to start your {plan.label.toLowerCase()} plan.</p>
			</div>

			{isParamInvalid && (
				<div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-800">
					<AlertTriangle className="w-4 h-4 shrink-0" />
					<p>Unknown plan in URL. Defaulting to Basic.</p>
				</div>
			)}

			<div className="grid gap-y-6 lg:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
				{/* Form */}
				<Card className="md:col-span-2">
					<CardHeader>
						<div className="flex items-center justify-between">
							<div>
								<CardTitle>Payment Details</CardTitle>
								<CardDescription>
									{plan.label} • ${plan.price.toFixed(2)}/month • Recurring Billing
								</CardDescription>
							</div>
							<Badge className={`bg-${accent}-600 hover:bg-${accent}-600`}>{plan.label}</Badge>
						</div>
					</CardHeader>
					<form onSubmit={onSubmit}>
						<CardContent className="space-y-6">
							{/* Contact */}
							<div className="grid md:grid-cols-2 gap-4">
								<div className="space-y-2">
									<Label htmlFor="fullName">Full Name *</Label>
									<Input id="fullName" value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Jane Doe" required />
								</div>
								<div className="space-y-2">
									<Label htmlFor="email">Email (For billing notifications) *</Label>
									<Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="jane@acme.com" required />
								</div>
							</div>

							<Separator />

							{/* Card */}
							<div className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="cardNumber">Card Number *</Label>
									<Input id="cardNumber" inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={form.cardNumber} onChange={(e) => onCardChange(e.target.value)} required />
								</div>
								<div className="grid md:grid-cols-2 gap-4">
									<div className="space-y-2">
										<Label htmlFor="expiry">Expiry (MM/YY) *</Label>
										<Input id="expiry" inputMode="numeric" placeholder="MM/YY" value={form.expiry} onChange={(e) => onExpiryChange(e.target.value)} required />
									</div>
									<div className="space-y-2">
										<Label htmlFor="cvc">CVC *</Label>
										<Input id="cvc" inputMode="numeric" placeholder="CVC" value={form.cvc} onChange={(e) => update("cvc", e.target.value.replace(/\D/g, "").slice(0, 4))} required />
									</div>
								</div>
							</div>

							<Separator />

							{/* Address */}
							<div className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="line1">Address Line 1 *</Label>
									<Input id="line1" value={form.line1} onChange={(e) => update("line1", e.target.value)} placeholder="123 Main St" required />
								</div>
								<div className="space-y-2">
									<Label htmlFor="line2">Address Line 2</Label>
									<Input id="line2" value={form.line2} onChange={(e) => update("line2", e.target.value)} placeholder="Apt, suite, etc. (optional)" />
								</div>
								<div className="grid md:grid-cols-3 gap-4">
									<div className="space-y-2">
										<Label htmlFor="city">City *</Label>
										<Input id="city" value={form.city} onChange={(e) => update("city", e.target.value)} required />
									</div>
									<div className="space-y-2">
										<Label htmlFor="state">State/Province *</Label>
										<Input id="state" value={form.state} onChange={(e) => update("state", e.target.value)} required />
									</div>
									<div className="space-y-2">
										<Label htmlFor="postal">ZIP/Postal Code *</Label>
										<Input id="postal" value={form.postalCode} onChange={(e) => update("postalCode", e.target.value)} required />
									</div>
								</div>
								<div className="space-y-2">
									<Label>Country *</Label>
									<Select value={form.country} onValueChange={(v) => update("country", v)}>
										<SelectTrigger>
											<SelectValue placeholder="Select country" />
										</SelectTrigger>
										<SelectContent>
											{COUNTRIES.map((c) => (
												<SelectItem key={c} value={c}>{c}</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							</div>

							<p className="text-xs text-gray-500">* All plans bill monthly and renew automatically until canceled.</p>
						</CardContent>
						<CardFooter className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
							<div className="text-sm text-gray-600">
								You will be charged <span className={`font-semibold text-${accent}-700`}>${plan.price.toFixed(2)}/month</span> for the {plan.label} plan.
							</div>
							<Button type="submit" disabled={submitting} className={`w-full md:w-auto bg-${accent}-600 hover:bg-${accent}-700`}>
								{submitting ? "Processing..." : `Start ${plan.label} (Monthly)`}
							</Button>
						</CardFooter>
					</form>
				</Card>

				{/* Selling points side panel */}
				<Card className="col-span-2 lg:col-span-1">
					<CardHeader>
						<CardTitle>Why {plan.label}?</CardTitle>
						<CardDescription>Highlights of the {plan.label} plan</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4 text-green-500">
						<ul className="space-y-3">
							{points.map((p, idx) => (
								<li key={idx} className="flex items-center gap-2">
									{p.icon}
									<span className="text-sm text-gray-700">{p.text}</span>
								</li>
							))}
						</ul>
						
                        <Separator />
                        <div className="text-sm text-gray-600">
                            <p>Not enough? Upgrade to </p>
                                {
                                    plan.label === 'Basic' ? (
                                        <a className={"text-" + accent + "-600 text-decoration: underline"} href="/dashboard/billing/upgrade?plan=pro">Pro</a>
                                    ) : (
                                        <a className={"text-" + accent + "-600 text-decoration: underline"} href="/dashboard/billing/enterprise-contact">Enterprise</a>
                                    )
                                }
                            <p> instead.</p>
                        </div>
                        <Separator />
						<div className="text-sm text-gray-600">
							Manage or cancel anytime. Taxes may apply.
						</div>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}