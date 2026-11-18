import { createFileRoute } from "@tanstack/react-router";
import { RackApp } from "@/components/rack-app";

export const Route = createFileRoute("/")({ component: RackApp });
