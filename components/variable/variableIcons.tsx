import { CloudRain, Droplets, Haze, Thermometer, type LucideIcon } from "lucide-react";
import { createElement } from "react";

/** One icon per variable, shared by the landing chips and the variable cards. */
const VARIABLE_ICONS: Record<string, LucideIcon> = {
  precipitation: CloudRain,
  haze: Haze,
  "soil-moisture": Droplets,
  "air-temperature": Thermometer,
};

export function VariableIcon({ id, className = "size-6" }: { id: string; className?: string }) {
  return createElement(VARIABLE_ICONS[id] ?? CloudRain, { className, strokeWidth: 1.8, "aria-hidden": true });
}
