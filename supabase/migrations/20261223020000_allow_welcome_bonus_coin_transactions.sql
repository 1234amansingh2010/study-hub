ALTER TABLE public.student_coin_transactions
DROP CONSTRAINT IF EXISTS student_coin_transactions_transaction_type_check;

ALTER TABLE public.student_coin_transactions
ADD CONSTRAINT student_coin_transactions_transaction_type_check
CHECK (transaction_type IN ('referral_reward', 'material_purchase', 'owner_adjustment', 'welcome_bonus'));
