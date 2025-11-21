"use client";

import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardHeader,
	CardContent,
	CardTitle,
	CardDescription,
} from "@/components/ui/card";
import {
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { EnterpriseStatus } from "@prisma/client";
import {
	DropdownMenu,
	DropdownMenuContent,
} from "@radix-ui/react-dropdown-menu";
import {
	Building2,
	ChevronDown,
	Mail,
	Search,
	User,
	Users,
} from "lucide-react";
import { useEffect, useState } from "react";

interface EnterpriseRequest {
	id: String;
	companyName: String;
	contactName: String;
	contactEmail: String;
	teamSize: String;
	message: String | undefined;
	submitter: String;
	status: EnterpriseStatus;
	createdAt: Date;
}
const possibleStatuses = ["PENDING", "DISCUSSION", "APPROVED", "REJECTED"];

const badgeColor = (status: string) => {
	switch (status) {
		case "PENDING":
			return "bg-[#1A73E8] text-primary-foreground hover:bg-[#0f5fd8] focus:bg-[#0f5fd8]";
		case "DISCUSSION":
			return "bg-[#A142F4] text-primary-foreground hover:bg-[#8437e8] focus:bg-[#8437e8]";
		case "APPROVED":
			return "bg-[#34A853] text-primary-foreground hover:bg-[#2b9b5d] focus:bg-[#2b9b5d]";
		case "REJECTED":
			return "bg-red-600 text-primary-foreground hover:bg-red-700 focus:bg-red-700";
		default:
			return "bg-gray-500 text-primary-foreground hover:bg-gray-600 focus:bg-gray-600";
	}
};

interface StatusDropdownProps {
	currentStatus: string;
	statusOptions: string[];
	onStatusChange: (status: string) => void;
	getStatusColor?: (status: string) => string;
}

function StatusDropdown({
	currentStatus,
	statusOptions,
	onStatusChange,
	getStatusColor = badgeColor,
}: StatusDropdownProps) {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<DropdownMenu onOpenChange={setIsOpen}>
			<DropdownMenuTrigger>
				<Badge
					className={getStatusColor(currentStatus) + " mx-3 text-md"}
				>
					{currentStatus}

					<ChevronDown
						className={`inline ml-1 transition-transform duration-200 ${
							isOpen ? "rotate-180" : ""
						}`}
					/>
				</Badge>
			</DropdownMenuTrigger>
			<DropdownMenuContent className="opacity-100">
				{statusOptions.map((status) => (
					<DropdownMenuItem
						key={status}
						onClick={() => { if (status !== currentStatus) onStatusChange(status); }}
						className={
							"cursor-pointer opacity-100 focus:bg-transparent focus:text-white " +
							getStatusColor(status)
						}
					>
						{status}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function RequestTile({ request, onStatusChange }: { request: EnterpriseRequest; onStatusChange: (requestId: string, status: string) => void }) {
	const handleStatusChange = async (status: string) => {
		if (status === "APPROVED") {
			const response = await fetch('/api/admin/enterprises/activate', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ requestId: request.id }),
			});

			if (!response.ok) {
				console.error("Failed to activate enterprise");
				return;
			}
		}

		const res = await fetch("/api/enterprise/update-status/", {
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ requestId: request.id, status }),
		});

		if (res.ok) {
			onStatusChange(request.id.toString(), status);
		} else {
			console.error("Failed to update status");
		}
	};

	return (
		<Card
			key={request.id.concat(request.companyName + "request")}
			className="border rounded p-4"
		>
			<CardHeader>
				<div className="flex items-center justify-between space-x-2 mb-2">
					<CardTitle className="flex-shrink">
						{request.companyName}
					</CardTitle>
					<div>
						<StatusDropdown
							currentStatus={request.status}
							statusOptions={possibleStatuses}
							onStatusChange={handleStatusChange}
						/>
					</div>
				</div>
				<CardDescription>
					{"Requested on " +
						new Date(request.createdAt).toLocaleDateString()}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div>
						<p className="font-semibold">Company Name:</p>
						<p>
							<Building2 className="w-4 h-4 inline mr-2" />{" "}
							{request.companyName}
						</p>
					</div>
					<div>
						<p className="font-semibold">Team Size:</p>
						<p>
							<Users className="w-4 h-4 inline mr-2" />{" "}
							{request.teamSize}
						</p>
					</div>
					<div>
						<p className="font-semibold">Contact Name:</p>
						<p>
							<User className="w-4 h-4 inline mr-2" />{" "}
							{request.contactName}
						</p>
					</div>
					<div>
						<p className="font-semibold">Contact Email:</p>
						<p>
							<Mail className="w-4 h-4 inline mr-2" />{" "}
							{request.contactEmail}
						</p>
					</div>
				</div>
				{request.message && (
					<div className="md:col-span-2">
						<p className="font-semibold">Message:</p>
						<p>{request.message}</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

export default function AdminEnterprisesRequestsPage() {
	const [requests, setRequests] = useState<EnterpriseRequest[]>([]);
	const [isInitialLoading, setIsInitialLoading] = useState(true);
	const [isFetching, setIsFetching] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
    const [searchStatus, setSearchStatus] = useState("ALL");

	// Debounce search query
	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearchQuery(searchQuery);
		}, 300);

		return () => clearTimeout(timer);
	}, [searchQuery]);

	useEffect(() => {
		async function fetchRequests() {
			// Build query params
			const params = new URLSearchParams();
			
			if (debouncedSearchQuery.trim()) {
				params.append('companyName', debouncedSearchQuery.trim());
			}
			
			if (searchStatus && searchStatus !== 'ALL') {
				params.append('status', searchStatus);
			}

			const queryString = params.toString();
			const url = `/api/enterprise/requests${queryString ? `?${queryString}` : ''}`;
			
			setIsFetching(true);
			const res = await fetch(url);
			const data = await res.json();
			setRequests(data.requests);
			setIsFetching(false);
			setIsInitialLoading(false);
		}

		fetchRequests();
	}, [debouncedSearchQuery, searchStatus]);

    const handleQueryStatusChange = (status: string) => {
        setSearchStatus(status);
    };

	const handleStatusChange = (requestId: string, status: string) => {
        if (status != searchStatus && searchStatus !== "ALL") {
            // If the new status doesn't match the current filter, remove the request from the list
            setRequests(prev => prev.filter(r => r.id !== requestId));
            return;
        }
        
		setRequests(prev => {
			const updated = prev.map(r => (
				r.id === requestId ? { ...r, status: status as EnterpriseStatus } : r
			)) as EnterpriseRequest[];
			const statusOrder = possibleStatuses;
			updated.sort((a, b) => {
				const aIndex = statusOrder.indexOf(a.status as unknown as string);
				const bIndex = statusOrder.indexOf(b.status as unknown as string);
				// Unknown statuses go to end
				const safeA = aIndex === -1 ? 999 : aIndex;
				const safeB = bIndex === -1 ? 999 : bIndex;
				if (safeA !== safeB) return safeA - safeB;
				// Secondary sort: newest first
				return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
			});
			return updated;
		});
	};

	if (isInitialLoading) {
		return <div className="p-8">Loading...</div>;
	}

	return (
		<div className="p-8 max-w-7xl mx-auto space-y-6">
			<div className="">
				<h1 className="text-3xl font-bold">
					Enterprise Contact Requests
				</h1>
				<p>
					Review and manage enterprise contact requests submitted by
					users.
				</p>
			</div>
            <Card>
                <CardContent className="pt-6">
                    <div className="flex w-full justify-between items-center space-x-4">
                        <div className="relative w-full">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input
                                placeholder="Search by company name..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10"
                                />
                        </div>

                        <StatusDropdown
                            currentStatus={searchStatus}
                            statusOptions={["ALL", ...possibleStatuses]}
                            onStatusChange={handleQueryStatusChange}
                        />
                    </div>
                </CardContent>
            </Card>
			<Card className="p-6 space-y-4">
				<CardContent>
					{isFetching && requests.length === 0 ? (
						<div className="text-center py-8 text-muted-foreground">Loading requests...</div>
					) : requests.length > 0 ? (
						<div className="flex flex-col space-y-4">
							{requests.map((request) => (
								<RequestTile
									key={request.id.toString()}
									request={request}
									onStatusChange={handleStatusChange}
								/>
							))}
						</div>
					) : (
						<div className="text-center py-8 text-muted-foreground">No enterprise requests found.</div>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
