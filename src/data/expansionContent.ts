export interface TeacherSlot {
  id: string;
  name: string;
  arabicName: string;
  specialty: string;
  languages: ('en' | 'ha' | 'ar')[];
  certification: string;
  availableSlots: string[];
  location: string;
  status: 'intake_open' | 'by_appointment';
  bio: string;
}

export const TEACHER_DIRECTORY: TeacherSlot[] = [
  {
    id: 'ustadh_ibrahim_kano',
    name: 'Ustadh Ibrahim Abdullahi (Hafs Slot)',
    arabicName: 'الأستاذ إبراهيم عبد الله',
    specialty: 'Hafs an Asim · Tajweed & Makharij',
    languages: ['ha', 'ar', 'en'],
    certification: 'Authorised teacher intake slot (Ijazah verification required before live assignment)',
    availableSlots: ['Mon 07:00 WAT', 'Wed 19:30 WAT', 'Fri 08:00 WAT', 'Sat 16:00 WAT'],
    location: 'Kano (Online / Local)',
    status: 'intake_open',
    bio: 'Structured verse-by-verse correction for articulation points (Makharij), Madd durations, and Noon Sakinah rules.',
  },
  {
    id: 'ustadha_amina_abuja',
    name: 'Ustadha Amina Muhammad (Sisters Hifz Slot)',
    arabicName: 'الأستاذة أمينة محمد',
    specialty: 'Sisters & Children · Hifz & Revision',
    languages: ['en', 'ha', 'ar'],
    certification: 'Authorised sisters assessment slot (verification via Admin Content Manager)',
    availableSlots: ['Tue 10:00 WAT', 'Thu 16:30 WAT', 'Sat 10:30 WAT', 'Sun 14:00 WAT'],
    location: 'Abuja FCT (Online)',
    status: 'intake_open',
    bio: 'Gentle memorisation planning, Juz Amma accuracy checks, and spaced-revision evaluation for sisters and young learners.',
  },
  {
    id: 'qari_yusuf_sokoto',
    name: 'Qari Yusuf Bello (Warsh & Hafs Slot)',
    arabicName: 'القارئ يوسف بيلو',
    specialty: 'Warsh an Nafi\' & Hafs · Recitation Assessment',
    languages: ['ha', 'ar'],
    certification: 'Authorised Qira\'at intake slot (verify credentials prior to publishing live contacts)',
    availableSlots: ['Mon 20:00 WAT', 'Thu 20:00 WAT', 'Sun 08:30 WAT'],
    location: 'Sokoto / Online',
    status: 'by_appointment',
    bio: 'Focused assessment for West African Warsh readers as well as standard Hafs learners aiming for fluent muraja\'ah.',
  },
  {
    id: 'ustadh_mansur_lagos',
    name: 'Ustadh Mansur Adewale (Beginners & Adult Slot)',
    arabicName: 'الأستاذ منصور أديوالي',
    specialty: 'Qaida, Reading Fluency & Surah Al-Fatihah',
    languages: ['en', 'ar'],
    certification: 'Authorised adult-learner intake slot',
    availableSlots: ['Tue 19:00 WAT', 'Thu 19:00 WAT', 'Sat 18:00 WAT'],
    location: 'Lagos / Online',
    status: 'intake_open',
    bio: 'Clear, patient assessment for adult beginners perfecting Surah Al-Fatihah, short prayer Surahs, and basic Tajweed.',
  },
];

export interface CourseLesson {
  id: string;
  title: string;
  titleHa: string;
  arabicTitle: string;
  duration: string;
  summary: string;
  summaryHa: string;
  bodyEn: string[];
  bodyHa: string[];
  keyPoints: string[];
  keyPointsHa: string[];
  reference: string;
}

export interface CourseQuizQuestion {
  id: string;
  question: string;
  questionHa: string;
  options: string[];
  optionsHa: string[];
  correctIndex: number;
  explanation: string;
  explanationHa: string;
}

export interface IslamicCourse {
  id: string;
  discipline: 'Aqeedah' | 'Fiqh' | 'Hadith' | 'Tafsir' | 'Arabic';
  title: string;
  titleHa: string;
  arabicTitle: string;
  level: 'Beginner' | 'Intermediate';
  estimatedTime: string;
  description: string;
  descriptionHa: string;
  bookAuthor: string;
  bookEdition: string;
  bookIntroEn: string;
  bookIntroHa: string;
  bookConclusionEn: string;
  bookConclusionHa: string;
  lessons: CourseLesson[];
  quiz: CourseQuizQuestion[];
}

export const ISLAMIC_COURSES: IslamicCourse[] = [
  {
    id: 'aqeedah_foundations',
    discipline: 'Aqeedah',
    title: 'Foundations of Islamic Belief (Tawheed)',
    titleHa: 'Tushen Akidar Musulunci (Tauhidi)',
    arabicTitle: 'أصول العقيدة والتوحيد',
    level: 'Beginner',
    estimatedTime: '60 mins',
    description: 'A complete foundational textbook covering the meaning of La ilaha illallah, the three categories of Tawheed, the six pillars of Iman, and living with Ihsan.',
    descriptionHa: 'Cikakken littafin karatu kan ma\'anar La ilaha illallah, rabe-raben Tauhidi guda uku, rukunnan Imani guda shida, da rayuwa cikin Ihsani.',
    bookAuthor: 'UMMAH CONNECT Curriculum Desk',
    bookEdition: 'Vol. 1 · 2026 Bilingual Edition',
    bookIntroEn: 'Sound belief (Aqeedah) is the root of every righteous deed in Islam. Before a tree bears sweet fruit, its roots must sit firmly in pure soil. In the same way, the Qur\'an spent thirteen years in Makkah anchoring the hearts of believers in Tawheed—knowing, loving, and worshipping Allah alone.\n\nThis concise textbook guides you step by step through the declaration of faith, the six pillars of Iman, and the beauty of Ihsan using clear Qur\'anic verses and authentic Prophetic traditions.',
    bookIntroHa: 'Ingantacciyar akida ita ce tushen kowane kyakkyawan aiki a Musulunci. Kafin bishiya ta ba da \'ya\'ya masu dadi, dole ne sai tushenta ya kafu sosai a kasa mai kyau. Haka nan Alkur\'ani ya shafe shekaru goma sha uku a Makka yana karfafa zukatan muminai a kan Tauhidi—wato sanin Allah, sonsa, da bauta Masa shi kadai.\n\nWannan littafin karatu zai jagorance ka mataki-mataki ta cikin kalmar shahada, rukunnan Imani guda shida, da darajar Ihsani bisa ayoyin Alkur\'ani da Hadisai ingantattu.',
    bookConclusionEn: 'Renew your Tawheed daily by reflecting on the words of La ilaha illallah during morning and evening Azkar, studying the Beautiful Names of Allah, and seeking sincere intention before every prayer, charity, or kindness to your family. Upon finishing all chapters here, attempt the 5-question assessment to unlock Fiqh of Purification & Prayer.',
    bookConclusionHa: 'Ka rika sabunta Tauhidinka kullum ta hanyar yin tunani a kan kalmar La ilaha illallah a zikirin safe da yamma, koyon Sunayen Allah Kyawawa, da gyara niyya kafin kowace sallah ko sadaka ko kyautatawa iyali. Bayan ka kammala dukkan babi-babi, sai ka amsa tambayoyin gwaji guda 5 domin bude darasi na gaba.',
    lessons: [
      {
        id: 'aq_1',
        title: 'The Meaning & Pillars of La ilaha illallah',
        titleHa: 'Ma\'ana da Rukunnan La ilaha illallah',
        arabicTitle: 'معنى لا إله إلا الله وأركانها',
        duration: '20 mins',
        summary: 'Negating all false objects of worship and affirming worship strictly for Allah alone with knowledge, certainty, and sincerity.',
        summaryHa: 'Kore dukkan abubuwan bauta na karya da tabbatar da bauta ga Allah shi kadai tare da ilimi, yakini, da ikhlasi.',
        bodyEn: [
          'The testimony of faith, La ilaha illallah (there is no deity worthy of worship except Allah), is the heaviest statement on the Scales on the Day of Judgment and the key to entering Paradise. It is not merely a verbal slogan; it is a lived covenant backed by knowledge, certainty, acceptance, submission, truthfulness, sincerity, and love.',
          'Scholars explain that this sentence rests on two inseparable pillars: first, negation (Nafy) — "La ilaha" — which rejects worship, ultimate trust, and supplication directed toward idols, wealth, status, or any created being; second, affirmation (Ithbat) — "illallah" — which establishes that every act of worship belongs exclusively to Allah, Lord of the worlds.',
          'Classical Islamic scholarship also summarizes Tawheed into three complementary dimensions: Tawheed ar-Rububiyyah (affirming Allah alone creates, sustains, and governs the universe), Tawheed al-Uluhiyyah (singling out Allah alone in prayer, fasting, vows, hope, and fear), and Tawheed al-Asma wa as-Sifat (affirming the Perfect Names and Attributes Allah revealed for Himself without distortion or likening Him to creation).'
        ],
        bodyHa: [
          'Kalmar shahada, La ilaha illallah (babu abin bautawa da gaskiya sai Allah), ita ce mafi nauyin kalma a sikeli ranar Kiyama kuma mabuɗin shiga Aljanna. Ba kalma ce ta baki kawai ba; alkawari ne na rayuwa da ke bukatar ilimi, yakini, yarda, mika wuya, gaskiya, ikhlasi, da soyayya.',
          'Malamai sun bayyana cewa wannan kalma tana da rukunai biyu da ba su rabuwa: na farko shine korewa (Nafy) — "La ilaha" — wanda yake watsi da bauta ko roko ko dogaro ga gumaka, dukiya, mukami, ko wata halitta; na biyu shine tabbatarwa (Ithbat) — "illallah" — wanda ke tabbatar da cewa dukkan ibada ta Allah ce shi kadai.',
          'Haka nan malamai sun takaita Tauhidi zuwa fannoni uku masu cika juna: Tauhidin Rububiyyah (tabbatar da cewa Allah kadai ke halitta, yake azurtawa, yake tafiyar da al\'amura), Tauhidin Uluhiyyah (kebance Allah kadai da sallah, azumi, alwashi, fatan alheri, da tsoro), da Tauhidin Asma\'u wa Sifat (tabbatar da Sunayen Allah da Siffofinsa kamar yadda Ya siffanta kansa ba tare da jirkita ko kamanta Shi da halitta ba).'
        ],
        keyPoints: [
          'Two pillars: negation (La ilaha) and affirmation (illallah).',
          'Supported by Surah Muhammad 47:19: "So know that there is no deity except Allah."',
          'Three categories: Rububiyyah, Uluhiyyah, and Al-Asma wa as-Sifat.',
          'Sincere Tawheed liberates the human heart from fear of creation.'
        ],
        keyPointsHa: [
          'Rukunai biyu: korewa (La ilaha) da tabbatarwa (illallah).',
          'Shaidarta a Alkur\'ani: Suratul Muhammad 47:19: "Ka sani cewa babu abin bautawa da gaskiya sai Allah."',
          'Rabe-rabe uku: Rububiyyah, Uluhiyyah, da Asma\'u wa Sifat.',
          'Tauhidi na gaskiya yana yantar da zuciya daga tsoron halitta.'
        ],
        reference: 'Qur\'an 47:19; 2:163; Sahih Muslim',
      },
      {
        id: 'aq_2',
        title: 'Six Articles of Faith (Arkan al-Iman)',
        titleHa: 'Rukunnan Imani Guda Shida (Arkan al-Iman)',
        arabicTitle: 'أركان الإيمان الستة',
        duration: '22 mins',
        summary: 'A guided study of belief in Allah, His angels, His revealed books, His messengers, the Last Day, and Divine Decree (Qadar).',
        summaryHa: 'Cikakken nazari a kan imani da Allah, mala\'ikunsa, littattafansa, manzanninsa, ranar lahira, da kaddara.',
        bodyEn: [
          'In the renowned Hadith of Jibril narrated by Umar ibn al-Khattab (may Allah be pleased with him) in Sahih Muslim, Angel Jibril came in human form to teach the companions their religion. When asked about Iman, the Prophet ﷺ replied that it is to believe in Allah, His angels, His books, His messengers, the Last Day, and to believe in Divine Decree—both its good and its apparent hardship.',
          'Belief in Angels nurtures moral awareness: noble scribes record our words and actions, Jibril carried revelation, and angels gather wherever people remember Allah. Belief in Revealed Books honors the Torah, Psalms, Gospel, and the final preserved Qur\'an as Allah\'s guidance to humanity. Belief in Messengers affirms every prophet from Adam to Muhammad ﷺ called their people to the same Tawheed.',
          'Belief in the Last Day gives meaning to patience, justice, and accountability, reminding believers that no good deed is wasted and no wrong goes unseen. Finally, belief in Qadar combines serene trust in Allah\'s wisdom with responsible human effort—we pray, plan, work honestly, and leave ultimate outcomes in Allah\'s hands.'
        ],
        bodyHa: [
          'A cikin shahararren Hadisin Jibrilu da Umar bn al-Khattab (Allah ya yarda da shi) ya ruwaito a Sahih Muslim, Mala\'ika Jibrilu ya zo a surar mutum domin koya wa sahabbai addininsu. Lokacin da ya tambayi Annabi ﷺ game da Imani, ya amsa da cewa shine imani da Allah, mala\'ikunsa, littattafansa, manzanninsa, ranar lahira, da imani da kaddara mai dadi da mai daci.',
          'Imani da mala\'iku yana kara kiyaye halaye: mala\'iku masu daraja suna rubuta maganganunmu da ayyukanmu, Jibrilu ya kawo wahayi, kuma mala\'iku suna halartar wurin ambaton Allah. Imani da littattafai yana girmama Attaura, Zabura, Injila, da Alkur\'ani na karshe da Allah Ya tsare. Imani da manzanni yana tabbatar da cewa dukkan annabawa daga Adamu zuwa Muhammad ﷺ sun yi kira zuwa ga Tauhidi guda daya.',
          'Imani da ranar lahira yana ba wa hakuri, adalci, da lissafi ma\'ana, yana tuna mana cewa babu wani aikin alheri da ke bacewa. Imani da kaddara kuma yana hada dogaro ga hikimar Allah tare da kokari na gaskiya—muna addu\'a, muna tsari, muna aiki tukuru, sannan mu bar sakamako ga Allah.'
        ],
        keyPoints: [
          'Six pillars taught directly in the Hadith of Jibril (Sahih Muslim 8).',
          'Iman resides in the heart, is spoken by the tongue, and is proven by deeds.',
          'Iman increases with obedience and remembrance, and weakens with sin and neglect.',
          'Belief in Qadar encourages both tawakkul (trust) and purposeful action.'
        ],
        keyPointsHa: [
          'Rukunai shida da Hadisin Jibrilu ya koyar kai tsaye (Sahih Muslim 8).',
          'Imani yana cikin zuciya, harshe ya fada, ayyuka su tabbatar da shi.',
          'Imani yana karuwa da biyayya da zikiri, yana raguwa da sabo da gafala.',
          'Imani da kaddara yana koyar da tawakkali tare da yin kokari.'
        ],
        reference: 'Sahih Muslim 8; Surah Al-Baqarah 2:285',
      },
      {
        id: 'aq_3',
        title: 'Ihsan — Living with Awareness of Allah',
        titleHa: 'Ihsani — Rayuwa Cikin Sanin Allah Yana Ganinka',
        arabicTitle: 'الإحسان ومراقبة الله',
        duration: '18 mins',
        summary: 'Cultivating sincerity, moral beauty, and constant mindfulness of Allah in prayer, family life, and business.',
        summaryHa: 'Raya ikhlasi, kyawawan halaye, da jin cewa Allah yana ganinka a sallah, gida, da kasuwanci.',
        bodyEn: [
          'When Angel Jibril asked about Ihsan (spiritual excellence), the Prophet ﷺ gave a definition that transforms everyday life: "It is to worship Allah as though you see Him, and while you do not see Him, know that He truly sees you."',
          'The first level (Mushahadah) fills the believer\'s heart with love, longing, and focus in Salah. The second level (Muraqabah) guards the believer from deceit, anger, envy, and hypocrisy even when completely alone in a room or online. A Muslim who lives by Ihsan measures wealth cleanly, keeps promises, speaks gently to parents, and protects the weak.',
          'Ihsan is also the strongest shield against Riya\' (showing off). Whenever you worry about praise or blame from people, remind your heart that Allah\'s approval is permanent while human applause fades quickly.'
        ],
        bodyHa: [
          'Lokacin da Mala\'ika Jibrilu ya tambaya game da Ihsani, Annabi ﷺ ya ba da ma\'ana mai gyara rayuwa: "Shine ka bautawa Allah kamar kana ganinsa; idan ba ka ganinsa, to hakika Shi yana ganinka."',
          'Mataki na farko (Mushahadah) yana cika zuciyar mumini da soyayya, shauki, da nutsuwa a cikin sallah. Mataki na biyu (Muraqabah) yana kare mumini daga yaudara, fushi, hassada, da munafunci ko da yana shi kadai a daki ko a intanet. Musulmin da ke rayuwa da Ihsani yana neman halal, yana cika alkawari, yana girmama iyaye, yana taimakon marasa karfi.',
          'Ihsani kuma shine babbar garkuwa daga Riya\' (nuna aiki don mutane su gani). Duk lokacin da kake damuwa da yabon mutane, ka tuna cewa yardar Allah ce ta tabbata.'
        ],
        keyPoints: [
          'Two levels of Ihsan: worshipping as though seeing Allah, and knowing He sees you.',
          'Transforms hidden habits, trade ethics, and kindness inside the home.',
          'Protects sincere worship from showing off (Riya\').'
        ],
        keyPointsHa: [
          'Matakai biyu na Ihsani: bauta kamar kana ganin Allah, da sanin Yana ganinka.',
          'Yana gyara dabi\'un sirri, kasuwanci na gaskiya, da kyautatawa a gida.',
          'Yana kare ibada daga Riya\' (nuna kai).'
        ],
        reference: 'Sahih Muslim 8; Surah An-Nahl 16:90',
      },
    ],
    quiz: [
      {
        id: 'aq_q1',
        question: 'Which famous Hadith outlines Islam, Iman, and Ihsan together?',
        questionHa: 'Wane shahararren Hadisi ne ya bayyana Musulunci, Imani, da Ihsani tare?',
        options: ['Hadith of Jibril', 'Hadith of the Cave', 'Hadith of Travel', 'Hadith of Agriculture'],
        optionsHa: ['Hadisin Jibrilu', 'Hadisin Kogo', 'Hadisin Tafiya', 'Hadisin Noma'],
        correctIndex: 0,
        explanation: 'The Hadith of Jibril (Sahih Muslim 8) explains the pillars of Islam, Iman, and Ihsan in one conversation.',
        explanationHa: 'Hadisin Jibrilu (Sahih Muslim 8) ya bayyana rukunnan Musulunci, Imani, da Ihsani a tattaunawa guda.',
      },
      {
        id: 'aq_q2',
        question: 'What are the two core pillars of the statement "La ilaha illallah"?',
        questionHa: 'Menene rukunai biyu na kalmar "La ilaha illallah"?',
        options: ['Prayer and charity', 'Negation (La ilaha) and affirmation (illallah)', 'Fasting and Hajj', 'Reading and listening'],
        optionsHa: ['Sallah da zakka', 'Korewa (La ilaha) da tabbatarwa (illallah)', 'Azumi da Hajji', 'Karatu da sauraro'],
        correctIndex: 1,
        explanation: '"La ilaha" negates all false deities, and "illallah" affirms worship solely for Allah.',
        explanationHa: '"La ilaha" tana kore dukkan abin bautawa na karya, "illallah" tana tabbatar da bauta ga Allah kadai.',
      },
      {
        id: 'aq_q3',
        question: 'How many articles of faith (Arkan al-Iman) must every Muslim believe in?',
        questionHa: 'Rukunnan Imani guda nawa ne wajibi kowane Musulmi ya yi imani da su?',
        options: ['Four', 'Five', 'Six', 'Seven'],
        optionsHa: ['Hudu', 'Biyar', 'Shida', 'Bakwai'],
        correctIndex: 2,
        explanation: 'The six articles are Allah, angels, revealed books, messengers, the Last Day, and Qadar.',
        explanationHa: 'Rukunai shida su ne: Allah, mala\'iku, littattafai, manzanni, ranar lahira, da kaddara.',
      },
      {
        id: 'aq_q4',
        question: 'Which category of Tawheed focuses on directing prayer, vows, and supplication to Allah alone?',
        questionHa: 'Wane nau\'in Tauhidi ne ke maida hankali kan kebance Allah kadai da sallah, alwashi, da addu\'a?',
        options: ['Tawheed al-Uluhiyyah', 'Tawheed ar-Rububiyyah', 'Fiqh al-Muamalat', 'Ilm al-Fara\'id'],
        optionsHa: ['Tauhidin Uluhiyyah', 'Tauhidin Rububiyyah', 'Fiqhul Mu\'amalat', 'Ilmul Fara\'id'],
        correctIndex: 0,
        explanation: 'Tawheed al-Uluhiyyah singles out Allah alone for all acts of worship.',
        explanationHa: 'Tauhidin Uluhiyyah shine kebance Allah kadai da dukkan nau\'o\'in ibada.',
      },
      {
        id: 'aq_q5',
        question: 'Which spiritual disease is directly countered by practicing Ihsan?',
        questionHa: 'Wace cutar zuciya ce Ihsani ke yaki da ita kai tsaye?',
        options: ['Hospitality', 'Gratitude', 'Showing off (Riya\')', 'Punctuality'],
        optionsHa: ['Karrama bako', 'Godiya', 'Riya\' (nuna aiki don mutane)', 'Kiyaye lokaci'],
        correctIndex: 2,
        explanation: 'Knowing Allah sees every heart removes the urge to perform worship for human praise (Riya\').',
        explanationHa: 'Sanin cewa Allah yana ganin kowace zuciya yana kawar da kwadayin yabon mutane (Riya\').',
      },
    ],
  },
  {
    id: 'fiqh_worship',
    discipline: 'Fiqh',
    title: 'Essentials of Purification & Prayer',
    titleHa: 'Fikihun Tsarki da Sallah',
    arabicTitle: 'فقه الطهارة والصلاة',
    level: 'Beginner',
    estimatedTime: '65 mins',
    description: 'Practical Maliki and majority-fiqh guide to Wudu, Tayammum, pillars of Salah, calm stillness (Tuma\'ninah), and Sujud as-Sahw.',
    descriptionHa: 'Jagoran aiki bisa mazhabar Malikiyya da rinjayen malamai game da alwala, taimama, rukunnan sallah, nutsuwa (Tuma\'ninah), da sujadar rafkanuwa.',
    bookAuthor: 'UMMAH CONNECT Fiqh Advisory',
    bookEdition: 'Vol. 2 · 2026 Bilingual Edition',
    bookIntroEn: 'Prayer (Salah) is the daily pillar of Islam and the first deed reviewed on the Day of Judgment. Because purification is the key to prayer, learning Wudu and Salah accurately brings lasting peace and confidence to every Muslim home.\n\nThis handbook reflects classic West African Maliki familiarity while respectfully noting consensus and minor differences across the recognized Sunni schools.',
    bookIntroHa: 'Sallah ita ce ginshikin Musulunci na yau da kullum kuma aikin farko da za a fara duba wa ranar Kiyama. Tun da tsarki shine mabudin sallah, koyon alwala da sallah daidai yana kawo nutsuwa da kwanciyar hankali ga kowane gida na Musulmi.\n\nWannan littafin yana duba koyarwar mazhabar Malikiyya da aka saba da ita a Afirka ta Yamma tare da girmama sabanin karami tsakanin mazhabobin Ahlus Sunnah.',
    bookConclusionEn: 'Review your Wudu and Salah calmly once a month against the Qur\'an and Sunnah, teach children gently without harshness, and consult a trusted local scholar when unusual doubts arise. Complete the quiz below to unlock Introduction to Hadith.',
    bookConclusionHa: 'Ka rika duba alwalarka da sallarka a nutse sau daya a wata bisa Alkur\'ani da Sunnah, ka koyawa yara cikin tausayi, sannan ka tuntubi malamin da ka yarda da shi idan shakku ya taso. Amsa tambayoyin da ke kasa domin bude darasin Hadisi.',
    lessons: [
      {
        id: 'fq_1',
        title: 'Wudu — Obligatory Acts, Sunnahs & Etiquette',
        titleHa: 'Alwala — Farillai, Sunnoni da Ladubba',
        arabicTitle: 'فرائض الوضوء وسننه وآدابه',
        duration: '20 mins',
        summary: 'Correct sequence of ablution directly grounded in Surah Al-Ma\'idah 5:6 with attention to saving water.',
        summaryHa: 'Jerin alwala daidai bisa Suratul Ma\'idah 5:6 tare da kiyaye rashin almubazzaranci da ruwa.',
        bodyEn: [
          'Allah commands believers in Surah Al-Ma\'idah 5:6: "When you rise to perform prayer, wash your faces and your forearms to the elbows, wipe over your heads, and wash your feet to the ankles." These four actions form the undisputed Qur\'anic core of Wudu.',
          'In the Maliki school widely practiced in Nigeria, intention (Niyyah), rubbing water over the skin (Dalk), and continuity without long pauses (Muwalat) are also stressed as obligatory conditions. Beginning with Bismillah, washing the hands three times, rinsing the mouth and nose, wiping the ears, and praying the Shahadah afterward complete the prophetic Sunnah.',
          'The Prophet ﷺ taught conservation of water even if standing beside a flowing river. Close the tap while scrubbing your arms and feet so worship also protects Allah\'s blessings.'
        ],
        bodyHa: [
          'Allah Ya umarci muminai a Suratul Ma\'idah 5:6: "Idan za ku tashi zuwa sallah, ku wanke fuskokinku da hannayenku zuwa gwiwar hannu, ku shafi kawunanku, ku wanke kafafunku zuwa idon sawu." Wadannan ayyuka guda hudu su ne tushen alwala a Alkur\'ani.',
          'A mazhabar Malikiyya da aka fi aiki da ita a Najeriya, ana kuma jaddada niyya, cudawa (Dalk), da jerantawa ba tare da dadewa tsakani ba (Muwalat) a matsayin farillai. Fara wa da Bismillah, wanke hannaye sau uku, kurkure baki da shaka ruwa a hanci, shafar kunne, da fadin kalmar shahada bayan gamawa suna cika Sunnah.',
          'Annabi ﷺ ya koyar da tattalin ruwa ko da kana bakin kogi mai gudu. Ka rufe famfo yayin wanke hannu da kafa domin ibada ma ta kare ni\'imomin Allah.'
        ],
        keyPoints: [
          'Four Qur\'anic washes: face, arms to elbows, wiping head, feet to ankles.',
          'Maliki school emphasizes Niyyah, Dalk (rubbing), and Muwalat (continuity).',
          'Do not waste water during Wudu or Ghusl.'
        ],
        keyPointsHa: [
          'Farillai hudu a Alkur\'ani: fuska, hannuwa zuwa gwiwar hannu, shafar kai, kafafu zuwa idon sawu.',
          'Mazhabar Malikiyya tana jaddada Niyya, Dalk (cudawa), da Muwalat (jerantawa).',
          'Kada a yi almubazzaranci da ruwa yayin alwala ko wanka.'
        ],
        reference: 'Surah Al-Ma\'idah 5:6; Sunan Ibn Majah 425',
      },
      {
        id: 'fq_2',
        title: 'Conditions, Pillars & Calmness of Salah',
        titleHa: 'Sharudda, Rukunai da Nutsuwar Sallah',
        arabicTitle: 'شروط الصلاة وأركانها والطمأنينة',
        duration: '25 mins',
        summary: 'Time, purity, covering Awrah, facing Qibla, Takbirat al-Ihram, Al-Fatihah, Ruku\', Sujud, and Tashahhud.',
        summaryHa: 'Lokaci, tsarki, rufe al\'aura, fuskantar alkibla, kabbarar harama, Fatiha, ruku\'u, sujada, da tahiya.',
        bodyEn: [
          'Before starting prayer, five core conditions (Shurut) must be met: ritual purity of body, clothing, and place; entry of the appointed prayer time; properly covering the Awrah; facing the Qibla (Ka\'bah in Makkah); and having sincere intention in the heart.',
          'Inside prayer, key pillars include standing when able, Takbirat al-Ihram (Allahu Akbar), reciting Surah Al-Fatihah, bowing (Ruku\'), rising straight, two prostrations (Sujud), sitting calmly between prostrations, the final Tashahhud, and concluding with Salam.',
          'In Sahih al-Bukhari 757, the Prophet ﷺ repeatedly instructed a man who rushed his prayer to go back and pray again with Tuma\'ninah—calm stillness in every posture until every bone settles. Slowing down by just thirty seconds transforms Salah from a rushed task into true comfort for the heart.'
        ],
        bodyHa: [
          'Kafin fara sallah, akwai sharudda biyar da dole ne su cika: tsarkin jiki da tufafi da wurin sallah; shigar lokacin sallah; rufe al\'aura; fuskantar alkibla (Ka\'aba); da niyya ta gaskiya a zuciya.',
          'A cikin sallah kuma, muhimman rukunai sun hada da tsayuwa ga mai iko, kabbarar harama (Allahu Akbar), karatun Suratul Fatiha, ruku\'u, dago wa daidai, sujada guda biyu, zama a tsakanin sujada biyu, tahiyar karshe, da yin sallama.',
          'A Sahih al-Bukhari 757, Annabi ﷺ ya umarci wani mutum da ya yi gaggawar sallah ya koma ya sake sallah tare da Tuma\'ninah—wato nutsuwa a kowane mataki har kowane gaba ta zauna. Jinkirta sallah da \'yan dakiku kadan yana mayar da ita hutun zuciya na gaskiya.'
        ],
        keyPoints: [
          'Verify prayer time, purity, Awrah, Qibla, and intention before praying.',
          'Surah Al-Fatihah and calm Tuma\'ninah are pillars of valid Salah.',
          'Respect minor scholarly differences on hand placement or Basmalah.'
        ],
        keyPointsHa: [
          'Tabbatar da lokaci, tsarki, rufe al\'aura, alkibla, da niyya kafin sallah.',
          'Suratul Fatiha da nutsuwa (Tuma\'ninah) ginshikai ne na ingantacciyar sallah.',
          'A girmama karamin sabanin malamai kan daura hannu ko karanta Bismillah.'
        ],
        reference: 'Sahih al-Bukhari 757; Sahih Muslim 397',
      },
      {
        id: 'fq_3',
        title: 'Prostration of Forgetfulness (Sujud as-Sahw)',
        titleHa: 'Sujadar Rafkanuwa (Sujud as-Sahw)',
        arabicTitle: 'سجود السهو وأحكامه',
        duration: '20 mins',
        summary: 'How to calmly mend omissions or additions during prayer without abandoning Salah.',
        summaryHa: 'Yadda ake gyara mantuwa ko kari a cikin sallah cikin nutsuwa ba tare da barin sallah ba.',
        bodyEn: [
          'Every human forgets, even in Salah. Out of mercy, Allah taught through His Prophet ﷺ a simple two-prostration remedy called Sujud as-Sahw so minor slips never force us to panic or lose reward.',
          'In the Maliki school, if you accidentally omit an emphatic Sunnah (such as sitting for the middle Tashahhud or reading aloud/quietly where required), you perform two prostrations BEFORE Salam (Sujud Qabli). If you accidentally add an extra bowing, prostration, or extra words, you perform two prostrations AFTER Salam (Sujud Ba\'di), followed by another Salam.',
          'If you omit a full pillar (Rukn) such as a prostration or Al-Fatihah, Sujud as-Sahw alone cannot replace it: return to complete that unit, then perform Sujud as-Sahw after Salam. If doubts become constant (Waswasah), ignore them and seek guidance from a knowledgeable teacher.'
        ],
        bodyHa: [
          'Kowane dan Adam yana mantuwa, ko a cikin sallah. Domin rahama, Allah Ya koyar ta bakin Annabi ﷺ mafita mai sauki ta sujada guda biyu (Sujud as-Sahw) domin karamin kuskure kar ya sa mu firgita.',
          'A mazhabar Malikiyya, idan mutum ya manta wata sunnah mai karfi (kamar zaman tahiyar tsakiya ko bayyanawa/boye karatu), sai ya yi sujada biyu KAFIN sallama (Sujud Qabli). Idan kuma ya yi kari a ruku\'u ko sujada ko zance, sai ya yi sujada biyu BAYAN sallama (Sujud Ba\'di), sannan ya sake sallama.',
          'Idan mutum ya bar cikakken rukuni kamar sujada guda ko Fatiha, sujadar rafkanuwa kadai ba ta ishe shi ba: dole ya cika raka\'ar, sannan ya yi sujadar ba\'di. Idan waswasi ya yi yawa, a watsar da shi a tuntubi malami.'
        ],
        keyPoints: [
          'Sujud Qabli (before Salam): omission of emphatic Sunnah (Maliki guideline).',
          'Sujud Ba\'di (after Salam): unintended addition during prayer.',
          'An omitted pillar (Rukn) must be performed, not merely replaced by Sahw.'
        ],
        keyPointsHa: [
          'Sujadar Qabli (kafin sallama): idan an rage sunnah mai karfi (a Malikiyya).',
          'Sujadar Ba\'di (bayan sallama): idan an yi kari ba da sani ba.',
          'Rukuni da aka bari dole ne a cika shi, sujadar rafkanuwa kadai ba ta isar ba.'
        ],
        reference: 'Al-Muwatta; Sahih al-Bukhari 1224; Sahih Muslim 572',
      },
    ],
    quiz: [
      {
        id: 'fq_q1',
        question: 'Which Qur\'anic Surah outlines the four obligatory parts of Wudu?',
        questionHa: 'Wace Surar Alkur\'ani ce ta bayyana farillan alwala guda hudu?',
        options: ['Al-Fatihah 1:5', 'Al-Ma\'idah 5:6', 'Al-Kahf 18:10', 'Al-Ikhlas 112:1'],
        optionsHa: ['Al-Fatiha 1:5', 'Al-Ma\'idah 5:6', 'Al-Kahf 18:10', 'Al-Ikhlas 112:1'],
        correctIndex: 1,
        explanation: 'Surah Al-Ma\'idah 5:6 details washing face and arms, wiping the head, and washing feet.',
        explanationHa: 'Suratul Ma\'idah 5:6 ta bayyana wanke fuska da hannuwa, shafar kai, da wanke kafafu.',
      },
      {
        id: 'fq_q2',
        question: 'What does Tuma\'ninah mean in Salah?',
        questionHa: 'Menene ma\'anar Tuma\'ninah a cikin sallah?',
        options: ['Praying as fast as possible', 'Calm stillness in each posture', 'Raising voice in every prayer', 'Standing only on the right foot'],
        optionsHa: ['Yin sallah da sauri', 'Nutsuwa da kwanciyar hankali a kowane mataki', 'Daga murya a kowace sallah', 'Tsayuwa a kafa daya'],
        correctIndex: 1,
        explanation: 'Tuma\'ninah means settling calmly in bowing, rising, prostrating, and sitting.',
        explanationHa: 'Tuma\'ninah tana nufin nutsuwa har kowace gaba ta zauna a ruku\'u da sujada.',
      },
      {
        id: 'fq_q3',
        question: 'In Maliki Fiqh, when is Sujud Ba\'di (after Salam) performed?',
        questionHa: 'A mazhabar Malikiyya, yaushe ake yin sujadar Ba\'di (bayan sallama)?',
        options: ['When you make an unintended addition in prayer', 'When you forget Wudu', 'Only on Fridays', 'Before every Fajr prayer'],
        optionsHa: ['Idan an yi kari ba da sani ba a sallah', 'Idan an manta alwala', 'Ranar Juma\'a kawai', 'Kafin kowace sallar Asuba'],
        correctIndex: 0,
        explanation: 'Sujud Ba\'di corrects unintended additions in prayer, performed after Salam followed by another Salam.',
        explanationHa: 'Sujadar Ba\'di tana gyara kari na mantuwa bayan sallama, sannan a sake sallama.',
      },
      {
        id: 'fq_q4',
        question: 'What should you do with a running water tap while performing Wudu?',
        questionHa: 'Yaya ya kamata a yi da famfo mai gudu yayin alwala?',
        options: ['Leave it flowing at full speed', 'Conserve water and avoid waste', 'Only wash with bottled water', 'Skip rinsing the mouth'],
        optionsHa: ['A bar shi yana gudu sosai', 'A tattala ruwa a guji almubazzaranci', 'A yi amfani da ruwan kwalba kawai', 'A bar kurkure baki'],
        correctIndex: 1,
        explanation: 'The Prophet ﷺ discouraged wasting water even beside a flowing river.',
        explanationHa: 'Annabi ﷺ ya hana almubazzaranci da ruwa ko da mutum yana bakin kogi.',
      },
      {
        id: 'fq_q5',
        question: 'Which condition MUST be true before starting any obligatory Salah?',
        questionHa: 'Wane sharadi ne DOLE ya cika kafin fara kowace sallar farilla?',
        options: ['Prayer time has entered and purity is present', 'Wearing only green clothing', 'Reciting Surah Al-Baqarah', 'Standing in complete darkness'],
        optionsHa: ['Shigar lokacin sallah da samun tsarki', 'Sanya kayan kore kawai', 'Karanta Suratul Baqarah', 'Tsayuwa cikin duhu'],
        correctIndex: 0,
        explanation: 'Purity, prayer time, covering Awrah, facing Qibla, and Niyyah are required before Salah.',
        explanationHa: 'Tsarki, lokaci, rufe al\'aura, alkibla, da niyya sharudda ne kafin sallah.',
      },
    ],
  },
  {
    id: 'hadith_methodology',
    discipline: 'Hadith',
    title: 'Introduction to Hadith & Forty Nawawi',
    titleHa: 'Madogarar Ilmin Hadisi da Arba\'una Nawawi',
    arabicTitle: 'مدخل إلى علم الحديث والأربعين النووية',
    level: 'Intermediate',
    estimatedTime: '55 mins',
    description: 'Understand Isnad, Matn, authenticity gradings (Sahih, Hasan, Da\'if), and practical ethics from Imam An-Nawawi\'s collection.',
    descriptionHa: 'Fahimci Isnad, Matn, darajojin ingancin Hadisi (Sahihi, Hasan, Da\'ifi), da darussan kyawawan dabi\'u daga Arba\'una Nawawi.',
    bookAuthor: 'UMMAH CONNECT Hadith Desk',
    bookEdition: 'Vol. 3 · 2026 Bilingual Edition',
    bookIntroEn: 'The Sunnah of Prophet Muhammad ﷺ explains and brings the Qur\'an to life. Without Hadith, we would not know how many units to pray at Maghrib or the exact steps of Hajj.\n\nThis concise textbook teaches how Muslim scholars preserved Prophetic narrations with remarkable scientific precision, and highlights timeless lessons from Imam An-Nawawi\'s Forty Hadith.',
    bookIntroHa: 'Sunnah ta Annabi Muhammad ﷺ ita ce ke fassara Alkur\'ani da nuna yadda ake aikata shi. Ba tare da Hadisi ba, ba za mu san raka\'o\'in Magariba ko yadda ake Hajji ba.\n\nWannan littafin yana koya yadda malamai suka tsare maganganun Annabi ﷺ da tsananin bincike da amana, sannan yana kawo darussa daga Arba\'una Nawawi.',
    bookConclusionEn: 'Before sharing any quote attributed to the Prophet ﷺ on WhatsApp or social media, verify its source and grading from a reliable collection like Sahih al-Bukhari or Sahih Muslim. Complete the quiz to unlock Guided Tafsir of Surah Al-Fatihah.',
    bookConclusionHa: 'Kafin ka yada kowace magana da ake jingina wa Annabi ﷺ a WhatsApp ko kafafen sada zumunta, ka tabbatar da asalinta daga litattafai ingantattu kamar Bukhari da Muslim. Amsa tambayoyin gwaji domin bude darasin Tafsirin Suratul Fatiha.',
    lessons: [
      {
        id: 'hd_1',
        title: 'Isnad & Matn — How the Ummah Preserved Hadith',
        titleHa: 'Isnad da Matn — Yadda Aka Tsare Hadisi',
        arabicTitle: 'الإسناد والمتن وحفظ السنة',
        duration: '20 mins',
        summary: 'Why the chain-of-transmission system protects authentic Prophetic guidance across centuries.',
        summaryHa: 'Dalilin da ya sa tsarin sarkar maruwaita ya kare sahihiyar koyarwar Annabi ﷺ har yau.',
        bodyEn: [
          'Every recorded Hadith has two parts: the Isnad (the unbroken chain of narrators who heard and passed on the report) and the Matn (the actual wording or description of what the Prophet ﷺ said, did, or approved).',
          'Classical scholars established five strict conditions for a report to be classified as Sahih (authentic): (1) continuous chain with no missing links, (2) moral integrity (\'Adalah) of every narrator, (3) strong memory/precision (Dabt), (4) no contradiction with stronger reliable narrations (Shudhudh), and (5) freedom from hidden defects (\'Illah).',
          'When all conditions are met except slightly lighter precision, a Hadith is graded Hasan (good/sound). Reports missing core conditions are graded Da\'if (weak) and cannot establish independent legal obligations or be attributed carelessly to the Prophet ﷺ.'
        ],
        bodyHa: [
          'Kowane Hadisi da aka rubuta yana da bangarori biyu: Isnad (sarkar maruwaita wadanda suka ji suka kuma yada labarin) da Matn (ainihin kalmomin ko aikin da Annabi ﷺ ya fada ko ya aikata).',
          'Malaman Hadisi sun kafa sharudda biyar masu tsauri don Hadisi ya zama Sahihi: (1) sarka mai hadewa ba yankewa, (2) adalcin kowane maruwaici, (3) karfin hadda da kiyaye lafazi, (4) rashin saba wa mafi inganci (Shudhudh), da (5) rashin boyayyen lahani (\'Illah).',
          'Idan sharudda sun cika sai dai haddar wani maruwaici ta dan sauka kadan, sai a kira Hadisin Hasan. Hadisin da ya rasa muhimman sharudda kuwa Da\'ifi ne, ba a dogara da shi wajen kafa hukuncin wajibi ba.'
        ],
        keyPoints: [
          'Isnad = chain of narrators; Matn = preserved text.',
          'Five criteria define a Sahih Hadith.',
          'Major authentic collections include Sahih al-Bukhari and Sahih Muslim.'
        ],
        keyPointsHa: [
          'Isnad = sarkar maruwaita; Matn = ainihin rubutun Hadisi.',
          'Sharudda biyar su ne ma\'aunin Hadisi Sahihi.',
          'Manyan litattafai ingantattu sun hada da Sahih al-Bukhari da Sahih Muslim.'
        ],
        reference: 'Muqaddimah Ibn as-Salah; Sahih Muslim Introduction',
      },
      {
        id: 'hd_2',
        title: 'Purity of Intention (Hadith 1 of Bukhari & Nawawi)',
        titleHa: 'Tsarkin Niyya (Hadisi na 1 a Bukhari da Nawawi)',
        arabicTitle: 'إنما الأعمال بالنيات',
        duration: '17 mins',
        summary: 'Reflecting on "Actions are judged by intentions" in study, work, charity, and marriage.',
        summaryHa: 'Tunani kan "Ayyuka suna dogara da niyya" a karatu, aiki, sadaka, da aure.',
        bodyEn: [
          'Imam al-Bukhari and Imam an-Nawawi both opened their masterpieces with the narration: "Actions are but by intentions, and every person shall have only what they intended."',
          'This single principle turns ordinary halal routines—earning an honest living, caring for children, cooking for guests, studying medicine or engineering—into rewarded worship when done sincerely for Allah\'s pleasure. Conversely, even outwardly grand deeds lose reward if polluted by arrogance or pride.',
          'Practical habit: pause for three seconds before beginning your work, lesson, or charity and whisper quietly in your heart, "O Allah, make this sincere for You alone."'
        ],
        bodyHa: [
          'Imam al-Bukhari da Imam an-Nawawi duka sun bude manyan littattafansu da Hadisin: "Hakika ayyuka suna dogara ne da niyya, kuma kowane mutum zai samu abin da ya yi niyya."',
          'Wannan ka\'ida guda daya tana mayar da al\'amuran halal na yau da kullum—neman abinci na gaskiya, kula da yara, karatu ko kasuwanci—zuwa ibada mai lada idan an yi su don Allah. Akasin haka, babban aiki ma yana rasa lada idan girman kai ko riya ta shige shi.',
          'Aiki mai amfani: ka tsaya na dakiku uku kafin fara aiki ko karatu ko sadaka, ka ce a zuciyarka: "Ya Allah, ka sa wannan ya zama don Kai kadai."'
        ],
        keyPoints: [
          'Intention distinguishes worship from mere habit.',
          'Check intentions at the start, middle, and end of good projects.',
          'Never invent or forward unverified quotes in the Prophet\'s ﷺ name.'
        ],
        keyPointsHa: [
          'Niyya ce ke raba ibada da al\'ada.',
          'Rika duba niyya a farko da tsakiya da karshen aikin alheri.',
          'Kada a yada maganganun da ba a tabbatar da su ba da sunan Annabi ﷺ.'
        ],
        reference: 'Sahih al-Bukhari 1; Sahih Muslim 1907',
      },
      {
        id: 'hd_3',
        title: 'Love, Mercy & Leaving What Does Not Concern You',
        titleHa: 'Soyayya, Rahama da Barin Abin da Bai Shafe Ka Ba',
        arabicTitle: 'من حسن إسلام المرء تركه ما لا يعنيه',
        duration: '18 mins',
        summary: 'Core ethical gems from Forty Hadith Nawawi for peaceful families and communities.',
        summaryHa: 'Dabi\'un alheri daga Arba\'una Nawawi don zaman lafiyar iyali da al\'umma.',
        bodyEn: [
          'Imam an-Nawawi compiled over forty concise prophetic sayings that anchor Muslim character. Among them: "None of you truly believes until he loves for his brother what he loves for himself" (Bukhari 13), and "Part of the perfection of one\'s Islam is leaving that which does not concern him" (Tirmidhi 2317).',
          'Imagine our neighborhoods, workplaces, and online groups if Muslims honored these two rules: rejoicing in a neighbor\'s success instead of envying it, speaking kindly or remaining silent, and avoiding gossip or needless arguments.',
          'Combined with "Do not get angry" (Bukhari 6116), these narrations offer a practical blueprint for emotional maturity and community harmony.'
        ],
        bodyHa: [
          'Imam an-Nawawi ya tattara sama da Hadisai arba\'in masu gina halayen Musulmi. Daga cikinsu akwai: "Dayanku ba zai zama cikakken mumini ba har sai ya so wa dan uwansa abin da yake so wa kansa" (Bukhari 13), da kuma "Yana daga kyawun Musuluncin mutum barin abin da bai shafe shi ba" (Tirmidhi 2317).',
          'Ka yi tunanin yadda unguwanninmu da wuraren aiki da shafukan sada zumunta za su kasance idan Musulmi suka kiyaye wadannan ka\'idoji biyu: murna da nasarar makwabci maimakon hassada, fadin alheri ko yin shiru, da guje wa gulma da gardama.',
          'Tare da Hadisin "Kada ka yi fushi" (Bukhari 6116), wadannan karantarwa suna gina nutsuwa da zaman lafiya a al\'umma.'
        ],
        keyPoints: [
          'Love for fellow believers what you sincerely love for yourself.',
          'Speak good or remain silent; avoid gossip and idle disputes.',
          'Self-restraint during anger is true prophetic strength.'
        ],
        keyPointsHa: [
          'Ka so wa dan uwanka abin da kake so wa kanka.',
          'Ka fadi alheri ko ka yi shiru; ka guji gulma da gardama maras amfani.',
          'Kame kai lokacin fushi shine karfi na gaskiya.'
        ],
        reference: 'Sahih al-Bukhari 13, 6116; Jami\' at-Tirmidhi 2317',
      },
    ],
    quiz: [
      {
        id: 'hd_q1',
        question: 'What does the word "Isnad" refer to in Hadith sciences?',
        questionHa: 'Menene ma\'anar "Isnad" a ilmin Hadisi?',
        options: ['The translation language', 'The chain of narrators', 'The page layout', 'The chapter title'],
        optionsHa: ['Harshen fassara', 'Sarkar maruwaita', 'Tsarin shafi', 'Taken babi'],
        correctIndex: 1,
        explanation: 'Isnad is the chain of narrators connecting the report back to its original speaker.',
        explanationHa: 'Isnad shine sarkar maruwaita da ke sada labarin zuwa ga tushensa.',
      },
      {
        id: 'hd_q2',
        question: 'Which term describes the actual text/content of a Hadith?',
        questionHa: 'Wace kalma ce ke nufin ainihin rubutun ko ma\'anar Hadisi?',
        options: ['Matn', 'Qibla', 'Rukn', 'Waqf'],
        optionsHa: ['Matn', 'Alkibla', 'Rukuni', 'Wakafi'],
        correctIndex: 0,
        explanation: 'Matn is the transmitted text or description of what the Prophet ﷺ said or did.',
        explanationHa: 'Matn shine ainihin magana ko siffar aikin Annabi ﷺ da aka ruwaito.',
      },
      {
        id: 'hd_q3',
        question: 'How many core conditions must be met for a Hadith to be graded Sahih?',
        questionHa: 'Sharudda guda nawa ne dole su cika don Hadisi ya zama Sahihi?',
        options: ['Two', 'Three', 'Five', 'Ten'],
        optionsHa: ['Biyu', 'Uku', 'Biyar', 'Goma'],
        correctIndex: 2,
        explanation: 'Continuous chain, uprightness, precision, no contradiction with stronger reports, and no hidden defect.',
        explanationHa: 'Hadin sarka, adalci, karfin hadda, rashin sabawa mafi inganci, da rashin boyayyen lahani.',
      },
      {
        id: 'hd_q4',
        question: 'Which Hadith opens both Sahih al-Bukhari and Forty Hadith an-Nawawi?',
        questionHa: 'Wane Hadisi ne ya bude Sahih al-Bukhari da Arba\'una Nawawi duka?',
        options: ['Actions are judged by intentions', 'Rules of inheritance', 'Months of the Hijri year', 'Fasting in Shawwal'],
        optionsHa: ['Ayyuka suna dogara da niyya', 'Hukunce-hukuncen gado', 'Watannin Hijira', 'Azumin Shawwal'],
        correctIndex: 0,
        explanation: '"Innama al-a\'malu bin-niyyat" — actions are judged by intentions.',
        explanationHa: '"Innama al-a\'malu bin-niyyat" — ayyuka suna dogara ne da niyya.',
      },
      {
        id: 'hd_q5',
        question: 'What is the responsible action before forwarding a Hadith online?',
        questionHa: 'Wane mataki ne ya dace kafin yada Hadisi a intanet?',
        options: ['Forward immediately if it sounds nice', 'Verify its source and authenticity grading', 'Add your own words to make it longer', 'Never mention the narrator'],
        optionsHa: ['Yada shi nan take idan ya yi dadi', 'Tabbatar da tushensa da ingancinsa', 'Kara masa kalmomi don ya yi tsayi', 'Boye tushen labarin'],
        correctIndex: 1,
        explanation: 'Authenticity verification protects the religion from fabricated or weak attributions.',
        explanationHa: 'Tabbatar da inganci yana kare addini daga jingina maganar karya ga Annabi ﷺ.',
      },
    ],
  },
  {
    id: 'tafsir_fatihah',
    discipline: 'Tafsir',
    title: 'Guided Reflection on Surah Al-Fatihah',
    titleHa: 'Tafsirin Suratul Fatiha da Tunani',
    arabicTitle: 'تأملات في تفسير سورة الفاتحة',
    level: 'Beginner',
    estimatedTime: '50 mins',
    description: 'Deep yet accessible verse-by-verse reflection on the Seven Oft-Repeated Verses recited in every unit of daily prayer.',
    descriptionHa: 'Fassara da tunani mai zurfi kan ayoyi bakwai masu maimaituwa da ake karantawa a kowace raka\'ar sallah.',
    bookAuthor: 'UMMAH CONNECT Qur\'anic Studies',
    bookEdition: 'Vol. 4 · 2026 Bilingual Edition',
    bookIntroEn: 'Surah Al-Fatihah—the Opening, Mother of the Book—is recited at least seventeen times every single day during obligatory prayers. Understanding its meaning transforms Salah from routine recitation into a living conversation with Allah.\n\nDrawing on the concise themes of Tafsir al-Muyassar, this book explores how praise, mercy, accountability, sincere worship, and daily guidance fit together perfectly in seven short verses.',
    bookIntroHa: 'Suratul Fatiha—Mabudiyar Littafi kuma Uwar Littafi—ana karanta ta a kalla sau goma sha bakwai kowace rana a sallolin farilla. Fahimtar ma\'anarta tana mayar da sallah daga karatu na al\'ada zuwa tattaunawa ta gaskiya tsakanin bawa da Allah.\n\nTare da bin ma\'anonin Tafsir al-Muyassar, wannan littafi yana bayyana yadda yabo, rahama, lissafi, ibada, da rokon shiriya suka hadu a ayoyi bakwai gajeru.',
    bookConclusionEn: 'Try reciting Al-Fatihah in your next prayer with a brief pause after each ayah, recalling the famous Hadith Qudsi where Allah responds personally to His servant verse by verse. Finish the quiz to unlock Essential Qur\'anic Arabic.',
    bookConclusionHa: 'Ka gwada karanta Fatiha a sallarka ta gaba kana tsayawa kadan bayan kowace aya, kana tuna Hadisi Kudusi inda Allah ke amsa wa bawansa aya bayan aya. Kammala tambayoyin gwaji domin bude darasin Larabcin Alkur\'ani.',
    lessons: [
      {
        id: 'tf_1',
        title: 'Bismillah, Al-Hamd & The Ocean of Mercy',
        titleHa: 'Bismillah, Alhamdu da Tekun Rahama',
        arabicTitle: 'البسملة والحمد والرحمة',
        duration: '16 mins',
        summary: 'Opening with Allah\'s Name, uniting praise with gratitude, and tasting Ar-Rahman Ar-Rahim.',
        summaryHa: 'Farawa da sunan Allah, hada yabo da godiya, da fahimtar ma\'anar Ar-Rahman Ar-Rahim.',
        bodyEn: [
          'Every Surah (save At-Tawbah) begins with Bismillahir-Rahmanir-Rahim: beginning in the Name of Allah, seeking blessing and admitting we have no strength without Him. Al-Hamdulillahi Rabbil-\'Alamin teaches that all true praise and grateful love belong to Allah, the Lord who creates, nurtures, and sustains every realm.',
          'Scholars distinguish beautifully between Ar-Rahman and Ar-Rahim: Ar-Rahman speaks to Allah\'s vast, overflowing mercy encompassing all creation—sunlight, rain, oxygen, and provision for every soul; Ar-Rahim highlights His special, enduring mercy granted specifically to believers in guidance and the Hereafter.',
          'Placing Maliki Yawmid-Din (Master of the Day of Judgment) directly after Mercy balances hope and reverence: Allah is infinitely merciful, yet entirely just.'
        ],
        bodyHa: [
          'Kowace Sura (banda At-Taubah) tana farawa da Bismillahir-Rahmanir-Rahim: farawa da sunan Allah don neman albarka da nuna cewa ba mu da karfi sai da Shi. Al-Hamdulillahi Rabbil-\'Alamin yana koya mana cewa dukkan yabo da godiya na Allah ne, Ubangijin da ke halitta, raino, da azurta dukkan halittu.',
          'Malamai sun bambanta tsakanin Ar-Rahman da Ar-Rahim cikin kyau: Ar-Rahman na nuna yalwatacciyar rahamar Allah da ta mamaye dukkan halittu—hasken rana, ruwan sama, iska, da arziki; Ar-Rahim kuma na nuna rahamarSa ta musamman mai dorewa ga muminai a shiriya da lahira.',
          'Sanya Maliki Yawmid-Din (Mamallakin ranar sakamako) nan take bayan rahama yana daidaita fata da tsoro: Allah Mai yawan rahama ne, kuma Mai cikakken adalci.'
        ],
        keyPoints: [
          'Al-Hamd combines both loving praise and heartfelt gratitude.',
          'Ar-Rahman: universal mercy; Ar-Rahim: special enduring mercy for believers.',
          'Mercy paired with Day of Judgment keeps hope and accountability balanced.'
        ],
        keyPointsHa: [
          'Al-Hamd yana hada yabo mai cike da soyayya da godiya.',
          'Ar-Rahman: rahama ta gama-gari; Ar-Rahim: rahama ta musamman ga muminai.',
          'Hada rahama da ranar sakamako yana daidaita fata da jin tsoron Allah.'
        ],
        reference: 'Tafsir al-Muyassar 1:1-4; Sahih Muslim 395',
      },
      {
        id: 'tf_2',
        title: 'Iyyaka Na\'budu — The Covenant of Sincere Worship',
        titleHa: 'Iyyaka Na\'budu — Alkawarin Ibada Ta Gaskiya',
        arabicTitle: 'إياك نعبد وإياك نستعين',
        duration: '17 mins',
        summary: 'Why worship comes before seeking help, and why the verse uses "We" instead of "I".',
        summaryHa: 'Dalilin da ya sa ibada ta zo kafin neman taimako, da hikimar amfani da jam\'i "Mu".',
        bodyEn: [
          'Iyyaka na\'budu wa iyyaka nasta\'in ("You alone we worship, and You alone we ask for help") sits at the very center of Surah Al-Fatihah. Notice the word order: "You alone" comes first to emphasize exclusivity—rejecting both showing off (cured by "You alone we worship") and arrogant self-reliance (cured by "You alone we ask for help").',
          'Also notice the plural pronoun "we" even when praying alone in a quiet room. Islam trains the heart to remember it belongs to one global Ummah; every believer asks Allah alongside millions of brothers and sisters around the world.',
          'Worship precedes asking for assistance because true humility starts with obedience, yet even to worship properly we immediately admit we need Allah\'s help.'
        ],
        bodyHa: [
          'Iyyaka na\'budu wa iyyaka nasta\'in ("Kai kadai muke bautawa, kuma Kai kadai muke neman taimako") ita ce tsakiyar Suratul Fatiha. Ka lura da jerin kalmomin: "Kai kadai" ya zo da farko don kebancewa—yana warkar da riya (ta hanyar "Kai kadai muke bautawa") da jiji-da-kai (ta hanyar "Kai kadai muke neman taimako").',
          'Haka nan ka lura da kalmar jam\'i "Mu" ko da kana sallah kai kadai a daki. Musulunci yana koyar da zuciya cewa tana cikin al\'umma daya ta duniya; kowane mumini yana addu\'a tare da miliyoyin \'yan uwansa.',
          'Ibada ta zo kafin neman taimako domin kaskantar da kai na gaskiya yana farawa da biyayya, amma duk da haka muna furta bukatarmu ga taimakon Allah.'
        ],
        keyPoints: [
          '"You alone we worship" cures Riya\' (showing off).',
          '"You alone we ask for help" cures arrogance and despair.',
          'The plural "we" fosters global brotherhood and shared prayer.'
        ],
        keyPointsHa: [
          '"Kai kadai muke bautawa" tana warkar da riya.',
          '"Kai kadai muke neman taimako" tana warkar da girman kai da yanke kauna.',
          'Kalmar "Mu" tana karfafa \'yan uwantaka a tsakanin Musulmi.'
        ],
        reference: 'Tafsir al-Muyassar 1:5; Madarij as-Salikin',
      },
      {
        id: 'tf_3',
        title: 'Asking Daily for the Straight Path (Hidayah)',
        titleHa: 'Rokon Shiriya Zuwa Tafarki Madaidaici Kullum',
        arabicTitle: 'اهدنا الصراط المستقيم',
        duration: '17 mins',
        summary: 'Why even devout Muslims ask for guidance seventeen times a day.',
        summaryHa: 'Dalilin da ya sa hatta salihai ke rokon shiriya sau goma sha bakwai a rana.',
        bodyEn: [
          'If a Muslim is already praying, why ask Allah Ihdinas-Sirat al-Mustaqim ("Guide us to the Straight Path") in every single unit? Because Hidayah has two dimensions: knowing the truth (Hidayat al-Irshad) and being granted steady strength to walk upon it until death (Hidayat at-Tawfiq).',
          'Every new hour brings fresh choices—a business deal, a family disagreement, a tempting post on a screen. We beg Allah to keep us on the path of those He favored: the prophets, truthful ones, martyrs, and righteous—and away from two traps: knowing truth yet rejecting it out of arrogance, or acting zealously without sound knowledge.',
          'Ending with "Ameen" (O Allah, answer us!) seals the prayer with heartfelt hope.'
        ],
        bodyHa: [
          'Idan Musulmi ma yana sallah, me ya sa zai rika cewa Ihdinas-Sirat al-Mustaqim ("Ka shiryar da mu tafarki madaidaici") a kowace raka\'a? Domin shiriya tana da bangarori biyu: sanin gaskiya (Hidayatul Irshad) da samun karfin tsayuwa a kanta har karshen rayuwa (Hidayatut Taufiq).',
          'Kowace sabuwar sa\'a tana kawo sabon zabi—ciniki, sabanin gida, ko wani abu a waya. Muna rokon Allah Ya tabbatar da mu a tafarkin wadanda Ya yi wa ni\'ima: annabawa, masu gaskiya, shahidai, da salihai—kuma Ya nisantamu da tarko biyu: sanin gaskiya amma a ki binta, ko yin aiki ba tare da ilimi ingantacce ba.',
          'Kammalawa da "Amin" (Ya Allah, ka amsa mana!) tana rufe addu\'ar da kyakkyawan fata.'
        ],
        keyPoints: [
          'Guidance requires both knowledge of truth and steadfast strength to act on it.',
          'Balance sound knowledge with sincere righteous practice.',
          'Say "Ameen" thoughtfully at the close of Al-Fatihah.'
        ],
        keyPointsHa: [
          'Shiriya tana bukatar sanin gaskiya da kuma karfin aikata ta.',
          'A hada ilimi ingantacce da aiki na gaskiya.',
          'A fadi "Amin" da tunani a karshen Fatiha.'
        ],
        reference: 'Tafsir al-Muyassar 1:6-7; Surah An-Nisa 4:69',
      },
    ],
    quiz: [
      {
        id: 'tf_q1',
        question: 'In Surah Al-Fatihah 1:5, which phrase comes first?',
        questionHa: 'A Suratul Fatiha 1:5, wace jimla ce ta zo da farko?',
        options: ['It is You we ask for help', 'It is You we worship', 'Master of the Day', 'Guide us'],
        optionsHa: ['Kai kadai muke neman taimako', 'Kai kadai muke bautawa', 'Mamallakin ranar', 'Ka shiryar da mu'],
        correctIndex: 1,
        explanation: '"Iyyaka na\'budu" (You alone we worship) comes before "wa iyyaka nasta\'in" (and You alone we ask for help).',
        explanationHa: '"Iyyaka na\'budu" (Kai kadai muke bautawa) ta zo kafin "wa iyyaka nasta\'in".',
      },
      {
        id: 'tf_q2',
        question: 'How is the difference between Ar-Rahman and Ar-Rahim often summarized?',
        questionHa: 'Yaya ake takaita bambanci tsakanin Ar-Rahman da Ar-Rahim?',
        options: ['Universal mercy vs. special enduring mercy for believers', 'Old vs. new', 'Anger vs. patience', 'Night vs. morning'],
        optionsHa: ['Rahama ta gama-gari da rahama ta musamman ga muminai', 'Tsoho da sabo', 'Fushi da hakuri', 'Dare da safe'],
        correctIndex: 0,
        explanation: 'Ar-Rahman covers all creation broadly; Ar-Rahim emphasizes enduring mercy for believers.',
        explanationHa: 'Ar-Rahman ta game dukkan halitta; Ar-Rahim ta kebanta ga muminai.',
      },
      {
        id: 'tf_q3',
        question: 'Why does Al-Fatihah use "we" ("Guide us") even when a Muslim prays alone?',
        questionHa: 'Me ya sa Fatiha ke amfani da "Mu" ("Ka shiryar da mu") ko da mutum yana sallah shi kadai?',
        options: ['Only Imams may pray alone', 'It reminds believers they belong to one Ummah', 'It means the angels write twice', 'It is required only in Ramadan'],
        optionsHa: ['Limamai ne kadai ke sallah su kadai', 'Yana tuna cewa muminai al\'umma daya ne', 'Mala\'iku na rubutawa sau biyu', 'A Ramadan kawai ake fadi'],
        correctIndex: 1,
        explanation: 'The plural pronoun unites every praying heart with the global Muslim community.',
        explanationHa: 'Kalmar jam\'i tana hada kowace zuciya da dukkan al\'ummar Musulmi.',
      },
      {
        id: 'tf_q4',
        question: 'Why do we ask Allah for Hidayah (guidance) every day in Salah?',
        questionHa: 'Me ya sa muke rokon shiriya (Hidayah) kullum a cikin sallah?',
        options: ['We need steadfast strength to keep acting on truth daily', 'Al-Fatihah only works once a week', 'To memorize Arabic faster', 'Because prayer cannot be heard otherwise'],
        optionsHa: ['Muna bukatar karfin tsayuwa a kan gaskiya kullum', 'Fatiha na aiki sau daya a mako', 'Don haddar Larabci', 'Saboda ba a jin addu\'a'],
        correctIndex: 0,
        explanation: 'Guidance includes remaining steadfast and choosing wisely in every new situation.',
        explanationHa: 'Shiriya ta hada da dorewa da zaben abin da ya dace a kowane hali.',
      },
      {
        id: 'tf_q5',
        question: 'What does saying "Ameen" at the end of Al-Fatihah mean?',
        questionHa: 'Menene ma\'anar fadin "Amin" a karshen Suratul Fatiha?',
        options: ['Good morning', 'O Allah, accept and answer our prayer', 'I have finished fasting', 'Peace upon the house'],
        optionsHa: ['Barka da safiya', 'Ya Allah, ka karba kuma ka amsa addu\'armu', 'Na gama azumi', 'Aminci a gida'],
        correctIndex: 1,
        explanation: '"Ameen" is a heartfelt supplication asking Allah to accept our request for guidance.',
        explanationHa: '"Amin" addu\'a ce ta rokon Allah Ya amsa rokonmu na shiriya.',
      },
    ],
  },
  {
    id: 'arabic_quranic',
    discipline: 'Arabic',
    title: 'Essential Qur\'anic Arabic & Tajweed Keys',
    titleHa: 'Tushen Larabcin Alkur\'ani da Tajwidi',
    arabicTitle: 'أساسيات العربية القرآنية والتجويد',
    level: 'Beginner',
    estimatedTime: '60 mins',
    description: 'High-frequency Qur\'anic words, Sun & Moon letters, and key Makharij/Tajweed clarity tailored for Hausa and English learners.',
    descriptionHa: 'Kalmomin Alkur\'ani masu yawan maimaituwa, haruffan Shamsiyya da Qamariyya, da ka\'idojin Tajwidi ga masu jin Hausa da Turanci.',
    bookAuthor: 'UMMAH CONNECT Arabic Faculty',
    bookEdition: 'Vol. 5 · 2026 Bilingual Edition',
    bookIntroEn: 'Did you know that roughly 100 high-frequency words and particles account for over half of the words printed on an average page of the Mushaf? Even modest progress in Qur\'anic Arabic dramatically deepens your emotional connection to Salah and recitation.\n\nNotice too for Hausa speakers: Hausa already shares hundreds of rich roots with Arabic (such as ilimi, rahama, kitab/littafi, albarka, hikima, adalci), giving you a natural head start!',
    bookIntroHa: 'Shin ka sani cewa kusan kalmomi da haruffa 100 masu yawan maimaituwa suna dauke da fiye da rabin kalmomin shafin Alkur\'ani? Dan karamin kokari a koyon Larabcin Alkur\'ani yana kara zurfin fahimtar sallah da tilawa.\n\nWani abin farin ciki ga masu jin Hausa shine: Hausa tana da daruruwan kalmomi masu kamanceceniya da Larabci (kamar ilimi, rahama, littafi, albarka, hikima, adalci)—wannan babbar dama ce gare ka!',
    bookConclusionEn: 'Congratulations on reaching the final course in the UMMAH CONNECT foundational curriculum! Review the vocabulary table in your downloaded PDF textbook, practice recognizing Sun and Moon letters on a page of Juz Amma, and submit the final quiz below to unlock your Certificate of Completion.',
    bookConclusionHa: 'Barka da isowa darasi na karshe a tsarin koyon ilimin Musulunci na UMMAH CONNECT! Ka duba jadawalin kalmomi a littafin PDF da ka sauke, ka yi gwajin haruffan Shamsiyya da Qamariyya a shafin Juz Amma, sannan ka amsa tambayoyin karshe domin samun Takardar Shaidar Kammala Karatu.',
    lessons: [
      {
        id: 'ar_1',
        title: 'High-Frequency Qur\'anic Words & Hausa Bridges',
        titleHa: 'Kalmomin Alkur\'ani Masu Yawa da Kamancensu da Hausa',
        arabicTitle: 'كلمات قرآنية متكررة',
        duration: '20 mins',
        summary: 'Recognize core prepositions, nouns, and verbs appearing hundreds of times across every Mushaf page.',
        summaryHa: 'Gane muhimman haruffa da sunaye da ke maimaituwa sau daruruwa a kowane shafin Alkur\'ani.',
        bodyEn: [
          'Start with six tiny connectors that appear everywhere: وَ (wa — and), فِي (fi — in), مِنْ (min — from), عَلَى (\'ala — upon), إِلَى (ila — to/toward), and لَا (la — no/not). Learning just these six lets you immediately break long verses into readable pieces.',
          'Next, recognize frequent spiritual nouns that sound wonderfully familiar to Hausa and English ears: رَبّ (Rabb — Lord/Sustainer), كِتَاب (Kitab — Book/littafi), عِلْم (\'Ilm — knowledge/ilimi), رَحْمَة (Rahmah — mercy/rahama), نُور (Nur — light/haske), قَلْب (Qalb — heart/zuciya), and صَبْر (Sabr — patience/hakuri).',
          'Each time you recite your daily Surah, underline or mentally note three words you already recognize. Recognition builds joyful momentum far faster than rote memorization.'
        ],
        bodyHa: [
          'Ka fara da kananan haruffa shida masu bayyana ko\'ina: وَ (wa — da), فِي (fi — cikin), مِنْ (min — daga), عَلَى (\'ala — a kan), إِلَى (ila — zuwa), da لَا (la — a\'a/ba). Koyon wadannan shida kadai zai taimake ka ka fahimci tsarin ayoyi masu tsawo.',
          'Na gaba, ka gane sunayen da suke da kusanci da Hausa sosai: رَبّ (Rabb — Ubangiji), كِتَاب (Kitab — littafi), عِلْم (\'Ilm — ilimi), رَحْمَة (Rahmah — rahama), نُور (Nur — haske), قَلْب (Qalb — zuciya), da صَبْر (Sabr — hakuri).',
          'Duk lokacin da kake tilawar kullum, ka rika lura da kalmomi uku da ka riga ka gane ma\'anarsu. Wannan yana kara sha\'awar karatu da sauri.'
        ],
        keyPoints: [
          'Core particles: وَ (and), فِي (in), مِنْ (from), عَلَى (upon), إِلَى (to), لَا (not).',
          'Key nouns: رَبّ (Lord), كِتَاب (Book), رَحْمَة (mercy), نُور (light), صَبْر (patience).',
          'Hausa loanwords create a natural bridge into Qur\'anic vocabulary.'
        ],
        keyPointsHa: [
          'Muhimman haruffa: وَ (da), فِي (cikin), مِنْ (daga), عَلَى (a kan), إِلَى (zuwa), لَا (ba).',
          'Sunaye masu yawa: رَبّ (Ubangiji), كِتَاب (littafi), رَحْمَة (rahama), نُور (haske), صَبْر (hakuri).',
          'Kalmomin Hausa masu tushen Larabci suna saukaka fahimtar Alkur\'ani.'
        ],
        reference: 'Qur\'anic Vocabulary Primer (Juz Amma)',
      },
      {
        id: 'ar_2',
        title: 'Sun & Moon Letters (Ash-Shamsiyyah & Al-Qamariyyah)',
        titleHa: 'Haruffan Shamsiyya da Qamariyya',
        arabicTitle: 'اللام الشمسية واللام القمرية',
        duration: '20 mins',
        summary: 'Master when the "L" in "Al-" is spoken clearly and when it smoothly merges into the next letter.',
        summaryHa: 'Koyi lokacin da ake furta "L" ta "Al-" sarai da lokacin da ake shigar da ita cikin harafi na gaba.',
        bodyEn: [
          'The definite article ال (Al-) corresponds to "the" in English. Every Arabic letter falls into one of two groups of 14 letters each after "Al-": Moon letters (Al-Qamariyyah) and Sun letters (Ash-Shamsiyyah).',
          'With Moon letters, the Lam (ل) carries a sukoon and is pronounced clearly—like saying "Al-Qamar" (the moon) or "Al-Hamdu" (الْحَمْدُ). Notice your tongue clearly taps behind your upper teeth for the "L" sound.',
          'With Sun letters, the Lam assimilates completely into the next letter, giving it a doubled stress (Shaddah)—like saying "Ash-Shams" (the sun) or "Ar-Rahman" (الرَّحْمَٰنِ). Never pronounce "Al-Rahman"; glide straight from the "A" into a strong "R"!'
        ],
        bodyHa: [
          'Harafin ma\'arifa ال (Al-) yana nufin "the" a Turanci. Dukkan haruffan Larabci guda 28 sun rabu kashi biyu (14 kowanne) bayan "Al-": haruffan Qamariyya (wata) da haruffan Shamsiyya (rana).',
          'A haruffan Qamariyya, Lam (ل) tana da sukuni kuma ana furta ta sarai—kamar "Al-Qamar" (wata) ko "Al-Hamdu" (الْحَمْدُ). Harshenka zai buga bayan hakoran sama don fitar da sautin "L".',
          'A haruffan Shamsiyya kuwa, Lam tana shigewa gaba daya cikin harafi na gaba mai Shaddah—kamar "Ash-Shams" (rana) ko "Ar-Rahman" (الرَّحْمَٰنِ). Kar ka ce "Al-Rahman"; wuce kai tsaye zuwa "Ar-Rahman"!'
        ],
        keyPoints: [
          'Moon (Qamariyyah): Lam is spoken clearly (الْحَمْدُ — Al-Hamdu).',
          'Sun (Shamsiyyah): Lam merges into next letter with Shaddah (الرَّحْمَٰنِ — Ar-Rahman).',
          '14 letters belong to Qamariyyah and 14 to Shamsiyyah.'
        ],
        keyPointsHa: [
          'Qamariyya: Ana furta Lam sarai (الْحَمْدُ — Al-Hamdu).',
          'Shamsiyya: Lam tana shigewa cikin harafi mai Shaddah (الرَّحْمَٰنِ — Ar-Rahman).',
          'Haruffa 14 ne Qamariyya, 14 ne Shamsiyya.'
        ],
        reference: 'Introductory Tajweed & Hafs Reading Guide',
      },
      {
        id: 'ar_3',
        title: 'Key Tajweed Habits: Ghunnah & Qalqalah',
        titleHa: 'Ka\'idojin Tajwidi: Gunna da Kalkala',
        arabicTitle: 'الغنة والقلقلة ومخارج الحروف',
        duration: '20 mins',
        summary: 'Two quick, high-impact recitation upgrades you can immediately practice in our AI Recitation Coach.',
        summaryHa: 'Ka\'idoji biyu masu matukar tasiri da za ka iya gwada su nan take a Coach na Karatun Alkur\'ani.',
        bodyEn: [
          'Ghunnah is a warm nasal hum held for about two vowel counts whenever you meet a Noon (نّ) or Meem (مّ) carrying a Shaddah—for example in إِنَّ (inna) and ثُمَّ (thumma). Rushing through a doubled Noon or Meem weakens the melodic beauty of the Qur\'an.',
          'Qalqalah is a gentle echoing bounce applied to five letters when they carry a Sukoon (especially when stopping at the end of an ayah): ق ط ب ج د (easy memory word: قُطْبُ جَدٍّ — Qutbu Jaddin). Practice it softly in Surah Al-Ikhlas: قُلْ هُوَ اللَّهُ أَحَدٌ (Qul huwallahu Ahad) with a crisp slight bounce on the final "d".',
          'After completing this chapter, open the AI Recitation Coach or Live Qur\'an Teacher studio to practice these sounds aloud and receive feedback.'
        ],
        bodyHa: [
          'Gunna (Ghunnah) sauti ne mai dadi da ke fitowa daga hanci na tsawon haraka biyu duk lokacin da aka ga Nun (نّ) ko Mim (مّ) mai Shaddah—kamar a إِنَّ (inna) da ثُمَّ (thumma). Yin gaggawa a cikinsu yana rage kyawun tilawa.',
          'Kalkala (Qalqalah) dan motsi/bugu ne mai taushi ga haruffa biyar idan suna da sukuni (musamman idan aka tsaya a karshen aya): ق ط ب ج د (kalmar tunawa: قُطْبُ جَدٍّ — Qutbu Jaddin). Gwada a Suratul Ikhlas: قُلْ هُوَ اللَّهُ أَحَدٌ tare da dan bugu mai kyau a harafin "d".',
          'Bayan ka kammala wannan babi, ka bude AI Recitation Coach ko dakin Malamin Alkur\'ani Kai-Tsaye domin yin gwaji a bayyane.'
        ],
        keyPoints: [
          'Ghunnah: hold نّ and مّ gently through the nose for 2 counts.',
          'Qalqalah letters: ق ط ب ج د (Qutbu Jaddin) bounce softly on sukoon.',
          'Always verify mastery by reciting aloud to a qualified teacher.'
        ],
        keyPointsHa: [
          'Gunna: rike نّ da مّ ta hanci na tsawon haraka biyu.',
          'Haruffan Kalkala: ق ط ب ج د (Qutbu Jaddin) idan suna da sukuni.',
          'A tabbatar da kwarewa ta hanyar karatu a gaban malami.'
        ],
        reference: 'Tuhfat al-Atfal & Al-Jazariyyah Themes',
      },
    ],
    quiz: [
      {
        id: 'ar_q1',
        question: 'In الرَّحْمَٰنِ (Ar-Rahman), the letter Ra (ر) is a:',
        questionHa: 'A cikin الرَّحْمَٰنِ (Ar-Rahman), harafin Ra (ر) yana cikin:',
        options: ['Moon letter (Qamariyyah)', 'Sun letter (Shamsiyyah)', 'Silent vowel', 'Qalqalah letter'],
        optionsHa: ['Qamariyya', 'Shamsiyya', 'Wasali mai shiru', 'Harafin Kalkala'],
        correctIndex: 1,
        explanation: 'Ra is a Sun letter (Shamsiyyah), so Lam assimilates into Ra with Shaddah.',
        explanationHa: 'Ra harafin Shamsiyya ne, don haka Lam tana shigewa cikin Ra mai Shaddah.',
      },
      {
        id: 'ar_q2',
        question: 'What does the high-frequency Arabic word "فِي" (fi) mean?',
        questionHa: 'Menene ma\'anar kalmar Larabci "فِي" (fi)?',
        options: ['In / inside', 'From', 'Not', 'Book'],
        optionsHa: ['A cikin', 'Daga', 'A\'a', 'Littafi'],
        correctIndex: 0,
        explanation: 'فِي (fi) means "in" or "inside" and appears hundreds of times in the Qur\'an.',
        explanationHa: 'فِي (fi) tana nufin "a cikin" kuma tana bayyana sau daruruwa a Alkur\'ani.',
      },
      {
        id: 'ar_q3',
        question: 'Which memory phrase groups all five Qalqalah (echo/bounce) letters?',
        questionHa: 'Wace kalmar tunawa ce ke hada haruffan Kalkala guda biyar?',
        options: ['Qutbu Jaddin (ق ط ب ج د)', 'Bismillah', 'Al-Hamdu', 'Ya-Seen'],
        optionsHa: ['Qutbu Jaddin (ق ط ب ج د)', 'Bismillah', 'Al-Hamdu', 'Ya-Sin'],
        correctIndex: 0,
        explanation: 'The five Qalqalah letters are Qaf, Taa, Baa, Jeem, and Dal.',
        explanationHa: 'Haruffan Kalkala biyar su ne: ق، ط، ب، ج، د.',
      },
      {
        id: 'ar_q4',
        question: 'How long is the nasal Ghunnah typically held on نّ and مّ?',
        questionHa: 'Tsawon haraka nawa ake rike Gunna a kan نّ da مّ?',
        options: ['Zero counts', 'About 2 counts', 'About 12 counts', 'Only at the start of Surah'],
        optionsHa: ['Ba a rikewa', 'Kusan haraka 2', 'Kusan haraka 12', 'A farkon sura kawai'],
        correctIndex: 1,
        explanation: 'Ghunnah mushaddadah on نّ and مّ is held softly through the nose for two counts.',
        explanationHa: 'Ana rike Gunna a kan نّ da مّ ta hanci na tsawon haraka biyu.',
      },
      {
        id: 'ar_q5',
        question: 'How should the "L" in الْحَمْدُ (Al-Hamdu) be pronounced?',
        questionHa: 'Yaya ake furta harafin "L" a cikin الْحَمْدُ (Al-Hamdu)?',
        options: ['Silently skipped', 'Pronounced clearly because Ha (ح) is a Moon letter', 'Bounced like Qalqalah', 'Replaced by Meem'],
        optionsHa: ['A wuce ba a furta ba', 'A furta sarai saboda Ha (ح) harafin Qamariyya ne', 'A yi mata kalkala', 'A canja zuwa Mim'],
        correctIndex: 1,
        explanation: 'ح is a Moon letter (Qamariyyah), so the Lam carries sukoon and is pronounced clearly.',
        explanationHa: 'Harafin ح yana cikin Qamariyya, don haka ana furta Lam sarai.',
      },
    ],
  },
];

export interface NigeriaMasjid {
  id: string;
  name: string;
  arabicName?: string;
  state: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  jummahTime: string;
  services: string[];
  notes?: string;
}

export const NIGERIA_MASJIDS: NigeriaMasjid[] = [
  {
    id: 'abuja_national',
    name: 'Abuja National Mosque',
    arabicName: 'المسجد الوطني بأبوجا',
    state: 'FCT Abuja',
    city: 'Abuja',
    address: 'Central Business District, Abuja',
    lat: 9.0609,
    lng: 7.4898,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Library', 'Parking', 'Tahfiz Classes'],
  },
  {
    id: 'kano_central',
    name: 'Kano Central Mosque (Emir\'s Palace)',
    arabicName: 'الجامع الكبير بكانو',
    state: 'Kano',
    city: 'Kano',
    address: 'Kofar Kudu, Emir\'s Palace, Kano Municipal',
    lat: 11.9956,
    lng: 8.5167,
    jummahTime: '13:45 WAT',
    services: ['Jumu\'ah', 'Islamic Studies', 'Historic Heritage', 'Wudu Area'],
  },
  {
    id: 'kano_al_furqan',
    name: 'Masjid Al-Furqan',
    arabicName: 'مسجد الفرقان',
    state: 'Kano',
    city: 'Kano',
    address: 'Alu Avenue, Nasarawa GRA, Kano',
    lat: 11.9964,
    lng: 8.5542,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Tafsir', 'Parking'],
  },
  {
    id: 'lagos_central',
    name: 'Lagos Central Mosque',
    arabicName: 'الجامع المركزي بلاغوس',
    state: 'Lagos',
    city: 'Lagos Island',
    address: '46A Nnamdi Azikiwe Street, Lagos Island',
    lat: 6.4573,
    lng: 3.3869,
    jummahTime: '13:45 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Wudu Area', 'Community Hall'],
  },
  {
    id: 'lagos_lekki',
    name: 'Lekki Central Mosque',
    arabicName: 'مسجد ليكي المركزي',
    state: 'Lagos',
    city: 'Lekki',
    address: 'Lekki Phase 1, Eti-Osa, Lagos',
    lat: 6.4474,
    lng: 3.4723,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Parking', 'Madrasah'],
  },
  {
    id: 'kaduna_sultan_bello',
    name: 'Sultan Bello Central Mosque',
    arabicName: 'مسجد السلطان بيلو',
    state: 'Kaduna',
    city: 'Kaduna',
    address: 'Ungwan Sarki, Kaduna North',
    lat: 10.5401,
    lng: 7.4368,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Tafsir Circles', 'Parking'],
  },
  {
    id: 'sokoto_sultan_bello',
    name: 'Sultan Bello Mosque (Sokoto)',
    arabicName: 'مسجد السلطان بيلو صكتو',
    state: 'Sokoto',
    city: 'Sokoto',
    address: 'Sultan\'s Palace Road, Sokoto',
    lat: 13.0637,
    lng: 5.2476,
    jummahTime: '13:45 WAT',
    services: ['Jumu\'ah', 'Islamic Studies', 'Wudu Area'],
  },
  {
    id: 'zaria_abu',
    name: 'ABU Samaru Central Mosque',
    arabicName: 'مسجد جامعة أحمدو بيلو',
    state: 'Kaduna',
    city: 'Zaria',
    address: 'Ahmadu Bello University Main Campus, Samaru, Zaria',
    lat: 11.1518,
    lng: 7.6544,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Library', 'Youth Halqah'],
  },
  {
    id: 'ibadan_central',
    name: 'Oja\'ba Central Mosque',
    arabicName: 'الجامع المركزي بإبادان',
    state: 'Oyo',
    city: 'Ibadan',
    address: 'Oja\'ba Market Road, Ibadan',
    lat: 7.3767,
    lng: 3.8961,
    jummahTime: '13:45 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Community Learning'],
  },
  {
    id: 'ilorin_central',
    name: 'Ilorin Central Mosque',
    arabicName: 'الجامع المركزي بإلورن',
    state: 'Kwara',
    city: 'Ilorin',
    address: 'Emir\'s Road, Oja Oba, Ilorin',
    lat: 8.4966,
    lng: 4.5421,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'Parking', 'Historic Heritage'],
  },
  {
    id: 'maiduguri_central',
    name: 'Maiduguri Central Mosque (Shehu\'s Palace)',
    arabicName: 'الجامع الكبير بمايدوغوري',
    state: 'Borno',
    city: 'Maiduguri',
    address: 'Shehu\'s Palace, Maiduguri',
    lat: 11.8469,
    lng: 13.1571,
    jummahTime: '13:45 WAT',
    services: ['Jumu\'ah', 'Islamic Studies', 'Wudu Area'],
  },
  {
    id: 'ph_central',
    name: 'Port Harcourt Central Mosque',
    arabicName: 'الجامع المركزي ببورت هاركورت',
    state: 'Rivers',
    city: 'Port Harcourt',
    address: 'Victoria Street, Township, Port Harcourt',
    lat: 4.7774,
    lng: 7.0134,
    jummahTime: '13:30 WAT',
    services: ['Jumu\'ah', 'Sisters Section', 'New Muslim Support'],
  },
];

export interface ParentingGuide {
  id: string;
  title: string;
  audience: 'Parents' | 'Family' | 'Teens';
  summary: string;
  tips: string[];
  reference: string;
}

export const PARENTING_GUIDES: ParentingGuide[] = [
  {
    id: 'pg_gentle_prayer',
    title: 'Building Love for Salah Without Harshness',
    audience: 'Parents',
    summary: 'Prophetic warmth and steady routine help children grow to love meeting Allah every day.',
    tips: [
      'Invite children early to stand beside you with smiles and praise rather than scolding.',
      'Begin teaching prayer lovingly at age seven, connecting Salah to gratitude and calm.',
      'Let kids hear your own gentle du\'a for them after prayer.',
    ],
    reference: 'Sunan Abu Dawud 495',
  },
  {
    id: 'pg_screen_home',
    title: 'Peaceful Homes, Good Company & Digital Balance',
    audience: 'Family',
    summary: 'Creating simple screen-free family Qur\'an moments after Maghrib or before sleep.',
    tips: [
      'Set a calm 15-minute family Qur\'an & story circle right after Maghrib.',
      'Model phone-free presence during meals and bedtime stories.',
      'Praise honesty, sharing, and gentle speech with siblings.',
    ],
    reference: 'Surah At-Tahrim 66:6',
  },
  {
    id: 'pg_adab_parents',
    title: 'Honoring Elders & Service in the Home',
    audience: 'Teens',
    summary: 'Helping young people turn small daily chores and respectful tones into rewarded worship.',
    tips: [
      'Practice greeting the family with Assalamu Alaikum upon entering the home.',
      'Pair kindness to grandparents and neighbors with stories from the Seerah.',
    ],
    reference: 'Surah Al-Isra 17:23-24',
  },
];

export interface KidsLearningCard {
  id: string;
  arabic: string;
  titleEn: string;
  titleHa: string;
  meaningEn: string;
  meaningHa: string;
  category: 'Manners' | 'Dua' | 'Iman';
}

export const KIDS_LEARNING_CARDS: KidsLearningCard[] = [
  {
    id: 'kc_bismillah',
    arabic: 'بِسْمِ اللَّهِ',
    titleEn: 'Before Eating or Starting',
    titleHa: 'Kafin Cin Abinci ko Fara Aiki',
    meaningEn: 'In the name of Allah.',
    meaningHa: 'Da sunan Allah.',
    category: 'Dua',
  },
  {
    id: 'kc_alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    titleEn: 'Thanking Allah',
    titleHa: 'Godiya ga Allah',
    meaningEn: 'All praise and thanks are for Allah.',
    meaningHa: 'Dukkan yabo da godiya na Allah ne.',
    category: 'Dua',
  },
  {
    id: 'kc_salam',
    arabic: 'السَّلَامُ عَلَيْكُمْ',
    titleEn: 'Greeting Muslims',
    titleHa: 'Gaisuwar Musulunci',
    meaningEn: 'Peace be upon you.',
    meaningHa: 'Aminci ya tabbata a gare ku.',
    category: 'Manners',
  },
  {
    id: 'kc_jazakallah',
    arabic: 'جَزَاكَ اللَّهُ خَيْرًا',
    titleEn: 'Saying Thank You',
    titleHa: 'Gode wa Mutum',
    meaningEn: 'May Allah reward you with goodness.',
    meaningHa: 'Allah ya saka maka da alheri.',
    category: 'Manners',
  },
  {
    id: 'kc_subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    titleEn: 'Seeing Something Amazing',
    titleHa: 'Ganin Abin Mamaki na Allah',
    meaningEn: 'Glory be to Allah (He is free of imperfection).',
    meaningHa: 'Tsarki ya tabbata ga Allah.',
    category: 'Iman',
  },
  {
    id: 'kc_mashallah',
    arabic: 'مَا شَاءَ اللَّهُ',
    titleEn: 'Admiring a Blessing',
    titleHa: 'Ganin Ni\'ima Mai Kyau',
    meaningEn: 'What Allah has willed — asking Allah to bless it.',
    meaningHa: 'Abin da Allah Ya so ne.',
    category: 'Iman',
  },
];

export interface DefaultFamilyActivity {
  id: string;
  category: string;
  title: string;
  notes: string;
}

export const DEFAULT_FAMILY_ACTIVITIES: DefaultFamilyActivity[] = [
  { id: 'fam_fajr_salam', category: 'Worship', title: 'Morning Assalamu Alaikum & Waking Kindly for Fajr', notes: 'Start the day with warmth and gratitude.' },
  { id: 'fam_quran_circle', category: 'Qur\'an', title: '15-Minute Family Qur\'an Reading & Short Reflection', notes: 'Practice one Surah together after Maghrib.' },
  { id: 'fam_azkar_night', category: 'Azkar', title: 'Morning & Bedtime Azkar Together', notes: 'Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas.' },
  { id: 'fam_seerah_story', category: 'Stories', title: 'Weekly Seerah or Prophet Story Night', notes: 'Share one lesson about honesty, mercy, or patience.' },
  { id: 'fam_charity_jar', category: 'Character', title: 'Family Sadaqah Jar & Helping a Neighbor', notes: 'Teach children joy in giving.' },
  { id: 'fam_jummah_prep', category: 'Jumu\'ah', title: 'Friday Preparation: Clean Clothes, Ghusl & Surah Al-Kahf', notes: 'Increase Salawat upon the Prophet ﷺ.' },
];
