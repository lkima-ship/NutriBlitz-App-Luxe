-- A executer dans Supabase SQL Editor. Ne supprime pas les clients existants.
create table if not exists public.subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stripe_customer_id text unique,
 stripe_subscription_id text unique,
 price_id text,
 plan text check (plan in ('starter','pro','elite')),
 status text not null default 'inactive',
 current_period_end timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
-- Aucune politique client: seule l'API avec cle serveur peut lire et ecrire.
