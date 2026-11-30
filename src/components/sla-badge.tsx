import { Badge } from "@/components/ui/badge";
import { nowMs } from "@/lib/time";

export function SlaBadge({ dueAt }: { dueAt: Date }) {
  const ms = dueAt.getTime() - nowMs();
  if (ms < 0) return <Badge tone="red">Délai dépassé de {Math.ceil(-ms / 3600000)} h</Badge>;
  const h = Math.floor(ms / 3600000);
  return <Badge tone={h < 12 ? "amber" : "blue"}>{h >= 24 ? `${Math.floor(h / 24)} j ${h % 24} h restantes` : `${h} h restantes`}</Badge>;
}
