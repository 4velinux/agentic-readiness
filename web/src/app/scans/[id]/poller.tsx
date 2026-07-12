"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface ScanPollerProps {
  id: string;
  initialStatus: string;
}

const TERMINAL_STATUSES = ["report_ready", "paid", "failed"];

export function ScanPoller({ id, initialStatus }: ScanPollerProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => {
    if (TERMINAL_STATUSES.includes(status)) {
      return;
    }

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/scans/${id}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.status !== status) {
          setStatus(data.status);
          router.refresh();
        }
      } catch (err) {
        console.error("Failed to poll scan status:", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [id, status, router]);

  return null;
}
