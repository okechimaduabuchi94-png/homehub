export type Listing = {
  id: string
  slug: string
  agent_id: string | null
  agent_name: string
  title: string
  address: string
  neighborhood: string
  city: string
  state: string
  postal_code: string
  listing_type: "sale" | "rent"
  property_type: string
  price: number
  bedrooms: number
  bathrooms: number
  square_feet: number
  description: string
  features: string[]
  image_url: string
  status: "active" | "draft" | "under_contract" | "rented" | "sold"
  is_demo: boolean
  created_at: string
  latitude?: number | null
  longitude?: number | null
  review_status?: string | null
  boosted_until?: string | null
}

export type AgentProfile = {
  user_id: string
  display_name: string
  business_email: string | null
  phone: string | null
  bio: string
  avatar_url: string | null
  verification_status?: string | null
}

export function formatNaira(price: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(price))
}

export function formatPrice(price: number, listingType: "sale" | "rent") {
  const value = formatNaira(price)
  return listingType === "rent" ? `${value}/mo` : value
}

export function formatAddress(listing: Listing) {
  return `${listing.address}, ${listing.neighborhood}, ${listing.city}`
}
