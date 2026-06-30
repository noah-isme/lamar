import {
  Banknote,
  FileText,
  Home,
  Library,
  Settings,
  UserRound,
  WandSparkles
} from "lucide-react";

export const navigationItems = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/questions", label: "Questions", icon: WandSparkles },
  { href: "/answer-bank", label: "Answer Bank", icon: Library },
  { href: "/cv", label: "CV", icon: FileText },
  { href: "/templates", label: "Templates", icon: Banknote },
  { href: "/settings", label: "Settings", icon: Settings }
] as const;
