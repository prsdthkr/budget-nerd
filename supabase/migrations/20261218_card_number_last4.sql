alter table public.credit_cards add column if not exists card_number_last4 text;
alter table public.credit_cards drop constraint if exists credit_cards_card_number_last4_check;
alter table public.credit_cards add constraint credit_cards_card_number_last4_check check (card_number_last4 is null or card_number_last4 ~ '^[0-9]{4}$');

notify pgrst, 'reload schema';
