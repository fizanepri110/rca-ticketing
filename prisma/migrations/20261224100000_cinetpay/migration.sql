-- Ajoute CinetPay aux moyens de paiement
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'CINETPAY';
