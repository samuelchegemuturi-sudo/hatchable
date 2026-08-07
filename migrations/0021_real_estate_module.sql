-- Real Estate module: unified listings (rent/sale/commercial/auction) + a CRM lead
-- pipeline (Inquiry -> Viewing Scheduled -> Offer -> Negotiation -> Agreement -> Closed).

CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  title TEXT NOT NULL,
  description TEXT,
  listing_purpose TEXT NOT NULL CHECK (listing_purpose IN ('rent', 'sale', 'commercial_lease', 'auction', 'short_stay')),
  price_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'under_offer', 'closed')),
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_listings_company ON listings(company_id, status);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  listing_id UUID REFERENCES listings(id),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  stage TEXT NOT NULL DEFAULT 'inquiry' CHECK (stage IN ('inquiry', 'viewing_scheduled', 'offer', 'negotiation', 'agreement', 'closed', 'lost')),
  offer_amount_kes NUMERIC(14, 2),
  commission_kes NUMERIC(14, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_leads_company_stage ON leads(company_id, stage);