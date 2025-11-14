"use client";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationType } from "@prisma/client";
import { formatDistanceToNow } from "date-fns";
import { Bell, BookCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface Notification {
    id: string;
    subject: string;
    message: string;
    read: boolean;
    type: NotificationType;
    documentId?: string;
    redirectURL?: string;
    createdAt: Date;
}

function notificationElement(
    notification: Notification,
    accessNotification?: (n: Notification) => void,
    readNotification?: (n: Notification) => void
) {
    return (
        <div
            key={notification.id}
            className={`flex items-start p-3 gap-3 transition-all rounded-md 
                ${notification.read ? "bg-gray-100" : "bg-white"} 
                hover:bg-gray-200`}
        >
            <DropdownMenuItem
                className="flex-grow cursor-pointer flex flex-col gap-1 items-start"
                onClick={() => accessNotification?.(notification)}
            >
                <div className="font-semibold text-sm">
                    {notification.subject}
                </div>

                <div className="text-xs text-gray-400">
                    {formatDistanceToNow(new Date(notification.createdAt), {
                        addSuffix: true,
                    })}
                </div>

                <div className="text-sm text-gray-600 line-clamp-2">
                    {notification.message}
                </div>
            </DropdownMenuItem>

            {!notification.read && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="self-start p-2"
                    onClick={() => readNotification?.(notification)}
                >
                    <BookCheck className="w-5 h-5 text-gray-600 hover:text-blue-600" />
                </Button>
            )}
        </div>
    );
}

export function NotificationBell() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const router = useRouter();

    useEffect(() => {
        const fetchNotifications = async () => {
            try {
                const response = await fetch("/api/dashboard/notifications");
                if (response.ok) {
                    const data = await response.json();
                    setNotifications(data);
                }
            } catch (error) {
                console.error("Error fetching notifications:", error);
            }
        };

        fetchNotifications();
    }, []);

    const notificationClickHandler = (notification: Notification) => {
        markAsRead(notification);

        if (notification.redirectURL) {
            router.push(notification.redirectURL);
        } else if (notification.documentId) {
            router.push(`/dashboard/documents/${notification.documentId}`);
        }
    };

    const markAsRead = (notification: Notification) => {
        if (notification.read) return;

        fetch(`/api/dashboard/notifications/read?id=${notification.id}`, {
            method: "PUT",
        }).then((res) => {
            if (res.ok) {
                setNotifications((prev) =>
                    prev.map((n) =>
                        n.id === notification.id ? { ...n, read: true } : n
                    )
                );
            }
        });
    };

    const markAllAsRead = () => {
        fetch(`/api/dashboard/notifications/read/all`, {
            method: "PUT",
        }).then((res) => {
            if (res.ok) {
                setNotifications((prev) =>
                    prev.map((n) => ({ ...n, read: true }))
                );
            }
        });
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="relative">
                    <Bell className="w-5 h-5" />
                    {notifications.some((n) => !n.read) && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                    )}
                </Button>
            </DropdownMenuTrigger>

            {/* MAIN DROPDOWN BOX */}
            <DropdownMenuContent
                align="end"
                className="
                    w-[350px] sm:w-[380px] md:w-[420px]
                    max-h-[450px]
                    overflow-hidden
                    p-2
                    shadow-xl
                    transition-all duration-200 ease-in-out
                "
            >
                {/* HEADER */}
                <div className="flex items-center p-1">
                    <DropdownMenuLabel className="flex items-center font-semibold">
                        <Bell className="w-4 h-4 mr-2" />
                        Notifications
                    </DropdownMenuLabel>

                    <Button
                        variant="link"
                        size="sm"
                        className="ml-auto mr-2 text-sm"
                        onClick={markAllAsRead}
                    >
                        Mark all as read
                    </Button>
                </div>

                <DropdownMenuSeparator />

                {/* SCROLL SECTION */}
                <div
                    className="
                        overflow-y-auto overflow-x-hidden 
                        mt-1 p-1
                        space-y-2
                        max-h-[380px]
                        custom-scroll
                    "
                >
                    {notifications.length === 0 ? (
                        <div className="p-4 text-sm text-gray-500 text-center">
                            No new notifications
                        </div>
                    ) : (
                        notifications.map((notification) =>
                            notificationElement(
                                notification,
                                notificationClickHandler,
                                markAsRead
                            )
                        )
                    )}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
