import {
  Baby,
  Bell,
  Bike,
  Car,
  Droplets,
  Gift,
  House,
  PawPrint,
  Pill,
  Scissors,
  Shirt,
  ShoppingBag,
  Smile,
  Sparkles,
  Stethoscope,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** Icons people can pick for a reminder. Keys are stored in reminders.icon. */
export const REMINDER_ICONS: Record<string, LucideIcon> = {
  bell: Bell,
  bike: Bike,
  car: Car,
  wrench: Wrench,
  droplets: Droplets,
  smile: Smile,
  stethoscope: Stethoscope,
  pill: Pill,
  scissors: Scissors,
  "shopping-bag": ShoppingBag,
  shirt: Shirt,
  sparkles: Sparkles,
  baby: Baby,
  "paw-print": PawPrint,
  house: House,
  zap: Zap,
  wifi: Wifi,
  gift: Gift,
};

export function reminderIcon(icon: string): LucideIcon {
  return REMINDER_ICONS[icon] ?? Bell;
}
