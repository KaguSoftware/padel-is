-- =============================================================================
-- 0003 — Sample club members, for development.
--
-- Realistic Turkish names and İstanbul mobile numbers, so the list, search,
-- initials and phone formatting can be judged against something that looks like
-- the real thing. Notes reference the club's actual facilities (padel,
-- pickleball, Hyrox, Dövüş Kulübü, recovery) rather than lorem ipsum.
--
-- Idempotent by guard, not by ON CONFLICT: the unique index on clients.phone is
-- PARTIAL (`where phone is not null and phone <> ''`), and Postgres will not
-- infer a conflict target from a partial index. The `where not exists` below is
-- simpler than restating that predicate — and it also means a club that has
-- begun entering real members never gets demo rows injected later.
--
-- Remove before go-live, or delete the rows:
--   delete from public.clients where phone like '+90532111%';
-- =============================================================================

do $$
begin
  if exists (select 1 from public.clients where phone like '+90532111%') then
    raise notice 'Demo clients already present — skipping seed.';
    return;
  end if;

  insert into public.clients (full_name, phone, email, status, notes, last_seen_at) values
    ('Ayşe Demir',   '+905321110001', 'ayse.demir@example.com',   'active',   'Salı/Perşembe sabah padel. Sağ dirsek sakatlığı — ısınma süresi uzun.', now() - interval '1 day'),
    ('Mehmet Kaya',  '+905321110002', 'mkaya@example.com',        'active',   'Hyrox grubu. O''People Community üyesi.',                               now() - interval '2 days'),
    ('Zeynep Şahin', '+905321110003', 'zeynep.sahin@example.com', 'active',   'Pickleball, başlangıç seviye. Kort 3 tercih ediyor.',                   now() - interval '4 hours'),
    ('Emre Yıldız',  '+905321110004', null,                       'active',   'Dövüş Kulübü — boks. Haftada 3 gün.',                                   now() - interval '3 days'),
    ('Elif Çelik',   '+905321110005', 'elif.celik@example.com',   'active',   'Kort paketi (10 seans). Kalan: 6.',                                     now() - interval '6 days'),
    ('Burak Arslan', '+905321110006', 'burak@example.com',        'active',   'Kişisel antrenman + recovery (sauna).',                                 now() - interval '12 hours'),
    ('Selin Koç',    '+905321110007', 'selin.koc@example.com',    'active',   'Hafta sonu padel, çift rezervasyon.',                                   now() - interval '9 days'),
    ('Can Özdemir',  '+905321110008', null,                       'inactive', 'Yurt dışında. Üyelik Eylül''de dönecek.',                               now() - interval '3 months'),
    ('Deniz Aydın',  '+905321110009', 'deniz.aydin@example.com',  'active',   'Ayak tenisi grubu, Cuma akşamları.',                                    now() - interval '5 days'),
    ('Merve Doğan',  '+905321110010', 'merve.dogan@example.com',  'active',   'Padel — ileri seviye. Turnuva ilgisi var.',                             now() - interval '1 day'),
    ('Ahmet Şen',    '+905321110011', null,                       'active',   'Lounge & co-working düzenli kullanıcı.',                                now() - interval '2 days'),
    ('Gizem Polat',  '+905321110012', 'gizem.polat@example.com',  'active',   'Cold plunge + buhar odası. Sabah erken.',                               now() - interval '8 days'),
    ('Onur Kılıç',   '+905321110013', 'onur.kilic@example.com',   'inactive', 'Sakatlık sonrası ara verdi.',                                           now() - interval '2 months'),
    ('Ceren Tekin',  '+905321110014', 'ceren.tekin@example.com',  'active',   'Pickleball, orta seviye.',                                              now() - interval '7 days'),
    ('Kaan Erdoğan', '+905321110015', null,                       'blocked',  'Ödenmemiş bakiye — resepsiyonla görüşmeli.',                            now() - interval '1 month'),
    ('İrem Yılmaz',  '+905321110016', 'irem.yilmaz@example.com',  'active',   'Padel başlangıç dersi paketi.',                                         now() - interval '3 days'),
    ('Tolga Aksoy',  '+905321110017', 'tolga.aksoy@example.com',  'active',   'Hyrox + Dövüş Kulübü kombinasyon.',                                     now() - interval '1 day'),
    ('Pınar Güneş',  '+905321110018', 'pinar.gunes@example.com',  'active',   'Sadece hafta içi öğle arası.',                                          now() - interval '4 days'),
    ('Serkan Bulut', '+905321110019', null,                       'active',   'Kurumsal üyelik — HOM Design Center.',                                  now() - interval '10 days'),
    ('Nazlı Öztürk', '+905321110020', 'nazli.ozturk@example.com', 'active',   'Padel çift partneri: Merve Doğan.',                                     now() - interval '2 days');
end $$;
