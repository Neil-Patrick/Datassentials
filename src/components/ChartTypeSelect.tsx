import type { BuilderType } from "@/lib/chartBuilder";
import { ChartTypeIcon } from "./charts/ChartTypeIcon";
import { ListSelect } from "./ListSelect";

export interface ChartTypeOption {
  value: BuilderType;
  label: string;
  /** Why this type can't be made from the file's columns; null when it can. */
  reason: string | null;
}

interface ChartTypeSelectProps {
  id: string;
  label: string;
  options: ChartTypeOption[];
  value: BuilderType;
  onChange: (value: BuilderType) => void;
}

/** The chart-type dropdown: the shared ListSelect with an icon beside each type. */
export function ChartTypeSelect({ options, ...props }: ChartTypeSelectProps) {
  return <ListSelect {...props} options={options.map((o) => ({ ...o, icon: <ChartTypeIcon type={o.value} /> }))} />;
}
