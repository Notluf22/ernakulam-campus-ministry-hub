-- =============================================================================
-- supabase/seed.sql
-- Ernakulam Campus Ministry Hub — 45 Campuses Directory & Curated Events Seed
--
-- Notes:
--   * Idempotent: safe to run multiple times without duplicating rows.
--   * Preserves original 9 campus codes (BMC, RSET, RCSS, CUSAT, BSOLS, MEC,
--     STALBERTS, BMCCA, STXAVIERS) so existing event foreign keys stay intact.
--   * Public `public.campuses` stores ONLY public-safe fields (`core_meeting_day`
--     is kept NULL on `public.campuses`). Private phone numbers, core meeting
--     schedules, and CCT assignments live strictly in `public.campus_internal_details`.
--   * Note: Student contact phone numbers are intentionally omitted from Git for
--     privacy. Manage private phone numbers in Admin -> Campuses.
--   * Mass timings / parish directories are intentionally NOT stored in Postgres
--     (handled via the Divine Bliss app deep-link in the web app).
--   * Seed the initial Admin email via:
--       npm run db:bootstrap -- --admin=your.email@gmail.com
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Default App Settings (singleton row id = 1)
-- -----------------------------------------------------------------------------

insert into public.app_settings (id, require_approval_for_core_team_meetings)
values (1, false)
on conflict (id) do update
set require_approval_for_core_team_meetings = excluded.require_approval_for_core_team_meetings;

-- -----------------------------------------------------------------------------
-- 2. All 45 Ernakulam / JY Campuses (13 Core Team Campuses + 32 JY Presence)
--    Public fields -> public.campuses (core_meeting_day kept NULL for privacy)
-- -----------------------------------------------------------------------------

insert into public.campuses (
  code,
  name_en,
  name_ml,
  short_name,
  area,
  maps_url,
  gathering_day,
  gathering_time,
  core_meeting_day,
  category,
  contact_person,
  is_active
)
values
  -- ===== CORE TEAM CAMPUSES (13) =====
  (
    'BMC',
    'Bharata Mata College',
    'ഭാരത് മാതാ കോളേജ്',
    'BMC',
    'Thrikkakara',
    'https://www.google.com/maps/search/?api=1&query=Bharath+Matha+College+Thrikkakara+Ernakulam',
    'Wednesday',
    '15:40',
    null,
    'core_team_campus',
    'Brillia',
    true
  ),
  (
    'RSET',
    'Rajagiri School of Engineering and Technology',
    'രാജഗിരി സ്കൂൾ ഓഫ് എഞ്ചിനീയറിംഗ് & ടെക്നോളജി',
    'RSET',
    'Kakkanad',
    'https://www.google.com/maps/search/?api=1&query=Rajagiri+School+of+Engineering+and+Technology+Kakkanad',
    'Thursday',
    '16:30',
    null,
    'core_team_campus',
    'Jerin',
    true
  ),
  (
    'RCSS',
    'Rajagiri College of Social Sciences',
    'രാജഗിരി കോളേജ് ഓഫ് സോഷ്യൽ സയൻസ്',
    'RCSS',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=Rajagiri+College+of+Social+Sciences+Kalamassery',
    'Thursday',
    '16:30',
    null,
    'core_team_campus',
    'Jisna',
    true
  ),
  (
    'CUSAT',
    'Cochin University of Science and Technology',
    'കൊച്ചിൻ യൂണിവേഴ്സിറ്റി ഓഫ് സയൻസ് & ടെക്നോളജി',
    'CUSAT',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=CUSAT+Kalamassery+Ernakulam',
    'Wednesday',
    '17:00',
    null,
    'core_team_campus',
    'Sia',
    true
  ),
  (
    'BSOLS',
    'Bharata Mata School of Legal Studies',
    'ഭാരത മാതാ സ്കൂൾ ഓഫ് ലീഗൽ സ്റ്റഡീസ്',
    'BSOLS',
    'Aluva',
    'https://www.google.com/maps/search/?api=1&query=Bharata+Mata+School+of+Legal+Studies+Aluva',
    'Thursday',
    '13:30',
    null,
    'core_team_campus',
    'Anwin Tony',
    true
  ),
  (
    'MEC',
    'Model Engineering College',
    'മോഡൽ എഞ്ചിനീയറിംഗ് കോളേജ്',
    'MEC',
    'Thrikkakara',
    'https://www.google.com/maps/search/?api=1&query=Model+Engineering+College+Thrikkakara+Ernakulam',
    'Thursday',
    '17:00',
    null,
    'core_team_campus',
    'Jacob',
    true
  ),
  (
    'STALBERTS',
    'St. Albert''s College (Autonomous)',
    'സെന്റ് ആൽബർട്ട്സ് കോളേജ് ഓട്ടോണമസ്',
    'St. Albert''s',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=St+Alberts+College+Ernakulam',
    'Friday',
    '13:00',
    null,
    'core_team_campus',
    'Ashik',
    true
  ),
  (
    'BMCCA',
    'Bharata Mata College of Commerce and Arts',
    'ഭാരത മാതാ കോളേജ് ഓഫ് കൊമേഴ്സ് & ആർട്സ്',
    'BMCCA',
    'Choondy, Aluva',
    'https://www.google.com/maps/search/?api=1&query=Bharata+Mata+College+of+Commerce+and+Arts+Choondy+Aluva',
    null,
    null,
    null,
    'core_team_campus',
    'John Paul',
    true
  ),
  (
    'STXAVIERS',
    'St. Xavier''s College for Women',
    'സെന്റ് സേവ്യേഴ്സ് കോളേജ് ഫോർ വിമൻ',
    'St. Xavier''s',
    'Aluva',
    'https://www.google.com/maps/search/?api=1&query=St+Xaviers+College+for+Women+Aluva',
    'Friday',
    '13:30',
    null,
    'core_team_campus',
    'Anna Aghin',
    true
  ),
  (
    'SH',
    'Sacred Heart College',
    'സേക്രഡ് ഹാർട്ട് കോളേജ്',
    'SH College',
    'Thevara',
    'https://www.google.com/maps/search/?api=1&query=Sacred+Heart+College+Thevara+Ernakulam',
    'Friday',
    '13:15',
    null,
    'core_team_campus',
    'Thomaskutty',
    true
  ),
  (
    'STTERESAS',
    'St. Teresa''s College (Autonomous)',
    'സെന്റ് തെരേസാസ് കോളേജ് ഓട്ടോണമസ്',
    'St. Teresa''s',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=St+Teresas+College+Ernakulam',
    'Monday',
    '13:15',
    null,
    'core_team_campus',
    'Alvia',
    true
  ),
  (
    'KUFOS',
    'Kerala University of Fisheries and Ocean Studies',
    'കേരള യൂണിവേഴ്സിറ്റി ഓഫ് ഫിഷറീസ് & ഓഷൻ സ്റ്റഡീസ്',
    'KUFOS',
    'Panangad',
    'https://www.google.com/maps/search/?api=1&query=KUFOS+Panangad+Ernakulam',
    'Wednesday',
    '17:30',
    null,
    'core_team_campus',
    'Jersha',
    true
  ),
  (
    'STPAULS',
    'St. Paul''s College',
    'സെന്റ് പോൾസ് കോളേജ്',
    'St. Paul''s',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=St+Pauls+College+Kalamassery+Ernakulam',
    null,
    null,
    null,
    'core_team_campus',
    'Annlynn',
    true
  ),

  -- ===== JY PRESENCE (32) =====
  (
    'AISAT',
    'Albertian Institute of Science and Technology (AISAT)',
    'ആൽബർട്ടിയൻ ഇൻസ്റ്റിറ്റ്യൂട്ട് ഓഫ് സയൻസ് & ടെക്നോളജി (AISAT)',
    'AISAT',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=AISAT+Kalamassery+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Ribin',
    true
  ),
  (
    'NUALS',
    'National University of Advanced Legal Studies (NUALS)',
    'നാഷണൽ യൂണിവേഴ്സിറ്റി ഓഫ് അഡ്വാൻസ്ഡ് ലീഗൽ സ്റ്റഡീസ് (NUALS)',
    'NUALS',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=NUALS+Kalamassery+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Naveena',
    true
  ),
  (
    'GAC',
    'Government Ayurveda College',
    'ഗവ. ആയുർവേദ കോളേജ്',
    'Govt Ayurveda',
    'Tripunithura',
    'https://www.google.com/maps/search/?api=1&query=Government+Ayurveda+College+Tripunithura',
    null,
    null,
    null,
    'jy_presence',
    'Aleena',
    true
  ),
  (
    'GLCE',
    'Government Law College, Ernakulam',
    'ഗവ. ലോ കോളേജ്, എറണാകുളം',
    'Govt Law College',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Government+Law+College+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Amiliya',
    true
  ),
  (
    'SAMARITAN',
    'Samaritan College of Nursing',
    'സമരിറ്റൻ കോളേജ് ഓഫ് നഴ്സിംഗ്',
    'Samaritan Nursing',
    'Pazhanganad',
    'https://www.google.com/maps/search/?api=1&query=Samaritan+College+of+Nursing+Pazhanganad',
    null,
    null,
    null,
    'jy_presence',
    'Rosna',
    true
  ),
  (
    'UCC',
    'UC College (Union Christian College)',
    'യു.സി കോളേജ് (യൂണിയൻ ക്രിസ്ത്യൻ കോളേജ്)',
    'UC College',
    'Aluva',
    'https://www.google.com/maps/search/?api=1&query=Union+Christian+College+Aluva',
    null,
    null,
    null,
    'jy_presence',
    'Aleena',
    true
  ),
  (
    'RCBS',
    'Rajagiri Centre for Business Studies (RCBS)',
    'രാജഗിരി സെന്റർ ഫോർ ബിസിനസ് സ്റ്റഡീസ് (RCBS)',
    'RCBS',
    'Kakkanad',
    'https://www.google.com/maps/search/?api=1&query=Rajagiri+Centre+for+Business+Studies+Kakkanad',
    null,
    null,
    null,
    'jy_presence',
    'Rinitha',
    true
  ),
  (
    'RCMAS',
    'Rajagiri College of Management & Applied Sciences (RCMAS)',
    'രാജഗിരി കോളേജ് ഓഫ് മാനേജ്മെന്റ് & അപ്ലൈഡ് സയൻസസ് (RCMAS)',
    'RCMAS',
    'Kakkanad',
    'https://www.google.com/maps/search/?api=1&query=Rajagiri+College+of+Management+and+Applied+Sciences+Kakkanad',
    null,
    null,
    null,
    'jy_presence',
    'Amit',
    true
  ),
  (
    'JAIN',
    'Jain University Kochi',
    'ജെയ്ൻ യൂണിവേഴ്സിറ്റി കൊച്ചി',
    'Jain University',
    'Kakkanad',
    'https://www.google.com/maps/search/?api=1&query=Jain+University+Kochi+Kakkanad',
    null,
    null,
    null,
    'jy_presence',
    'Eldhose',
    true
  ),
  (
    'SCMS',
    'SCMS',
    'എസ്.സി.എം.എസ് (SCMS)',
    'SCMS',
    'Kalamassery',
    'https://www.google.com/maps/search/?api=1&query=SCMS+Kalamassery+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Sajay Jose',
    true
  ),
  (
    'MITS',
    'Muthoot Institute of Technology and Science',
    'മുത്തൂറ്റ് ഇൻസ്റ്റിറ്റ്യൂട്ട് ഓഫ് ടെക്നോളജി & സയൻസ്',
    'MITS',
    'Puthencruz',
    'https://www.google.com/maps/search/?api=1&query=Muthoot+Institute+of+Technology+and+Science+Puthencruz',
    null,
    null,
    null,
    'jy_presence',
    'Benno',
    true
  ),
  (
    'MAHARAJAS',
    'Maharaja''s College',
    'മഹാരാജാസ് കോളേജ്',
    'Maharaja''s',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Maharajas+College+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Ayona',
    true
  ),
  (
    'STCMALA',
    'St. Thomas College, Mala',
    'സെന്റ് തോമസ് കോളേജ്, മാള',
    'St. Thomas Mala',
    'Mala',
    'https://www.google.com/maps/search/?api=1&query=St+Thomas+College+Mala+Kerala',
    null,
    null,
    null,
    'jy_presence',
    'Anosh',
    true
  ),
  (
    'KMM',
    'KMM College, Thrikkakara',
    'കെ.എം.എം കോളേജ് തൃക്കാക്കര',
    'KMM College',
    'Thrikkakara',
    'https://www.google.com/maps/search/?api=1&query=KMM+College+Thrikkakara+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Austin',
    true
  ),
  (
    'IMK',
    'Institute of Management in Kerala (IMK)',
    'ഇൻസ്റ്റിറ്റ്യൂട്ട് ഓഫ് മാനേജ്മെന്റ് ഇൻ കേരള (IMK)',
    'IMK',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Institute+of+Management+in+Kerala+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Yesudas',
    true
  ),
  (
    'LAKSHYA',
    'Lakshya',
    'ലക്ഷ്യ',
    'Lakshya',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Indian+Institute+of+Commerce+Lakshya+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Jismin',
    true
  ),
  (
    'IGNOU',
    'IGNOU',
    'ഇഗ്നോ (IGNOU)',
    'IGNOU',
    'Kaloor, Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=IGNOU+Regional+Centre+Kaloor+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Arvind',
    true
  ),
  (
    'KAPPANS',
    'Kappans Institute',
    'കാപ്പൻസ് ഇൻസ്റ്റിറ്റ്യൂട്ട്',
    'Kappans',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Kappans+Institute+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Siya',
    true
  ),
  (
    'DONBOSCO',
    'Don Bosco College',
    'ഡോൺ ബോസ്കോ കോളേജ്',
    'Don Bosco',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Don+Bosco+College+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Anna',
    true
  ),
  (
    'JDINST',
    'JD Institute',
    'ജെ.ഡി ഇൻസ്റ്റിറ്റ്യൂട്ട്',
    'JD Institute',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=JD+Institute+of+Fashion+Technology+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Riya',
    true
  ),
  (
    'TDMC',
    'Government TD Medical College, Alappuzha',
    'ഗവ. ടി.ഡി മെഡിക്കൽ കോളേജ്, ആലപ്പുഴ',
    'TD Medical College',
    'Alappuzha',
    'https://www.google.com/maps/search/?api=1&query=Government+TD+Medical+College+Alappuzha',
    null,
    null,
    null,
    'jy_presence',
    'Lea',
    true
  ),
  (
    'CARMELPOLY',
    'Carmel Polytechnic',
    'കാർമ്മൽ പോളിടെക്നിക്',
    'Carmel Polytechnic',
    'Alappuzha',
    'https://www.google.com/maps/search/?api=1&query=Carmel+Polytechnic+College+Alappuzha',
    null,
    null,
    null,
    'jy_presence',
    'Anjana',
    true
  ),
  (
    'CETM',
    'CET College of Management',
    'സി.ഇ.ടി കോളേജ് ഓഫ് മാനേജ്മെന്റ്',
    'CET Management',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=CET+College+of+Management+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Rohan',
    true
  ),
  (
    'NCAS',
    'Nirmala College of Arts and Science',
    'നിർമ്മല കോളേജ് ഓഫ് ആർട്സ് & സയൻസ്',
    'Nirmala Arts',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=Nirmala+College+of+Arts+and+Science+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Catherine Balu',
    true
  ),
  (
    'MOSCN',
    'MOSC College of Nursing',
    'എം.ഒ.എസ്.സി കോളേജ് ഓഫ് നഴ്സിംഗ്',
    'MOSC Nursing',
    'Kolenchery',
    'https://www.google.com/maps/search/?api=1&query=MOSC+College+of+Nursing+Kolenchery',
    null,
    null,
    null,
    'jy_presence',
    'Amala Treesa',
    true
  ),
  (
    'STJOHNSN',
    'St. John''s College of Nursing',
    'സെന്റ് ജോൺസ് കോളേജ് ഓഫ് നഴ്സിംഗ്',
    'St. John''s Nursing',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=St+Johns+College+of+Nursing+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    'Aneesia James',
    true
  ),
  (
    'NIRMALA',
    'Nirmala College',
    'നിർമ്മല കോളേജ്',
    'Nirmala Muvattupuzha',
    'Muvattupuzha',
    'https://www.google.com/maps/search/?api=1&query=Nirmala+College+Muvattupuzha',
    null,
    null,
    null,
    'jy_presence',
    null,
    true
  ),
  (
    'STJOSEPHBED',
    'St. Joseph''s B.Ed College',
    'സെന്റ് ജോസഫ്സ് ബി.എഡ് കോളേജ്',
    'St. Joseph''s B.Ed',
    'Ernakulam',
    'https://www.google.com/maps/search/?api=1&query=St+Josephs+Training+College+Ernakulam',
    null,
    null,
    null,
    'jy_presence',
    null,
    true
  ),
  (
    'COCHINCOL',
    'Cochin College',
    'കൊച്ചിൻ കോളേജ്',
    'Cochin College',
    'Kochi',
    'https://www.google.com/maps/search/?api=1&query=Cochin+College+Kochi',
    null,
    null,
    null,
    'jy_presence',
    null,
    true
  ),
  (
    'AQUINAS',
    'Aquinas College',
    'അക്വിനാസ് കോളേജ്',
    'Aquinas',
    'Edakochi',
    'https://www.google.com/maps/search/?api=1&query=Aquinas+College+Edakochi+Kochi',
    null,
    null,
    null,
    'jy_presence',
    'Aswinrexon',
    true
  ),
  (
    'CAS',
    'Cochin Arts & Science College',
    'കൊച്ചിൻ ആർട്സ് & സയൻസ് കോളേജ്',
    'Cochin Arts',
    'Kakkanad',
    'https://www.google.com/maps/search/?api=1&query=Cochin+Arts+and+Science+College+Kakkanad',
    null,
    null,
    null,
    'jy_presence',
    null,
    true
  ),
  (
    'STXAVIERSVKM',
    'St. Xavier''s College, Vaikom',
    'സെന്റ് സേവ്യേഴ്സ് കോളേജ് വൈക്കം',
    'St. Xavier''s Vaikom',
    'Vaikom',
    'https://www.google.com/maps/search/?api=1&query=St+Xaviers+College+Vaikom+Kerala',
    null,
    null,
    null,
    'jy_presence',
    null,
    true
  )
on conflict (code) do update
set
  name_en = excluded.name_en,
  name_ml = excluded.name_ml,
  short_name = excluded.short_name,
  area = excluded.area,
  maps_url = excluded.maps_url,
  gathering_day = excluded.gathering_day,
  gathering_time = excluded.gathering_time,
  core_meeting_day = null,
  category = excluded.category,
  contact_person = excluded.contact_person,
  is_active = excluded.is_active;

-- -----------------------------------------------------------------------------
-- 2B. Private Team-Only Internal Details (public.campus_internal_details)
--     RLS-locked to active Ernakulam Campus Team members only!
--     Note: Student contact phone numbers are intentionally omitted from Git
--     for privacy. Manage private phone numbers in Admin -> Campuses.
-- -----------------------------------------------------------------------------

with internal_seed(code, core_meeting_day, core_meeting_time, contact_phone, cct_responsible) as (
  values
    -- Core Team Campuses (13)
    ('BMC',          'Tuesday',   null,    null, 'Adhish'),
    ('RSET',         'Monday',    null,    null, 'Theja'),
    ('RCSS',         'Monday',    '16:30', null, 'Anwin'),
    ('CUSAT',        'Tuesday',   null,    null, 'Jobin'),
    ('BSOLS',        'Friday',    null,    null, 'Amiliya'),
    ('MEC',          'Monday',    null,    null, 'Edwin'),
    ('STALBERTS',    'Tuesday',   '14:00', null, 'Astel'),
    ('BMCCA',        null,        null,    null, 'Adhish'),
    ('STXAVIERS',    'Wednesday', '12:30', null, 'Angela'),
    ('SH',           null,        null,    null, 'Theresa'),
    ('STTERESAS',    null,        null,    null, 'Amiliya'),
    ('KUFOS',        null,        null,    null, 'Fulton'),
    ('STPAULS',      null,        null,    null, 'Angela'),

    -- JY Presence (32)
    ('AISAT',        null,        null,    null, 'Adhish'),
    ('NUALS',        null,        null,    null, 'Amiliya'),
    ('GAC',          null,        null,    null, 'Fulton'),
    ('GLCE',         null,        null,    null, 'Anwin'),
    ('SAMARITAN',    null,        null,    null, 'Angela'),
    ('UCC',          null,        null,    null, 'Jobin'),
    ('RCBS',         null,        null,    null, 'Theja'),
    ('RCMAS',        null,        null,    null, 'Theja'),
    ('JAIN',         null,        null,    null, 'Angela'),
    ('SCMS',         null,        null,    null, 'Adhish'),
    ('MITS',         null,        null,    null, 'Edwin'),
    ('MAHARAJAS',    null,        null,    null, null),
    ('STCMALA',      null,        null,    null, null),
    ('KMM',          null,        null,    null, null),
    ('IMK',          null,        null,    null, null),
    ('LAKSHYA',      null,        null,    null, null),
    ('IGNOU',        null,        null,    null, null),
    ('KAPPANS',      null,        null,    null, null),
    ('DONBOSCO',     null,        null,    null, null),
    ('JDINST',       null,        null,    null, null),
    ('TDMC',         null,        null,    null, null),
    ('CARMELPOLY',   null,        null,    null, null),
    ('CETM',         null,        null,    null, null),
    ('NCAS',         null,        null,    null, null),
    ('MOSCN',        null,        null,    null, null),
    ('STJOHNSN',     null,        null,    null, null),
    ('NIRMALA',      null,        null,    null, null),
    ('STJOSEPHBED',  null,        null,    null, 'Theresa'),
    ('COCHINCOL',    null,        null,    null, 'Anwin'),
    ('AQUINAS',      null,        null,    null, 'Theresa'),
    ('CAS',          null,        null,    null, 'Angela'),
    ('STXAVIERSVKM', null,        null,    null, 'Amiliya')
)
insert into public.campus_internal_details (
  campus_id,
  core_meeting_day,
  core_meeting_time,
  contact_phone,
  cct_responsible
)
select
  c.id,
  s.core_meeting_day,
  s.core_meeting_time,
  s.contact_phone,
  s.cct_responsible
from internal_seed s
join public.campuses c on c.code = s.code
on conflict (campus_id) do update
set
  core_meeting_day = excluded.core_meeting_day,
  core_meeting_time = excluded.core_meeting_time,
  contact_phone = coalesce(public.campus_internal_details.contact_phone, excluded.contact_phone),
  cct_responsible = excluded.cct_responsible;

-- -----------------------------------------------------------------------------
-- 3. Ernakulam Campus Christmas Celebrations (4 Public Approved Events)
-- -----------------------------------------------------------------------------

insert into public.events (
  id,
  title_en,
  title_ml,
  description_en,
  description_ml,
  event_type,
  visibility,
  status,
  campus_id,
  event_date,
  start_time,
  end_time,
  venue,
  maps_url,
  contact_name,
  contact_phone,
  recurrence_group_id,
  recurrence_rule
)
values
  (
    '33333333-3333-4333-8333-333333333001',
    'BSOLS Christmas Celebration',
    'ബി.എസ്.ഒ.എൽ.എസ് ക്രിസ്മസ് ആഘോഷം',
    'BSOLS Jesus Youth Christmas Celebration at BSOLS Chapel.',
    'ബി.എസ്.ഒ.എൽ.എസ് ചാപ്പലിൽ വെച്ച് നടക്കുന്ന ജീസസ് യൂത്ത് ക്രിസ്മസ് ആഘോഷം.',
    'celebration',
    'public',
    'approved',
    (select id from public.campuses where code = 'BSOLS'),
    '2026-12-15',
    '12:45',
    '13:30',
    'BSOLS Chapel',
    'https://www.google.com/maps/search/?api=1&query=Bharata+Mata+School+of+Legal+Studies+Aluva',
    null,
    null,
    null,
    'none'
  ),
  (
    '33333333-3333-4333-8333-333333333002',
    'MEC Christmas Celebration',
    'എം.ഇ.സി ക്രിസ്മസ് ആഘോഷം',
    'MEC Jesus Youth Christmas Celebration.',
    'എം.ഇ.സി ജീസസ് യൂത്ത് ക്രിസ്മസ് ആഘോഷം.',
    'celebration',
    'public',
    'approved',
    (select id from public.campuses where code = 'MEC'),
    '2026-12-16',
    '16:45',
    null,
    'MEC Campus',
    'https://www.google.com/maps/search/?api=1&query=Model+Engineering+College+Thrikkakara+Ernakulam',
    'Jacob (MEC JY)',
    null,
    null,
    'none'
  ),
  (
    '33333333-3333-4333-8333-333333333003',
    'RCSS Christmas Celebration',
    'ആർ.സി.എസ്.എസ് ക്രിസ്മസ് ആഘോഷം',
    'RCSS Jesus Youth Christmas Celebration.',
    'ആർ.സി.എസ്.എസ് ജീസസ് യൂത്ത് ക്രിസ്മസ് ആഘോഷം.',
    'celebration',
    'public',
    'approved',
    (select id from public.campuses where code = 'RCSS'),
    '2026-12-17',
    '16:30',
    null,
    'RCSS Campus',
    'https://www.google.com/maps/search/?api=1&query=Rajagiri+College+of+Social+Sciences+Kalamassery',
    'Jisna (RCSS JY)',
    null,
    null,
    'none'
  ),
  (
    '33333333-3333-4333-8333-333333333004',
    'CUSAT Christmas Celebration',
    'കുസാറ്റ് ക്രിസ്മസ് ആഘോഷം',
    'CUSAT Jesus Youth Christmas Celebration at Fathima Matha Church, CUSAT.',
    'കുസാറ്റ് ഫാത്തിമ മാതാ പള്ളിയിൽ വെച്ച് നടക്കുന്ന ജീസസ് യൂത്ത് ക്രിസ്മസ് ആഘോഷം.',
    'celebration',
    'public',
    'approved',
    (select id from public.campuses where code = 'CUSAT'),
    '2026-12-17',
    '16:30',
    null,
    'Fathima Matha Church, CUSAT',
    'https://www.google.com/maps/search/?api=1&query=Fathima+Matha+Church+CUSAT+Kalamassery',
    'Sia (CUSAT JY)',
    null,
    null,
    'none'
  )
on conflict (id) do update
set
  title_en = excluded.title_en,
  title_ml = excluded.title_ml,
  description_en = excluded.description_en,
  description_ml = excluded.description_ml,
  event_type = excluded.event_type,
  visibility = excluded.visibility,
  status = excluded.status,
  campus_id = excluded.campus_id,
  event_date = excluded.event_date,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  venue = excluded.venue,
  maps_url = excluded.maps_url,
  contact_name = excluded.contact_name,
  contact_phone = excluded.contact_phone,
  recurrence_group_id = excluded.recurrence_group_id,
  recurrence_rule = excluded.recurrence_rule;
