import {
  Award,
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Film,
  Home,
  Landmark,
  Laptop,
  Plane,
  Receipt,
  Repeat,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  TrendingUp,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Award,
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Film,
  Home,
  Landmark,
  Laptop,
  Plane,
  Receipt,
  Repeat,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  TrendingUp,
  Wallet,
  Zap,
};

export function CategoryIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name]) || Tag;
  return <Icon className={className} strokeWidth={1.75} />;
}
