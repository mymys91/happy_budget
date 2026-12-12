"use client";

import { useTranslations } from "next-intl";

import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/budget/categories";
import { cn } from "@/lib/utils";

/** Icon and color radio buttons, read from the surrounding form as "icon" and "color". */
export function CategoryStylePicker({ icon, color }: { icon?: string; color?: string }) {
  const t = useTranslations("categories");
  const iconKeys = Object.keys(CATEGORY_ICONS);
  const colorKeys = Object.keys(CATEGORY_COLORS);
  const selectedIcon = icon && icon in CATEGORY_ICONS ? icon : iconKeys[0];
  const selectedColor = color && color in CATEGORY_COLORS ? color : colorKeys[0];

  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="icon" value={key} defaultChecked={key === selectedIcon} className="peer sr-only" aria-label={key} />
              <span className="grid aspect-square place-items-center rounded-xl border border-transparent text-muted-foreground peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                <Icon className="size-4" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CATEGORY_COLORS).map(([key, classes]) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="color" value={key} defaultChecked={key === selectedColor} className="peer sr-only" aria-label={key} />
              <span className={cn("block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring", classes)} />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
