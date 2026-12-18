/**
 * Pasupati Panchanga — World City Catalog (~135 offline global & Nepali diaspora hubs),
 * Open-Meteo Geocoding Search, Lightweight 30-min Cached Open-Meteo Weather,
 * and LocalStorage User Preferences Store.
 */
(function (root) {
  'use strict';

  const Astro = (typeof module !== 'undefined' && module.exports)
    ? require('./astronomy.js')
    : root.PasupatiAstro;

  function makeCity(id, englishName, nepaliName, regionLabel, latitude, longitude, timeZoneId, isDefault) {
    return {
      id,
      englishName,
      nepaliName,
      regionLabel,
      latitude,
      longitude,
      timeZoneId,
      isDefault: Boolean(isDefault)
    };
  }

  function formatCoordinates(city) {
    const latDir = city.latitude >= 0 ? 'N' : 'S';
    const lonDir = city.longitude >= 0 ? 'E' : 'W';
    return `${Math.abs(city.latitude).toFixed(2)}°${latDir}, ${Math.abs(city.longitude).toFixed(2)}°${lonDir}`;
  }

  const MAX_CUSTOM_FAVORITES = 5;

  const KATHMANDU = makeCity('ktm', 'Kathmandu', 'काठमाडौँ', 'Nepal · UTC+5:45', 27.7172, 85.3240, 'Asia/Kathmandu', true);
  const HONOLULU = makeCity('hnl', 'Honolulu', 'होनोलुलु', 'Hawaii · UTC−10', 21.3069, -157.8583, 'Pacific/Honolulu', true);
  const MELBOURNE = makeCity('mel', 'Melbourne', 'मेलबर्न', 'Australia · AEST/AEDT', -37.8136, 144.9631, 'Australia/Melbourne', true);
  const DEFAULT_FAVORITES = [KATHMANDU, HONOLULU, MELBOURNE];

  function customFromCoordinates(name, latitude, longitude, timeZoneId, regionLabel) {
    const safeLat = Math.max(-90, Math.min(90, latitude));
    const safeLon = Math.max(-180, Math.min(180, longitude));
    const latDir = safeLat >= 0 ? 'N' : 'S';
    const lonDir = safeLon >= 0 ? 'E' : 'W';
    const cleanName = (name || '').trim() ||
      `${Math.abs(safeLat).toFixed(2)}°${latDir}, ${Math.abs(safeLon).toFixed(2)}°${lonDir}`;
    const latInt = Math.round(safeLat * 10000);
    const lonInt = Math.round(safeLon * 10000);
    const tzPart = timeZoneId.replace(/\//g, '_').replace(/\+/g, 'p').replace(/-/g, 'm');
    const id = `coord_${latInt}_${lonInt}_${tzPart}`;
    const tail = timeZoneId.includes('/') ? timeZoneId.split('/').pop().replace(/_/g, ' ') : timeZoneId;
    const label = regionLabel || `${tail} · ${formatUtcOffsetLabel(timeZoneId)}`;
    return makeCity(id, cleanName, cleanName, label, safeLat, safeLon, timeZoneId, false);
  }

  const c = (id, en, ne, region, lat, lon, tz) => makeCity(id, en, ne, region, lat, lon, tz, false);

  const ALL_CITIES = [
    ...DEFAULT_FAVORITES,
    // Nepal
    c('pokhara', 'Pokhara', 'पोखरा', 'Nepal · UTC+5:45', 28.2096, 83.9856, 'Asia/Kathmandu'),
    c('lalitpur', 'Lalitpur (Patan)', 'ललितपुर', 'Nepal · UTC+5:45', 27.6644, 85.3188, 'Asia/Kathmandu'),
    c('bhaktapur', 'Bhaktapur', 'भक्तपुर', 'Nepal · UTC+5:45', 27.6710, 85.4298, 'Asia/Kathmandu'),
    c('biratnagar', 'Biratnagar', 'विराटनगर', 'Nepal · UTC+5:45', 26.4525, 87.2718, 'Asia/Kathmandu'),
    c('birgunj', 'Birgunj', 'वीरगञ्ज', 'Nepal · UTC+5:45', 27.0104, 84.8770, 'Asia/Kathmandu'),
    c('bharatpur', 'Bharatpur', 'भरतपुर', 'Nepal · UTC+5:45', 27.6833, 84.4333, 'Asia/Kathmandu'),
    c('dharan', 'Dharan', 'धरान', 'Nepal · UTC+5:45', 26.8125, 87.2833, 'Asia/Kathmandu'),
    c('janakpur', 'Janakpur', 'जनकपुर', 'Nepal · UTC+5:45', 26.7271, 85.9407, 'Asia/Kathmandu'),
    c('butwal', 'Butwal', 'बुटवल', 'Nepal · UTC+5:45', 27.7006, 83.4484, 'Asia/Kathmandu'),
    c('lumbini', 'Lumbini', 'लुम्बिनी', 'Nepal · UTC+5:45', 27.4698, 83.2757, 'Asia/Kathmandu'),
    c('hetauda', 'Hetauda', 'हेटौँडा', 'Nepal · UTC+5:45', 27.4287, 85.0322, 'Asia/Kathmandu'),
    c('nepalgunj', 'Nepalgunj', 'नेपालगञ्ज', 'Nepal · UTC+5:45', 28.0500, 81.6167, 'Asia/Kathmandu'),
    c('dhangadhi', 'Dhangadhi', 'धनगढी', 'Nepal · UTC+5:45', 28.6833, 80.6000, 'Asia/Kathmandu'),
    c('itahari', 'Itahari', 'इटहरी', 'Nepal · UTC+5:45', 26.6636, 87.2747, 'Asia/Kathmandu'),
    c('namche', 'Namche Bazaar', 'नाम्चे बजार', 'Nepal · UTC+5:45', 27.8069, 86.7140, 'Asia/Kathmandu'),
    c('jomsom', 'Jomsom (Muktinath)', 'जोमसोम', 'Nepal · UTC+5:45', 28.7805, 83.7235, 'Asia/Kathmandu'),
    c('ilam', 'Ilam', 'इलाम', 'Nepal · UTC+5:45', 26.9094, 87.9282, 'Asia/Kathmandu'),

    // South Asia
    c('delhi', 'New Delhi', 'नयाँ दिल्ली', 'India · UTC+5:30', 28.6139, 77.2090, 'Asia/Kolkata'),
    c('mumbai', 'Mumbai', 'मुम्बई', 'India · UTC+5:30', 19.0760, 72.8777, 'Asia/Kolkata'),
    c('bengaluru', 'Bengaluru', 'बेंगलुरु', 'India · UTC+5:30', 12.9716, 77.5946, 'Asia/Kolkata'),
    c('kolkata', 'Kolkata', 'कोलकाता', 'India · UTC+5:30', 22.5726, 88.3639, 'Asia/Kolkata'),
    c('chennai', 'Chennai', 'चेन्नई', 'India · UTC+5:30', 13.0827, 80.2707, 'Asia/Kolkata'),
    c('hyderabad', 'Hyderabad', 'हैदराबाद', 'India · UTC+5:30', 17.3850, 78.4867, 'Asia/Kolkata'),
    c('varanasi', 'Varanasi', 'वाराणसी', 'India · UTC+5:30', 25.3176, 82.9739, 'Asia/Kolkata'),
    c('darjeeling', 'Darjeeling', 'दार्जिलिङ', 'India · UTC+5:30', 27.0410, 88.2663, 'Asia/Kolkata'),
    c('gangtok', 'Gangtok', 'गान्तोक', 'India · UTC+5:30', 27.3314, 88.6138, 'Asia/Kolkata'),
    c('pune', 'Pune', 'पुणे', 'India · UTC+5:30', 18.5204, 73.8567, 'Asia/Kolkata'),
    c('ahmedabad', 'Ahmedabad', 'अहमदाबाद', 'India · UTC+5:30', 23.0225, 72.5714, 'Asia/Kolkata'),
    c('jaipur', 'Jaipur', 'जयपुर', 'India · UTC+5:30', 26.9124, 75.7873, 'Asia/Kolkata'),
    c('dhaka', 'Dhaka', 'ढाका', 'Bangladesh · UTC+6', 23.8103, 90.4125, 'Asia/Dhaka'),
    c('thimphu', 'Thimphu', 'थिम्पु', 'Bhutan · UTC+6', 27.4728, 89.6390, 'Asia/Thimphu'),
    c('colombo', 'Colombo', 'कोलम्बो', 'Sri Lanka · UTC+5:30', 6.9271, 79.8612, 'Asia/Colombo'),
    c('islamabad', 'Islamabad', 'इस्लामाबाद', 'Pakistan · UTC+5', 33.6844, 73.0479, 'Asia/Karachi'),
    c('karachi', 'Karachi', 'कराँची', 'Pakistan · UTC+5', 24.8607, 67.0011, 'Asia/Karachi'),
    c('male', 'Malé', 'माले', 'Maldives · UTC+5', 4.1755, 73.5093, 'Indian/Maldives'),

    // USA
    c('nyc', 'New York', 'न्युयोर्क', 'USA · EST/EDT', 40.7128, -74.0060, 'America/New_York'),
    c('la', 'Los Angeles', 'लस एन्जलस', 'USA · PST/PDT', 34.0522, -118.2437, 'America/Los_Angeles'),
    c('sf', 'San Francisco', 'सान फ्रान्सिस्को', 'USA · PST/PDT', 37.7749, -122.4194, 'America/Los_Angeles'),
    c('chicago', 'Chicago', 'सिकागो', 'USA · CST/CDT', 41.8781, -87.6298, 'America/Chicago'),
    c('dallas', 'Dallas', 'डलास', 'USA · CST/CDT', 32.7767, -96.7970, 'America/Chicago'),
    c('houston', 'Houston', 'ह्युस्टन', 'USA · CST/CDT', 29.7604, -95.3698, 'America/Chicago'),
    c('austin', 'Austin', 'अस्टिन', 'USA · CST/CDT', 30.2672, -97.7431, 'America/Chicago'),
    c('dc', 'Washington, D.C.', 'वाशिङ्टन डी.सी.', 'USA · EST/EDT', 38.9072, -77.0369, 'America/New_York'),
    c('boston', 'Boston', 'बोस्टन', 'USA · EST/EDT', 42.3601, -71.0589, 'America/New_York'),
    c('seattle', 'Seattle', 'सियाटल', 'USA · PST/PDT', 47.6062, -122.3321, 'America/Los_Angeles'),
    c('denver', 'Denver', 'डेनभर', 'USA · MST/MDT', 39.7392, -104.9903, 'America/Denver'),
    c('atlanta', 'Atlanta', 'एटलान्टा', 'USA · EST/EDT', 33.7490, -84.3880, 'America/New_York'),
    c('miami', 'Miami', 'मियामी', 'USA · EST/EDT', 25.7617, -80.1918, 'America/New_York'),
    c('phoenix', 'Phoenix', 'फिनिक्स', 'USA · MST', 33.4484, -112.0740, 'America/Phoenix'),
    c('baltimore', 'Baltimore', 'बाल्टिमोर', 'USA · EST/EDT', 39.2904, -76.6122, 'America/New_York'),
    c('columbus', 'Columbus', 'कोलम्बस', 'USA · EST/EDT', 39.9612, -82.9988, 'America/New_York'),
    c('pittsburgh', 'Pittsburgh', 'पिट्सबर्ग', 'USA · EST/EDT', 40.4406, -79.9959, 'America/New_York'),
    c('minneapolis', 'Minneapolis', 'मिनियापोलिस', 'USA · CST/CDT', 44.9778, -93.2650, 'America/Chicago'),
    c('anchorage', 'Anchorage', 'एङ्कोरेज', 'USA · AKST/AKDT', 61.2181, -149.9003, 'America/Anchorage'),

    // Canada & Mexico
    c('toronto', 'Toronto', 'टोरन्टो', 'Canada · EST/EDT', 43.6532, -79.3832, 'America/Toronto'),
    c('vancouver', 'Vancouver', 'भ्यान्कुभर', 'Canada · PST/PDT', 49.2827, -123.1207, 'America/Vancouver'),
    c('calgary', 'Calgary', 'क्यालगरी', 'Canada · MST/MDT', 51.0447, -114.0719, 'America/Edmonton'),
    c('montreal', 'Montreal', 'मोन्ट्रियल', 'Canada · EST/EDT', 45.5017, -73.5673, 'America/Toronto'),
    c('ottawa', 'Ottawa', 'ओटावा', 'Canada · EST/EDT', 45.4215, -75.6972, 'America/Toronto'),
    c('edmonton', 'Edmonton', 'एडमन्टन', 'Canada · MST/MDT', 53.5461, -113.4938, 'America/Edmonton'),
    c('winnipeg', 'Winnipeg', 'विनिपेग', 'Canada · CST/CDT', 49.8951, -97.1384, 'America/Winnipeg'),
    c('mexico_city', 'Mexico City', 'मेक्सिको सिटी', 'Mexico · CST', 19.4326, -99.1332, 'America/Mexico_City'),

    // Australia & Oceania
    c('sydney', 'Sydney', 'सिड्नी', 'Australia · AEST/AEDT', -33.8688, 151.2093, 'Australia/Sydney'),
    c('brisbane', 'Brisbane', 'ब्रिस्बेन', 'Australia · AEST', -27.4698, 153.0251, 'Australia/Brisbane'),
    c('perth', 'Perth', 'पर्थ', 'Australia · AWST', -31.9505, 115.8605, 'Australia/Perth'),
    c('adelaide', 'Adelaide', 'एडिलेड', 'Australia · ACST/ACDT', -34.9285, 138.6007, 'Australia/Adelaide'),
    c('canberra', 'Canberra', 'क्यानबेरा', 'Australia · AEST/AEDT', -35.2809, 149.1300, 'Australia/Sydney'),
    c('darwin', 'Darwin', 'डार्विन', 'Australia · ACST', -12.4634, 130.8456, 'Australia/Darwin'),
    c('hobart', 'Hobart', 'होबार्ट', 'Australia · AEST/AEDT', -42.8821, 147.3272, 'Australia/Hobart'),
    c('auckland', 'Auckland', 'अकल्याण्ड', 'New Zealand · NZST/NZDT', -36.8485, 174.7633, 'Pacific/Auckland'),
    c('wellington', 'Wellington', 'वेलिङ्टन', 'New Zealand · NZST/NZDT', -41.2865, 174.7762, 'Pacific/Auckland'),
    c('christchurch', 'Christchurch', 'क्राइस्टचर्च', 'New Zealand · NZST/NZDT', -43.5321, 172.6362, 'Pacific/Auckland'),
    c('suva', 'Suva', 'सुभा', 'Fiji · UTC+12', -18.1416, 178.4419, 'Pacific/Fiji'),

    // UK & Europe
    c('london', 'London', 'लन्डन', 'UK · GMT/BST', 51.5074, -0.1278, 'Europe/London'),
    c('manchester', 'Manchester', 'म्यानचेस्टर', 'UK · GMT/BST', 53.4808, -2.2426, 'Europe/London'),
    c('birmingham', 'Birmingham', 'बर्मिङ्घम', 'UK · GMT/BST', 52.4862, -1.8904, 'Europe/London'),
    c('edinburgh', 'Edinburgh', 'एडिनबरा', 'UK · GMT/BST', 55.9533, -3.1883, 'Europe/London'),
    c('dublin', 'Dublin', 'डब्लिन', 'Ireland · GMT/IST', 53.3498, -6.2603, 'Europe/Dublin'),
    c('paris', 'Paris', 'पेरिस', 'France · CET/CEST', 48.8566, 2.3522, 'Europe/Paris'),
    c('berlin', 'Berlin', 'बर्लिन', 'Germany · CET/CEST', 52.5200, 13.4050, 'Europe/Berlin'),
    c('frankfurt', 'Frankfurt', 'फ्र्याङ्कफर्ट', 'Germany · CET/CEST', 50.1109, 8.6821, 'Europe/Berlin'),
    c('munich', 'Munich', 'म्युनिख', 'Germany · CET/CEST', 48.1351, 11.5820, 'Europe/Berlin'),
    c('amsterdam', 'Amsterdam', 'एम्सटरडम', 'Netherlands · CET/CEST', 52.3676, 4.9041, 'Europe/Amsterdam'),
    c('brussels', 'Brussels', 'ब्रसेल्स', 'Belgium · CET/CEST', 50.8503, 4.3517, 'Europe/Brussels'),
    c('zurich', 'Zurich', 'ज्युरिख', 'Switzerland · CET/CEST', 47.3769, 8.5417, 'Europe/Zurich'),
    c('geneva', 'Geneva', 'जेनेभा', 'Switzerland · CET/CEST', 46.2044, 6.1432, 'Europe/Zurich'),
    c('madrid', 'Madrid', 'म्याड्रिड', 'Spain · CET/CEST', 40.4168, -3.7038, 'Europe/Madrid'),
    c('barcelona', 'Barcelona', 'बार्सिलोना', 'Spain · CET/CEST', 41.3851, 2.1734, 'Europe/Madrid'),
    c('lisbon', 'Lisbon', 'लिस्बन', 'Portugal · WET/WEST', 38.7223, -9.1393, 'Europe/Lisbon'),
    c('rome', 'Rome', 'रोम', 'Italy · CET/CEST', 41.9028, 12.4964, 'Europe/Rome'),
    c('milan', 'Milan', 'मिलान', 'Italy · CET/CEST', 45.4642, 9.1900, 'Europe/Rome'),
    c('vienna', 'Vienna', 'भियना', 'Austria · CET/CEST', 48.2082, 16.3738, 'Europe/Vienna'),
    c('copenhagen', 'Copenhagen', 'कोपेनहेगन', 'Denmark · CET/CEST', 55.6761, 12.5683, 'Europe/Copenhagen'),
    c('stockholm', 'Stockholm', 'स्टकहोम', 'Sweden · CET/CEST', 59.3293, 18.0686, 'Europe/Stockholm'),
    c('oslo', 'Oslo', 'ओस्लो', 'Norway · CET/CEST', 59.9139, 10.7522, 'Europe/Oslo'),
    c('helsinki', 'Helsinki', 'हेल्सिन्की', 'Finland · EET/EEST', 60.1699, 24.9384, 'Europe/Helsinki'),
    c('warsaw', 'Warsaw', 'वारसा', 'Poland · CET/CEST', 52.2297, 21.0122, 'Europe/Warsaw'),
    c('prague', 'Prague', 'प्राग', 'Czechia · CET/CEST', 50.0755, 14.4378, 'Europe/Prague'),
    c('athens', 'Athens', 'एथेन्स', 'Greece · EET/EEST', 37.9838, 23.7275, 'Europe/Athens'),
    c('istanbul', 'Istanbul', 'इस्तानबुल', 'Turkey · UTC+3', 41.0082, 28.9784, 'Europe/Istanbul'),
    c('moscow', 'Moscow', 'मस्को', 'Russia · UTC+3', 55.7558, 37.6173, 'Europe/Moscow'),
    c('reykjavik', 'Reykjavik', 'रेक्याभिक', 'Iceland · UTC', 64.1466, -21.9426, 'Atlantic/Reykjavik'),

    // East & Southeast Asia
    c('tokyo', 'Tokyo', 'टोकियो', 'Japan · UTC+9', 35.6762, 139.6503, 'Asia/Tokyo'),
    c('osaka', 'Osaka', 'ओसाका', 'Japan · UTC+9', 34.6937, 135.5023, 'Asia/Tokyo'),
    c('fukuoka', 'Fukuoka', 'फुकुओका', 'Japan · UTC+9', 33.5902, 130.4017, 'Asia/Tokyo'),
    c('seoul', 'Seoul', 'सियोल', 'South Korea · UTC+9', 37.5665, 126.9780, 'Asia/Seoul'),
    c('busan', 'Busan', 'बुसान', 'South Korea · UTC+9', 35.1796, 129.0756, 'Asia/Seoul'),
    c('beijing', 'Beijing', 'बेइजिङ', 'China · UTC+8', 39.9042, 116.4074, 'Asia/Shanghai'),
    c('shanghai', 'Shanghai', 'साङ्घाई', 'China · UTC+8', 31.2304, 121.4737, 'Asia/Shanghai'),
    c('hongkong', 'Hong Kong', 'हङकङ', 'China · UTC+8', 22.3193, 114.1694, 'Asia/Hong_Kong'),
    c('taipei', 'Taipei', 'ताइपेई', 'Taiwan · UTC+8', 25.0330, 121.5654, 'Asia/Taipei'),
    c('singapore', 'Singapore', 'सिङ्गापुर', 'Singapore · UTC+8', 1.3521, 103.8198, 'Asia/Singapore'),
    c('kuala_lumpur', 'Kuala Lumpur', 'क्वालालम्पुर', 'Malaysia · UTC+8', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'),
    c('bangkok', 'Bangkok', 'बैंकक', 'Thailand · UTC+7', 13.7563, 100.5018, 'Asia/Bangkok'),
    c('jakarta', 'Jakarta', 'जकार्ता', 'Indonesia · UTC+7', -6.2088, 106.8456, 'Asia/Jakarta'),
    c('bali', 'Denpasar (Bali)', 'बाली', 'Indonesia · UTC+8', -8.6705, 115.2126, 'Asia/Makassar'),
    c('manila', 'Manila', 'मनिला', 'Philippines · UTC+8', 14.5995, 120.9842, 'Asia/Manila'),
    c('hanoi', 'Hanoi', 'हनोई', 'Vietnam · UTC+7', 21.0278, 105.8342, 'Asia/Ho_Chi_Minh'),
    c('hochiminh', 'Ho Chi Minh City', 'हो चि मिन्ह', 'Vietnam · UTC+7', 10.8231, 106.6297, 'Asia/Ho_Chi_Minh'),
    c('yangon', 'Yangon', 'याङ्गोन', 'Myanmar · UTC+6:30', 16.8409, 96.1735, 'Asia/Yangon'),

    // Middle East
    c('dubai', 'Dubai', 'दुबई', 'UAE · UTC+4', 25.2048, 55.2708, 'Asia/Dubai'),
    c('abudhabi', 'Abu Dhabi', 'अबुधाबी', 'UAE · UTC+4', 24.4539, 54.3773, 'Asia/Dubai'),
    c('doha', 'Doha', 'दोहा', 'Qatar · UTC+3', 25.2854, 51.5310, 'Asia/Qatar'),
    c('riyadh', 'Riyadh', 'रियाद', 'Saudi Arabia · UTC+3', 24.7136, 46.6753, 'Asia/Riyadh'),
    c('jeddah', 'Jeddah', 'जेद्दा', 'Saudi Arabia · UTC+3', 21.4858, 39.1925, 'Asia/Riyadh'),
    c('muscat', 'Muscat', 'मस्कट', 'Oman · UTC+4', 23.5880, 58.3829, 'Asia/Muscat'),
    c('manama', 'Manama', 'मनामा', 'Bahrain · UTC+3', 26.2285, 50.5860, 'Asia/Bahrain'),
    c('kuwait', 'Kuwait City', 'कुवेत सिटी', 'Kuwait · UTC+3', 29.3759, 47.9774, 'Asia/Kuwait'),
    c('telaviv', 'Tel Aviv', 'तेल अभिभ', 'Israel · IST/IDT', 32.0853, 34.7818, 'Asia/Jerusalem'),
    c('tehran', 'Tehran', 'तेहरान', 'Iran · UTC+3:30', 35.6892, 51.3890, 'Asia/Tehran'),

    // Africa
    c('cairo', 'Cairo', 'कायरो', 'Egypt · EET', 30.0444, 31.2357, 'Africa/Cairo'),
    c('nairobi', 'Nairobi', 'नैरोबी', 'Kenya · UTC+3', -1.2921, 36.8219, 'Africa/Nairobi'),
    c('johannesburg', 'Johannesburg', 'जोहानेसबर्ग', 'South Africa · UTC+2', -26.2041, 28.0473, 'Africa/Johannesburg'),
    c('capetown', 'Cape Town', 'केप टाउन', 'South Africa · UTC+2', -33.9249, 18.4241, 'Africa/Johannesburg'),
    c('lagos', 'Lagos', 'लागोस', 'Nigeria · UTC+1', 6.5244, 3.3792, 'Africa/Lagos'),
    c('addis', 'Addis Ababa', 'अदिस अबाबा', 'Ethiopia · UTC+3', 9.0320, 38.7469, 'Africa/Addis_Ababa'),
    c('casablanca', 'Casablanca', 'कासाब्लान्का', 'Morocco · UTC+1', 33.5731, -7.5898, 'Africa/Casablanca'),
    c('accra', 'Accra', 'अक्रा', 'Ghana · UTC+0', 5.6037, -0.1870, 'Africa/Accra'),

    // South & Central America
    c('saopaulo', 'São Paulo', 'साओ पाउलो', 'Brazil · UTC-3', -23.5505, -46.6333, 'America/Sao_Paulo'),
    c('rio', 'Rio de Janeiro', 'रियो दि जेनेरियो', 'Brazil · UTC-3', -22.9068, -43.1729, 'America/Sao_Paulo'),
    c('buenosaires', 'Buenos Aires', 'ब्युनस आयर्स', 'Argentina · UTC-3', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'),
    c('santiago', 'Santiago', 'स्यान्टियागो', 'Chile · CLT/CLST', -33.4489, -70.6693, 'America/Santiago'),
    c('lima', 'Lima', 'लिमा', 'Peru · UTC-5', -12.0464, -77.0428, 'America/Lima'),
    c('bogota', 'Bogotá', 'बोगोटा', 'Colombia · UTC-5', 4.7110, -74.0721, 'America/Bogota'),
    c('sanjose', 'San José', 'सान होसे', 'Costa Rica · UTC-6', 9.9281, -84.0907, 'America/Costa_Rica')
  ];

  function haversineKm(lat1, lon1, lat2, lon2) {
    const r = 6371.0;
    const toRad = Math.PI / 180.0;
    const dLat = (lat2 - lat1) * toRad;
    const dLon = (lon2 - lon1) * toRad;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatUtcOffsetLabel(timeZoneId, atMillis) {
    const ms = atMillis != null ? atMillis : Date.now();
    const offsetMin = Math.round(Astro.DrikGanitaEngine.getTimeZoneOffsetMs(ms, timeZoneId) / 60000);
    const sign = offsetMin >= 0 ? '+' : '−';
    const absMin = Math.abs(offsetMin);
    const h = Math.floor(absMin / 60);
    const m = absMin % 60;
    return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
  }

  let _cachedTimeZones = null;
  function getStandardTimeZoneIds() {
    if (_cachedTimeZones) return _cachedTimeZones;
    const common = [
      'Asia/Kathmandu', 'Asia/Kolkata', 'Pacific/Honolulu', 'Australia/Melbourne',
      'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Denver',
      'America/Los_Angeles', 'America/Toronto', 'America/Vancouver', 'Europe/London',
      'Europe/Paris', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Tokyo', 'Asia/Seoul',
      'Asia/Singapore', 'Pacific/Auckland', 'UTC'
    ];
    let others = [];
    if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
      try {
        others = Intl.supportedValuesOf('timeZone').filter(
          id => id.includes('/') && !id.startsWith('SystemV/') && !id.startsWith('Etc/GMT')
        );
      } catch (_e) {
        others = [];
      }
    }
    if (!others.length) {
      others = Array.from(new Set(ALL_CITIES.map(x => x.timeZoneId))).sort();
    }
    _cachedTimeZones = Array.from(new Set([...common, ...others]));
    return _cachedTimeZones;
  }

  const WorldCityCatalog = {
    allCities: ALL_CITIES,

    searchOffline(query, limit) {
      const lim = limit != null ? limit : 30;
      const trimmed = (query || '').trim();
      const q = trimmed.toLowerCase();
      if (!q) return ALL_CITIES.slice(0, lim);
      const exactOrPrefix = [];
      const contains = [];
      for (let i = 0; i < ALL_CITIES.length; i++) {
        const city = ALL_CITIES[i];
        const en = city.englishName.toLowerCase();
        const reg = city.regionLabel.toLowerCase();
        const ne = city.nepaliName;
        if (en.startsWith(q) || ne.startsWith(trimmed)) exactOrPrefix.push(city);
        else if (en.includes(q) || reg.includes(q) || ne.includes(trimmed)) contains.push(city);
      }
      return exactOrPrefix.concat(contains).slice(0, lim);
    },

    inferTimeZoneId(latitude, longitude) {
      const lat = Math.max(-90, Math.min(90, latitude));
      const lon = Math.max(-180, Math.min(180, longitude));

      if (lat >= 26.35 && lat <= 30.45 && lon >= 80.05 && lon <= 88.20) {
        return 'Asia/Kathmandu';
      }

      let nearest = null;
      let minDist = Infinity;
      for (let i = 0; i < ALL_CITIES.length; i++) {
        const city = ALL_CITIES[i];
        const d = haversineKm(lat, lon, city.latitude, city.longitude);
        if (d < minDist) {
          minDist = d;
          nearest = city;
        }
      }
      if (nearest && minDist <= 750.0) {
        return nearest.timeZoneId;
      }

      if (lat >= 8.0 && lat <= 35.0 && lon >= 68.1 && lon <= 97.4 &&
          !(lat >= 20.5 && lat <= 26.8 && lon >= 88.0 && lon <= 92.7)) {
        return 'Asia/Kolkata';
      }

      const offsetHours = Math.max(-12, Math.min(12, Math.round(lon / 15.0)));
      if (offsetHours === 0) return 'UTC';
      return offsetHours > 0 ? `Etc/GMT-${offsetHours}` : `Etc/GMT+${Math.abs(offsetHours)}`;
    },

    formatUtcOffsetLabel,
    getStandardTimeZoneIds
  };

  // ---------------------------------------------------------------------------
  // Online + Offline World City Search (Open-Meteo Geocoding API)
  // ---------------------------------------------------------------------------

  const WorldCitySearchService = {
    async searchByName(query) {
      const trimmed = (query || '').trim();
      const offline = WorldCityCatalog.searchOffline(trimmed, 25);
      if (trimmed.length < 2 || typeof fetch !== 'function') return offline;

      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=15&language=en&format=json`;
        const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (!resp.ok) return offline;
        const json = await resp.json();
        const results = Array.isArray(json.results) ? json.results : [];
        const online = [];
        for (let i = 0; i < results.length; i++) {
          const obj = results[i];
          const name = (obj.name || '').trim();
          const lat = Number(obj.latitude);
          const lon = Number(obj.longitude);
          if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          const tz = (obj.timezone || '').trim() || WorldCityCatalog.inferTimeZoneId(lat, lon);
          const admin1 = (obj.admin1 || '').trim();
          const country = (obj.country || '').trim();
          const offsetLabel = formatUtcOffsetLabel(tz);
          const parts = [];
          if (admin1 && admin1.toLowerCase() !== name.toLowerCase()) parts.push(admin1);
          if (country) parts.push(country);
          parts.push(offsetLabel);
          const id = obj.id ? `om_${obj.id}` : `om_${name.toLowerCase()}_${lat.toFixed(2)}_${lon.toFixed(2)}`;
          online.push(makeCity(id, name, name, parts.join(' · ') || `${tz} · ${offsetLabel}`, lat, lon, tz, false));
        }

        const merged = offline.slice();
        for (let i = 0; i < online.length; i++) {
          const cand = online[i];
          const dup = merged.some(e =>
            Math.abs(e.latitude - cand.latitude) < 0.15 &&
            Math.abs(e.longitude - cand.longitude) < 0.15 &&
            e.englishName.toLowerCase() === cand.englishName.toLowerCase()
          );
          if (!dup) merged.push(cand);
        }
        return merged.slice(0, 30);
      } catch (_e) {
        return offline;
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Lightweight Weather Repository (Open-Meteo + 30m localStorage Cache)
  // ---------------------------------------------------------------------------

  function weatherConditionLabel(code, isDay) {
    switch (code) {
      case 0: return isDay ? 'Clear sky' : 'Clear night';
      case 1: return 'Mainly clear';
      case 2: return 'Partly cloudy';
      case 3: return 'Overcast';
      case 45: case 48: return 'Foggy';
      case 51: case 53: case 55: return 'Drizzle';
      case 56: case 57: return 'Freezing drizzle';
      case 61: case 63: case 65: return 'Rain';
      case 66: case 67: return 'Freezing rain';
      case 71: case 73: case 75: return 'Snowfall';
      case 77: return 'Snow grains';
      case 80: case 81: case 82: return 'Rain showers';
      case 85: case 86: return 'Snow showers';
      case 95: return 'Thunderstorm';
      case 96: case 99: return 'Thunderstorm & hail';
      default: return 'Fair';
    }
  }

  function weatherConditionIcon(code, isDay) {
    if (code === 0 || code === 1) return isDay ? '☀️' : '🌙';
    if (code === 2) return isDay ? '⛅' : '☁️';
    if (code === 3 || code === 45 || code === 48) return '☁️';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return '🌧️';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '❄️';
    if (code >= 95) return '⛈️';
    return '🌤️';
  }

  function formatTemp(celsius, unit) {
    const val = unit === 'f' ? (celsius * 9.0 / 5.0) + 32.0 : celsius;
    return `${Math.round(val)}${unit === 'f' ? '°F' : '°C'}`;
  }

  class WeatherRepository {
    constructor() {
      this.CACHE_TTL_MS = 30 * 60 * 1000;
      this.FAILURE_BACKOFF_MS = 2 * 60 * 1000;
      this.PREFIX = 'pasupati_weather_';
      this.memoryCache = new Map();
      this.failedAttempts = new Map();
    }

    _gridKey(city) {
      const latR = Math.round(city.latitude * 20.0) / 20.0;
      const lonR = Math.round(city.longitude * 20.0) / 20.0;
      return `w_${latR.toFixed(2)}_${lonR.toFixed(2)}`;
    }

    getCachedWeather(city) {
      const key = this._gridKey(city);
      if (this.memoryCache.has(key)) return this.memoryCache.get(key);
      if (typeof localStorage === 'undefined') return null;
      try {
        const raw = localStorage.getItem(this.PREFIX + key);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        const info = {
          temperatureCelsius: Number(obj.temp),
          apparentTempCelsius: Number(obj.apparent != null ? obj.apparent : obj.temp),
          weatherCode: Number(obj.code || 0),
          isDay: obj.isDay !== false,
          windSpeedKmh: Number(obj.wind || 0),
          fetchedAtMillis: Number(obj.ts),
          isFromCache: true
        };
        this.memoryCache.set(key, info);
        return info;
      } catch (_e) {
        return null;
      }
    }

    async getWeather(city, options) {
      const opts = options || {};
      const forceRefresh = Boolean(opts.forceRefresh);
      const allowNetwork = opts.allowNetwork !== false;
      const nowMillis = opts.nowMillis != null ? opts.nowMillis : Date.now();
      const key = this._gridKey(city);
      const cached = this.getCachedWeather(city);

      if (!forceRefresh && cached && (nowMillis - cached.fetchedAtMillis) < this.CACHE_TTL_MS) {
        return cached;
      }
      if (!allowNetwork || typeof fetch !== 'function') {
        return cached;
      }
      if (!forceRefresh) {
        const lastFail = this.failedAttempts.get(key);
        if (lastFail && (nowMillis - lastFail) < this.FAILURE_BACKOFF_MS) {
          return cached;
        }
      }

      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude.toFixed(4)}&longitude=${city.longitude.toFixed(4)}` +
          `&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&timezone=UTC`;
        const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const json = await resp.json();
        const cur = json && json.current;
        if (!cur || cur.temperature_2m == null) throw new Error('Empty payload');
        const info = {
          temperatureCelsius: Number(cur.temperature_2m),
          apparentTempCelsius: Number(cur.apparent_temperature != null ? cur.apparent_temperature : cur.temperature_2m),
          weatherCode: Number(cur.weather_code || 0),
          isDay: Number(cur.is_day != null ? cur.is_day : 1) === 1,
          windSpeedKmh: Number(cur.wind_speed_10m || 0),
          fetchedAtMillis: nowMillis,
          isFromCache: false
        };
        this.failedAttempts.delete(key);
        if (this.memoryCache.size > 50) {
          const firstKey = this.memoryCache.keys().next().value;
          if (firstKey) this.memoryCache.delete(firstKey);
        }
        this.memoryCache.set(key, info);
        if (typeof localStorage !== 'undefined') {
          try {
            localStorage.setItem(this.PREFIX + key, JSON.stringify({
              temp: info.temperatureCelsius,
              apparent: info.apparentTempCelsius,
              code: info.weatherCode,
              isDay: info.isDay,
              wind: info.windSpeedKmh,
              ts: info.fetchedAtMillis
            }));
          } catch (_e) { /* storage full */ }
        }
        return info;
      } catch (_e) {
        if (this.failedAttempts.size > 50) {
          const firstKey = this.failedAttempts.keys().next().value;
          if (firstKey) this.failedAttempts.delete(firstKey);
        }
        this.failedAttempts.set(key, nowMillis);
        return cached;
      }
    }

    clearCache() {
      this.memoryCache.clear();
      this.failedAttempts.clear();
      if (typeof localStorage !== 'undefined') {
        try {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(this.PREFIX)) toRemove.push(k);
          }
          toRemove.forEach(k => localStorage.removeItem(k));
        } catch (_e) { /* ignore */ }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Preferences Store (localStorage)
  // ---------------------------------------------------------------------------

  const PREFS_KEY = 'pasupati_panchanga_prefs_v1';

  const DEFAULT_PREFS = {
    selectedCityId: 'ktm',
    scriptMode: 'bilingual',      // 'bilingual' | 'nepali' | 'english'
    clockFormat: '12h',           // '12h' | '24h'
    fontScale: 'medium',          // 'small' | 'medium' | 'large' | 'xl'
    themeStyle: 'heritage',       // 'heritage' | 'himalayan' | 'saffron' | 'forest'
    darkMode: 'system',           // 'system' | 'light' | 'dark'
    temperatureUnit: 'c',         // 'c' | 'f'
    weatherSyncMode: 'auto_saver',// 'auto_saver' | 'manual'
    defaultSlot2: HONOLULU,
    defaultSlot3: MELBOURNE,
    customCities: []
  };

  function sanitizeCity(obj, asDefault) {
    if (!obj || typeof obj.id !== 'string' || !obj.id.trim()) return null;
    const lat = Number(obj.latitude);
    const lon = Number(obj.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return makeCity(
      obj.id,
      String(obj.englishName || obj.id),
      String(obj.nepaliName || obj.englishName || obj.id),
      String(obj.regionLabel || obj.timeZoneId || ''),
      Math.max(-90, Math.min(90, lat)),
      Math.max(-180, Math.min(180, lon)),
      String(obj.timeZoneId || 'UTC'),
      Boolean(asDefault)
    );
  }

  const PreferencesStore = {
    load() {
      const base = {
        ...DEFAULT_PREFS,
        defaultSlot2: { ...HONOLULU, isDefault: true },
        defaultSlot3: { ...MELBOURNE, isDefault: true },
        customCities: []
      };
      if (typeof localStorage === 'undefined') return base;
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return base;
        const p = JSON.parse(raw);
        if (['bilingual', 'nepali', 'english'].includes(p.scriptMode)) base.scriptMode = p.scriptMode;
        if (['12h', '24h'].includes(p.clockFormat)) base.clockFormat = p.clockFormat;
        if (['small', 'medium', 'large', 'xl'].includes(p.fontScale)) base.fontScale = p.fontScale;
        if (['heritage', 'himalayan', 'saffron', 'forest'].includes(p.themeStyle)) base.themeStyle = p.themeStyle;
        if (['system', 'light', 'dark'].includes(p.darkMode)) base.darkMode = p.darkMode;
        if (['c', 'f'].includes(p.temperatureUnit)) base.temperatureUnit = p.temperatureUnit;
        if (['auto_saver', 'manual'].includes(p.weatherSyncMode)) base.weatherSyncMode = p.weatherSyncMode;
        if (typeof p.selectedCityId === 'string') base.selectedCityId = p.selectedCityId;
        const s2 = sanitizeCity(p.defaultSlot2, true);
        if (s2 && s2.id !== KATHMANDU.id) base.defaultSlot2 = s2;
        const s3 = sanitizeCity(p.defaultSlot3, true);
        if (s3 && s3.id !== KATHMANDU.id && s3.id !== base.defaultSlot2.id) base.defaultSlot3 = s3;
        if (Array.isArray(p.customCities)) {
          const used = new Set([KATHMANDU.id, base.defaultSlot2.id, base.defaultSlot3.id]);
          const customs = [];
          for (let i = 0; i < p.customCities.length && customs.length < MAX_CUSTOM_FAVORITES; i++) {
            const cObj = sanitizeCity(p.customCities[i], false);
            if (cObj && !used.has(cObj.id)) {
              used.add(cObj.id);
              customs.push(cObj);
            }
          }
          base.customCities = customs;
        }
        return base;
      } catch (_e) {
        return base;
      }
    },

    save(prefs) {
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch (_e) { /* ignore */ }
    },

    getFavoriteCities(prefs) {
      const defaults = [
        KATHMANDU,
        { ...prefs.defaultSlot2, isDefault: true },
        { ...prefs.defaultSlot3, isDefault: true }
      ];
      const ids = new Set(defaults.map(c => c.id));
      const customs = (prefs.customCities || [])
        .filter(c => !ids.has(c.id))
        .slice(0, MAX_CUSTOM_FAVORITES)
        .map(c => ({ ...c, isDefault: false }));
      return [...defaults, ...customs];
    }
  };

  const api = {
    MAX_CUSTOM_FAVORITES,
    KATHMANDU,
    HONOLULU,
    MELBOURNE,
    DEFAULT_FAVORITES,
    formatCoordinates,
    customFromCoordinates,
    WorldCityCatalog,
    WorldCitySearchService,
    weatherConditionLabel,
    weatherConditionIcon,
    formatTemp,
    WeatherRepository,
    PreferencesStore
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PasupatiCities = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
