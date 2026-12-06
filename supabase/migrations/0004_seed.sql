-- =====================================================================
-- MatchDay — starting data (run FOURTH): Karachi areas + activities
-- =====================================================================
insert into areas (name) values
  ('DHA'), ('Clifton'), ('Gulshan-e-Iqbal'), ('Gulistan-e-Johar'), ('North Nazimabad'),
  ('PECHS'), ('Bahadurabad'), ('Tariq Road'), ('Saddar'), ('Nazimabad'), ('Federal B Area'),
  ('Malir'), ('Korangi'), ('Scheme 33'), ('Bahria Town'), ('Shahrah-e-Faisal'), ('Defence View'),
  ('Karsaz'), ('KDA Scheme 1'), ('Gulberg')
on conflict (name) do nothing;

insert into activities (name, slug, icon, default_team_size) values
  ('Futsal',       'futsal',       '⚽', 5),
  ('Football',     'football',     '🥅', 11),
  ('Cricket',      'cricket',      '🏏', 11),
  ('Padel',        'padel',        '🎾', 2),
  ('Badminton',    'badminton',    '🏸', 2),
  ('Table Tennis', 'table-tennis', '🏓', 2),
  ('Basketball',   'basketball',   '🏀', 5),
  ('Squash',       'squash',       '🎯', 1)
on conflict (name) do nothing;
