-- FreshKart Philippine Demo Seed Data
-- Safe to run multiple times (uses ON CONFLICT / deterministic lookups)

do $$
declare
  v_buyer_id uuid;
  v_farmer_id uuid;
  v_rider_id uuid := '11111111-1111-4111-8111-111111111103';
  v_admin_id uuid := '11111111-1111-4111-8111-111111111104';
  v_farmer2_id uuid := '11111111-1111-4111-8111-111111111105';
  v_farmer3_id uuid := '11111111-1111-4111-8111-111111111106';

  v_hub_qc uuid := '22222222-2222-4222-8222-222222222201';
  v_hub_alabang uuid := '22222222-2222-4222-8222-222222222202';

  v_farm_benguet uuid := '33333333-3333-4333-8333-333333333301';
  v_farm_tagaytay uuid := '33333333-3333-4333-8333-333333333302';
  v_farm_cavite uuid := '33333333-3333-4333-8333-333333333303';

  v_order_delivered uuid := '44444444-4444-4444-8444-444444444401';
  v_order_batch1 uuid := '44444444-4444-4444-8444-444444444402';
  v_order_batch2 uuid := '44444444-4444-4444-8444-444444444403';
  v_order_sameday_ready uuid := '44444444-4444-4444-8444-444444444404';
  v_order_pending uuid := '44444444-4444-4444-8444-444444444405';

  v_item_pechay uuid := '55555555-5555-4555-8555-555555555501';
  v_item_kangkong uuid := '55555555-5555-4555-8555-555555555502';
  v_item_kamatis uuid := '55555555-5555-4555-8555-555555555503';
  v_item_kalabasa uuid := '55555555-5555-4555-8555-555555555504';
  v_item_sitaw uuid := '55555555-5555-4555-8555-555555555505';
  v_item_carrots uuid := '55555555-5555-4555-8555-555555555506';
  v_item_beans uuid := '55555555-5555-4555-8555-555555555507';
  v_item_lettuce uuid := '55555555-5555-4555-8555-555555555508';
  v_item_strawberries uuid := '55555555-5555-4555-8555-555555555509';
  v_item_talong uuid := '55555555-5555-4555-8555-555555555510';
  v_item_ampalaya uuid := '55555555-5555-4555-8555-555555555511';
  v_item_calamansi uuid := '55555555-5555-4555-8555-555555555512';
  v_item_saba uuid := '55555555-5555-4555-8555-555555555513';
  v_item_ginger uuid := '55555555-5555-4555-8555-555555555514';
  v_item_garlic uuid := '55555555-5555-4555-8555-555555555515';
  v_item_onion uuid := '55555555-5555-4555-8555-555555555516';
  v_item_okra uuid := '55555555-5555-4555-8555-555555555517';
  v_item_labanos uuid := '55555555-5555-4555-8555-555555555518';
  v_item_malunggay uuid := '55555555-5555-4555-8555-555555555519';
  v_item_sinigang uuid := '55555555-5555-4555-8555-555555555520';
  v_item_papaya uuid := '55555555-5555-4555-8555-555555555521';
  v_item_kamote uuid := '55555555-5555-4555-8555-555555555522';

  v_batch_window text;
begin
  -- 1. Confirm buyer & farmer created via Auth signup, or create if missing
  select id into v_buyer_id from auth.users where email = 'buyer@freshkart.ph';
  select id into v_farmer_id from auth.users where email = 'farmer@freshkart.ph';

  if v_buyer_id is null then
    v_buyer_id := '11111111-1111-4111-8111-111111111101';
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_buyer_id, 'authenticated', 'authenticated',
      'buyer@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"buyer","full_name":"Maria Santos","phone":"+63 917 555 0101"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_buyer_id, v_buyer_id::text,
      jsonb_build_object('sub', v_buyer_id::text, 'email', 'buyer@freshkart.ph'),
      'email', now(), now(), now()
    );
  end if;

  if v_farmer_id is null then
    v_farmer_id := '11111111-1111-4111-8111-111111111102';
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_farmer_id, 'authenticated', 'authenticated',
      'farmer@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"farmer","full_name":"Mang Kanor Dalaguete","phone":"+63 917 555 0202"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_farmer_id, v_farmer_id::text,
      jsonb_build_object('sub', v_farmer_id::text, 'email', 'farmer@freshkart.ph'),
      'email', now(), now(), now()
    );
  end if;

  -- Confirm existing auth users
  update auth.users
  set email_confirmed_at = coalesce(email_confirmed_at, now())
  where email in ('buyer@freshkart.ph', 'farmer@freshkart.ph');

  -- Create rider, admin, and secondary co-op farmers if missing
  if not exists (select 1 from auth.users where email = 'rider@freshkart.ph') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_rider_id, 'authenticated', 'authenticated',
      'rider@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"rider","full_name":"Carlo Reyes","phone":"+63 917 555 0303"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_rider_id, v_rider_id::text,
      jsonb_build_object('sub', v_rider_id::text, 'email', 'rider@freshkart.ph'),
      'email', now(), now(), now()
    );
  else
    select id into v_rider_id from auth.users where email = 'rider@freshkart.ph';
  end if;

  if not exists (select 1 from auth.users where email = 'admin@freshkart.ph') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_admin_id, 'authenticated', 'authenticated',
      'admin@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"buyer","full_name":"FreshKart Ops Admin","phone":"+63 917 555 0404"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_admin_id, v_admin_id::text,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@freshkart.ph'),
      'email', now(), now(), now()
    );
  else
    select id into v_admin_id from auth.users where email = 'admin@freshkart.ph';
  end if;

  if not exists (select 1 from auth.users where email = 'tagaytay@freshkart.ph') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_farmer2_id, 'authenticated', 'authenticated',
      'tagaytay@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"farmer","full_name":"Ate Lorna Busay Co-op","phone":"+63 917 555 0505"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_farmer2_id, v_farmer2_id::text,
      jsonb_build_object('sub', v_farmer2_id::text, 'email', 'tagaytay@freshkart.ph'),
      'email', now(), now(), now()
    );
  end if;

  if not exists (select 1 from auth.users where email = 'cavite@freshkart.ph') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous
    ) values (
      '00000000-0000-0000-0000-000000000000', v_farmer3_id, 'authenticated', 'authenticated',
      'cavite@freshkart.ph', extensions.crypt('FreshKart2026!', extensions.gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"farmer","full_name":"Kuya Jun Talisay Organic","phone":"+63 917 555 0606"}'::jsonb,
      now(), now(), false, false
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_farmer3_id, v_farmer3_id::text,
      jsonb_build_object('sub', v_farmer3_id::text, 'email', 'cavite@freshkart.ph'),
      'email', now(), now(), now()
    );
  end if;

  -- Ensure public.users profiles & roles are properly set
  update public.users
  set role = 'buyer',
      verified = true,
      address_pin = 'CIT-U Main Gate, N. Bacalso Ave, Cebu City',
      address_lat = 10.2945,
      address_lng = 123.8811
  where id = v_buyer_id;

  update public.users
  set role = 'farmer',
      verified = true
  where id in (v_farmer_id, v_farmer2_id, v_farmer3_id);

  update public.users
  set role = 'rider',
      verified = true,
      is_online = true,
      address_pin = 'CIT-U South Staging, N. Bacalso Ave, Cebu City',
      address_lat = 10.2952,
      address_lng = 123.8824
  where id = v_rider_id;

  update public.users
  set role = 'admin',
      verified = true
  where id = v_admin_id;

  -- 2. Collection Hubs (Cebu Only)
  insert into public.collection_hubs (id, name, address, lat, lng, active)
  values
    (v_hub_qc, 'Carbon Market Highland Drop Hub', 'MC Briones St, Carbon Public Market, Cebu City', 10.2926, 123.8981, true),
    (v_hub_alabang, 'Mandaue North Agri-Collection Hub', 'AC Cortes Ave, Centro, Mandaue City, Cebu', 10.3236, 123.9223, true)
  on conflict (id) do update set name = excluded.name, address = excluded.address;

  -- 3. Farms (Cebu Only)
  insert into public.farms (id, owner_id, farm_name, description, address, lat, lng, hub_id, batch_cutoff, is_open, rating_avg, rating_count)
  values
    (
      v_farm_benguet, v_farmer_id, 'Dalaguete Highland Greens',
      'Fresh morning-cut Mantalongon leafy greens, crisp carrots, and sweet highland strawberries consolidated via Carbon Market Hub.',
      'Mantalongon, Dalaguete, Cebu (Dispatched via Carbon Hub)', 10.2926, 123.8981, v_hub_qc, '16:00', true, 4.92, 48
    ),
    (
      v_farm_tagaytay, v_farmer2_id, 'Busay Fresh Harvest Co-op',
      'Cooperative of 14 Cebu mountain growers bringing daily squash, native tomatoes, eggplants, and sinigang bundles.',
      'Transcentral Highway, Busay, Cebu City (Dispatched via Mandaue Hub)', 10.3236, 123.9223, v_hub_alabang, '15:30', true, 4.85, 31
    ),
    (
      v_farm_cavite, v_farmer3_id, 'Talisay Sunrise Organic Farm',
      'Zero-pesticide Cebu lowland farm harvesting kangkong, sitaw, okra, calamansi, and saba bananas at dawn.',
      'Tabunok Farm Gate, Talisay City, Cebu', 10.2644, 123.8419, null, '17:00', true, 4.88, 22
    )
  on conflict (id) do update set farm_name = excluded.farm_name, is_open = true;

  -- 4. 21 Cebu Produce Items
  insert into public.produce_items (id, farm_id, name, category, unit_type, weight_kg, price, stock_qty, daily_cap_qty, is_sold_out, description)
  values
    (v_item_pechay, v_farm_benguet, 'Dalaguete Pechay', 'Leafy Greens', '500g', 0.500, 48.00, 45, 60, false, 'Crisp Mantalongon pechay harvested before sunrise.'),
    (v_item_carrots, v_farm_benguet, 'Mantalongon Carrots', 'Root Crops', '1 kg', 1.000, 95.00, 35, 50, false, 'Sweet crunchy Dalaguete carrots ideal for stews and stir-fry.'),
    (v_item_beans, v_farm_benguet, 'Cebu Highland Beans (Habichuelas)', 'Vegetables', '500g', 0.500, 72.00, 28, 40, false, 'Tender Busay snap beans trimmed and washed.'),
    (v_item_lettuce, v_farm_benguet, 'Romaine Lettuce', 'Leafy Greens', '250g', 0.250, 68.00, 25, 35, false, 'Hydro-cooled crisp romaine leaves ready for salads.'),
    (v_item_strawberries, v_farm_benguet, 'Dalaguete Strawberries', 'Fruits', '500g', 0.500, 240.00, 14, 20, false, 'Sweet red Cebu highland berries packed in cushioned punnets.'),
    (v_item_labanos, v_farm_benguet, 'White Radish (Labanos)', 'Root Crops', '500g', 0.500, 45.00, 30, 40, false, 'Essential crisp labanos for Sinigang.'),
    (v_item_onion, v_farm_benguet, 'Cebu Red Onion (Sibuyas Pula)', 'Spices & Aromatics', '500g', 0.500, 88.00, 40, 50, false, 'Aromatic Cebu market red onions.'),

    (v_item_kamatis, v_farm_tagaytay, 'Native Tomatoes (Kamatis)', 'Vegetables', '500g', 0.500, 54.00, 50, 70, false, 'Juicy vine-ripened native cooking tomatoes.'),
    (v_item_kalabasa, v_farm_tagaytay, 'Kalabasa Wedge (Squash)', 'Vegetables', '1 kg', 1.000, 58.00, 32, 40, false, 'Sweet golden squash sliced and seeded for pinakbet or ginataan.'),
    (v_item_talong, v_farm_tagaytay, 'Purple Eggplant (Talong)', 'Vegetables', '500g', 0.500, 52.00, 38, 50, false, 'Glossy long eggplants for tortang talong or kare-kare.'),
    (v_item_ampalaya, v_farm_tagaytay, 'Ampalaya (Bitter Gourd)', 'Vegetables', '500g', 0.500, 66.00, 26, 35, false, 'Fresh green ribbed ampalaya harvested same morning.'),
    (v_item_ginger, v_farm_tagaytay, 'Native Ginger (Luya)', 'Spices & Aromatics', '250g', 0.250, 46.00, 35, 40, false, 'Fragrant young ginger root for tinola and salabat.'),
    (v_item_garlic, v_farm_tagaytay, 'Native Cebu Garlic', 'Spices & Aromatics', '250g', 0.250, 75.00, 30, 40, false, 'Pungent native garlic bulbs.'),
    (v_item_sinigang, v_farm_tagaytay, 'Sinigang Veggie Pack', 'Value Bundles', 'bundle', 1.100, 125.00, 22, 30, false, 'Complete kangkong, sitaw, labanos, kamatis, okra, and siling haba pack.'),

    (v_item_kangkong, v_farm_cavite, 'Organic Kangkong', 'Leafy Greens', 'bundle', 0.350, 28.00, 60, 80, false, 'Fresh upland kangkong tied in generous kitchen bundles.'),
    (v_item_sitaw, v_farm_cavite, 'String Beans (Sitaw)', 'Vegetables', 'bundle', 0.400, 42.00, 40, 50, false, 'Crisp yardlong string beans for adobong sitaw or sinigang.'),
    (v_item_okra, v_farm_cavite, 'Tender Okra', 'Vegetables', '250g', 0.250, 34.00, 35, 45, false, 'Young, tender okra pods great for steaming or pinakbet.'),
    (v_item_calamansi, v_farm_cavite, 'Fresh Calamansi', 'Fruits', '500g', 0.500, 55.00, 45, 60, false, 'Juicy green calamansi for sawsawan and fresh juice.'),
    (v_item_saba, v_farm_cavite, 'Saging Saba', 'Fruits', '1 kg', 1.000, 65.00, 30, 40, false, 'Sweet cooking bananas for nilaga, turon, or banana cue.'),
    (v_item_malunggay, v_farm_cavite, 'Malunggay Leaves Bundle', 'Leafy Greens', 'bundle', 0.200, 25.00, 50, 60, false, 'Nutrient-dense fresh moringa branches picked at dawn.'),
    (v_item_papaya, v_farm_cavite, 'Green Tinola Papaya', 'Fruits', 'piece', 0.850, 52.00, 24, 30, false, 'Medium unripe papaya ready for chicken tinola.'),
    (v_item_kamote, v_farm_benguet, 'Sweet Potato (Kamote)', 'Root Crops', '1 kg', 1.000, 30.00, 40, 60, false, 'Sweet Cebu highland kamote harvested fresh, ₱30 per kilo.')
  on conflict (id) do update set price = excluded.price, stock_qty = excluded.stock_qty, is_sold_out = false;

  -- 5. Vouchers
  insert into public.vouchers (code, description, discount_type, discount_value, min_order_amt, active)
  values
    ('FRESH50', '₱50 off farm-fresh orders ₱250+', 'flat', 50.00, 250.00, true),
    ('BATCH20', '20% off your harvest basket ₱200+', 'percent', 20.00, 200.00, true),
    ('FIRST100', '₱100 welcome voucher for orders ₱400+', 'flat', 100.00, 400.00, true)
  on conflict (code) do update set active = true;

  -- 6. Sample Orders & Deliveries
  v_batch_window := to_char(timezone('Asia/Manila', now()), 'YYYY-MM-DD') || ' @ 04:00 PM';

  -- Order 1: Delivered order with photos, dual rating, and 1 open dispute
  insert into public.orders (
    id, order_number, buyer_id, farm_id, status, delivery_tier, batch_window,
    payment_method, payment_status, subtotal, distance_km, total_weight_kg,
    priority_surcharge, batch_discount, heavy_surcharge, voucher_code, voucher_discount,
    delivery_fee, service_fee, commission_amt, total,
    delivery_address, delivery_lat, delivery_lng, delivery_notes
  ) values (
    v_order_delivered, 'FK-882410', v_buyer_id, v_farm_tagaytay, 'DELIVERED', 'BY_BATCH', v_batch_window,
    'COD', 'PAID', 239.00, 1.87, 2.100,
    0, 25.00, 0, null, 0,
    62.00, 10.00, 23.90, 311.00,
    'CIT-U Main Gate, N. Bacalso Ave, Cebu City', 10.2945, 123.8811, 'Leave with guard at Gate 2 if away'
  ) on conflict (id) do nothing;

  insert into public.order_items (order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price, status)
  values
    (v_order_delivered, v_item_sinigang, 'Sinigang Veggie Pack', 'bundle', 1.100, 1, 125.00, 'CONFIRMED'),
    (v_order_delivered, v_item_kamatis, 'Native Tomatoes (Kamatis)', '500g', 0.500, 1, 54.00, 'CONFIRMED'),
    (v_order_delivered, v_item_kalabasa, 'Kalabasa Wedge (Squash)', '1 kg', 1.000, 1, 60.00, 'CONFIRMED')
  on conflict do nothing;

  insert into public.deliveries (
    order_id, batch_id, rider_id, status, pickup_photo, dropoff_photo,
    rider_lat, rider_lng, rider_payout, cod_amount, cod_collected, claimed_at, picked_up_at, delivered_at
  ) values (
    v_order_delivered, v_farm_tagaytay::text || ':' || v_batch_window, v_rider_id, 'DELIVERED',
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80',
    10.2945, 123.8811, 52.70, 311.00, true, now() - interval '4 hours', now() - interval '3 hours', now() - interval '2 hours'
  ) on conflict (order_id) do nothing;

  insert into public.reviews_vouchers (order_id, buyer_id, farm_id, rider_id, farm_rating, rider_rating, comment)
  values (
    v_order_delivered, v_buyer_id, v_farm_tagaytay, v_rider_id, 5, 5,
    'Super fresh sinigang pack and fast polite rider!'
  ) on conflict (order_id) do nothing;

  if not exists (select 1 from public.disputes where order_id = v_order_delivered) then
    insert into public.disputes (order_id, buyer_id, reason, description, status)
    values (
      v_order_delivered, v_buyer_id, 'Damaged Produce',
      'Two tomatoes at the bottom of the bag arrived bruised during transit. Requesting partial refund for the 500g tomato pack (₱54).',
      'OPEN'
    );
  end if;

  -- Orders 2 & 3: READY By-Batch orders grouped into 1 multi-drop route for Rider to claim
  insert into public.orders (
    id, order_number, buyer_id, farm_id, status, delivery_tier, batch_window,
    payment_method, payment_status, subtotal, distance_km, total_weight_kg,
    priority_surcharge, batch_discount, heavy_surcharge, voucher_code, voucher_discount,
    delivery_fee, service_fee, commission_amt, total,
    delivery_address, delivery_lat, delivery_lng, delivery_notes
  ) values
    (
      v_order_batch1, 'FK-904112', v_buyer_id, v_farm_benguet, 'READY', 'BY_BATCH', v_batch_window,
      'COD', 'PENDING', 215.00, 2.10, 1.500,
      0, 25.00, 0, null, 0,
      74.00, 10.00, 21.50, 299.00,
      'CIT-U Back Gate / Tres de Abril Vendors, Cebu City', 10.2962, 123.8793, 'Blue gate beside bakery; call on arrival'
    ),
    (
      v_order_batch2, 'FK-904118', v_buyer_id, v_farm_benguet, 'READY', 'BY_BATCH', v_batch_window,
      'COD', 'PENDING', 312.00, 1.92, 1.500,
      0, 25.00, 0, null, 0,
      66.00, 10.00, 31.20, 388.00,
      'Labangon Boarding Houses, Katipunan St, Cebu City', 10.2991, 123.8819, 'Fragile strawberries! Lobby concierge drop-off'
    )
  on conflict (id) do nothing;

  if not exists (select 1 from public.order_items where order_id = v_order_batch1) then
    insert into public.order_items (order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price)
    values
      (v_order_batch1, v_item_pechay, 'Dalaguete Pechay', '500g', 0.500, 1, 48.00),
      (v_order_batch1, v_item_carrots, 'Mantalongon Carrots', '1 kg', 1.000, 1, 95.00),
      (v_order_batch1, v_item_beans, 'Cebu Highland Beans (Habichuelas)', '500g', 0.500, 1, 72.00);
  end if;

  if not exists (select 1 from public.order_items where order_id = v_order_batch2) then
    insert into public.order_items (order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price)
    values
      (v_order_batch2, v_item_strawberries, 'Dalaguete Strawberries', '500g', 0.500, 1, 240.00),
      (v_order_batch2, v_item_beans, 'Cebu Highland Beans (Habichuelas)', '500g', 0.500, 1, 72.00);
  end if;

  insert into public.deliveries (order_id, batch_id, status, rider_payout, cod_amount)
  values
    (v_order_batch1, v_farm_benguet::text || ':' || v_batch_window, 'OPEN', 62.90, 299.00),
    (v_order_batch2, v_farm_benguet::text || ':' || v_batch_window, 'OPEN', 56.10, 388.00)
  on conflict (order_id) do nothing;

  -- Order 4: READY Solo Same-Day Priority order
  insert into public.orders (
    id, order_number, buyer_id, farm_id, status, delivery_tier, batch_window,
    payment_method, payment_status, subtotal, distance_km, total_weight_kg,
    priority_surcharge, batch_discount, heavy_surcharge, voucher_code, voucher_discount,
    delivery_fee, service_fee, commission_amt, total,
    delivery_address, delivery_lat, delivery_lng, delivery_notes
  ) values (
    v_order_sameday_ready, 'FK-905301', v_buyer_id, v_farm_cavite, 'READY', 'SAME_DAY', null,
    'COD', 'PENDING', 175.00, 4.62, 1.750,
    60.00, 0, 0, null, 0,
    187.00, 10.00, 17.50, 372.00,
    'Punta Princesa Carinderia & Market Area, Cebu City', 10.2912, 123.8742, 'Urgent lunch prep; call upon reaching driveway'
  ) on conflict (id) do nothing;

  if not exists (select 1 from public.order_items where order_id = v_order_sameday_ready) then
    insert into public.order_items (order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price)
    values
      (v_order_sameday_ready, v_item_kangkong, 'Organic Kangkong', 'bundle', 0.350, 2, 28.00),
      (v_order_sameday_ready, v_item_calamansi, 'Fresh Calamansi', '500g', 0.500, 1, 55.00),
      (v_order_sameday_ready, v_item_saba, 'Saging Saba', '1 kg', 1.000, 1, 64.00);
  end if;

  insert into public.deliveries (order_id, batch_id, status, rider_payout, cod_amount)
  values (v_order_sameday_ready, null, 'OPEN', 158.95, 372.00)
  on conflict (order_id) do nothing;

  -- Order 5: PENDING Same-Day Priority order waiting in Farmer Queue
  insert into public.orders (
    id, order_number, buyer_id, farm_id, status, delivery_tier, batch_window,
    payment_method, payment_status, subtotal, distance_km, total_weight_kg,
    priority_surcharge, batch_discount, heavy_surcharge, voucher_code, voucher_discount,
    delivery_fee, service_fee, commission_amt, total,
    delivery_address, delivery_lat, delivery_lng, delivery_notes
  ) values (
    v_order_pending, 'FK-906004', v_buyer_id, v_farm_benguet, 'PENDING', 'SAME_DAY', null,
    'COD', 'PENDING', 231.00, 1.32, 1.750,
    60.00, 0, 0, null, 0,
    170.00, 10.00, 23.10, 411.00,
    'Sambag 2 / Urgello Student Area, Cebu City', 10.3016, 123.8902, 'Tower B lobby drop-off'
  ) on conflict (id) do nothing;

  if not exists (select 1 from public.order_items where order_id = v_order_pending) then
    insert into public.order_items (order_id, item_id, item_name, unit_type, weight_kg, qty, unit_price)
    values
      (v_order_pending, v_item_pechay, 'Dalaguete Pechay', '500g', 0.500, 2, 48.00),
      (v_order_pending, v_item_lettuce, 'Romaine Lettuce', '250g', 0.250, 1, 68.00),
      (v_order_pending, v_item_onion, 'Cebu Red Onion (Sibuyas Pula)', '500g', 0.500, 1, 67.00);
  end if;

  insert into public.deliveries (order_id, batch_id, status, rider_payout, cod_amount)
  values (v_order_pending, null, 'OPEN', 144.50, 411.00)
  on conflict (order_id) do nothing;
end $$;
