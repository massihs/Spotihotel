"use client";

import { useParams } from "next/navigation";
import { ErrorView } from "@/components/error-view";

/** Keeps the dashboard shell (sidebar) around a failing page. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  return <ErrorView error={error} retry={retry} home={`/dashboard/${restaurantId}`} />;
}
