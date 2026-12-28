import type { Metadata } from "next";
import { ErrorPage } from "@/components/error-page";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <ErrorPage kind="not-found" />;
}
