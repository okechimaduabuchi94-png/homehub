import { MapPin, ExternalLink } from "lucide-react"

type Props = { latitude?: number | null; longitude?: number | null; label: string }

export default function PropertyMap({ latitude, longitude, label }: Props) {
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-border bg-muted p-6 text-center text-sm text-muted-foreground"><MapPin className="mr-2 shrink-0" size={18} />The agent has not added a map pin for this home yet.</div>
  }
  const gap = 0.012
  const bbox = [longitude - gap, latitude - gap, longitude + gap, latitude + gap].join("%2C")
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`
  const link = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
  return <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><iframe title={`Map showing ${label}`} src={mapUrl} className="h-64 w-full border-0" loading="lazy" /><div className="flex items-center justify-between gap-3 p-4"><p className="flex items-center gap-2 text-sm font-semibold"><MapPin size={16} className="text-primary" />{label}</p><a href={link} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-primary">Open map <ExternalLink size={14} /></a></div></div>
}
