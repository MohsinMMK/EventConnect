-- Phase 10: Growth Loop and Product Differentiators
-- Date: 2026-02-18

-- ============================================
-- 1. Push Notification System
-- ============================================

-- Enum for notification types
CREATE TYPE public.notification_type AS ENUM (
    'NEW_BOOKING_REQUEST',
    'BOOKING_EXPIRY_WARNING',
    'PAYMENT_RECEIVED',
    'VENDOR_ACCEPTED',
    'VENDOR_REJECTED',
    'PAYMENT_REMINDER',
    'EVENT_REMINDER',
    'REVIEW_REQUEST',
    'DISPUTE_RAISED',
    'HIGH_VALUE_BOOKING',
    'SYSTEM_ANNOUNCEMENT'
);

-- Enum for notification channels
CREATE TYPE public.notification_channel AS ENUM (
    'PUSH',
    'EMAIL',
    'IN_APP'
);

-- Push notification subscriptions
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    device_info jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, endpoint)
);

-- Notification preferences per user
CREATE TABLE IF NOT EXISTS public.notification_preferences (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    notification_type public.notification_type NOT NULL,
    push_enabled boolean NOT NULL DEFAULT true,
    email_enabled boolean NOT NULL DEFAULT true,
    in_app_enabled boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, notification_type)
);

-- Notification log/delivery tracking
CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    notification_type public.notification_type NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb,
    channels public.notification_channel[] NOT NULL DEFAULT '{}',
    delivered_at timestamptz,
    read_at timestamptz,
    clicked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- 2. Vendor Analytics & Ranking
-- ============================================

-- Vendor analytics snapshot (aggregated daily)
CREATE TABLE IF NOT EXISTS public.vendor_analytics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id uuid NOT NULL REFERENCES public.vendor_profiles(id) ON DELETE CASCADE,
    date date NOT NULL,
    
    -- Response metrics
    total_requests int NOT NULL DEFAULT 0,
    responses_count int NOT NULL DEFAULT 0,
    response_rate numeric(5,2) NOT NULL DEFAULT 0, -- percentage
    avg_response_time_minutes int, -- null if no responses
    
    -- Acceptance metrics
    acceptances_count int NOT NULL DEFAULT 0,
    rejections_count int NOT NULL DEFAULT 0,
    acceptance_rate numeric(5,2) NOT NULL DEFAULT 0, -- percentage
    
    -- Revenue metrics
    total_revenue numeric(12,2) NOT NULL DEFAULT 0,
    total_payouts numeric(12,2) NOT NULL DEFAULT 0,
    platform_fees_paid numeric(12,2) NOT NULL DEFAULT 0,
    
    -- Review metrics
    new_reviews_count int NOT NULL DEFAULT 0,
    avg_rating numeric(3,2),
    
    -- Ranking snapshot
    category_rank int,
    overall_rank int,
    reliability_score numeric(3,2),
    
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(vendor_id, date)
);

-- Vendor badges (gamification)
CREATE TYPE public.badge_type AS ENUM (
    'RISING_STAR',
    'TOP_RATED',
    'QUICK_RESPONDER',
    'SUPERHOST',
    'RELIABLE',
    'TOP_EARNER',
    'COMMUNITY_FAVORITE'
);

CREATE TABLE IF NOT EXISTS public.vendor_badges (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id uuid NOT NULL REFERENCES public.vendor_profiles(id) ON DELETE CASCADE,
    badge_type public.badge_type NOT NULL,
    earned_at timestamptz NOT NULL DEFAULT now(),
    metadata jsonb DEFAULT '{}'::jsonb,
    UNIQUE(vendor_id, badge_type)
);

-- ============================================
-- 3. Event Templates
-- ============================================

CREATE TABLE IF NOT EXISTS public.event_templates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    description text,
    event_type public.event_type NOT NULL,
    is_system_template boolean NOT NULL DEFAULT false,
    created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    
    -- Template structure
    suggested_services public.business_type[] NOT NULL DEFAULT '{}',
    suggested_guest_range jsonb DEFAULT '{"min": 0, "max": 0}'::jsonb,
    timeline_checklist jsonb[] DEFAULT '{}',
    budget_estimate jsonb DEFAULT '{}'::jsonb,
    
    -- Metadata
    usage_count int NOT NULL DEFAULT 0,
    avg_rating numeric(3,2),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- User saved custom templates
CREATE TABLE IF NOT EXISTS public.user_saved_templates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    template_id uuid REFERENCES public.event_templates(id) ON DELETE SET NULL,
    custom_name text NOT NULL,
    custom_data jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- 4. Referral Program
-- ============================================

CREATE TABLE IF NOT EXISTS public.referral_codes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text UNIQUE NOT NULL,
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    user_role public.user_role NOT NULL,
    
    -- Referral terms
    referrer_reward_amount numeric(12,2) NOT NULL DEFAULT 0,
    referee_reward_amount numeric(12,2) NOT NULL DEFAULT 0,
    
    -- Tracking
    total_uses int NOT NULL DEFAULT 0,
    max_uses int,
    expires_at timestamptz,
    
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.referral_conversions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_code_id uuid NOT NULL REFERENCES public.referral_codes(id) ON DELETE CASCADE,
    referrer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    referee_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    
    -- Conversion tracking
    converted_at timestamptz NOT NULL DEFAULT now(),
    conversion_type text NOT NULL, -- 'SIGNUP', 'FIRST_BOOKING', etc.
    reward_status text NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'PAID', 'EXPIRED'
    reward_amount numeric(12,2),
    paid_at timestamptz
);

-- ============================================
-- 5. A/B Testing Framework
-- ============================================

CREATE TABLE IF NOT EXISTS public.experiments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text,
    
    -- Experiment configuration
    variants jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{"id": "control", "weight": 0.5}, ...]
    target_segment jsonb DEFAULT '{}'::jsonb, -- filtering criteria
    
    -- Status
    status text NOT NULL DEFAULT 'DRAFT', -- 'DRAFT', 'RUNNING', 'PAUSED', 'COMPLETED'
    started_at timestamptz,
    ended_at timestamptz,
    
    -- Metrics
    primary_metric text NOT NULL,
    secondary_metrics text[] DEFAULT '{}',
    
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- User experiment assignments
CREATE TABLE IF NOT EXISTS public.user_experiment_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    experiment_id uuid NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
    variant_id text NOT NULL,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, experiment_id)
);

-- Experiment events tracking
CREATE TABLE IF NOT EXISTS public.experiment_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    experiment_id uuid NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    variant_id text NOT NULL,
    event_type text NOT NULL,
    event_data jsonb DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- 6. Retention & Engagement Workflows
-- ============================================

-- Scheduled reminders/orchestration queue
CREATE TABLE IF NOT EXISTS public.scheduled_reminders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- What to remind about
    reminder_type text NOT NULL, -- 'EVENT_7_DAYS', 'EVENT_1_DAY', 'EVENT_TODAY', 'BOOKING_EXPIRY_1H', etc.
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    
    -- Related entities
    booking_id uuid REFERENCES public.bookings(id) ON DELETE CASCADE,
    event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
    
    -- Scheduling
    scheduled_for timestamptz NOT NULL,
    sent_at timestamptz,
    cancelled_at timestamptz,
    
    -- Delivery tracking
    notification_id uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
    
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================
-- Indexes for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON public.push_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id, read_at) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_vendor_analytics_vendor_date ON public.vendor_analytics(vendor_id, date);
CREATE INDEX IF NOT EXISTS idx_vendor_badges_vendor_id ON public.vendor_badges(vendor_id);
CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON public.referral_codes(code);
CREATE INDEX IF NOT EXISTS idx_referral_codes_user_id ON public.referral_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_referral_conversions_referee ON public.referral_conversions(referee_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_pending ON public.scheduled_reminders(scheduled_for) WHERE sent_at IS NULL AND cancelled_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_scheduled_reminders_user_id ON public.scheduled_reminders(user_id);

-- ============================================
-- RLS Policies
-- ============================================

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_saved_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_reminders ENABLE ROW LEVEL SECURITY;

-- Users can only see their own push subscriptions
CREATE POLICY "users_own_push_subscriptions" ON public.push_subscriptions
FOR ALL USING (auth.uid() = user_id);

-- Users can only see their own notification preferences
CREATE POLICY "users_own_notification_prefs" ON public.notification_preferences
FOR ALL USING (auth.uid() = user_id);

-- Users can only see their own notifications
CREATE POLICY "users_own_notifications" ON public.notifications
FOR SELECT USING (auth.uid() = user_id);

-- Vendors can see their own analytics
CREATE POLICY "vendors_own_analytics" ON public.vendor_analytics
FOR SELECT USING (
    vendor_id IN (
        SELECT vp.id FROM public.vendor_profiles vp WHERE vp.user_id = auth.uid()
    )
);

-- Vendor badges are public
CREATE POLICY "vendor_badges_public" ON public.vendor_badges
FOR SELECT USING (true);

-- Event templates are public if active
CREATE POLICY "event_templates_public" ON public.event_templates
FOR SELECT USING (is_active = true OR is_system_template = true);

-- Users can see and manage their saved templates
CREATE POLICY "users_own_saved_templates" ON public.user_saved_templates
FOR ALL USING (auth.uid() = user_id);

-- Referral codes are private to owner
CREATE POLICY "users_own_referral_codes" ON public.referral_codes
FOR ALL USING (auth.uid() = user_id);

-- Users can see their referral conversions
CREATE POLICY "users_own_referral_conversions" ON public.referral_conversions
FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referee_id);

-- Users can see their scheduled reminders
CREATE POLICY "users_own_reminders" ON public.scheduled_reminders
FOR SELECT USING (auth.uid() = user_id);

-- ============================================
-- Seed Data: System Event Templates
-- ============================================

INSERT INTO public.event_templates (
    name,
    description,
    event_type,
    is_system_template,
    suggested_services,
    suggested_guest_range,
    timeline_checklist,
    budget_estimate
) VALUES 
(
    'Classic Wedding',
    'Traditional wedding ceremony and reception with all the essentials',
    'WEDDING',
    true,
    ARRAY['VENUE', 'CATERING', 'DECOR', 'PHOTOGRAPHY']::public.business_type[],
    '{"min": 50, "max": 150}'::jsonb,
    ARRAY[
        '{"weeks_before": 12, "task": "Book venue and set date"}'::jsonb,
        '{"weeks_before": 10, "task": "Secure catering service"}'::jsonb,
        '{"weeks_before": 8, "task": "Book photographer and videographer"}'::jsonb,
        '{"weeks_before": 6, "task": "Arrange decor and flowers"}'::jsonb,
        '{"weeks_before": 4, "task": "Final guest count and seating"}'::jsonb,
        '{"weeks_before": 2, "task": "Confirm all vendor details"}'::jsonb,
        '{"weeks_before": 1, "task": "Final walkthrough of venue"}'::jsonb
    ],
    '{"venue": 5000, "catering": 3500, "decor": 2000, "photography": 2500, "total": 13000}'::jsonb
),
(
    'Corporate Conference',
    'Professional conference setup with AV equipment and catering',
    'CORPORATE',
    true,
    ARRAY['VENUE', 'CATERING']::public.business_type[],
    '{"min": 20, "max": 200}'::jsonb,
    ARRAY[
        '{"weeks_before": 8, "task": "Book conference venue"}'::jsonb,
        '{"weeks_before": 6, "task": "Arrange AV equipment"}'::jsonb,
        '{"weeks_before": 4, "task": "Plan catering menu"}'::jsonb,
        '{"weeks_before": 2, "task": "Test all equipment"}'::jsonb,
        '{"weeks_before": 1, "task": "Finalize headcount"}'::jsonb
    ],
    '{"venue": 3000, "catering": 1500, "av_equipment": 1000, "total": 5500}'::jsonb
),
(
    'Birthday Celebration',
    'Fun birthday party with venue, food, and decorations',
    'BIRTHDAY',
    true,
    ARRAY['VENUE', 'CATERING', 'DECOR']::public.business_type[],
    '{"min": 10, "max": 50}'::jsonb,
    ARRAY[
        '{"weeks_before": 4, "task": "Book party venue"}'::jsonb,
        '{"weeks_before": 3, "task": "Order cake and catering"}'::jsonb,
        '{"weeks_before": 2, "task": "Plan decorations and theme"}'::jsonb,
        '{"weeks_before": 1, "task": "Send invitations and confirm RSVPs"}'::jsonb
    ],
    '{"venue": 800, "catering": 600, "decor": 300, "total": 1700}'::jsonb
),
(
    'Luxury Wedding',
    'High-end wedding with premium services and extended guest list',
    'WEDDING',
    true,
    ARRAY['VENUE', 'CATERING', 'DECOR', 'PHOTOGRAPHY', 'DJ']::public.business_type[],
    '{"min": 150, "max": 300}'::jsonb,
    ARRAY[
        '{"weeks_before": 16, "task": "Book premium venue"}'::jsonb,
        '{"weeks_before": 14, "task": "Secure top-tier catering"}'::jsonb,
        '{"weeks_before": 12, "task": "Book photographer, videographer, and DJ"}'::jsonb,
        '{"weeks_before": 10, "task": "Luxury decor and floral arrangements"}'::jsonb,
        '{"weeks_before": 6, "task": "Tastings and final selections"}'::jsonb,
        '{"weeks_before": 4, "task": "Final guest list and seating chart"}'::jsonb,
        '{"weeks_before": 2, "task": "Rehearsal dinner coordination"}'::jsonb,
        '{"weeks_before": 1, "task": "Final vendor confirmations"}'::jsonb
    ],
    '{"venue": 15000, "catering": 12000, "decor": 5000, "photography": 6000, "dj": 2000, "total": 40000}'::jsonb
);

-- ============================================
-- Helper Functions
-- ============================================

-- Function to calculate vendor analytics for a given date range
CREATE OR REPLACE FUNCTION public.calculate_vendor_analytics(
    p_vendor_id uuid,
    p_start_date date,
    p_end_date date
)
RETURNS TABLE (
    date date,
    total_requests bigint,
    responses_count bigint,
    response_rate numeric,
    avg_response_time_minutes bigint,
    acceptances_count bigint,
    rejections_count bigint,
    acceptance_rate numeric,
    total_revenue numeric,
    new_reviews_count bigint,
    avg_rating numeric
)
LANGUAGE sql
STABLE
AS $$
    SELECT 
        DATE(b.created_at) as date,
        COUNT(*) FILTER (WHERE b.status != 'EXPIRED_12H' OR b.responded_at IS NOT NULL) as total_requests,
        COUNT(*) FILTER (WHERE b.responded_at IS NOT NULL) as responses_count,
        ROUND(
            COUNT(*) FILTER (WHERE b.responded_at IS NOT NULL) * 100.0 / 
            NULLIF(COUNT(*) FILTER (WHERE b.status != 'EXPIRED_12H' OR b.responded_at IS NOT NULL), 0), 
            2
        ) as response_rate,
        AVG(EXTRACT(EPOCH FROM (b.responded_at - b.request_sent_at)) / 60)::bigint 
            FILTER (WHERE b.responded_at IS NOT NULL) as avg_response_time_minutes,
        COUNT(*) FILTER (WHERE b.status = 'ACCEPTED' OR b.status = 'PAID' OR b.status = 'COMPLETED') as acceptances_count,
        COUNT(*) FILTER (WHERE b.status = 'REJECTED') as rejections_count,
        ROUND(
            COUNT(*) FILTER (WHERE b.status = 'ACCEPTED' OR b.status = 'PAID' OR b.status = 'COMPLETED') * 100.0 / 
            NULLIF(COUNT(*) FILTER (WHERE b.responded_at IS NOT NULL), 0), 
            2
        ) as acceptance_rate,
        COALESCE(SUM(b.final_price) FILTER (WHERE b.status = 'PAID' OR b.status = 'COMPLETED'), 0) as total_revenue,
        COUNT(r.id) as new_reviews_count,
        ROUND(AVG(r.rating), 2) as avg_rating
    FROM public.bookings b
    LEFT JOIN public.reviews r ON r.booking_id = b.id AND DATE(r.created_at) = DATE(b.created_at)
    WHERE b.vendor_id = p_vendor_id
        AND DATE(b.created_at) BETWEEN p_start_date AND p_end_date
    GROUP BY DATE(b.created_at)
    ORDER BY date;
$$;

-- Function to get vendor ranking in category
CREATE OR REPLACE FUNCTION public.get_vendor_category_ranking(p_vendor_id uuid)
RETURNS TABLE (
    category public.business_type,
    vendor_rank bigint,
    total_vendors bigint,
    percentile numeric
)
LANGUAGE sql
STABLE
AS $$
    WITH vendor_scores AS (
        SELECT 
            vp.id,
            vp.business_type,
            vp.reliability_score,
            COALESCE(AVG(r.rating), 0) as avg_rating,
            COUNT(r.id) as review_count,
            -- Composite score: reliability (40%) + rating (40%) + review volume (20%)
            (vp.reliability_score * 0.4 + COALESCE(AVG(r.rating), 0) * 0.4 + 
             LEAST(COUNT(r.id) / 10.0, 1.0) * 5 * 0.2) as composite_score
        FROM public.vendor_profiles vp
        LEFT JOIN public.bookings b ON b.vendor_id = vp.id
        LEFT JOIN public.reviews r ON r.booking_id = b.id
        WHERE vp.is_verified = true AND vp.is_suspended = false
        GROUP BY vp.id, vp.business_type, vp.reliability_score
    ),
    ranked_vendors AS (
        SELECT 
            id,
            business_type,
            composite_score,
            ROW_NUMBER() OVER (PARTITION BY business_type ORDER BY composite_score DESC) as rank,
            COUNT(*) OVER (PARTITION BY business_type) as total_in_category
        FROM vendor_scores
    )
    SELECT 
        rv.business_type as category,
        rv.rank as vendor_rank,
        rv.total_in_category as total_vendors,
        ROUND((1 - (rv.rank - 1)::numeric / NULLIF(rv.total_in_category - 1, 0)) * 100, 2) as percentile
    FROM ranked_vendors rv
    WHERE rv.id = p_vendor_id;
$$;
