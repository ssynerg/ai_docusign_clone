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
			return "bg-yellow-400 text-primary-foreground hover:bg-yellow-300 focus:bg-yellow-300";
		case "DISCUSSION":
			return "bg-purple-500 text-primary-foreground hover:bg-purple-400 focus:bg-purple-400";
		case "APPROVED":
			return "bg-green-500 text-primary-foreground hover:bg-green-400 focus:bg-green-400";
		case "REJECTED":
			return "bg-red-500 text-primary-foreground hover:bg-red-400 focus:bg-red-400";
		default:
			return "bg-gray-500 text-primary-foreground hover:bg-gray-400 focus:bg-gray-400";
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
						onClick={() => onStatusChange(status)}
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

function RequestTile({ request }: { request: EnterpriseRequest }) {
	const [localStatus, setLocalStatus] = useState(request.status);

	const handleStatusChange = async (status: string) => {
		const res = await fetch("/api/enterprise/update-status/", {
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ requestId: request.id, status }),
		});

		console.log(res);
		if (res.ok) {
			setLocalStatus(status as EnterpriseStatus);
			console.log("Status updated successfully");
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
							currentStatus={localStatus}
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
	const [loading, setLoading] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");

	useEffect(() => {
		async function fetchRequests() {
			const res = await fetch("/api/enterprise/requests");
			const data = await res.json();
			setRequests(data.requests);
			setLoading(false);
		}

		fetchRequests();
	}, []);

	if (loading) {
		return <div>Loading...</div>;
	}

	if (requests.length === 0) {
		return <div className="p-8">No enterprise requests found.</div>;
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
                    <div className="flex">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input
                                placeholder="Search signers..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10"
                                />
                        </div>
                        
                    </div>
                </CardContent>
            </Card>
			<Card className="p-6 space-y-4">
				<CardContent>
					{requests.length > 0 ? (
						<div className="flex flex-col space-y-4">
							{requests.map((request) => (
								<RequestTile
									key={request.id.toString()}
									request={request}
								/>
							))}
						</div>
					) : (
						<div>No enterprise requests yet.</div>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
