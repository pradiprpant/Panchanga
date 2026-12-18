/**
 * Pasupati Panchanga — Pure JavaScript Drik Ganita Astronomy Engine,
 * Vikram Samvat 2000–2100 BS Calendar, Nepal Festival Resolver & Repository.
 *
 * Implements Jean Meeus Ch. 22, 25, 47 ephemerides, Espenak & Meeus ΔT,
 * Lahiri (Chitrapaksha) Ayanamsa, DST-safe IANA sunrise/sunset/moonrise/moonset,
 * Purnimanta/Amanta lunar months with Adhika/Kshaya Masa detection,
 * Day & Night Choghadiyas (Subha Sait), Muhurta/Kaal windows, and Nepal observances.
 */
(function (root) {
  'use strict';

  const DEG_TO_RAD = Math.PI / 180.0;
  const RAD_TO_DEG = 180.0 / Math.PI;
  const MS_PER_DAY = 86400000.0;
  const J1970 = 2440587.5;
  const J2000 = 2451545.0;

  function floorMod(n, m) {
    const r = n % m;
    return r < 0 ? r + m : r;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function normalizeDeg(deg) {
    const m = deg % 360.0;
    return m < 0.0 ? m + 360.0 : m;
  }

  function sind(deg) { return Math.sin(deg * DEG_TO_RAD); }
  function cosd(deg) { return Math.cos(deg * DEG_TO_RAD); }
  function tand(deg) { return Math.tan(deg * DEG_TO_RAD); }

  function bText(english, nepali) {
    return { english, nepali };
  }

  function formatBilingual(bt, scriptMode) {
    if (!bt) return '';
    if (scriptMode === 'nepali') return bt.nepali;
    if (scriptMode === 'english') return bt.english;
    return `${bt.nepali} · ${bt.english}`;
  }

  function primaryText(bt, scriptMode) {
    if (!bt) return '';
    return scriptMode === 'english' ? bt.english : bt.nepali;
  }

  function secondaryText(bt, scriptMode) {
    if (!bt) return null;
    return scriptMode === 'bilingual' ? bt.english : null;
  }

  // ---------------------------------------------------------------------------
  // Calendar & Panchanga Names
  // ---------------------------------------------------------------------------

  const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

  const BsCalendarNames = {
    bsMonthsEnglish: [
      'Baisakh', 'Jestha', 'Ashadh', 'Shrawan',
      'Bhadra', 'Ashwin', 'Kartik', 'Mangsir',
      'Poush', 'Magh', 'Falgun', 'Chaitra'
    ],
    bsMonthsNepali: [
      'वैशाख', 'जेठ', 'असार', 'साउन',
      'भदौ', 'असोज', 'कार्तिक', 'मंसिर',
      'पुस', 'माघ', 'फागुन', 'चैत'
    ],
    bsMonthsShortEnglish: [
      'Bai', 'Jes', 'Ash', 'Shr', 'Bha', 'Asw',
      'Kar', 'Man', 'Pou', 'Mag', 'Fal', 'Cha'
    ],
    weekdaysEnglish: [
      'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
    ],
    weekdaysShortEnglish: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    weekdaysNepali: [
      'आइतवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'बिहीवार', 'शुक्रवार', 'शनिवार'
    ],
    weekdaysShortNepali: ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'],
    adMonthsShort: [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ],
    adMonthsFull: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    monthEnglish(m) { return this.bsMonthsEnglish[clamp(m - 1, 0, 11)]; },
    monthNepali(m) { return this.bsMonthsNepali[clamp(m - 1, 0, 11)]; },
    monthShortEnglish(m) { return this.bsMonthsShortEnglish[clamp(m - 1, 0, 11)]; },
    adMonthShort(m) { return this.adMonthsShort[clamp(m - 1, 0, 11)]; },
    adMonthFull(m) { return this.adMonthsFull[clamp(m - 1, 0, 11)]; },
    weekdayEnglish(dow) { return this.weekdaysEnglish[floorMod(dow, 7)]; },
    weekdayNepali(dow) { return this.weekdaysNepali[floorMod(dow, 7)]; },
    toDevanagariDigits(val) {
      const s = String(val);
      let out = '';
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c >= 48 && c <= 57) out += NEPALI_DIGITS[c - 48];
        else out += s[i];
      }
      return out;
    },
    formatBsEnglish(bs) {
      return `${bs.year} ${this.monthEnglish(bs.month)} ${bs.day} BS`;
    },
    formatBsNepali(bs) {
      return `${this.toDevanagariDigits(bs.year)} ${this.monthNepali(bs.month)} ${this.toDevanagariDigits(bs.day)}`;
    },
    formatBsShort(bs) {
      return `${bs.year}-${String(bs.month).padStart(2, '0')}-${String(bs.day).padStart(2, '0')}`;
    },
    formatAdMedium(ad) {
      return `${this.adMonthShort(ad.month)} ${ad.day}, ${ad.year}`;
    },
    formatAdIso(ad) {
      return `${ad.year}-${String(ad.month).padStart(2, '0')}-${String(ad.day).padStart(2, '0')}`;
    }
  };

  const tithiBaseNames = [
    bText('Pratipada', 'प्रतिपदा'),
    bText('Dwitiya', 'द्वितीया'),
    bText('Tritiya', 'तृतीया'),
    bText('Chaturthi', 'चतुर्थी'),
    bText('Panchami', 'पञ्चमी'),
    bText('Shashthi', 'षष्ठी'),
    bText('Saptami', 'सप्तमी'),
    bText('Ashtami', 'अष्टमी'),
    bText('Navami', 'नवमी'),
    bText('Dashami', 'दशमी'),
    bText('Ekadashi', 'एकादशी'),
    bText('Dwadashi', 'द्वादशी'),
    bText('Trayodashi', 'त्रयोदशी'),
    bText('Chaturdashi', 'चतुर्दशी')
  ];

  const movableKaranas = [
    bText('Bava', 'बव'),
    bText('Balava', 'बालव'),
    bText('Kaulava', 'कौलव'),
    bText('Taitila', 'तैतिल'),
    bText('Garaja', 'गर'),
    bText('Vanija', 'वणिज'),
    bText('Vishti (Bhadra)', 'विष्टि')
  ];

  const PanchangaNames = {
    tithiFullName(index1To30) {
      const idx = floorMod(index1To30 - 1, 30);
      if (idx < 14) return bText(`Shukla ${tithiBaseNames[idx].english}`, `शुक्ल ${tithiBaseNames[idx].nepali}`);
      if (idx === 14) return bText('Purnima', 'पूर्णिमा');
      if (idx < 29) return bText(`Krishna ${tithiBaseNames[idx - 15].english}`, `कृष्ण ${tithiBaseNames[idx - 15].nepali}`);
      return bText('Aunsi (Amavasya)', 'औँसी');
    },
    tithiShortName(index1To30) {
      const idx = floorMod(index1To30 - 1, 30);
      if (idx < 14) return tithiBaseNames[idx];
      if (idx === 14) return bText('Purnima', 'पूर्णिमा');
      if (idx < 29) return tithiBaseNames[idx - 15];
      return bText('Aunsi', 'औँसी');
    },
    nakshatras: [
      bText('Ashwini', 'अश्विनी'),
      bText('Bharani', 'भरणी'),
      bText('Krittika', 'कृत्तिका'),
      bText('Rohini', 'रोहिणी'),
      bText('Mrigashira', 'मृगशिरा'),
      bText('Ardra', 'आर्द्रा'),
      bText('Punarvasu', 'पुनर्वसु'),
      bText('Pushya', 'पुष्य'),
      bText('Ashlesha', 'अश्लेषा'),
      bText('Magha', 'मघा'),
      bText('Purva Phalguni', 'पूर्वाफाल्गुनी'),
      bText('Uttara Phalguni', 'उत्तराफाल्गुनी'),
      bText('Hasta', 'हस्त'),
      bText('Chitra', 'चित्रा'),
      bText('Swati', 'स्वाती'),
      bText('Vishakha', 'विशाखा'),
      bText('Anuradha', 'अनुराधा'),
      bText('Jyeshtha', 'ज्येष्ठा'),
      bText('Mula', 'मूल'),
      bText('Purva Ashadha', 'पूर्वाषाढा'),
      bText('Uttara Ashadha', 'उत्तराषाढा'),
      bText('Shravana', 'श्रवण'),
      bText('Dhanishta', 'धनिष्ठा'),
      bText('Shatabhisha', 'शतभिषा'),
      bText('Purva Bhadrapada', 'पूर्वभाद्रपदा'),
      bText('Uttara Bhadrapada', 'उत्तरभाद्रपदा'),
      bText('Revati', 'रेवती')
    ],
    yogas: [
      bText('Vishkambha', 'विष्कम्भ'),
      bText('Priti', 'प्रीति'),
      bText('Ayushman', 'आयुष्मान्'),
      bText('Saubhagya', 'सौभाग्य'),
      bText('Shobhana', 'शोभन'),
      bText('Atiganda', 'अतिगण्ड'),
      bText('Sukarma', 'सुकर्मा'),
      bText('Dhriti', 'धृति'),
      bText('Shoola', 'शूल'),
      bText('Ganda', 'गण्ड'),
      bText('Vriddhi', 'वृद्धि'),
      bText('Dhruva', 'ध्रुव'),
      bText('Vyaghata', 'व्याघात'),
      bText('Harshana', 'हर्षण'),
      bText('Vajra', 'वज्र'),
      bText('Siddhi', 'सिद्धि'),
      bText('Vyatipata', 'व्यतीपात'),
      bText('Variyana', 'वरीयान्'),
      bText('Parigha', 'परिघ'),
      bText('Shiva', 'शिव'),
      bText('Siddha', 'सिद्ध'),
      bText('Sadhya', 'साध्य'),
      bText('Shubha', 'शुभ'),
      bText('Shukla', 'शुक्ल'),
      bText('Brahma', 'ब्रह्म'),
      bText('Indra', 'ऐन्द्र'),
      bText('Vaidhriti', 'वैधृति')
    ],
    karanaName(slot0To59) {
      const s = floorMod(slot0To59, 60);
      if (s === 0) return bText('Kimstughna', 'किंस्तुघ्न');
      if (s === 57) return bText('Shakuni', 'शकुनि');
      if (s === 58) return bText('Chatushpada', 'चतुष्पद');
      if (s === 59) return bText('Nagava', 'नाग');
      return movableKaranas[(s - 1) % 7];
    },
    rashis: [
      bText('Mesha (Aries)', 'मेष'),
      bText('Vrishabha (Taurus)', 'वृष'),
      bText('Mithuna (Gemini)', 'मिथुन'),
      bText('Karkata (Cancer)', 'कर्कट'),
      bText('Simha (Leo)', 'सिंह'),
      bText('Kanya (Virgo)', 'कन्या'),
      bText('Tula (Libra)', 'तुला'),
      bText('Vrishchika (Scorpio)', 'वृश्चिक'),
      bText('Dhanu (Sagittarius)', 'धनु'),
      bText('Makara (Capricorn)', 'मकर'),
      bText('Kumbha (Aquarius)', 'कुम्भ'),
      bText('Meena (Pisces)', 'मीन')
    ],
    lunarMonths: [
      bText('Baisakh', 'वैशाख'),
      bText('Jestha', 'जेठ'),
      bText('Ashadh', 'असार'),
      bText('Shrawan', 'श्रावण'),
      bText('Bhadra', 'भाद्र'),
      bText('Ashwin', 'आश्विन'),
      bText('Kartik', 'कार्तिक'),
      bText('Mangsir', 'मार्गशीर्ष'),
      bText('Poush', 'पौष'),
      bText('Magh', 'माघ'),
      bText('Falgun', 'फाल्गुन'),
      bText('Chaitra', 'चैत्र')
    ],
    ritus: [
      bText('Basanta (Spring)', 'वसन्त ऋतु'),
      bText('Grishma (Summer)', 'ग्रीष्म ऋतु'),
      bText('Varsha (Monsoon)', 'वर्षा ऋतु'),
      bText('Sharad (Autumn)', 'शरद ऋतु'),
      bText('Hemanta (Pre-Winter)', 'हेमन्त ऋतु'),
      bText('Shishira (Winter)', 'शिशिर ऋतु')
    ],
    uttarayana: bText('Uttarayana', 'उत्तरायण'),
    dakshinayana: bText('Dakshinayana', 'दक्षिणायन')
  };

  const Paksha = {
    SHUKLA: { id: 'SHUKLA', englishName: 'Shukla Paksha', nepaliName: 'शुक्ल पक्ष' },
    KRISHNA: { id: 'KRISHNA', englishName: 'Krishna Paksha', nepaliName: 'कृष्ण पक्ष' }
  };

  const ObservanceCategory = {
    MAJOR_PARVA: { id: 'MAJOR_PARVA', label: bText('Major Festivals', 'मुख्य चाडपर्व') },
    EKADASHI_VRAT: { id: 'EKADASHI_VRAT', label: bText('Ekadashi & Vrat', 'एकादशी र व्रत') },
    PURNIMA_AUNSI: { id: 'PURNIMA_AUNSI', label: bText('Purnima & Aunsi', 'पूर्णिमा र औँसी') },
    SANKRANTI: { id: 'SANKRANTI', label: bText('Sankranti', 'सङ्क्रान्ति') }
  };

  const ChoghadiyaType = {
    AMRIT: {
      id: 'AMRIT',
      title: bText('Amrit', 'अमृत'),
      ruler: bText('Moon', 'चन्द्र'),
      isAuspicious: true,
      qualityLabel: bText('Most Auspicious', 'अति शुभ'),
      guidance: bText(
        'Best for sacred rituals, ceremonies, travel & new beginnings',
        'धार्मिक कार्य, यात्रा, संस्कार र नयाँ सुरुवातका लागि सर्वोत्तम'
      )
    },
    SHUBHA: {
      id: 'SHUBHA',
      title: bText('Shubha', 'शुभ'),
      ruler: bText('Jupiter', 'बृहस्पति'),
      isAuspicious: true,
      qualityLabel: bText('Auspicious', 'शुभ'),
      guidance: bText(
        'Ideal for puja, marriage talks, learning & auspicious deeds',
        'पूजापाठ, शिक्षा, विवाह वार्ता र शुभ कार्यका लागि उत्तम'
      )
    },
    LABHA: {
      id: 'LABHA',
      title: bText('Labha', 'लाभ'),
      ruler: bText('Mercury', 'बुध'),
      isAuspicious: true,
      qualityLabel: bText('Gainful', 'लाभदायक'),
      guidance: bText(
        'Favorable for business, commerce, study & financial growth',
        'व्यापार, व्यवसाय, अध्ययन र आर्थिक लाभका लागि उपयुक्त'
      )
    },
    CHAR: {
      id: 'CHAR',
      title: bText('Char', 'चर'),
      ruler: bText('Venus', 'शुक्र'),
      isAuspicious: true,
      qualityLabel: bText('Favorable', 'शुभ (गतिशील)'),
      guidance: bText(
        'Good for travel, vehicle start, shifting & dynamic work',
        'यात्रा, सवारी साधन र गतिशील कामका लागि शुभ साइत'
      )
    },
    UDVEG: {
      id: 'UDVEG',
      title: bText('Udveg', 'उद्वेग'),
      ruler: bText('Sun', 'सूर्य'),
      isAuspicious: false,
      qualityLabel: bText('Unauspicious', 'अशुभ'),
      guidance: bText(
        'Brings restlessness; avoid auspicious starts & ceremonies',
        'मनमा चञ्चलता; शुभ कार्य र नयाँ थालनी नगर्नुहोस्'
      )
    },
    ROG: {
      id: 'ROG',
      title: bText('Rog', 'रोग'),
      ruler: bText('Mars', 'मंगल'),
      isAuspicious: false,
      qualityLabel: bText('Unauspicious', 'अशुभ'),
      guidance: bText(
        'Unfavorable for journeys, ceremonies or starting undertakings',
        'यात्रा, शुभ संस्कार र नयाँ काम थाल्न अशुभ समय'
      )
    },
    KAAL: {
      id: 'KAAL',
      title: bText('Kaal', 'काल'),
      ruler: bText('Saturn', 'शनि'),
      isAuspicious: false,
      qualityLabel: bText('Unauspicious', 'अशुभ'),
      guidance: bText(
        'Prone to delays & obstacles; avoid auspicious undertakings',
        'अवरोध र ढिलाइ हुने समय; शुभ साइत वर्जित'
      )
    }
  };

  const ShubhAshubhCategory = {
    EXCELLENT: {
      id: 'EXCELLENT',
      label: bText('Excellent', 'उत्कृष्ट'),
      shortLabel: bText('Excellent', 'उत्कृष्ट'),
      tone: 'excellent',
      badgeClass: 'badge-excellent',
      bgClass: 'shubh-bg-excellent',
      description: bText('Both systems favorable; highest auspiciousness', 'दुवै प्रणालीबाट अनुकूल र अति शुभ')
    },
    GOOD: {
      id: 'GOOD',
      label: bText('Good', 'शुभ'),
      shortLabel: bText('Good', 'शुभ'),
      tone: 'good',
      badgeClass: 'badge-good',
      bgClass: 'shubh-bg-good',
      description: bText('Favorable period with no significant conflict', 'शुभ समय र कुनै प्रमुख बाधा नरहेको')
    },
    CONFLICTING: {
      id: 'CONFLICTING',
      label: bText('Conflict', 'द्वन्द्व'),
      shortLabel: bText('Conflict', 'द्वन्द्व'),
      tone: 'conflict',
      badgeClass: 'badge-conflict',
      bgClass: 'shubh-bg-conflict',
      description: bText('Favorable and unfavorable overlap; caution advised', 'शुभ र अशुभको मिश्रण, सतर्कता आवश्यक')
    },
    AVOID: {
      id: 'AVOID',
      label: bText('Avoid', 'त्याज्य'),
      shortLabel: bText('Avoid', 'त्याज्य'),
      tone: 'avoid',
      badgeClass: 'badge-avoid',
      bgClass: 'shubh-bg-avoid',
      description: bText('Unfavorable timing; avoid important ventures', 'अशुभ वा वर्जित समय, नयाँ कार्य नगर्नुहोला')
    },
    NEUTRAL: {
      id: 'NEUTRAL',
      label: bText('Neutral', 'सामान्य'),
      shortLabel: bText('Neutral', 'सामान्य'),
      tone: 'neutral',
      badgeClass: 'badge-neutral',
      bgClass: 'shubh-bg-neutral',
      description: bText('Neither identifies a significant period', 'न शुभ न अशुभ, सामान्य कार्य')
    }
  };

  // ---------------------------------------------------------------------------
  // DST-Safe IANA TimeZone Utilities (via cached Intl.DateTimeFormat)
  // ---------------------------------------------------------------------------

  const dtfPartsCache = new Map();
  const dtfShortNameCache = new Map();

  function getPartsFormatter(timeZoneId) {
    let fmt = dtfPartsCache.get(timeZoneId);
    if (!fmt) {
      try {
        fmt = new Intl.DateTimeFormat('en-US', {
          timeZone: timeZoneId,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23'
        });
      } catch (_e) {
        fmt = new Intl.DateTimeFormat('en-US', {
          timeZone: 'UTC',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23'
        });
      }
      dtfPartsCache.set(timeZoneId, fmt);
    }
    return fmt;
  }

  function getZonedParts(epochMillis, timeZoneId) {
    const parts = getPartsFormatter(timeZoneId).formatToParts(new Date(epochMillis));
    let year = 1970, month = 1, day = 1, hour = 0, minute = 0, second = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.type === 'year') year = parseInt(p.value, 10);
      else if (p.type === 'month') month = parseInt(p.value, 10);
      else if (p.type === 'day') day = parseInt(p.value, 10);
      else if (p.type === 'hour') hour = parseInt(p.value, 10) % 24;
      else if (p.type === 'minute') minute = parseInt(p.value, 10);
      else if (p.type === 'second') second = parseInt(p.value, 10);
    }
    return { year, month, day, hour, minute, second };
  }

  function getTimeZoneOffsetMs(epochMillis, timeZoneId) {
    const truncated = Math.floor(epochMillis / 1000) * 1000;
    const p = getZonedParts(truncated, timeZoneId);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return asUtc - truncated;
  }

  function localWallClockToEpoch(year, month, day, hour, minute, second, timeZoneId) {
    const targetUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    let offset = getTimeZoneOffsetMs(targetUtc, timeZoneId);
    let guess = targetUtc - offset;
    const offset2 = getTimeZoneOffsetMs(guess, timeZoneId);
    if (offset2 !== offset) {
      guess = targetUtc - offset2;
    }
    return guess;
  }

  function getTimeZoneShortName(epochMillis, timeZoneId) {
    try {
      let fmt = dtfShortNameCache.get(timeZoneId);
      if (!fmt) {
        fmt = new Intl.DateTimeFormat('en-US', {
          timeZone: timeZoneId,
          timeZoneName: 'short'
        });
        dtfShortNameCache.set(timeZoneId, fmt);
      }
      const parts = fmt.formatToParts(new Date(epochMillis));
      const tzPart = parts.find(p => p.type === 'timeZoneName');
      return tzPart ? tzPart.value : timeZoneId;
    } catch (_e) {
      return 'UTC';
    }
  }

  // ---------------------------------------------------------------------------
  // Drik Ganita Astronomical Engine
  // ---------------------------------------------------------------------------

  const MOON_TERMS = [
    [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
    [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
    [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
    [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
    [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
    [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
    [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
    [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
    [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
    [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
    [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
    [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
    [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399], [0, 0, 2, -2, -381],
    [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330], [2, -1, 2, 0, 327],
    [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294], [2, 0, -1, -2, 0]
  ];

  const MOON_LAT_TERMS = [
    [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
    [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
    [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
    [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
    [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
    [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
    [0, 1, 1, -1, -1410]
  ];

  const MOON_DIST_TERMS = [
    [0, 0, 1, 0, -20905355], [2, 0, -1, 0, -3699111], [2, 0, 0, 0, -2955968],
    [0, 0, 2, 0, -569925], [0, 1, 0, 0, 48888], [0, 0, 0, 2, -3149],
    [2, 0, -2, 0, 246158], [2, -1, -1, 0, -152138], [2, 0, 1, 0, -170733],
    [2, -1, 0, 0, -204586], [0, 1, -1, 0, -129620], [1, 0, 0, 0, 108743],
    [0, 1, 1, 0, 104755], [2, 0, 0, -2, 10321], [0, 0, 1, -2, 79661]
  ];

  const CHOGHADIYA_SEQ = [
    ChoghadiyaType.UDVEG,
    ChoghadiyaType.CHAR,
    ChoghadiyaType.LABHA,
    ChoghadiyaType.AMRIT,
    ChoghadiyaType.KAAL,
    ChoghadiyaType.SHUBHA,
    ChoghadiyaType.ROG
  ];
  const DAY_CHOGHADIYA_START = [0, 3, 6, 2, 5, 1, 4];
  const NIGHT_CHOGHADIYA_START = [5, 1, 4, 0, 3, 6, 2];

  const DrikGanitaEngine = {
    normalizeDeg,
    getZonedParts,
    getTimeZoneOffsetMs,
    localWallClockToEpoch,
    getTimeZoneShortName,

    adToJdn(date) {
      const a = Math.trunc((14 - date.month) / 12);
      const y = date.year + 4800 - a;
      const m = date.month + 12 * a - 3;
      return date.day + Math.trunc((153 * m + 2) / 5) + 365 * y +
        Math.trunc(y / 4) - Math.trunc(y / 100) + Math.trunc(y / 400) - 32045;
    },

    jdnToAd(jdn) {
      const a = jdn + 32044;
      const b = Math.trunc((4 * a + 3) / 146097);
      const c = a - Math.trunc((146097 * b) / 4);
      const d = Math.trunc((4 * c + 3) / 1461);
      const e = c - Math.trunc((1461 * d) / 4);
      const m = Math.trunc((5 * e + 2) / 153);
      const day = e - Math.trunc((153 * m + 2) / 5) + 1;
      const month = m + 3 - 12 * Math.trunc(m / 10);
      const year = 100 * b + d - 4800 + Math.trunc(m / 10);
      return { year, month, day };
    },

    dayOfWeekZeroSun(jdn) {
      return floorMod(jdn + 1, 7);
    },

    jdFromEpochMillis(millis) {
      return millis / MS_PER_DAY + J1970;
    },

    epochMillisFromJd(jd) {
      return Math.round((jd - J1970) * MS_PER_DAY);
    },

    utcMidnightMillis(adDate) {
      return (this.adToJdn(adDate) - 2440588) * 86400000;
    },

    localDateInCity(epochMillis, city) {
      const p = getZonedParts(epochMillis, city.timeZoneId);
      return { year: p.year, month: p.month, day: p.day };
    },

    localMidnightMillis(adDate, city) {
      return localWallClockToEpoch(adDate.year, adDate.month, adDate.day, 0, 0, 0, city.timeZoneId);
    },

    epochAtCurrentTimeOfDayInCity(adDate, city, nowMillis) {
      const now = nowMillis != null ? nowMillis : Date.now();
      const p = getZonedParts(now, city.timeZoneId);
      return localWallClockToEpoch(adDate.year, adDate.month, adDate.day, p.hour, p.minute, p.second, city.timeZoneId);
    },

    deltaTSeconds(jd) {
      const year = 2000.0 + (jd - J2000) / 365.25;
      if (year < 1941.0) {
        const t = year - 1900.0;
        return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t;
      } else if (year < 1961.0) {
        const t = year - 1950.0;
        return 29.07 + 0.407 * t - (t * t) / 233.0 + (t * t * t) / 2547.0;
      } else if (year < 1986.0) {
        const t = year - 1975.0;
        return 45.45 + 1.067 * t - (t * t) / 260.0 - (t * t * t) / 718.0;
      } else if (year < 2005.0) {
        const t = year - 2000.0;
        return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t +
          0.000651814 * t * t * t * t + 0.00002373599 * t * t * t * t * t;
      } else if (year <= 2050.0) {
        const t = year - 2000.0;
        return 62.92 + 0.32217 * t + 0.005589 * t * t;
      } else {
        const t = (year - 1820.0) / 100.0;
        return -20.0 + 32.0 * t * t - 0.5628 * (2150.0 - year);
      }
    },

    julianCenturiesT(epochMillis) {
      const jdUt = this.jdFromEpochMillis(epochMillis);
      const jde = jdUt + this.deltaTSeconds(jdUt) / 86400.0;
      return (jde - J2000) / 36525.0;
    },

    nutation(T) {
      const omega = normalizeDeg(125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000.0);
      const lSun = normalizeDeg(280.4665 + 36000.7698 * T);
      const lMoon = normalizeDeg(218.3165 + 481267.8813 * T);

      const deltaPsiArcsec = -17.20 * sind(omega) - 1.32 * sind(2.0 * lSun) -
        0.23 * sind(2.0 * lMoon) + 0.21 * sind(2.0 * omega);
      const deltaEpsArcsec = 9.20 * cosd(omega) + 0.57 * cosd(2.0 * lSun) +
        0.10 * cosd(2.0 * lMoon) - 0.09 * cosd(2.0 * omega);

      const eps0Arcsec = 84381.448 - 46.8150 * T - 0.00059 * T * T + 0.001813 * T * T * T;
      const meanEps = eps0Arcsec / 3600.0;
      const deltaPsi = deltaPsiArcsec / 3600.0;
      const deltaEps = deltaEpsArcsec / 3600.0;
      return {
        deltaPsiDeg: deltaPsi,
        deltaEpsDeg: deltaEps,
        meanEpsDeg: meanEps,
        trueEpsDeg: meanEps + deltaEps,
        omegaDeg: omega
      };
    },

    lahiriMeanAyanamsaDeg(T) {
      return 23.85305556 + (5028.796195 * T + 1.11113 * T * T) / 3600.0;
    },

    lahiriAyanamsaAt(epochMillis) {
      return this.lahiriMeanAyanamsaDeg(this.julianCenturiesT(epochMillis));
    },

    _sunTrueLonNoNutAtT(T) {
      const l0 = normalizeDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
      const m = normalizeDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
      const c = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sind(m) +
        (0.019993 - 0.000101 * T) * sind(2.0 * m) +
        0.000289 * sind(3.0 * m);
      return normalizeDeg(l0 + c - 0.00569);
    },

    sunTrueLongitudeNoNutation(epochMillis) {
      return this._sunTrueLonNoNutAtT(this.julianCenturiesT(epochMillis));
    },

    sunTropicalLongitude(epochMillis) {
      const T = this.julianCenturiesT(epochMillis);
      const nut = this.nutation(T);
      return normalizeDeg(this._sunTrueLonNoNutAtT(T) + nut.deltaPsiDeg);
    },

    sunSiderealLongitude(epochMillis) {
      const T = this.julianCenturiesT(epochMillis);
      return normalizeDeg(this._sunTrueLonNoNutAtT(T) - this.lahiriMeanAyanamsaDeg(T));
    },

    moonTrueLongitudeNoNutation(epochMillis) {
      const T = this.julianCenturiesT(epochMillis);
      const T2 = T * T;
      const T3 = T2 * T;
      const T4 = T3 * T;

      const lp = normalizeDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0);
      const d = normalizeDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0);
      const m = normalizeDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0);
      const mp = normalizeDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0);
      const f = normalizeDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0);

      const a1 = normalizeDeg(119.75 + 131.849 * T);
      const a2 = normalizeDeg(53.09 + 479264.290 * T);
      const e = 1.0 - 0.002516 * T - 0.0000074 * T2;
      const e2 = e * e;

      let sigmaL = 0.0;
      for (let i = 0; i < MOON_TERMS.length; i++) {
        const term = MOON_TERMS[i];
        const coeff = term[4];
        if (coeff === 0) continue;
        const cM = term[1];
        const arg = term[0] * d + cM * m + term[2] * mp + term[3] * f;
        const absM = Math.abs(cM);
        const eFactor = absM === 1 ? e : absM === 2 ? e2 : 1.0;
        sigmaL += coeff * eFactor * sind(arg);
      }
      sigmaL += 3958.0 * sind(a1) + 1962.0 * sind(lp - f) + 318.0 * sind(a2);
      return normalizeDeg(lp + sigmaL / 1000000.0);
    },

    moonSiderealLongitude(epochMillis) {
      const T = this.julianCenturiesT(epochMillis);
      return normalizeDeg(this.moonTrueLongitudeNoNutation(epochMillis) - this.lahiriMeanAyanamsaDeg(T));
    },

    elongationDeg(epochMillis) {
      return normalizeDeg(this.moonTrueLongitudeNoNutation(epochMillis) - this.sunTrueLongitudeNoNutation(epochMillis));
    },

    _moonEclipticState(epochMillis) {
      const T = this.julianCenturiesT(epochMillis);
      const T2 = T * T;
      const T3 = T2 * T;
      const T4 = T3 * T;

      const lp = normalizeDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841.0 - T4 / 65194000.0);
      const d = normalizeDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0);
      const m = normalizeDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0);
      const mp = normalizeDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0);
      const f = normalizeDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0);

      const a1 = normalizeDeg(119.75 + 131.849 * T);
      const a2 = normalizeDeg(53.09 + 479264.290 * T);
      const a3 = normalizeDeg(313.45 + 481266.484 * T);
      const e = 1.0 - 0.002516 * T - 0.0000074 * T2;
      const e2 = e * e;

      let sigmaL = 0.0;
      for (let i = 0; i < MOON_TERMS.length; i++) {
        const term = MOON_TERMS[i];
        const coeff = term[4];
        if (coeff === 0) continue;
        const cM = term[1];
        const arg = term[0] * d + cM * m + term[2] * mp + term[3] * f;
        const absM = Math.abs(cM);
        const eFactor = absM === 1 ? e : absM === 2 ? e2 : 1.0;
        sigmaL += coeff * eFactor * sind(arg);
      }
      sigmaL += 3958.0 * sind(a1) + 1962.0 * sind(lp - f) + 318.0 * sind(a2);

      let sigmaB = 0.0;
      for (let i = 0; i < MOON_LAT_TERMS.length; i++) {
        const term = MOON_LAT_TERMS[i];
        const cM = term[1];
        const arg = term[0] * d + cM * m + term[2] * mp + term[3] * f;
        const absM = Math.abs(cM);
        const eFactor = absM === 1 ? e : absM === 2 ? e2 : 1.0;
        sigmaB += term[4] * eFactor * sind(arg);
      }
      sigmaB += -2235.0 * sind(lp) + 382.0 * sind(a3) + 175.0 * sind(a1 - f) +
        175.0 * sind(a1 + f) + 127.0 * sind(lp - mp) - 115.0 * sind(lp + mp);

      let sigmaR = 0.0;
      for (let i = 0; i < MOON_DIST_TERMS.length; i++) {
        const term = MOON_DIST_TERMS[i];
        const cM = term[1];
        const arg = term[0] * d + cM * m + term[2] * mp + term[3] * f;
        const absM = Math.abs(cM);
        const eFactor = absM === 1 ? e : absM === 2 ? e2 : 1.0;
        sigmaR += term[4] * eFactor * cosd(arg);
      }

      const nut = this.nutation(T);
      const trueLon = normalizeDeg(lp + sigmaL / 1000000.0);
      return {
        apparentLonDeg: normalizeDeg(trueLon + nut.deltaPsiDeg),
        latDeg: sigmaB / 1000000.0,
        distanceKm: 385000.56 + sigmaR / 1000.0,
        nutation: nut
      };
    },

    _moonHorizonElevationDiffDeg(epochMillis, city) {
      const state = this._moonEclipticState(epochMillis);
      const eps = state.nutation.trueEpsDeg;
      const lam = state.apparentLonDeg;
      const beta = state.latDeg;

      const sinDec = clamp(sind(beta) * cosd(eps) + cosd(beta) * sind(eps) * sind(lam), -1.0, 1.0);
      const decRad = Math.asin(sinDec);
      const raDeg = normalizeDeg(
        Math.atan2(sind(lam) * cosd(eps) - tand(beta) * sind(eps), cosd(lam)) * RAD_TO_DEG
      );

      const jdUt = this.jdFromEpochMillis(epochMillis);
      const tu = (jdUt - J2000) / 36525.0;
      const gmstDeg = normalizeDeg(
        280.46061837 + 360.98564736629 * (jdUt - J2000) +
          0.000387933 * tu * tu - (tu * tu * tu) / 38710000.0
      );
      const gastDeg = normalizeDeg(gmstDeg + state.nutation.deltaPsiDeg * cosd(eps));
      const hourAngleDeg = gastDeg + city.longitude - raDeg;

      const latRad = clamp(city.latitude, -89.9, 89.9) * DEG_TO_RAD;
      const sinAlt = clamp(
        Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * cosd(hourAngleDeg),
        -1.0,
        1.0
      );
      const altDeg = Math.asin(sinAlt) * RAD_TO_DEG;

      const horizParallaxDeg = Math.asin(clamp(6378.14 / state.distanceKm, -1.0, 1.0)) * RAD_TO_DEG;
      const h0Deg = 0.7275 * horizParallaxDeg - (34.0 / 60.0);
      return altDeg - h0Deg;
    },

    sunriseAndSunset(adDate, city) {
      const localMidnight = this.localMidnightMillis(adDate, city);
      const targetLocalNoon = localMidnight + 12 * 3600000;
      const utcMidnight = this.utcMidnightMillis(adDate);

      const computeEvent = (isSunrise) => {
        let estimateMillis = localMidnight + (isSunrise ? 6 : 18) * 3600000;
        for (let iter = 0; iter < 3; iter++) {
          const T = this.julianCenturiesT(estimateMillis);
          const nut = this.nutation(T);
          const sunLon = this.sunTropicalLongitude(estimateMillis);
          const eps = nut.trueEpsDeg;
          const declRad = Math.asin(clamp(sind(eps) * sind(sunLon), -1.0, 1.0));

          const l0 = normalizeDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
          const m = normalizeDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
          const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
          const y = tand(eps / 2.0) * tand(eps / 2.0);
          const eqTimeMin = 4.0 * RAD_TO_DEG * (
            y * Math.sin(2.0 * l0 * DEG_TO_RAD) -
            2.0 * e * sind(m) +
            4.0 * e * y * sind(m) * Math.cos(2.0 * l0 * DEG_TO_RAD) -
            0.5 * y * y * Math.sin(4.0 * l0 * DEG_TO_RAD) -
            1.25 * e * e * Math.sin(2.0 * m * DEG_TO_RAD)
          );

          const solarNoonUtcMin = 720.0 - 4.0 * city.longitude - eqTimeMin;
          let solarNoonUtcMs = utcMidnight + Math.round(solarNoonUtcMin * 60000.0);
          while (solarNoonUtcMs - targetLocalNoon > 12 * 3600000) solarNoonUtcMs -= 86400000;
          while (targetLocalNoon - solarNoonUtcMs > 12 * 3600000) solarNoonUtcMs += 86400000;

          const latRad = clamp(city.latitude, -89.9, 89.9) * DEG_TO_RAD;
          const cosHa = clamp(
            cosd(90.833) / (Math.cos(latRad) * Math.cos(declRad)) - Math.tan(latRad) * Math.tan(declRad),
            -1.0,
            1.0
          );
          const haDeg = Math.acos(cosHa) * RAD_TO_DEG;
          const deltaMs = Math.round(4.0 * haDeg * 60000.0);
          estimateMillis = isSunrise ? solarNoonUtcMs - deltaMs : solarNoonUtcMs + deltaMs;
        }
        return estimateMillis;
      };

      return {
        sunriseMillis: computeEvent(true),
        sunsetMillis: computeEvent(false)
      };
    },

    moonriseAndMoonset(adDate, city) {
      const dayStart = this.localMidnightMillis(adDate, city);
      const nextAd = this.jdnToAd(this.adToJdn(adDate) + 1);
      const dayEnd = this.localMidnightMillis(nextAd, city);

      const stepMs = 20 * 60000;
      let moonrise = null;
      let moonset = null;

      let prevT = dayStart;
      let prevF = this._moonHorizonElevationDiffDeg(prevT, city);

      while (prevT < dayEnd && (moonrise === null || moonset === null)) {
        const currT = Math.min(prevT + stepMs, dayEnd);
        const currF = this._moonHorizonElevationDiffDeg(currT, city);

        if (moonrise === null && prevF <= 0.0 && currF > 0.0) {
          let lo = prevT, hi = currT;
          for (let i = 0; i < 20; i++) {
            if (hi - lo <= 1000) break;
            const mid = Math.floor((lo + hi) / 2);
            if (this._moonHorizonElevationDiffDeg(mid, city) <= 0.0) lo = mid; else hi = mid;
          }
          moonrise = Math.floor((lo + hi) / 2);
        } else if (moonset === null && prevF >= 0.0 && currF < 0.0) {
          let lo = prevT, hi = currT;
          for (let i = 0; i < 20; i++) {
            if (hi - lo <= 1000) break;
            const mid = Math.floor((lo + hi) / 2);
            if (this._moonHorizonElevationDiffDeg(mid, city) >= 0.0) lo = mid; else hi = mid;
          }
          moonset = Math.floor((lo + hi) / 2);
        }
        prevT = currT;
        prevF = currF;
      }

      return { moonriseMillis: moonrise, moonsetMillis: moonset };
    },

    _shortestSignedAngleDiff(angle, target) {
      let d = (angle - target) % 360.0;
      if (d > 180.0) d -= 360.0;
      if (d < -180.0) d += 360.0;
      return d;
    },

    findCrossingTime(aroundMillis, targetDeg, searchDirection, maxSpanHours, stepMinutes, angleFn) {
      const spanH = maxSpanHours != null ? maxSpanHours : 40.0;
      const stepM = stepMinutes != null ? stepMinutes : 20.0;
      const stepMs = Math.round(stepM * 60000.0);
      const maxSteps = Math.trunc((spanH * 60.0) / stepM);
      let prevT = aroundMillis;
      let prevDiff = this._shortestSignedAngleDiff(angleFn(prevT), targetDeg);

      for (let i = 1; i <= maxSteps; i++) {
        const currT = aroundMillis + searchDirection * i * stepMs;
        const currDiff = this._shortestSignedAngleDiff(angleFn(currT), targetDeg);
        const crossed = searchDirection > 0
          ? (prevDiff <= 0.0 && currDiff >= 0.0 && Math.abs(currDiff - prevDiff) < 90.0)
          : (currDiff <= 0.0 && prevDiff >= 0.0 && Math.abs(prevDiff - currDiff) < 90.0);
        if (crossed) {
          let lo = Math.min(prevT, currT);
          let hi = Math.max(prevT, currT);
          for (let b = 0; b < 32; b++) {
            if (hi - lo <= 1000) break;
            const mid = Math.floor((lo + hi) / 2);
            const midDiff = this._shortestSignedAngleDiff(angleFn(mid), targetDeg);
            if (midDiff < 0.0) lo = mid; else hi = mid;
          }
          return Math.floor((lo + hi) / 2);
        }
        prevT = currT;
        prevDiff = currDiff;
      }
      return aroundMillis;
    },

    tithiIndexAt(epochMillis) {
      return floorMod(Math.floor(this.elongationDeg(epochMillis) / 12.0), 30) + 1;
    },

    computeTithiAt(epochMillis) {
      const elong = this.elongationDeg(epochMillis);
      const idx0 = floorMod(Math.floor(elong / 12.0), 30);
      const startDeg = idx0 * 12.0;
      const endDeg = normalizeDeg((idx0 + 1) * 12.0);
      const fn = (t) => this.elongationDeg(t);
      const startMs = this.findCrossingTime(epochMillis, startDeg, -1, 36.0, 12.0, fn);
      const endMs = this.findCrossingTime(epochMillis, endDeg, +1, 36.0, 12.0, fn);
      return {
        index: idx0 + 1,
        name: PanchangaNames.tithiFullName(idx0 + 1),
        startEpochMillis: startMs,
        endEpochMillis: endMs
      };
    },

    computeNakshatraAt(epochMillis) {
      const span = 360.0 / 27.0;
      const sidMoon = this.moonSiderealLongitude(epochMillis);
      const idx0 = floorMod(Math.floor(sidMoon / span), 27);
      const startDeg = idx0 * span;
      const endDeg = normalizeDeg((idx0 + 1) * span);
      const fn = (t) => this.moonSiderealLongitude(t);
      const startMs = this.findCrossingTime(epochMillis, startDeg, -1, 36.0, 12.0, fn);
      const endMs = this.findCrossingTime(epochMillis, endDeg, +1, 36.0, 12.0, fn);
      return {
        index: idx0 + 1,
        name: PanchangaNames.nakshatras[idx0],
        startEpochMillis: startMs,
        endEpochMillis: endMs
      };
    },

    computeYogaAt(epochMillis) {
      const span = 360.0 / 27.0;
      const yogaAngle = (t) => normalizeDeg(this.sunSiderealLongitude(t) + this.moonSiderealLongitude(t));
      const angle = yogaAngle(epochMillis);
      const idx0 = floorMod(Math.floor(angle / span), 27);
      const startDeg = idx0 * span;
      const endDeg = normalizeDeg((idx0 + 1) * span);
      const startMs = this.findCrossingTime(epochMillis, startDeg, -1, 36.0, 12.0, yogaAngle);
      const endMs = this.findCrossingTime(epochMillis, endDeg, +1, 36.0, 12.0, yogaAngle);
      return {
        index: idx0 + 1,
        name: PanchangaNames.yogas[idx0],
        startEpochMillis: startMs,
        endEpochMillis: endMs
      };
    },

    computeKaranaAt(epochMillis) {
      const elong = this.elongationDeg(epochMillis);
      const idx0 = floorMod(Math.floor(elong / 6.0), 60);
      const startDeg = idx0 * 6.0;
      const endDeg = normalizeDeg((idx0 + 1) * 6.0);
      const fn = (t) => this.elongationDeg(t);
      const startMs = this.findCrossingTime(epochMillis, startDeg, -1, 20.0, 10.0, fn);
      const endMs = this.findCrossingTime(epochMillis, endDeg, +1, 20.0, 10.0, fn);
      return {
        index: idx0 + 1,
        name: PanchangaNames.karanaName(idx0),
        startEpochMillis: startMs,
        endEpochMillis: endMs
      };
    },

    findSankrantiTime(approxMillis, rashiIndex0To11) {
      const targetDeg = floorMod(rashiIndex0To11, 12) * 30.0;
      const currentSid = this.sunSiderealLongitude(approxMillis);
      const diffDeg = this._shortestSignedAngleDiff(targetDeg, currentSid);
      const refinedApprox = approxMillis + Math.round((diffDeg / 0.9856) * MS_PER_DAY);
      return this.findCrossingTime(
        refinedApprox - 36 * 3600000,
        targetDeg,
        +1,
        80.0,
        60.0,
        (t) => this.sunSiderealLongitude(t)
      );
    },

    computeLunarMonth(epochMillis) {
      const elong = this.elongationDeg(epochMillis);
      const isShukla = elong < 180.0;
      const paksha = isShukla ? Paksha.SHUKLA : Paksha.KRISHNA;
      const fn = (t) => this.elongationDeg(t);

      const prevNewMoon = this.findCrossingTime(epochMillis, 0.0, -1, 32 * 24.0, 120.0, fn);
      const nextNewMoon = this.findCrossingTime(
        prevNewMoon + 25 * 86400000,
        0.0,
        +1,
        7 * 24.0,
        120.0,
        fn
      );

      const rashiAtPrevNm = floorMod(Math.floor(this.sunSiderealLongitude(prevNewMoon) / 30.0), 12);
      const rashiAtNextNm = floorMod(Math.floor(this.sunSiderealLongitude(nextNewMoon) / 30.0), 12);

      const rashiAdvance = floorMod(rashiAtNextNm - rashiAtPrevNm, 12);
      const isAdhika = rashiAdvance === 0;
      const isKshaya = rashiAdvance === 2;

      const amantaMonth1To12 = isAdhika
        ? (rashiAtNextNm % 12) + 1
        : (rashiAtNextNm === 0 ? 12 : rashiAtNextNm);

      const purnimantaMonth1To12 = (isAdhika || isShukla)
        ? amantaMonth1To12
        : (amantaMonth1To12 % 12) + 1;

      const baseName = PanchangaNames.lunarMonths[purnimantaMonth1To12 - 1];
      const finalName = isAdhika
        ? bText(`Adhika ${baseName.english}`, `अधिक ${baseName.nepali}`)
        : isKshaya
          ? bText(`Kshaya ${baseName.english}`, `क्षय ${baseName.nepali}`)
          : baseName;

      return {
        purnimantaIndex: purnimantaMonth1To12,
        amantaIndex: amantaMonth1To12,
        name: finalName,
        isAdhika,
        paksha,
        isKshaya
      };
    },

    suryaRashiAt(epochMillis) {
      const idx = floorMod(Math.floor(this.sunSiderealLongitude(epochMillis) / 30.0), 12);
      return PanchangaNames.rashis[idx];
    },

    chandraRashiAt(epochMillis) {
      const idx = floorMod(Math.floor(this.moonSiderealLongitude(epochMillis) / 30.0), 12);
      return PanchangaNames.rashis[idx];
    },

    ayanaAt(epochMillis) {
      const tropSun = this.sunTropicalLongitude(epochMillis);
      return (tropSun >= 270.0 || tropSun < 90.0)
        ? PanchangaNames.uttarayana
        : PanchangaNames.dakshinayana;
    },

    rituAt(bsMonth1To12) {
      let idx;
      if (bsMonth1To12 === 12 || bsMonth1To12 === 1) idx = 0;
      else if (bsMonth1To12 === 2 || bsMonth1To12 === 3) idx = 1;
      else if (bsMonth1To12 === 4 || bsMonth1To12 === 5) idx = 2;
      else if (bsMonth1To12 === 6 || bsMonth1To12 === 7) idx = 3;
      else if (bsMonth1To12 === 8 || bsMonth1To12 === 9) idx = 4;
      else idx = 5;
      return PanchangaNames.ritus[idx];
    },

    moonIllumination(epochMillis) {
      const elong = this.elongationDeg(epochMillis);
      const illumination = clamp((1.0 - cosd(elong)) / 2.0, 0.0, 1.0);
      const isWaxing = elong < 180.0;
      return { illumination, isWaxing };
    },

    computeMuhurtas(sunriseMillis, sunsetMillis, dayOfWeekZeroSun) {
      const dow = floorMod(dayOfWeekZeroSun, 7);
      const dinamana = Math.max(15, sunsetMillis - sunriseMillis);

      const rahuSlot = [7, 1, 6, 4, 5, 3, 2][dow];
      const yamaSlot = [4, 3, 2, 1, 0, 6, 5][dow];
      const gulikaSlot = [6, 5, 4, 3, 2, 1, 0][dow];

      const eighthStart = (slot) => sunriseMillis + Math.round((slot * dinamana) / 8.0);
      const eighthEnd = (slot) => slot === 7 ? sunsetMillis : sunriseMillis + Math.round(((slot + 1) * dinamana) / 8.0);

      const rahuStart = eighthStart(rahuSlot);
      const rahuEnd = eighthEnd(rahuSlot);
      const yamaStart = eighthStart(yamaSlot);
      const yamaEnd = eighthEnd(yamaSlot);
      const gulikaStart = eighthStart(gulikaSlot);
      const gulikaEnd = eighthEnd(gulikaSlot);

      const brahmaStart = sunriseMillis - 96 * 60000;
      const brahmaEnd = sunriseMillis - 48 * 60000;

      const abhijitStart = sunriseMillis + Math.round((7.0 * dinamana) / 15.0);
      const abhijitEnd = sunriseMillis + Math.round((8.0 * dinamana) / 15.0);

      const pradoshStart = sunsetMillis;
      const pradoshEnd = sunsetMillis + 144 * 60000;

      const abhijitOverlaps = [];
      if (rahuStart < abhijitEnd && rahuEnd > abhijitStart) abhijitOverlaps.push('Rahu Kaal');
      if (yamaStart < abhijitEnd && yamaEnd > abhijitStart) abhijitOverlaps.push('Yamaganda');
      if (gulikaStart < abhijitEnd && gulikaEnd > abhijitStart) abhijitOverlaps.push('Gulika Kaal');

      const abhijitIsAuspicious = dow !== 3;
      const abhijitNote = dow === 3
        ? `Avoided on Wednesday (overlaps ${abhijitOverlaps.join(' & ')})`
        : abhijitOverlaps.length > 0
          ? `Midday auspicious · Note: partially touches ${abhijitOverlaps.join(', ')}`
          : 'Midday auspicious window (centered on Solar Noon)';

      return [
        {
          title: bText('Brahma Muhurta', 'ब्रह्म मुहूर्त'),
          startEpochMillis: brahmaStart,
          endEpochMillis: brahmaEnd,
          isAuspicious: true,
          note: 'Pre-dawn meditation, prayer & study'
        },
        {
          title: bText('Abhijit Muhurta', 'अभिजित् मुहूर्त'),
          startEpochMillis: abhijitStart,
          endEpochMillis: abhijitEnd,
          isAuspicious: abhijitIsAuspicious,
          note: abhijitNote
        },
        {
          title: bText('Pradosha Kaal', 'प्रदोष काल'),
          startEpochMillis: pradoshStart,
          endEpochMillis: pradoshEnd,
          isAuspicious: true,
          note: 'Post-sunset Shiva & Lakshmi worship'
        },
        {
          title: bText('Rahu Kaal', 'राहु काल'),
          startEpochMillis: rahuStart,
          endEpochMillis: rahuEnd,
          isAuspicious: false,
          note: 'Avoid starting new ventures or journeys'
        },
        {
          title: bText('Yamaganda', 'यमगण्ड'),
          startEpochMillis: yamaStart,
          endEpochMillis: yamaEnd,
          isAuspicious: false,
          note: 'Inauspicious daytime segment'
        },
        {
          title: bText('Gulika Kaal', 'गुलिक काल'),
          startEpochMillis: gulikaStart,
          endEpochMillis: gulikaEnd,
          isAuspicious: false,
          note: 'Saturnine segment; avoid auspicious starts'
        }
      ].sort((a, b) => a.startEpochMillis - b.startEpochMillis);
    },

    computeDayAndNightChoghadiyas(
      sunriseMillis,
      sunsetMillis,
      nextSunriseMillis,
      dayOfWeekZeroSun,
      inauspiciousMuhurtas,
      karanaAtSunrise,
      nextKarana
    ) {
      const dow = floorMod(dayOfWeekZeroSun, 7);
      const dayStartIdx = DAY_CHOGHADIYA_START[dow];
      const nightStartIdx = NIGHT_CHOGHADIYA_START[dow];

      const dinamana = Math.max(8, sunsetMillis - sunriseMillis);
      const ratrimana = Math.max(8, nextSunriseMillis - sunsetMillis);
      const dayStep = dinamana / 8.0;
      const nightStep = ratrimana / 8.0;

      const bhadraKaranas = [karanaAtSunrise, nextKarana]
        .filter(k => k && k.name && k.name.english.startsWith('Vishti'));

      const overlapsInauspicious = (start, end) => {
        const warnings = [];
        for (let i = 0; i < inauspiciousMuhurtas.length; i++) {
          const m = inauspiciousMuhurtas[i];
          if (!m.isAuspicious && start < m.endEpochMillis && end > m.startEpochMillis) {
            warnings.push(m.title.english);
          }
        }
        if (bhadraKaranas.some(k => start < k.endEpochMillis && end > k.startEpochMillis)) {
          warnings.push('Bhadra (Vishti)');
        }
        return warnings;
      };

      const dayWindows = [];
      for (let slot = 0; slot < 8; slot++) {
        const start = sunriseMillis + Math.round(slot * dayStep);
        const end = slot === 7 ? sunsetMillis : sunriseMillis + Math.round((slot + 1) * dayStep);
        const type = CHOGHADIYA_SEQ[floorMod(dayStartIdx + slot, 7)];
        dayWindows.push({
          type,
          isAuspicious: type.isAuspicious,
          isDaytime: true,
          slotIndex: slot + 1,
          startEpochMillis: start,
          endEpochMillis: end,
          overlappingInauspicious: overlapsInauspicious(start, end)
        });
      }

      const nightWindows = [];
      for (let slot = 0; slot < 8; slot++) {
        const start = sunsetMillis + Math.round(slot * nightStep);
        const end = slot === 7 ? nextSunriseMillis : sunsetMillis + Math.round((slot + 1) * nightStep);
        const type = CHOGHADIYA_SEQ[floorMod(nightStartIdx - 2 * slot, 7)];
        nightWindows.push({
          type,
          isAuspicious: type.isAuspicious,
          isDaytime: false,
          slotIndex: slot + 1,
          startEpochMillis: start,
          endEpochMillis: end,
          overlappingInauspicious: overlapsInauspicious(start, end)
        });
      }

      return { dayWindows, nightWindows };
    },

    detectSpecialPanchangaYoga(dayOfWeekZeroSun, nakshatraIndex1To27) {
      const dow = floorMod(dayOfWeekZeroSun, 7);
      if (dow === 4 && nakshatraIndex1To27 === 8) {
        return bText('Guru Pushya Amrit Yoga', 'गुरु पुष्य अमृत योग');
      }
      if (dow === 0 && nakshatraIndex1To27 === 8) {
        return bText('Ravi Pushya Amrit Yoga', 'रवि पुष्य अमृत योग');
      }
      const sets = [
        [1, 8, 12, 13, 19, 21, 26],
        [4, 5, 8, 17, 22],
        [1, 3, 9, 26],
        [4, 5, 12, 13, 17],
        [1, 7, 8, 17, 27],
        [1, 7, 17, 22, 27],
        [4, 15, 22]
      ];
      if (sets[dow].indexOf(nakshatraIndex1To27) !== -1) {
        return bText('Sarvartha Siddhi Yoga', 'सर्वार्थ सिद्धि योग');
      }
      return null;
    },

    selectBestDaytimeSubhaSait(dayChoghadiyas) {
      const auspicious = dayChoghadiyas.filter(w => w.isAuspicious);
      if (!auspicious.length) return null;
      const rank = { AMRIT: 0, SHUBHA: 1, LABHA: 2, CHAR: 3 };
      return auspicious.slice().sort((a, b) => {
        const aHas = a.overlappingInauspicious.length > 0 ? 1 : 0;
        const bHas = b.overlappingInauspicious.length > 0 ? 1 : 0;
        if (aHas !== bHas) return aHas - bHas;
        if (a.overlappingInauspicious.length !== b.overlappingInauspicious.length) {
          return a.overlappingInauspicious.length - b.overlappingInauspicious.length;
        }
        const rA = rank[a.type.id] != null ? rank[a.type.id] : 99;
        const rB = rank[b.type.id] != null ? rank[b.type.id] : 99;
        if (rA !== rB) return rA - rB;
        return a.startEpochMillis - b.startEpochMillis;
      })[0];
    },

    computeCombinedShubhAshubhGuide(
      sunriseMillis,
      sunsetMillis,
      nextSunriseMillis,
      dayOfWeekZeroSun,
      dayChoghadiyas,
      nightChoghadiyas,
      karanaAtSunrise,
      nextKarana
    ) {
      const dow = floorMod(dayOfWeekZeroSun, 7);
      const dinamana = Math.max(15, sunsetMillis - sunriseMillis);
      const ratrimana = Math.max(15, nextSunriseMillis - sunsetMillis);

      // 1. Construct Daytime Muhurtas
      const abhijitIsAusp = dow !== 3; // Wednesday midday faces dosha
      const abhijit = {
        id: 'abhijit',
        title: bText('Abhijit Muhurta', 'अभिजित् मुहूर्त'),
        startEpochMillis: sunriseMillis + Math.round((7.0 * dinamana) / 15.0),
        endEpochMillis: sunriseMillis + Math.round((8.0 * dinamana) / 15.0),
        isAuspicious: abhijitIsAusp
      };
      const vijaya = {
        id: 'vijaya',
        title: bText('Vijaya Muhurta', 'विजय मुहूर्त'),
        startEpochMillis: sunriseMillis + Math.round((10.0 * dinamana) / 15.0),
        endEpochMillis: sunriseMillis + Math.round((11.0 * dinamana) / 15.0),
        isAuspicious: true
      };

      const rahuSlot = [7, 1, 6, 4, 5, 3, 2][dow];
      const yamaSlot = [4, 3, 2, 1, 0, 6, 5][dow];
      const gulikaSlot = [6, 5, 4, 3, 2, 1, 0][dow];
      const eighthStart = (s) => sunriseMillis + Math.round((s * dinamana) / 8.0);
      const eighthEnd = (s) => s === 7 ? sunsetMillis : sunriseMillis + Math.round(((s + 1) * dinamana) / 8.0);

      const rahu = {
        id: 'rahu',
        title: bText('Rahu Kaal', 'राहु काल'),
        startEpochMillis: eighthStart(rahuSlot),
        endEpochMillis: eighthEnd(rahuSlot),
        isAuspicious: false
      };
      const yama = {
        id: 'yamaganda',
        title: bText('Yamaganda', 'यमगण्ड'),
        startEpochMillis: eighthStart(yamaSlot),
        endEpochMillis: eighthEnd(yamaSlot),
        isAuspicious: false
      };
      const gulika = {
        id: 'gulika',
        title: bText('Gulika Kaal', 'गुलिक काल'),
        startEpochMillis: eighthStart(gulikaSlot),
        endEpochMillis: eighthEnd(gulikaSlot),
        isAuspicious: false
      };

      // Dur Muhurta slots (15-fold division of daytime)
      const durSlotsByDow = [
        [13],
        [7, 11],
        [3, 10],
        [7],
        [5, 6],
        [3, 8],
        [0, 1]
      ];
      const durMuhurtas = durSlotsByDow[dow].map((s, idx) => ({
        id: `dur_${idx}`,
        title: bText('Dur Muhurta', 'दुर्मुहूर्त'),
        startEpochMillis: sunriseMillis + Math.round((s * dinamana) / 15.0),
        endEpochMillis: sunriseMillis + Math.round(((s + 1) * dinamana) / 15.0),
        isAuspicious: false
      }));

      const bhadraKaranas = [karanaAtSunrise, nextKarana]
        .filter(k => k && k.name && k.name.english.startsWith('Vishti'))
        .map((k, idx) => ({
          id: `bhadra_${idx}`,
          title: bText('Bhadra (Vishti)', 'विष्टि (भद्रा)'),
          startEpochMillis: k.startEpochMillis,
          endEpochMillis: k.endEpochMillis,
          isAuspicious: false
        }));

      const dayMuhurtas = [abhijit, vijaya, rahu, yama, gulika, ...durMuhurtas, ...bhadraKaranas];

      // 2. Construct Nighttime Muhurtas
      const pradosha = {
        id: 'pradosha',
        title: bText('Pradosha Kaal', 'प्रदोष काल'),
        startEpochMillis: sunsetMillis,
        endEpochMillis: sunsetMillis + 144 * 60000,
        isAuspicious: true
      };
      const nishitha = {
        id: 'nishitha',
        title: bText('Nishitha Kaal', 'निशीथ काल'),
        startEpochMillis: sunsetMillis + Math.round((7.0 * ratrimana) / 15.0),
        endEpochMillis: sunsetMillis + Math.round((8.0 * ratrimana) / 15.0),
        isAuspicious: true
      };
      const brahmaNext = {
        id: 'brahma_next',
        title: bText('Brahma Muhurta', 'ब्रह्म मुहूर्त'),
        startEpochMillis: nextSunriseMillis - 96 * 60000,
        endEpochMillis: nextSunriseMillis - 48 * 60000,
        isAuspicious: true
      };
      const amritBelaNext = {
        id: 'amrit_bela',
        title: bText('Amrit Bela (Pratah)', 'अमृत बेला (प्रातः)'),
        startEpochMillis: nextSunriseMillis - 48 * 60000,
        endEpochMillis: nextSunriseMillis,
        isAuspicious: true
      };

      const nightMuhurtas = [pradosha, nishitha, brahmaNext, amritBelaNext, ...bhadraKaranas];

      // Helper to generate split intervals for a period
      const buildPeriodIntervals = (periodStart, periodEnd, choghadiyas, muhurtas, isDaytime) => {
        const boundsSet = new Set([periodStart, periodEnd]);
        choghadiyas.forEach(c => {
          boundsSet.add(Math.max(periodStart, Math.min(periodEnd, c.startEpochMillis)));
          boundsSet.add(Math.max(periodStart, Math.min(periodEnd, c.endEpochMillis)));
        });
        muhurtas.forEach(m => {
          boundsSet.add(Math.max(periodStart, Math.min(periodEnd, m.startEpochMillis)));
          boundsSet.add(Math.max(periodStart, Math.min(periodEnd, m.endEpochMillis)));
        });

        const sorted = Array.from(boundsSet).sort((a, b) => a - b);
        const cleanBounds = [];
        for (let i = 0; i < sorted.length; i++) {
          const pt = sorted[i];
          if (cleanBounds.length === 0 || (pt - cleanBounds[cleanBounds.length - 1]) >= 45000) {
            cleanBounds.push(pt);
          }
        }

        const rawList = [];
        for (let i = 0; i < cleanBounds.length - 1; i++) {
          const tA = cleanBounds[i];
          const tB = cleanBounds[i + 1];
          if (tB - tA < 60000) continue; // Skip sub-minute slivers
          const mid = Math.floor((tA + tB) / 2);

          const chog = choghadiyas.find(c => mid >= c.startEpochMillis && mid < c.endEpochMillis) || choghadiyas[0];
          const chogFav = chog.type.isAuspicious;

          const activeMuh = muhurtas.filter(m => mid >= m.startEpochMillis && mid < m.endEpochMillis);
          const favMuh = activeMuh.filter(m => m.isAuspicious);
          const unfavMuh = activeMuh.filter(m => !m.isAuspicious);
          const muhFav = favMuh.length > 0;
          const muhUnfav = unfavMuh.length > 0;

          // 5-Category Drik Ganita Combined Assessment
          let category;
          if (chogFav && muhFav && !muhUnfav) {
            category = ShubhAshubhCategory.EXCELLENT;
          } else if (chogFav && !muhFav && !muhUnfav) {
            category = ShubhAshubhCategory.GOOD;
          } else if ((!chogFav && chog.type.id === 'NEUTRAL') && muhFav && !muhUnfav) {
            category = ShubhAshubhCategory.GOOD;
          } else if ((chogFav && muhUnfav) || (!chogFav && muhFav)) {
            category = ShubhAshubhCategory.CONFLICTING;
          } else if (!chogFav && (muhUnfav || !muhFav)) {
            category = ShubhAshubhCategory.AVOID;
          } else {
            category = ShubhAshubhCategory.NEUTRAL;
          }

          // Distinct Muhurta label
          const seenTitles = new Set();
          const distinctMuh = [];
          for (let mIdx = 0; mIdx < activeMuh.length; mIdx++) {
            const mObj = activeMuh[mIdx];
            if (!seenTitles.has(mObj.title.english)) {
              seenTitles.add(mObj.title.english);
              distinctMuh.push(mObj);
            }
          }

          const muhLabel = distinctMuh.length > 0
            ? bText(
                distinctMuh.map(m => m.title.english).join(', '),
                distinctMuh.map(m => m.title.nepali).join(', ')
              )
            : bText('—', '—');

          rawList.push({
            startEpochMillis: tA,
            endEpochMillis: tB,
            durationMillis: tB - tA,
            choghadiya: chog,
            activeMuhurtas: distinctMuh,
            muhurtaLabel: muhLabel,
            category,
            isDaytime
          });
        }

        // Merge consecutive identical intervals
        if (rawList.length <= 1) return rawList;
        const merged = [rawList[0]];
        for (let i = 1; i < rawList.length; i++) {
          const prev = merged[merged.length - 1];
          const curr = rawList[i];
          if (
            prev.choghadiya.type.id === curr.choghadiya.type.id &&
            prev.muhurtaLabel.english === curr.muhurtaLabel.english &&
            prev.category.id === curr.category.id &&
            prev.isDaytime === curr.isDaytime
          ) {
            prev.endEpochMillis = curr.endEpochMillis;
            prev.durationMillis = prev.endEpochMillis - prev.startEpochMillis;
          } else {
            merged.push(curr);
          }
        }
        return merged;
      };

      const dayIntervals = buildPeriodIntervals(sunriseMillis, sunsetMillis, dayChoghadiyas, dayMuhurtas, true);
      const nightIntervals = buildPeriodIntervals(sunsetMillis, nextSunriseMillis, nightChoghadiyas, nightMuhurtas, false);
      const allIntervals = [...dayIntervals, ...nightIntervals];

      const counts = {
        excellent: allIntervals.filter(i => i.category.id === 'EXCELLENT').length,
        good: allIntervals.filter(i => i.category.id === 'GOOD').length,
        conflicting: allIntervals.filter(i => i.category.id === 'CONFLICTING').length,
        avoid: allIntervals.filter(i => i.category.id === 'AVOID').length,
        neutral: allIntervals.filter(i => i.category.id === 'NEUTRAL').length,
        dayExcellent: dayIntervals.filter(i => i.category.id === 'EXCELLENT').length,
        dayGood: dayIntervals.filter(i => i.category.id === 'GOOD').length,
        dayConflicting: dayIntervals.filter(i => i.category.id === 'CONFLICTING').length,
        dayAvoid: dayIntervals.filter(i => i.category.id === 'AVOID').length,
        dayNeutral: dayIntervals.filter(i => i.category.id === 'NEUTRAL').length,
        nightExcellent: nightIntervals.filter(i => i.category.id === 'EXCELLENT').length,
        nightGood: nightIntervals.filter(i => i.category.id === 'GOOD').length,
        nightConflicting: nightIntervals.filter(i => i.category.id === 'CONFLICTING').length,
        nightAvoid: nightIntervals.filter(i => i.category.id === 'AVOID').length,
        nightNeutral: nightIntervals.filter(i => i.category.id === 'NEUTRAL').length
      };

      return {
        dayIntervals,
        nightIntervals,
        allIntervals,
        counts
      };
    }
  };

  // ---------------------------------------------------------------------------
  // Vikram Samvat 2000–2100 BS Calendar
  // ---------------------------------------------------------------------------

  const KTM_REF_CITY = {
    id: 'ktm',
    englishName: 'Kathmandu',
    nepaliName: 'काठमाडौँ',
    regionLabel: 'Nepal · UTC+5:45',
    latitude: 27.7172,
    longitude: 85.3240,
    timeZoneId: 'Asia/Kathmandu',
    isDefault: true
  };

  const VikramSamvatCalendar = (function () {
    const MIN_BS_YEAR = 2000;
    const MAX_BS_YEAR = 2100;
    const EPOCH_AD = { year: 1943, month: 4, day: 14 };
    const EPOCH_JDN = DrikGanitaEngine.adToJdn(EPOCH_AD);

    let _yearMonthDays = null;
    let _yearStartJdn = null;
    let _maxSupportedJdn = null;
    let _maxAdDate = null;

    function sankrantiStartJdn(bsYear, month1To12) {
      if (bsYear === MIN_BS_YEAR && month1To12 === 1) return EPOCH_JDN;
      const rashiIdx = month1To12 - 1;
      const approxAdYear = bsYear - 57 + (month1To12 >= 10 ? 1 : 0);
      const approxAdMonth = ((month1To12 + 2) % 12) + 1;
      const approxDate = { year: approxAdYear, month: approxAdMonth, day: 15 };
      const approxMillis = DrikGanitaEngine.localMidnightMillis(approxDate, KTM_REF_CITY) + 12 * 3600000;

      const sankrantiMs = DrikGanitaEngine.findSankrantiTime(approxMillis, rashiIdx);
      const ktmOffsetMs = (5 * 60 + 45) * 60000;
      const ktmLocalMs = sankrantiMs + ktmOffsetMs;
      const ktmMidnightDayIndex = Math.floor(ktmLocalMs / 86400000.0);
      const timeOfDayMinutes = (ktmLocalMs - ktmMidnightDayIndex * 86400000) / 60000.0;

      const sankrantiJdn = ktmMidnightDayIndex + 2440588;
      return timeOfDayMinutes >= 21 * 60 + 40 ? sankrantiJdn + 1 : sankrantiJdn;
    }

    function ensureInit() {
      if (_yearMonthDays !== null) return;
      const totalYears = MAX_BS_YEAR - MIN_BS_YEAR + 1;
      const monthStarts = new Int32Array(totalYears * 12 + 1);
      let cursor = 0;
      for (let y = MIN_BS_YEAR; y <= MAX_BS_YEAR; y++) {
        for (let m = 1; m <= 12; m++) {
          monthStarts[cursor++] = sankrantiStartJdn(y, m);
        }
      }
      monthStarts[cursor] = sankrantiStartJdn(MAX_BS_YEAR + 1, 1);

      _yearMonthDays = new Array(totalYears);
      _yearStartJdn = new Int32Array(totalYears);
      let idx = 0;
      let jdn = EPOCH_JDN;
      for (let yi = 0; yi < totalYears; yi++) {
        const arr = new Int32Array(12);
        let yearSum = 0;
        for (let m = 0; m < 12; m++) {
          const len = clamp(monthStarts[idx + 1] - monthStarts[idx], 29, 32);
          arr[m] = len;
          yearSum += len;
          idx++;
        }
        _yearMonthDays[yi] = arr;
        _yearStartJdn[yi] = jdn;
        jdn += yearSum;
      }
      _maxSupportedJdn = jdn - 1;
      _maxAdDate = DrikGanitaEngine.jdnToAd(_maxSupportedJdn);
    }

    return {
      MIN_BS_YEAR,
      MAX_BS_YEAR,
      minAdDate: EPOCH_AD,
      get maxAdDate() { ensureInit(); return _maxAdDate; },
      get epochJdn() { return EPOCH_JDN; },
      get maxSupportedJdn() { ensureInit(); return _maxSupportedJdn; },

      daysInMonth(bsYear, bsMonth) {
        ensureInit();
        if (typeof bsYear !== 'number' || !Number.isInteger(bsYear) || bsYear < MIN_BS_YEAR || bsYear > MAX_BS_YEAR) {
          throw new Error(`BS year ${bsYear} out of 2000..2100`);
        }
        if (typeof bsMonth !== 'number' || !Number.isInteger(bsMonth) || bsMonth < 1 || bsMonth > 12) {
          throw new Error(`BS month ${bsMonth} out of 1..12`);
        }
        return _yearMonthDays[bsYear - MIN_BS_YEAR][bsMonth - 1];
      },

      daysInYear(bsYear) {
        ensureInit();
        if (typeof bsYear !== 'number' || !Number.isInteger(bsYear) || bsYear < MIN_BS_YEAR || bsYear > MAX_BS_YEAR) {
          throw new Error(`BS year ${bsYear} out of 2000..2100`);
        }
        const arr = _yearMonthDays[bsYear - MIN_BS_YEAR];
        let s = 0;
        for (let i = 0; i < 12; i++) s += arr[i];
        return s;
      },

      isValidBsDate(bs) {
        if (!bs) return false;
        if (typeof bs.year !== 'number' || !Number.isInteger(bs.year) || bs.year < MIN_BS_YEAR || bs.year > MAX_BS_YEAR) return false;
        if (typeof bs.month !== 'number' || !Number.isInteger(bs.month) || bs.month < 1 || bs.month > 12) return false;
        if (typeof bs.day !== 'number' || !Number.isInteger(bs.day)) return false;
        return bs.day >= 1 && bs.day <= this.daysInMonth(bs.year, bs.month);
      },

      bsToAd(bs) {
        ensureInit();
        if (!this.isValidBsDate(bs)) throw new Error(`Invalid BS date: ${JSON.stringify(bs)}`);
        let jdn = _yearStartJdn[bs.year - MIN_BS_YEAR];
        const months = _yearMonthDays[bs.year - MIN_BS_YEAR];
        for (let m = 0; m < bs.month - 1; m++) jdn += months[m];
        jdn += bs.day - 1;
        return DrikGanitaEngine.jdnToAd(jdn);
      },

      adToBs(ad) {
        ensureInit();
        const jdn = DrikGanitaEngine.adToJdn(ad);
        if (jdn < EPOCH_JDN || jdn > _maxSupportedJdn) {
          throw new Error(`Gregorian date ${BsCalendarNames.formatAdIso(ad)} is outside 2000–2100 BS`);
        }
        let lo = 0, hi = _yearStartJdn.length - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >>> 1;
          if (_yearStartJdn[mid] <= jdn) lo = mid + 1; else hi = mid - 1;
        }
        const yearIdx = clamp(hi, 0, _yearStartJdn.length - 1);
        let remaining = jdn - _yearStartJdn[yearIdx];
        const months = _yearMonthDays[yearIdx];
        let monthIdx = 0;
        while (monthIdx < 11 && remaining >= months[monthIdx]) {
          remaining -= months[monthIdx];
          monthIdx++;
        }
        return { year: MIN_BS_YEAR + yearIdx, month: monthIdx + 1, day: remaining + 1 };
      },

      isAdInSupportedRange(ad) {
        ensureInit();
        const jdn = DrikGanitaEngine.adToJdn(ad);
        return jdn >= EPOCH_JDN && jdn <= _maxSupportedJdn;
      },

      addDays(bsDate, deltaDays) {
        ensureInit();
        const jdn = DrikGanitaEngine.adToJdn(this.bsToAd(bsDate)) + deltaDays;
        const clamped = clamp(jdn, EPOCH_JDN, _maxSupportedJdn);
        return this.adToBs(DrikGanitaEngine.jdnToAd(clamped));
      },

      validateBsDate(year, month, day) {
        if (!Number.isInteger(year) || year < MIN_BS_YEAR || year > MAX_BS_YEAR) {
          return { valid: false, message: `BS year must be between ${MIN_BS_YEAR} and ${MAX_BS_YEAR}.` };
        }
        if (!Number.isInteger(month) || month < 1 || month > 12) {
          return { valid: false, message: 'Month must be between 1 and 12.' };
        }
        const maxDay = this.daysInMonth(year, month);
        if (!Number.isInteger(day) || day < 1 || day > maxDay) {
          return { valid: false, message: `${BsCalendarNames.monthEnglish(month)} ${year} BS has ${maxDay} days.` };
        }
        return { valid: true, date: { year, month, day } };
      },

      validateAdDate(year, month, day) {
        if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) {
          return { valid: false, message: 'Enter a valid Gregorian date.' };
        }
        const candidate = { year, month, day };
        const jdn = DrikGanitaEngine.adToJdn(candidate);
        const check = DrikGanitaEngine.jdnToAd(jdn);
        if (check.year !== year || check.month !== month || check.day !== day) {
          return { valid: false, message: `Invalid Gregorian date: ${BsCalendarNames.formatAdIso(candidate)}.` };
        }
        if (!this.isAdInSupportedRange(candidate)) {
          return {
            valid: false,
            message: `Supported range: ${BsCalendarNames.formatAdIso(this.minAdDate)} to ${BsCalendarNames.formatAdIso(this.maxAdDate)}.`
          };
        }
        return { valid: true, date: candidate };
      },

      todayBs(city, nowMillis) {
        const now = nowMillis != null ? nowMillis : Date.now();
        const adToday = DrikGanitaEngine.localDateInCity(now, city);
        if (this.isAdInSupportedRange(adToday)) return this.adToBs(adToday);
        if (DrikGanitaEngine.adToJdn(adToday) < EPOCH_JDN) return { year: MIN_BS_YEAR, month: 1, day: 1 };
        return { year: MAX_BS_YEAR, month: 12, day: this.daysInMonth(MAX_BS_YEAR, 12) };
      }
    };
  })();

  // ---------------------------------------------------------------------------
  // Nepal Festival Resolver
  // ---------------------------------------------------------------------------

  const EKADASHI_SHUKLA = [
    bText('Mohini Ekadashi', 'मोहिनी एकादशी'),
    bText('Nirjala Ekadashi', 'निर्जला एकादशी'),
    bText('Harishayani Ekadashi', 'हरिशयनी एकादशी'),
    bText('Putrada Ekadashi', 'पुत्रदा एकादशी'),
    bText('Parivartini Ekadashi', 'परिवर्तिनी एकादशी'),
    bText('Papankusha Ekadashi', 'पापाङ्कुशा एकादशी'),
    bText('Haribodhini Ekadashi', 'हरिबोधिनी एकादशी'),
    bText('Mokshada Ekadashi', 'मोक्षदा एकादशी'),
    bText('Poush Putrada Ekadashi', 'पौष पुत्रदा एकादशी'),
    bText('Jaya Ekadashi', 'जया एकादशी'),
    bText('Amalaki Ekadashi', 'आमलकी एकादशी'),
    bText('Kamada Ekadashi', 'कामदा एकादशी')
  ];

  const EKADASHI_KRISHNA = [
    bText('Varuthini Ekadashi', 'वरुथिनी एकादशी'),
    bText('Apara Ekadashi', 'अपरा एकादशी'),
    bText('Yogini Ekadashi', 'योगिनी एकादशी'),
    bText('Kamika Ekadashi', 'कामिका एकादशी'),
    bText('Aja Ekadashi', 'अजा एकादशी'),
    bText('Indira Ekadashi', 'इन्दिरा एकादशी'),
    bText('Rama Ekadashi', 'रमा एकादशी'),
    bText('Utpanna Ekadashi', 'उत्पन्ना एकादशी'),
    bText('Saphala Ekadashi', 'सफला एकादशी'),
    bText('Shattila Ekadashi', 'षट्तिला एकादशी'),
    bText('Vijaya Ekadashi', 'विजया एकादशी'),
    bText('Papamochani Ekadashi', 'पापमोचनी एकादशी')
  ];

  const NepalFestivalResolver = {
    resolveForDay(bsDate, adDate, city, dayOfWeekZeroSun, sunriseMillis, sunsetMillis, tithiAtSunrise, lunarMonth, nextSunriseMillis) {
      const list = [];
      const jdn = DrikGanitaEngine.adToJdn(adDate);
      const prevAd = DrikGanitaEngine.jdnToAd(jdn - 1);
      const prevSun = DrikGanitaEngine.sunriseAndSunset(prevAd, city);
      const resolvedNextSunrise = nextSunriseMillis != null
        ? nextSunriseMillis
        : DrikGanitaEngine.sunriseAndSunset(DrikGanitaEngine.jdnToAd(jdn + 1), city).sunriseMillis;

      const madhyahnaMillis = sunriseMillis + Math.floor((sunsetMillis - sunriseMillis) / 2);
      const pradoshMidMillis = sunsetMillis + 48 * 60000;
      const nishithaMidMillis = sunsetMillis + Math.floor((resolvedNextSunrise - sunsetMillis) / 2);

      const prevMadhyahnaMillis = prevSun.sunriseMillis + Math.floor((prevSun.sunsetMillis - prevSun.sunriseMillis) / 2);
      const prevPradoshMidMillis = prevSun.sunsetMillis + 48 * 60000;
      const prevNishithaMidMillis = prevSun.sunsetMillis + Math.floor((sunriseMillis - prevSun.sunsetMillis) / 2);

      const tithiNo = tithiAtSunrise.index;
      const prevSunriseTithi = DrikGanitaEngine.tithiIndexAt(prevSun.sunriseMillis);
      const nextSunriseTithi = DrikGanitaEngine.tithiIndexAt(resolvedNextSunrise);

      const monthIdx = lunarMonth.purnimantaIndex;
      const isAdhika = lunarMonth.isAdhika;

      const prevOf = (t) => (t === 1 ? 30 : t - 1);
      const nextOf = (t) => (t === 30 ? 1 : t + 1);

      const isSunriseTithiOnce = (targetTithi) => {
        const activeOnce = tithiNo === targetTithi && prevSunriseTithi !== targetTithi;
        const isKshaya = tithiNo === prevOf(targetTithi) && nextSunriseTithi === nextOf(targetTithi);
        return activeOnce || isKshaya;
      };

      const isSunriseMonthTithiOnce = (targetMonth, targetTithi) => {
        const activeOnce = monthIdx === targetMonth && tithiNo === targetTithi && prevSunriseTithi !== targetTithi;
        const kshayaMonth = targetTithi === 16 ? (monthIdx % 12) + 1 : monthIdx;
        const isKshaya = kshayaMonth === targetMonth && tithiNo === prevOf(targetTithi) && nextSunriseTithi === nextOf(targetTithi);
        return activeOnce || isKshaya;
      };

      const isRitualPointOnce = (todayT, prevT, targetT) => todayT === targetT && prevT !== targetT;

      // 1. Solar Sankrantis & Fixed Solar Observances
      if (bsDate.day === 1) {
        if (bsDate.month === 1) {
          list.push({
            id: 'sankranti_mesha',
            name: bText('Nepali New Year · Mesha Sankranti', 'नयाँ वर्ष · मेष सङ्क्रान्ति'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Solar ingress into Mesha (Baisakh 1 · Bisket Jatra)',
            isPublicHolidayInNepal: true
          });
        } else if (bsDate.month === 4) {
          list.push({
            id: 'sankranti_karkata',
            name: bText('Saune Sankranti (Luto Phalne)', 'साउने सङ्क्रान्ति'),
            category: ObservanceCategory.SANKRANTI,
            ruleDescription: 'Solar ingress into Karkata · Dakshinayana begins',
            isPublicHolidayInNepal: false
          });
        } else if (bsDate.month === 6) {
          list.push({
            id: 'sankranti_kanya',
            name: bText('Ashwin Sankranti · Vishwakarma Puja', 'असोज सङ्क्रान्ति · विश्वकर्मा पूजा'),
            category: ObservanceCategory.SANKRANTI,
            ruleDescription: 'Solar ingress into Kanya Rashi',
            isPublicHolidayInNepal: false
          });
        } else if (bsDate.month === 10) {
          list.push({
            id: 'sankranti_makara',
            name: bText('Maghe Sankranti · Makar Sankranti', 'माघे सङ्क्रान्ति · मकर सङ्क्रान्ति'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Solar ingress into Makara · Uttarayana Punyakala',
            isPublicHolidayInNepal: true
          });
        } else {
          list.push({
            id: `sankranti_${bsDate.month}`,
            name: bText(`${BsCalendarNames.monthEnglish(bsDate.month)} Sankranti`, `${BsCalendarNames.monthNepali(bsDate.month)} सङ्क्रान्ति`),
            category: ObservanceCategory.SANKRANTI,
            ruleDescription: `Solar transition into ${PanchangaNames.rashis[bsDate.month - 1].english}`,
            isPublicHolidayInNepal: false
          });
        }
      }

      if (bsDate.month === 4 && dayOfWeekZeroSun === 1) {
        list.push({
          id: `shrawan_sombar_${bsDate.day}`,
          name: bText('Shrawan Sombar Vrat', 'साउने सोमवार व्रत'),
          category: ObservanceCategory.EKADASHI_VRAT,
          ruleDescription: 'Sacred Monday fasting in solar Shrawan',
          isPublicHolidayInNepal: false
        });
      }

      if (bsDate.month === 9 && bsDate.day === 15) {
        list.push({
          id: 'tamu_lhosar',
          name: bText('Tamu Lhosar', 'तमु ल्होसार'),
          category: ObservanceCategory.MAJOR_PARVA,
          ruleDescription: 'Gurung New Year observed on Poush 15',
          isPublicHolidayInNepal: true
        });
      }

      // 2. Ekadashi Vrat
      if (isSunriseTithiOnce(11)) {
        const ekaName = isAdhika
          ? bText('Padmini Ekadashi (Adhika)', 'पद्मिनी एकादशी (अधिक)')
          : EKADASHI_SHUKLA[monthIdx - 1];
        const isMajor = !isAdhika && (monthIdx === 3 || monthIdx === 7);
        list.push({
          id: `ekadashi_s_${monthIdx}_${isAdhika}`,
          name: ekaName,
          category: isMajor ? ObservanceCategory.MAJOR_PARVA : ObservanceCategory.EKADASHI_VRAT,
          ruleDescription: 'Shukla Ekadashi active at local sunrise',
          isPublicHolidayInNepal: false
        });
      } else if (isSunriseTithiOnce(26)) {
        const ekaName = isAdhika
          ? bText('Parama Ekadashi (Adhika)', 'परमा एकादशी (अधिक)')
          : EKADASHI_KRISHNA[monthIdx - 1];
        list.push({
          id: `ekadashi_k_${monthIdx}_${isAdhika}`,
          name: ekaName,
          category: ObservanceCategory.EKADASHI_VRAT,
          ruleDescription: 'Krishna Ekadashi active at local sunrise',
          isPublicHolidayInNepal: false
        });
      }

      // 3. Purnima & Aunsi
      if (isSunriseTithiOnce(15)) {
        let purnimaObs;
        if (isAdhika) {
          purnimaObs = {
            id: 'purnima_adhika',
            name: bText('Adhika Purnima', 'अधिक पूर्णिमा'),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'Full Moon of Purushottama (Adhika) Masa',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 1) {
          purnimaObs = {
            id: 'buddha_jayanti',
            name: bText('Buddha Jayanti · Ubhauli Parva', 'बुद्ध जयन्ती · उभौली पर्व'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Baisakh Shukla Purnima',
            isPublicHolidayInNepal: true
          };
        } else if (monthIdx === 3) {
          purnimaObs = {
            id: 'guru_purnima',
            name: bText('Guru Purnima · Vyas Jayanti', 'गुरु पूर्णिमा · व्यास जयन्ती'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashadh Shukla Purnima',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 4) {
          purnimaObs = {
            id: 'janai_purnima',
            name: bText('Janai Purnima · Rakshya Bandhan', 'जनै पूर्णिमा · रक्षाबन्धन'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Shrawan Shukla Purnima · Kwati Punhi',
            isPublicHolidayInNepal: true
          };
        } else if (monthIdx === 6) {
          purnimaObs = {
            id: 'kojagrat_purnima',
            name: bText('Kojagrat Purnima', 'कोजाग्रत पूर्णिमा'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Purnima · Dashain Concludes',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 8) {
          purnimaObs = {
            id: 'yomari_punhi',
            name: bText('Yomari Punhi · Udhauli Parva', 'योमरी पुन्हि · उधौली पर्व'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Mangsir Shukla Purnima · Dhanya Purnima',
            isPublicHolidayInNepal: true
          };
        } else if (monthIdx === 9) {
          purnimaObs = {
            id: 'swasthani_start',
            name: bText('Poush Purnima · Swasthani Begins', 'पौष पूर्णिमा · स्वस्थानी आरम्भ'),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'Poush Shukla Purnima',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 10) {
          purnimaObs = {
            id: 'swasthani_end',
            name: bText('Magh Purnima · Swasthani Samapti', 'माघ पूर्णिमा · स्वस्थानी समाप्ति'),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'Magh Shukla Purnima',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 11) {
          purnimaObs = {
            id: 'fagu_purnima',
            name: bText('Fagu Purnima (Holi)', 'फागु पूर्णिमा (होली)'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Falgun Shukla Purnima',
            isPublicHolidayInNepal: true
          };
        } else {
          purnimaObs = {
            id: `purnima_${monthIdx}`,
            name: bText(`${PanchangaNames.lunarMonths[monthIdx - 1].english} Purnima`, `${PanchangaNames.lunarMonths[monthIdx - 1].nepali} पूर्णिमा`),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'Full Moon active at local sunrise',
            isPublicHolidayInNepal: false
          };
        }
        list.push(purnimaObs);
      }

      if (isSunriseTithiOnce(30) && !isAdhika) {
        let aunsiObs = null;
        if (monthIdx === 1) {
          aunsiObs = {
            id: 'matatirtha_aunsi',
            name: bText("Matatirtha Aunsi (Mother's Day)", 'मातातीर्थ औँसी (आमाको मुख हेर्ने दिन)'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Baisakh Krishna Aunsi',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 5) {
          aunsiObs = {
            id: 'kushe_aunsi',
            name: bText("Kushe Aunsi · Gokarna Aunsi (Father's Day)", 'कुशे औँसी · बुबाको मुख हेर्ने दिन'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Krishna Aunsi',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 6) {
          aunsiObs = {
            id: 'pitri_visarjan',
            name: bText('Sorha Shraddha Samapti · Aunsi', 'सोह्र श्राद्ध समाप्ति · औँसी'),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'Ashwin Krishna Aunsi',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx === 12) {
          aunsiObs = {
            id: 'ghode_jatra',
            name: bText('Ghode Jatra · Chaitra Aunsi', 'घोडे जात्रा · चैत्र औँसी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Chaitra Krishna Aunsi',
            isPublicHolidayInNepal: false
          };
        } else if (monthIdx !== 7) {
          aunsiObs = {
            id: `aunsi_${monthIdx}`,
            name: bText(`${PanchangaNames.lunarMonths[monthIdx - 1].english} Aunsi`, `${PanchangaNames.lunarMonths[monthIdx - 1].nepali} औँसी`),
            category: ObservanceCategory.PURNIMA_AUNSI,
            ruleDescription: 'New Moon (Amavasya) at local sunrise',
            isPublicHolidayInNepal: false
          };
        }
        if (aunsiObs) list.push(aunsiObs);
      }

      // 4. Major Nepali Festivals (Non-Adhika Nija Masa)
      if (!isAdhika) {
        const tithiAtMadhyahna = DrikGanitaEngine.tithiIndexAt(madhyahnaMillis);
        const prevTithiAtMadhyahna = DrikGanitaEngine.tithiIndexAt(prevMadhyahnaMillis);
        const tithiAtPradosh = DrikGanitaEngine.tithiIndexAt(pradoshMidMillis);
        const prevTithiAtPradosh = DrikGanitaEngine.tithiIndexAt(prevPradoshMidMillis);
        const tithiAtNishitha = DrikGanitaEngine.tithiIndexAt(nishithaMidMillis);
        const prevTithiAtNishitha = DrikGanitaEngine.tithiIndexAt(prevNishithaMidMillis);

        if (isRitualPointOnce(tithiAtPradosh, prevTithiAtPradosh, 13) ||
            isRitualPointOnce(tithiAtPradosh, prevTithiAtPradosh, 28)) {
          list.push({
            id: `pradosh_${monthIdx}_${tithiAtPradosh}`,
            name: bText('Pradosh Vrat', 'प्रदोष व्रत'),
            category: ObservanceCategory.EKADASHI_VRAT,
            ruleDescription: 'Trayodashi prevailing during evening Pradosha Kaal',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(1, 3)) {
          list.push({
            id: 'akshaya_tritiya',
            name: bText('Akshaya Tritiya', 'अक्षय तृतीया'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Baisakh Shukla Tritiya · Jau ko Satu',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(4, 5)) {
          list.push({
            id: 'nag_panchami',
            name: bText('Nag Panchami', 'नाग पञ्चमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Shrawan Shukla Panchami',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(5, 16)) {
          list.push({
            id: 'gai_jatra',
            name: bText('Gai Jatra (Saparu)', 'गाई जात्रा (सापारु)'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Krishna Pratipada',
            isPublicHolidayInNepal: false
          });
        }
        if (monthIdx === 5 && isRitualPointOnce(tithiAtNishitha, prevTithiAtNishitha, 23)) {
          list.push({
            id: 'krishna_janmashtami',
            name: bText('Shree Krishna Janmashtami', 'श्रीकृष्ण जन्माष्टमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Krishna Ashtami prevailing at local Nishitha (midnight)',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(5, 3)) {
          list.push({
            id: 'haritalika_teej',
            name: bText('Haritalika Teej', 'हरितालिका तीज'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Shukla Tritiya',
            isPublicHolidayInNepal: true
          });
        }
        if (monthIdx === 5 && isRitualPointOnce(tithiAtMadhyahna, prevTithiAtMadhyahna, 4)) {
          list.push({
            id: 'ganesh_chaturthi',
            name: bText('Ganesh Chaturthi · Chatha', 'गणेश चतुर्थी · चथा'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Shukla Chaturthi at local Madhyahna',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(5, 5)) {
          list.push({
            id: 'rishi_panchami',
            name: bText('Rishi Panchami', 'ऋषि पञ्चमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Shukla Panchami',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(5, 14)) {
          list.push({
            id: 'indra_jatra',
            name: bText('Indra Jatra · Ananta Chaturdashi', 'इन्द्रजात्रा · अनन्त चतुर्दशी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Bhadra Shukla Chaturdashi',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(6, 16)) {
          list.push({
            id: 'sorha_shraddha_start',
            name: bText('Sorha Shraddha Begins', 'सोह्र श्राद्ध आरम्भ'),
            category: ObservanceCategory.EKADASHI_VRAT,
            ruleDescription: 'Ashwin Krishna Pratipada · Pitri Paksha',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(6, 1)) {
          list.push({
            id: 'ghatasthapana',
            name: bText('Ghatasthapana · Dashain Begins', 'घटस्थापना · बडादशैँ सुरु'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Pratipada',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(6, 7)) {
          list.push({
            id: 'phulpati',
            name: bText('Phulpati (Dashain Saptami)', 'फूलपाती'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Saptami',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(6, 8)) {
          list.push({
            id: 'maha_ashtami',
            name: bText('Maha Ashtami · Kalratri', 'महाष्टमी · कालरात्रि'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Ashtami',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(6, 9)) {
          list.push({
            id: 'maha_navami',
            name: bText('Maha Navami', 'महानवमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Navami',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(6, 10)) {
          list.push({
            id: 'bijaya_dashami',
            name: bText('Bijaya Dashami (Dashain Tika)', 'विजया दशमी (टीका)'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Ashwin Shukla Dashami (Shravana Yoga)',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(7, 28)) {
          list.push({
            id: 'kag_tihar',
            name: bText('Kag Tihar · Dhanteras', 'काग तिहार · धनतेरस'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Krishna Trayodashi',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(7, 29)) {
          list.push({
            id: 'kukur_tihar',
            name: bText('Kukur Tihar · Naraka Chaturdashi', 'कुकुर तिहार · नरक चतुर्दशी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Krishna Chaturdashi',
            isPublicHolidayInNepal: false
          });
        }
        if (monthIdx === 7 && isRitualPointOnce(tithiAtPradosh, prevTithiAtPradosh, 30)) {
          list.push({
            id: 'laxmi_puja',
            name: bText('Laxmi Puja · Gai Tihar · Dipawali', 'लक्ष्मी पूजा · गाई तिहार · दीपावली'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Krishna Aunsi prevailing at local Pradosha Kaal',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(7, 1)) {
          list.push({
            id: 'govardhan_puja',
            name: bText('Govardhan Puja · Mha Puja · Nepal Samvat', 'गोवर्द्धन पूजा · म्हः पूजा · नेपाल संवत्'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Shukla Pratipada',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(7, 2)) {
          list.push({
            id: 'bhai_tika',
            name: bText('Bhai Tika (Kija Puja)', 'भाइटीका (किजा पूजा)'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Shukla Dwitiya',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(7, 6)) {
          list.push({
            id: 'chhath_parva',
            name: bText('Chhath Parva', 'छठ पर्व'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Kartik Shukla Shashthi · Sandhya Arghya',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(8, 5)) {
          list.push({
            id: 'bibaha_panchami',
            name: bText('Bibaha Panchami', 'विवाह पञ्चमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Mangsir Shukla Panchami (Janakpur)',
            isPublicHolidayInNepal: false
          });
        }
        if (isSunriseMonthTithiOnce(10, 1)) {
          list.push({
            id: 'sonam_lhosar',
            name: bText('Sonam Lhosar', 'सोनाम ल्होसार'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Magh Shukla Pratipada · Tamang New Year',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(10, 5)) {
          list.push({
            id: 'saraswati_puja',
            name: bText('Basanta Panchami · Saraswati Puja', 'बसन्त पञ्चमी · सरस्वती पूजा'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Magh Shukla Panchami',
            isPublicHolidayInNepal: true
          });
        }
        if (monthIdx === 11 && isRitualPointOnce(tithiAtNishitha, prevTithiAtNishitha, 29)) {
          list.push({
            id: 'maha_shivaratri',
            name: bText('Maha Shivaratri', 'महाशिवरात्रि'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Falgun Krishna Chaturdashi prevailing at local Nishitha (midnight)',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(11, 1)) {
          list.push({
            id: 'gyalpo_lhosar',
            name: bText('Gyalpo Lhosar', 'ग्याल्पो ल्होसार'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Falgun Shukla Pratipada · Sherpa New Year',
            isPublicHolidayInNepal: true
          });
        }
        if (isSunriseMonthTithiOnce(12, 8)) {
          list.push({
            id: 'chaite_dashain',
            name: bText('Chaite Dashain', 'चैते दशैँ'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Chaitra Shukla Ashtami',
            isPublicHolidayInNepal: false
          });
        }
        if (monthIdx === 12 && isRitualPointOnce(tithiAtMadhyahna, prevTithiAtMadhyahna, 9)) {
          list.push({
            id: 'ram_navami',
            name: bText('Shree Ram Navami', 'श्रीराम नवमी'),
            category: ObservanceCategory.MAJOR_PARVA,
            ruleDescription: 'Chaitra Shukla Navami prevailing at local Madhyahna',
            isPublicHolidayInNepal: true
          });
        }
      }

      return list;
    }
  };

  // ---------------------------------------------------------------------------
  // Panchanga Repository (LRU-cached snapshots, multi-city, grid, festivals)
  // ---------------------------------------------------------------------------

  class LruCache {
    constructor(maxEntries) {
      this.maxEntries = maxEntries;
      this.map = new Map();
    }
    get(key) {
      if (!this.map.has(key)) return undefined;
      const v = this.map.get(key);
      this.map.delete(key);
      this.map.set(key, v);
      return v;
    }
    put(key, value) {
      if (this.map.has(key)) this.map.delete(key);
      else if (this.map.size >= this.maxEntries) {
        const firstKey = this.map.keys().next().value;
        this.map.delete(firstKey);
      }
      this.map.set(key, value);
    }
  }

  class PanchangaRepository {
    constructor() {
      this.snapshotCache = new LruCache(1600);
      this.baseFestivalsCache = new LruCache(12);
      this.cityObsDateCache = new LruCache(4000);
    }

    _cityKey(city) {
      return `${city.id}|${city.latitude.toFixed(4)}|${city.longitude.toFixed(4)}|${city.timeZoneId}`;
    }

    computeSnapshotSync(adDate, city) {
      const jdn = DrikGanitaEngine.adToJdn(adDate);
      const key = `${jdn}#${this._cityKey(city)}`;
      const cached = this.snapshotCache.get(key);
      if (cached) return cached;

      const bsDate = VikramSamvatCalendar.adToBs(adDate);
      const dow = DrikGanitaEngine.dayOfWeekZeroSun(jdn);
      const sunTimes = DrikGanitaEngine.sunriseAndSunset(adDate, city);
      const sunrise = sunTimes.sunriseMillis;
      const sunset = sunTimes.sunsetMillis;
      const nextAd = DrikGanitaEngine.jdnToAd(jdn + 1);
      const nextSunrise = DrikGanitaEngine.sunriseAndSunset(nextAd, city).sunriseMillis;
      const moonTimes = DrikGanitaEngine.moonriseAndMoonset(adDate, city);

      const tithi = DrikGanitaEngine.computeTithiAt(sunrise);
      const nextTithi = tithi.endEpochMillis < nextSunrise
        ? DrikGanitaEngine.computeTithiAt(tithi.endEpochMillis + 5 * 60000)
        : null;

      const nakshatra = DrikGanitaEngine.computeNakshatraAt(sunrise);
      const nextNakshatra = nakshatra.endEpochMillis < nextSunrise
        ? DrikGanitaEngine.computeNakshatraAt(nakshatra.endEpochMillis + 5 * 60000)
        : null;

      const yoga = DrikGanitaEngine.computeYogaAt(sunrise);
      const karana = DrikGanitaEngine.computeKaranaAt(sunrise);
      const nextKarana = karana.endEpochMillis < nextSunrise
        ? DrikGanitaEngine.computeKaranaAt(karana.endEpochMillis + 5 * 60000)
        : null;

      const lunarMonth = DrikGanitaEngine.computeLunarMonth(sunrise);
      const suryaRashi = DrikGanitaEngine.suryaRashiAt(sunrise);
      const chandraRashi = DrikGanitaEngine.chandraRashiAt(sunrise);
      const ayana = DrikGanitaEngine.ayanaAt(sunrise);
      const ritu = DrikGanitaEngine.rituAt(bsDate.month);
      const { illumination, isWaxing } = DrikGanitaEngine.moonIllumination(sunrise);
      const ayanamsaDeg = DrikGanitaEngine.lahiriAyanamsaAt(sunrise);
      const muhurtas = DrikGanitaEngine.computeMuhurtas(sunrise, sunset, dow);
      const observances = NepalFestivalResolver.resolveForDay(
        bsDate, adDate, city, dow, sunrise, sunset, tithi, lunarMonth, nextSunrise
      );

      let isAfterKartikShuklaPratipada;
      if (bsDate.month >= 9) isAfterKartikShuklaPratipada = true;
      else if (bsDate.month <= 5) isAfterKartikShuklaPratipada = false;
      else {
        isAfterKartikShuklaPratipada = lunarMonth.purnimantaIndex >= 8 ||
          (lunarMonth.purnimantaIndex === 7 && !lunarMonth.isAdhika && lunarMonth.paksha.id === 'SHUKLA');
      }
      const nepalSamvatYear = isAfterKartikShuklaPratipada ? bsDate.year - 936 : bsDate.year - 937;

      let shakaSamvatYear;
      if (bsDate.month >= 11 && (
        (lunarMonth.purnimantaIndex === 12 && !lunarMonth.isAdhika && lunarMonth.paksha.id === 'SHUKLA') ||
        lunarMonth.purnimantaIndex === 1
      )) {
        shakaSamvatYear = bsDate.year - 134;
      } else if (bsDate.month === 1 && lunarMonth.purnimantaIndex === 12 && lunarMonth.paksha.id === 'KRISHNA') {
        shakaSamvatYear = bsDate.year - 136;
      } else {
        shakaSamvatYear = bsDate.year - 135;
      }

      const snapshot = {
        city,
        localAdDate: adDate,
        bsDate,
        dayOfWeekZeroSun: dow,
        sunriseEpochMillis: sunrise,
        sunsetEpochMillis: sunset,
        tithiAtSunrise: tithi,
        nextTithi,
        nakshatraAtSunrise: nakshatra,
        yogaAtSunrise: yoga,
        karanaAtSunrise: karana,
        lunarMonth,
        suryaRashi,
        chandraRashi,
        ayana,
        ritu,
        moonIllumination: illumination,
        isWaxing,
        muhurtas,
        observances,
        nepalSamvatYear,
        shakaSamvatYear,
        nextSunriseEpochMillis: nextSunrise,
        moonriseEpochMillis: moonTimes.moonriseMillis,
        moonsetEpochMillis: moonTimes.moonsetMillis,
        nextNakshatra,
        nextKarana,
        ayanamsaDeg
      };
      this.snapshotCache.put(key, snapshot);
      return snapshot;
    }

    getMultiCityDay(bsDate, primaryCity, favoriteCities, options) {
      const opts = options || {};
      const nowMillis = opts.nowMillis != null ? opts.nowMillis : Date.now();
      const alignAll = Boolean(opts.alignAllCitiesToSelectedDate);
      const refEpoch = opts.referenceEpochMillis != null ? opts.referenceEpochMillis : null;

      const primaryAdDate = VikramSamvatCalendar.bsToAd(bsDate);
      const primarySnap = this.computeSnapshotSync(primaryAdDate, primaryCity);
      const anchorMillis = refEpoch != null
        ? refEpoch
        : alignAll
          ? primarySnap.sunriseEpochMillis
          : DrikGanitaEngine.epochAtCurrentTimeOfDayInCity(primaryAdDate, primaryCity, nowMillis);

      const orderedCities = [primaryCity];
      for (let i = 0; i < favoriteCities.length; i++) {
        const fav = favoriteCities[i];
        if (!orderedCities.some(c => c.id === fav.id)) orderedCities.push(fav);
      }

      const snapshots = new Map();
      snapshots.set(primaryCity.id, primarySnap);
      for (let i = 0; i < orderedCities.length; i++) {
        const city = orderedCities[i];
        if (city.id === primaryCity.id) continue;
        let snap;
        if (alignAll) {
          snap = this.computeSnapshotSync(primaryAdDate, city);
        } else {
          const cityAdDate = DrikGanitaEngine.localDateInCity(anchorMillis, city);
          snap = VikramSamvatCalendar.isAdInSupportedRange(cityAdDate)
            ? this.computeSnapshotSync(cityAdDate, city)
            : this.computeSnapshotSync(primaryAdDate, city);
        }
        snapshots.set(city.id, snap);
      }

      return {
        referenceAdDate: primaryAdDate,
        referenceBsDate: bsDate,
        primaryCity,
        cities: orderedCities,
        snapshots,
        referenceEpochMillis: anchorMillis,
        isLiveReference: refEpoch == null && !alignAll
      };
    }

    getPrimaryDaySnapshot(bsDate, city) {
      return this.computeSnapshotSync(VikramSamvatCalendar.bsToAd(bsDate), city);
    }

    getDailySubhaSait(bsDate, city) {
      const snap = this.computeSnapshotSync(VikramSamvatCalendar.bsToAd(bsDate), city);
      const nextSunrise = snap.nextSunriseEpochMillis;
      const inauspicious = snap.muhurtas.filter(m => !m.isAuspicious && m.title.english !== 'Abhijit Muhurta');
      const { dayWindows, nightWindows } = DrikGanitaEngine.computeDayAndNightChoghadiyas(
        snap.sunriseEpochMillis,
        snap.sunsetEpochMillis,
        nextSunrise,
        snap.dayOfWeekZeroSun,
        inauspicious,
        snap.karanaAtSunrise,
        snap.nextKarana
      );
      const specialPanchangaYoga = DrikGanitaEngine.detectSpecialPanchangaYoga(
        snap.dayOfWeekZeroSun,
        snap.nakshatraAtSunrise.index
      );
      const bhadraKaranaActive = snap.karanaAtSunrise.name.english.startsWith('Vishti') ||
        Boolean(snap.nextKarana && snap.nextKarana.name.english.startsWith('Vishti'));

      return {
        snapshot: snap,
        nextSunriseEpochMillis: nextSunrise,
        dayChoghadiyas: dayWindows,
        nightChoghadiyas: nightWindows,
        specialPanchangaYoga,
        bhadraKaranaActive
      };
    }

    getDailyShubhAshubhGuide(bsDate, city) {
      const sait = this.getDailySubhaSait(bsDate, city);
      const snap = sait.snapshot;
      const report = DrikGanitaEngine.computeCombinedShubhAshubhGuide(
        snap.sunriseEpochMillis,
        snap.sunsetEpochMillis,
        sait.nextSunriseEpochMillis,
        snap.dayOfWeekZeroSun,
        sait.dayChoghadiyas,
        sait.nightChoghadiyas,
        snap.karanaAtSunrise,
        snap.nextKarana
      );
      return {
        ...report,
        snapshot: snap,
        city
      };
    }

    getMonthGrid(bsYear, bsMonth, city, todayBs) {
      const daysCount = VikramSamvatCalendar.daysInMonth(bsYear, bsMonth);
      const cells = [];
      for (let d = 1; d <= daysCount; d++) {
        const bs = { year: bsYear, month: bsMonth, day: d };
        const snap = this.computeSnapshotSync(VikramSamvatCalendar.bsToAd(bs), city);
        const tIdx = snap.tithiAtSunrise.index;
        const majorObs = snap.observances.find(o => o.category.id === 'MAJOR_PARVA') || snap.observances[0] || null;
        cells.push({
          bsDate: bs,
          adDate: snap.localAdDate,
          dayOfWeekZeroSun: snap.dayOfWeekZeroSun,
          tithiShort: PanchangaNames.tithiShortName(tIdx),
          isEkadashi: tIdx === 11 || tIdx === 26,
          isPurnima: tIdx === 15,
          isAunsi: tIdx === 30,
          isSankranti: d === 1,
          isMajorFestival: snap.observances.some(o => o.category.id === 'MAJOR_PARVA'),
          primaryObservanceName: majorObs ? majorObs.name : null,
          isToday: todayBs && bs.year === todayBs.year && bs.month === todayBs.month && bs.day === todayBs.day
        });
      }
      return cells;
    }

    _getBaseYearlyObservances(bsYear) {
      const cached = this.baseFestivalsCache.get(bsYear);
      if (cached) return cached;
      const entries = [];
      for (let m = 1; m <= 12; m++) {
        const days = VikramSamvatCalendar.daysInMonth(bsYear, m);
        for (let d = 1; d <= days; d++) {
          const bs = { year: bsYear, month: m, day: d };
          const ad = VikramSamvatCalendar.bsToAd(bs);
          const ktmSnap = this.computeSnapshotSync(ad, KTM_REF_CITY);
          for (let i = 0; i < ktmSnap.observances.length; i++) {
            entries.push({
              observance: ktmSnap.observances[i],
              kathmanduBsDate: bs,
              kathmanduAdDate: ad,
              tithiStartMillis: ktmSnap.tithiAtSunrise.startEpochMillis,
              tithiEndMillis: ktmSnap.tithiAtSunrise.endEpochMillis
            });
          }
        }
      }
      this.baseFestivalsCache.put(bsYear, entries);
      return entries;
    }

    _findNearestCityObservanceAdDate(ktmAdDate, obsId, city) {
      const key = `${this._cityKey(city)}|${BsCalendarNames.formatAdIso(ktmAdDate)}|${obsId}`;
      const cached = this.cityObsDateCache.get(key);
      if (cached) return cached;

      const baseJdn = DrikGanitaEngine.adToJdn(ktmAdDate);
      const offsets = [0, -1, 1];
      let resolved = ktmAdDate;
      for (let i = 0; i < offsets.length; i++) {
        const candAd = DrikGanitaEngine.jdnToAd(baseJdn + offsets[i]);
        if (!VikramSamvatCalendar.isAdInSupportedRange(candAd)) continue;
        const snap = this.computeSnapshotSync(candAd, city);
        if (snap.observances.some(o => o.id === obsId)) {
          resolved = candAd;
          break;
        }
      }
      this.cityObsDateCache.put(key, resolved);
      return resolved;
    }

    getYearlyFestivals(bsYear, cities) {
      const baseItems = this._getBaseYearlyObservances(bsYear);
      const seen = new Set();
      const distinctCities = [];
      for (let i = 0; i < cities.length; i++) {
        if (!seen.has(cities[i].id)) {
          seen.add(cities[i].id);
          distinctCities.push(cities[i]);
        }
      }
      return baseItems.map(base => {
        const cityDates = distinctCities.map(city => {
          if (city.id === KTM_REF_CITY.id) {
            return { city, adDate: base.kathmanduAdDate, bsDate: base.kathmanduBsDate };
          }
          const ad = this._findNearestCityObservanceAdDate(base.kathmanduAdDate, base.observance.id, city);
          return { city, adDate: ad, bsDate: VikramSamvatCalendar.adToBs(ad) };
        });
        return {
          observance: base.observance,
          kathmanduBsDate: base.kathmanduBsDate,
          kathmanduAdDate: base.kathmanduAdDate,
          cityDates,
          tithiStartMillis: base.tithiStartMillis,
          tithiEndMillis: base.tithiEndMillis
        };
      });
    }
  }

  // Time & Angle Formatting Helpers
  function formatCityTime(epochMillis, city, clockFormat, includeSeconds) {
    const p = getZonedParts(epochMillis, city.timeZoneId);
    const mm = String(p.minute).padStart(2, '0');
    const ss = String(p.second).padStart(2, '0');
    if (clockFormat === '24h') {
      const hh = String(p.hour).padStart(2, '0');
      return includeSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
    }
    const ampm = p.hour >= 12 ? 'PM' : 'AM';
    const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
    return includeSeconds ? `${h12}:${mm}:${ss} ${ampm}` : `${h12}:${mm} ${ampm}`;
  }

  function formatCityTimeWithZone(epochMillis, city, clockFormat) {
    const t = formatCityTime(epochMillis, city, clockFormat, false);
    const tzShort = getTimeZoneShortName(epochMillis, city.timeZoneId);
    return `${t} ${tzShort}`;
  }

  function formatCityTimeWithDateIfDifferent(epochMillis, referenceAdDate, city, clockFormat) {
    const timeStr = formatCityTime(epochMillis, city, clockFormat, false);
    const eventDate = DrikGanitaEngine.localDateInCity(epochMillis, city);
    const diffDays = DrikGanitaEngine.adToJdn(eventDate) - DrikGanitaEngine.adToJdn(referenceAdDate);
    if (diffDays === 0) return timeStr;
    return diffDays > 0 ? `${timeStr} (+${diffDays}d)` : `${timeStr} (${diffDays}d)`;
  }

  function dayShiftLabel(cityAdDate, referenceAdDate) {
    const diff = DrikGanitaEngine.adToJdn(cityAdDate) - DrikGanitaEngine.adToJdn(referenceAdDate);
    if (diff === 0) return null;
    if (Math.abs(diff) === 1 && diff > 0) return '+1 day';
    if (Math.abs(diff) === 1 && diff < 0) return '-1 day';
    return diff > 0 ? `+${diff}d` : `${diff}d`;
  }

  function formatDegreesMinutes(deg) {
    const totalSeconds = Math.round(Math.abs(deg) * 3600.0);
    const d = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${d}° ${String(m).padStart(2, '0')}' ${String(s).padStart(2, '0')}"`;
  }

  const api = {
    floorMod,
    clamp,
    normalizeDeg,
    bText,
    formatBilingual,
    primaryText,
    secondaryText,
    BsCalendarNames,
    PanchangaNames,
    Paksha,
    ObservanceCategory,
    ChoghadiyaType,
    ShubhAshubhCategory,
    DrikGanitaEngine,
    VikramSamvatCalendar,
    NepalFestivalResolver,
    PanchangaRepository,
    formatCityTime,
    formatCityTimeWithZone,
    formatCityTimeWithDateIfDifferent,
    dayShiftLabel,
    formatDegreesMinutes
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.PasupatiAstro = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
