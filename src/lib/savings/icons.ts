import { Baby, Car, GraduationCap, Heart, House, PiggyBank, Plane, Shield, Smartphone, type LucideIcon } from "lucide-react";

/** Icons people can pick for a savings goal. Keys are stored in savings_goals.icon. */
export const GOAL_ICONS: Record<string, LucideIcon> = {
  "piggy-bank": PiggyBank,
  plane: Plane,
  house: House,
  car: Car,
  "graduation-cap": GraduationCap,
  baby: Baby,
  heart: Heart,
  shield: Shield,
  smartphone: Smartphone,
};

export function goalIcon(icon: string): LucideIcon {
  return GOAL_ICONS[icon] ?? PiggyBank;
}
