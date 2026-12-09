-- Option par pièce : ne pas compter la part de Morgz dans « Mes comptes »
alter table public.pieces add column if not exists hide_morgz boolean not null default false;
