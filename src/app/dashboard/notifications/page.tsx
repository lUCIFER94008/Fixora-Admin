"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bell, CheckCheck, Send } from "lucide-react";
import { adminApi } from "@/services/admin-api";
import { useToast } from "@/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  BackendGapBanner,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-views";
import { formatDateTime } from "@/lib/utils";

const broadcastSchema = z.object({
  audience: z.enum(["all", "owners", "workshops", "selected"]),
  userIdsRaw: z.string().optional(),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  message: z.string().trim().min(4, "Message must be at least 4 characters").max(1000),
  type: z.enum(["info", "success", "warning", "error"]),
});

type BroadcastFormValues = z.infer<typeof broadcastSchema>;

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const notificationsQuery = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: ({ signal }) => adminApi.getNotifications(signal),
  });

  const markReadMutation = useMutation({
    mutationFn: (payload: { id?: string; readAll?: boolean }) =>
      adminApi.markNotificationRead(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
      toast({ title: "Notification status updated", variant: "success" });
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err.message, variant: "error" });
    },
  });

  const sendMutation = useMutation({
    mutationFn: (values: BroadcastFormValues) => {
      const userIds =
        values.audience === "selected" && values.userIdsRaw
          ? values.userIdsRaw
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
      return adminApi.sendNotification({
        audience: values.audience,
        userIds,
        title: values.title,
        message: values.message,
        type: values.type,
      });
    },
    onSuccess: () => {
      toast({
        title: "Notification dispatched",
        description: "Delivered via FIXORA backend notification service.",
        variant: "success",
      });
      reset();
      queryClient.invalidateQueries({ queryKey: ["admin", "notifications"] });
    },
    onError: (err: Error) => {
      toast({
        title: "Broadcast Not Dispatched",
        description: err.message,
        variant: "error",
      });
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<BroadcastFormValues>({
    resolver: zodResolver(broadcastSchema),
    defaultValues: {
      audience: "all",
      userIdsRaw: "",
      title: "",
      message: "",
      type: "info",
    },
  });

  const audience = watch("audience");
  const notifications = notificationsQuery.data?.notifications ?? [];

  if (notificationsQuery.isError) {
    return (
      <ErrorState
        description={
          notificationsQuery.error instanceof Error
            ? notificationsQuery.error.message
            : "Failed to load notifications."
        }
        onRetry={() => notificationsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Notification Management
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            View administrator alerts and dispatch platform announcements through the FIXORA backend.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={
            markReadMutation.isPending ||
            notifications.every((n) => n.read)
          }
          onClick={() => markReadMutation.mutate({ readAll: true })}
        >
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </Button>
      </div>

      {notificationsQuery.data && !notificationsQuery.data.broadcastSupported ? (
        <BackendGapBanner
          title="Push / Broadcast Infrastructure Notice"
          message="The FIXORA backend currently exposes GET/PATCH /api/notifications scoped to the authenticated user. Sending announcements to other users requires POST /api/admin/notifications on the backend; failed dispatches will never be simulated."
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Send Announcement</CardTitle>
            <CardDescription>
              Target vehicle owners, garage owners, or selected user IDs
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit((values) => sendMutation.mutate(values))}
              className="space-y-4 text-sm"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Target Audience
                </label>
                <Select {...register("audience")} className="w-full">
                  <option value="all">All Users (Announcement)</option>
                  <option value="owners">Vehicle Owners</option>
                  <option value="workshops">Garage Owners</option>
                  <option value="selected">Selected User IDs</option>
                </Select>
              </div>

              {audience === "selected" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    User IDs (comma-separated)
                  </label>
                  <Input
                    {...register("userIdsRaw")}
                    placeholder="e.g. 67a1..., 67b2..."
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Alert Type
                </label>
                <Select {...register("type")} className="w-full">
                  <option value="info">Info</option>
                  <option value="success">Success</option>
                  <option value="warning">Warning</option>
                  <option value="error">Error / Critical</option>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Title
                </label>
                <Input
                  {...register("title")}
                  placeholder="Scheduled maintenance window..."
                />
                {errors.title ? (
                  <p className="mt-1 text-xs text-[#DC2626]">
                    {errors.title.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Message
                </label>
                <Textarea
                  {...register("message")}
                  rows={4}
                  placeholder="Write announcement content..."
                />
                {errors.message ? (
                  <p className="mt-1 text-xs text-[#DC2626]">
                    {errors.message.message}
                  </p>
                ) : null}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={sendMutation.isPending}
              >
                <Send className="h-4 w-4" />
                {sendMutation.isPending ? "Sending..." : "Send Notification"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Notification History ({notifications.length})</CardTitle>
            <CardDescription>
              Real-time alerts recorded in the backend Notification collection
            </CardDescription>
          </CardHeader>
          <CardContent>
            {notificationsQuery.isLoading ? (
              <TableSkeleton rows={5} />
            ) : notifications.length === 0 ? (
              <EmptyState
                title="No Notifications Yet"
                description="Administrative alerts and payment review notifications appear here."
                icon={<Bell className="h-6 w-6" />}
              />
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {notifications.map((n) => (
                  <div
                    key={n._id}
                    className="flex items-start justify-between gap-4 py-3.5"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {n.title}
                        </span>
                        <StatusBadge status={n.type.toUpperCase()} />
                        {!n.read ? (
                          <span className="inline-block h-2 w-2 rounded-full bg-[#2563EB]" />
                        ) : null}
                      </div>
                      <p className="text-xs text-[#64748B]">{n.message}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                    {!n.read ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markReadMutation.mutate({ id: n._id })}
                      >
                        Mark Read
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
