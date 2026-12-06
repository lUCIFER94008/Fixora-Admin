import React from "react";
import {
  AlertTriangle,
  ExternalLink,
  Globe,
  PhoneCall,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPublicEnv } from "@/config/env";

export default function EmergencyAssistancePage() {
  const publicEnv = getPublicEnv();
  const emergencyUrl = `${publicEnv.NEXT_PUBLIC_CUSTOMER_WEB_URL}/emergency`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">
          Highway Emergency Assistance
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Overview of the public FIXORA emergency helpline directory across web and Flutter mobile apps.
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
        <div className="space-y-1">
          <p className="font-semibold">
            Important Regulatory & Safety Boundary
          </p>
          <p>
            FIXORA is a vehicle complaint and workshop management platform — it is{" "}
            <strong>not</strong> an official government emergency dispatch agency.
            Public emergency helpline access (1033 and 112) operates independently
            and never depends on administrator approval, authentication, active
            subscriptions, or backend API availability. No unconsented GPS tracking
            or simulated SOS incidents are stored here.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-red-200">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-[#DC2626]">
                <PhoneCall className="h-5 w-5" />
                National Highway Helpline: 1033
              </CardTitle>
              <Badge variant="danger">NHAI 24x7</Badge>
            </div>
            <CardDescription>
              Dedicated toll-free helpline for National Highway breakdowns, tyre punctures, obstructions, and towing support.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[#64748B]">
            <p>
              Used for highway breakdowns, flat tyres, roadside lane obstructions,
              and vehicle recovery on NHAI corridors.
            </p>
            <a
              href="tel:1033"
              className="inline-flex items-center gap-2 rounded-lg bg-[#DC2626] px-3.5 py-2 font-semibold text-white hover:bg-[#B91C1C]"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Direct Dial 1033
            </a>
          </CardContent>
        </Card>

        <Card className="border-amber-200">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-[#0F172A]">
                <ShieldAlert className="h-5 w-5 text-[#F59E0B]" />
                General Emergency Helpline: 112
              </CardTitle>
              <Badge variant="warning">ERSS India</Badge>
            </div>
            <CardDescription>
              National Emergency Response Support System for accidents, injuries, police, fire, and ambulance dispatch.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[#64748B]">
            <p>
              Immediate emergency dispatch for road collisions, medical trauma,
              fire hazards, and life-safety incidents.
            </p>
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-3.5 py-2 font-semibold text-white hover:bg-slate-800"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Direct Dial 112
            </a>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[#2563EB]" />
              Customer Website Emergency Page
            </CardTitle>
            <CardDescription>
              Publicly accessible without sign-in or subscription
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Status</span>
              <Badge variant="success">Available (Public Route /emergency)</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">GPS Handling</span>
              <span className="font-medium text-[#0F172A]">
                Opt-in browser geolocation only (never stored on server)
              </span>
            </div>
            <a
              href={emergencyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:underline"
            >
              Open Public Emergency Page ({emergencyUrl})
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#2563EB]" />
              FIXORA Flutter Mobile App
            </CardTitle>
            <CardDescription>
              Offline-capable SOS & helpline shortcut integration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Availability</span>
              <Badge variant="success">Enabled (Client-side tel: launch)</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Backend Dependency</span>
              <span className="font-medium text-[#0F172A]">
                None (Works offline without admin/auth gating)
              </span>
            </div>
            <p className="text-[#64748B]">
              Emergency analytics are omitted because FIXORA intentionally does not
              log or track private caller emergency GPS events.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
