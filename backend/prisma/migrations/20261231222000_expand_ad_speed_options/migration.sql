ALTER TYPE "AdSpeed" ADD VALUE IF NOT EXISTS 'very_slow' BEFORE 'slow';
ALTER TYPE "AdSpeed" ADD VALUE IF NOT EXISTS 'very_fast' AFTER 'fast';
