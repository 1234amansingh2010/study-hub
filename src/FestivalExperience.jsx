import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const FIXED_OBSERVANCES = [
  // Month, day, key, English title, Hindi title, emoji, short bilingual message
  [1,1,"new-year","New Year's Day","नववर्ष की हार्दिक शुभकामनाएँ","🎆","New hopes • नई उम्मीदें"],
  [1,4,"world-braille-day","World Braille Day","विश्व ब्रेल दिवस","⠿","Accessibility • समावेश"],
  [1,9,"pravasi-bharatiya-divas","Pravasi Bharatiya Divas","प्रवासी भारतीय दिवस","🌏","Global Indian community • वैश्विक भारतीय"],
  [1,12,"national-youth-day","National Youth Day","राष्ट्रीय युवा दिवस","🚀","Young minds • युवा शक्ति"],
  [1,15,"indian-army-day","Indian Army Day","भारतीय सेना दिवस","🪖","Courage • सेवा"],
  [1,24,"national-girl-child-day","National Girl Child Day","राष्ट्रीय बालिका दिवस","🌸","Equal opportunity • समान अवसर"],
  [1,24,"international-education-day","International Day of Education","अंतरराष्ट्रीय शिक्षा दिवस","📚","Education for all • सबके लिए शिक्षा"],
  [1,25,"national-voters-day","National Voters' Day","राष्ट्रीय मतदाता दिवस","🗳️","Informed citizenship • जागरूक नागरिकता"],
  [1,26,"republic-day","Republic Day","गणतंत्र दिवस की हार्दिक शुभकामनाएँ","🇮🇳","Constitution • एकता • गौरव"],
  [1,30,"martyrs-day","Martyrs' Day (India)","शहीद दिवस","🕯️","Remembering sacrifice • बलिदान को नमन"],
  [2,2,"world-wetlands-day","World Wetlands Day","विश्व आर्द्रभूमि दिवस","🪷","Protect wetlands • आर्द्रभूमि बचाएँ"],
  [2,4,"world-cancer-day","World Cancer Day","विश्व कैंसर दिवस","🎗️","Awareness • जागरूकता"],
  [2,10,"world-pulses-day","World Pulses Day","विश्व दलहन दिवस","🌱","Healthy food • पौष्टिक भोजन"],
  [2,11,"women-girls-science-day","International Day of Women and Girls in Science","विज्ञान में महिलाओं और बालिकाओं का अंतरराष्ट्रीय दिवस","🔬","Science for everyone • विज्ञान सबके लिए"],
  [2,13,"world-radio-day","World Radio Day","विश्व रेडियो दिवस","📻","Connecting voices • आवाज़ों का संगम"],
  [2,20,"world-social-justice-day","World Day of Social Justice","विश्व सामाजिक न्याय दिवस","⚖️","Fairness • समान न्याय"],
  [2,21,"international-mother-language-day","International Mother Language Day","अंतरराष्ट्रीय मातृभाषा दिवस","🗣️","Celebrate languages • भाषाओं का सम्मान"],
  [2,28,"national-science-day","National Science Day","राष्ट्रीय विज्ञान दिवस","🧪","Discover • प्रश्न पूछें • खोजें"],
  [3,3,"world-wildlife-day","World Wildlife Day","विश्व वन्यजीव दिवस","🐘","Protect wildlife • वन्यजीव बचाएँ"],
  [3,8,"international-womens-day","International Women's Day","अंतरराष्ट्रीय महिला दिवस","💜","Respect • Equality • सशक्तिकरण"],
  [3,14,"international-mathematics-day","International Day of Mathematics (Pi Day)","अंतरराष्ट्रीय गणित दिवस","π","Think mathematically • गणितीय सोच"],
  [3,20,"international-day-happiness","International Day of Happiness","अंतरराष्ट्रीय प्रसन्नता दिवस","😊","Share happiness • खुशियाँ बाँटें"],
  [3,21,"international-day-forests","International Day of Forests","अंतरराष्ट्रीय वन दिवस","🌳","Save forests • वन बचाएँ"],
  [3,21,"world-poetry-day","World Poetry Day","विश्व कविता दिवस","✍️","Words inspire • शब्दों की शक्ति"],
  [3,22,"world-water-day","World Water Day","विश्व जल दिवस","💧","Save every drop • जल बचाएँ"],
  [3,23,"world-meteorological-day","World Meteorological Day","विश्व मौसम विज्ञान दिवस","🌦️","Understand our climate • मौसम को समझें"],
  [3,24,"world-tuberculosis-day","World Tuberculosis Day","विश्व क्षय रोग दिवस","🩺","Awareness • स्वास्थ्य जागरूकता"],
  [4,7,"world-health-day","World Health Day","विश्व स्वास्थ्य दिवस","❤️","Health for all • सबका स्वास्थ्य"],
  [4,18,"world-heritage-day","World Heritage Day","विश्व धरोहर दिवस","🏛️","Protect heritage • विरासत बचाएँ"],
  [4,22,"earth-day","Earth Day","पृथ्वी दिवस","🌍","Care for our planet • धरती की देखभाल"],
  [4,23,"world-book-day","World Book and Copyright Day","विश्व पुस्तक एवं कॉपीराइट दिवस","📖","Read • Imagine • Grow"],
  [4,25,"world-malaria-day","World Malaria Day","विश्व मलेरिया दिवस","🦟","Prevention • बचाव"],
  [4,26,"world-intellectual-property-day","World Intellectual Property Day","विश्व बौद्धिक संपदा दिवस","💡","Ideas matter • नवाचार का सम्मान"],
  [4,29,"international-dance-day","International Dance Day","अंतरराष्ट्रीय नृत्य दिवस","💃","Celebrate movement • कला का उत्सव"],
  [5,1,"labour-day","International Workers' Day","अंतरराष्ट्रीय श्रमिक दिवस","🛠️","Honour every worker • श्रम का सम्मान"],
  [5,3,"world-press-freedom-day","World Press Freedom Day","विश्व प्रेस स्वतंत्रता दिवस","📰","Truth • जिम्मेदार पत्रकारिता"],
  [5,8,"world-red-cross-day","World Red Cross and Red Crescent Day","विश्व रेड क्रॉस दिवस","➕","Humanity • मानवता"],
  [5,11,"national-technology-day","National Technology Day (India)","राष्ट्रीय प्रौद्योगिकी दिवस","💻","Innovation • नवाचार"],
  [5,12,"international-nurses-day","International Nurses Day","अंतरराष्ट्रीय नर्स दिवस","🩺","Care • सेवा"],
  [5,15,"international-day-families","International Day of Families","अंतरराष्ट्रीय परिवार दिवस","👨‍👩‍👧‍👦","Togetherness • परिवार"],
  [5,17,"world-telecommunication-day","World Telecommunication and Information Society Day","विश्व दूरसंचार एवं सूचना समाज दिवस","📡","Connect responsibly • डिजिटल जुड़ाव"],
  [5,18,"international-museum-day","International Museum Day","अंतरराष्ट्रीय संग्रहालय दिवस","🏺","Explore history • इतिहास जानें"],
  [5,20,"world-bee-day","World Bee Day","विश्व मधुमक्खी दिवस","🐝","Protect pollinators • परागणकर्ताओं की रक्षा"],
  [5,21,"world-day-cultural-diversity","World Day for Cultural Diversity","विश्व सांस्कृतिक विविधता दिवस","🎨","Many cultures • एक साझा दुनिया"],
  [5,22,"international-day-biodiversity","International Day for Biological Diversity","अंतरराष्ट्रीय जैव विविधता दिवस","🦋","Nature's variety • प्रकृति की विविधता"],
  [5,31,"world-no-tobacco-day","World No Tobacco Day","विश्व तंबाकू निषेध दिवस","🚭","Healthy choices • स्वस्थ जीवन"],
  [6,5,"world-environment-day","World Environment Day","विश्व पर्यावरण दिवस","🌿","Protect our planet • पर्यावरण बचाएँ"],
  [6,8,"world-oceans-day","World Oceans Day","विश्व महासागर दिवस","🌊","Keep oceans clean • महासागर स्वच्छ रखें"],
  [6,12,"world-day-against-child-labour","World Day Against Child Labour","बाल श्रम निषेध विश्व दिवस","🧒","Every child deserves education • हर बच्चे को शिक्षा"],
  [6,14,"world-blood-donor-day","World Blood Donor Day","विश्व रक्तदाता दिवस","🩸","Give blood • जीवन बचाएँ"],
  [6,20,"world-refugee-day","World Refugee Day","विश्व शरणार्थी दिवस","🕊️","Dignity • सम्मान"],
  [6,21,"international-yoga-day","International Day of Yoga","अंतरराष्ट्रीय योग दिवस","🧘","Balance • संतुलन"],
  [6,26,"international-day-drug-abuse","International Day Against Drug Abuse and Illicit Trafficking","नशीली दवाओं के दुरुपयोग के विरुद्ध अंतरराष्ट्रीय दिवस","🤝","Awareness • सुरक्षित समाज"],
  [7,11,"world-population-day","World Population Day","विश्व जनसंख्या दिवस","🌐","Sustainable future • सतत भविष्य"],
  [7,15,"world-youth-skills-day","World Youth Skills Day","विश्व युवा कौशल दिवस","🧰","Skills for tomorrow • भविष्य के कौशल"],
  [7,18,"nelson-mandela-day","Nelson Mandela International Day","नेल्सन मंडेला अंतरराष्ट्रीय दिवस","🕊️","Service • समानता"],
  [7,26,"kargil-vijay-diwas","Kargil Vijay Diwas","कारगिल विजय दिवस","🇮🇳","Remembering courage • वीरता को नमन"],
  [7,28,"world-hepatitis-day","World Hepatitis Day","विश्व हेपेटाइटिस दिवस","🩺","Health awareness • स्वास्थ्य जागरूकता"],
  [7,30,"international-day-friendship","International Day of Friendship","अंतरराष्ट्रीय मित्रता दिवस","🤝","Friendship • मित्रता"],
  [8,7,"national-handloom-day","National Handloom Day","राष्ट्रीय हथकरघा दिवस","🧵","Celebrate artisans • कारीगरों का सम्मान"],
  [8,9,"international-day-world-indigenous-peoples","International Day of the World's Indigenous Peoples","विश्व के स्वदेशी लोगों का अंतरराष्ट्रीय दिवस","🌏","Respect communities • समुदायों का सम्मान"],
  [8,12,"international-youth-day","International Youth Day","अंतरराष्ट्रीय युवा दिवस","🚀","Youth voices • युवा शक्ति"],
  [8,14,"partition-horrors-remembrance-day","Partition Horrors Remembrance Day","विभाजन विभीषिका स्मृति दिवस","🕯️","Remember history • इतिहास का स्मरण"],
  [8,15,"independence-day","Independence Day (India)","स्वतंत्रता दिवस की हार्दिक शुभकामनाएँ","🇮🇳","Freedom • Unity • जिम्मेदारी"],
  [8,19,"world-photography-day","World Photography Day","विश्व फोटोग्राफी दिवस","📷","Capture stories • यादें सँजोएँ"],
  [8,29,"national-sports-day","National Sports Day (India)","राष्ट्रीय खेल दिवस","🏅","Play fair • स्वस्थ रहें"],
  [9,5,"teachers-day-india","Teachers' Day (India)","शिक्षक दिवस की शुभकामनाएँ","📚","Honour teachers • गुरुओं को नमन"],
  [9,8,"international-literacy-day","International Literacy Day","अंतरराष्ट्रीय साक्षरता दिवस","📖","Literacy for all • सबके लिए साक्षरता"],
  [9,14,"hindi-diwas","Hindi Diwas","हिंदी दिवस","अ","भाषा • संस्कृति • अभिव्यक्ति"],
  [9,15,"engineers-day-india","Engineers' Day (India)","अभियंता दिवस","⚙️","Design • Build • Innovate"],
  [9,15,"international-day-democracy","International Day of Democracy","अंतरराष्ट्रीय लोकतंत्र दिवस","🏛️","Participation • जागरूक भागीदारी"],
  [9,16,"world-ozone-day","World Ozone Day","विश्व ओजोन दिवस","🌤️","Protect the ozone layer • ओजोन बचाएँ"],
  [9,21,"international-day-peace","International Day of Peace","अंतरराष्ट्रीय शांति दिवस","🕊️","Peace • सद्भाव"],
  [9,27,"world-tourism-day","World Tourism Day","विश्व पर्यटन दिवस","🧳","Discover responsibly • जिम्मेदार पर्यटन"],
  [9,28,"world-rabies-day","World Rabies Day","विश्व रेबीज दिवस","🐾","Prevention • बचाव"],
  [9,29,"world-heart-day","World Heart Day","विश्व हृदय दिवस","❤️","Care for your heart • हृदय का ध्यान"],
  [10,1,"international-day-older-persons","International Day of Older Persons","अंतरराष्ट्रीय वृद्धजन दिवस","👵","Respect elders • बड़ों का सम्मान"],
  [10,2,"gandhi-jayanti","Gandhi Jayanti","गांधी जयंती","🕊️","Truth • Non-violence • शांति"],
  [10,4,"world-animal-day","World Animal Day","विश्व पशु दिवस","🐾","Kindness to animals • पशुओं के प्रति दया"],
  [10,5,"world-teachers-day","World Teachers' Day","विश्व शिक्षक दिवस","🍎","Teachers inspire • शिक्षक प्रेरणा देते हैं"],
  [10,10,"world-mental-health-day","World Mental Health Day","विश्व मानसिक स्वास्थ्य दिवस","💚","Well-being matters • मानसिक स्वास्थ्य जरूरी"],
  [10,11,"international-day-girl-child","International Day of the Girl Child","अंतरराष्ट्रीय बालिका दिवस","🌷","Empower every girl • हर बालिका को अवसर"],
  [10,16,"world-food-day","World Food Day","विश्व खाद्य दिवस","🌾","Food security • खाद्य सुरक्षा"],
  [10,24,"united-nations-day","United Nations Day","संयुक्त राष्ट्र दिवस","🌐","Cooperation • वैश्विक सहयोग"],
  [10,31,"national-unity-day","National Unity Day (India)","राष्ट्रीय एकता दिवस","🇮🇳","Unity • एकता"],
  [11,5,"world-tsunami-awareness-day","World Tsunami Awareness Day","विश्व सुनामी जागरूकता दिवस","🌊","Preparedness • आपदा तैयारी"],
  [11,10,"world-science-day","World Science Day for Peace and Development","विश्व विज्ञान दिवस","🔬","Science for peace • शांति के लिए विज्ञान"],
  [11,14,"childrens-day","Children's Day (India)","बाल दिवस की शुभकामनाएँ","🎈","Learn • Play • Grow"],
  [11,16,"international-day-tolerance","International Day for Tolerance","अंतरराष्ट्रीय सहिष्णुता दिवस","🤝","Respect differences • विविधता का सम्मान"],
  [11,19,"world-toilet-day","World Toilet Day","विश्व शौचालय दिवस","🚰","Sanitation for all • सबके लिए स्वच्छता"],
  [11,20,"world-childrens-day","World Children's Day","विश्व बाल दिवस","🧒","Every child matters • हर बच्चा महत्वपूर्ण"],
  [11,25,"international-day-elimination-violence-women","International Day for the Elimination of Violence against Women","महिलाओं के विरुद्ध हिंसा उन्मूलन अंतरराष्ट्रीय दिवस","🧡","Safety • सम्मान"],
  [11,26,"constitution-day","Constitution Day (India)","संविधान दिवस","📜","Our Constitution • हमारा गौरव"],
  [12,1,"world-aids-day","World AIDS Day","विश्व एड्स दिवस","🎗️","Awareness • संवेदनशीलता"],
  [12,3,"international-day-persons-disabilities","International Day of Persons with Disabilities","अंतरराष्ट्रीय दिव्यांगजन दिवस","♿","Accessibility • समान भागीदारी"],
  [12,4,"indian-navy-day","Indian Navy Day","भारतीय नौसेना दिवस","⚓","Courage • समुद्री सुरक्षा"],
  [12,5,"international-volunteer-day","International Volunteer Day","अंतरराष्ट्रीय स्वयंसेवक दिवस","🙌","Service • सेवा"],
  [12,7,"armed-forces-flag-day","Armed Forces Flag Day (India)","सशस्त्र सेना झंडा दिवस","🇮🇳","Honour our forces • सशस्त्र बलों का सम्मान"],
  [12,9,"international-anti-corruption-day","International Anti-Corruption Day","अंतरराष्ट्रीय भ्रष्टाचार निरोधक दिवस","⚖️","Integrity • ईमानदारी"],
  [12,10,"human-rights-day","Human Rights Day","मानवाधिकार दिवस","🕊️","Dignity • समान अधिकार"],
  [12,11,"international-mountain-day","International Mountain Day","अंतरराष्ट्रीय पर्वत दिवस","🏔️","Protect mountain ecosystems • पर्वत बचाएँ"],
  [12,16,"vijay-diwas","Vijay Diwas (India)","विजय दिवस","🇮🇳","Remember courage • वीरता को नमन"],
  [12,18,"international-migrants-day","International Migrants Day","अंतरराष्ट्रीय प्रवासी दिवस","🌍","Dignity • सम्मान"],
  [12,20,"international-human-solidarity-day","International Human Solidarity Day","अंतरराष्ट्रीय मानव एकजुटता दिवस","🤝","Together • एकजुटता"],
  [12,25,"christmas","Christmas Day","क्रिसमस की शुभकामनाएँ","🎄","Joy • Peace • सद्भाव"],
  [12,31,"new-years-eve","New Year's Eve","वर्षांत की शुभकामनाएँ","✨","Celebrate the year • वर्ष की उपलब्धियाँ"]
];

const FESTIVAL_THEMES = FIXED_OBSERVANCES.map(([month, day, key, en, hi, emoji, message]) => ({
  month, day, key, en, hi, emoji,
  match: [en.toLowerCase(), key],
  subtitleHi: message,
  subtitleEn: message
}));

function indiaDateParts() {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "numeric",
    day: "numeric"
  }).formatToParts(new Date());
  return {
    month: Number(parts.find(part => part.type === "month")?.value),
    day: Number(parts.find(part => part.type === "day")?.value)
  };
}

function getThemeKey(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return FESTIVAL_THEMES.find(item => item.match.includes(normalized))?.key || "";
}

export default function FestivalExperience({ language = "hi" }) {
  const [festival, setFestival] = useState(null);

  useEffect(() => {
    let active = true;
    let timer;
    const checkFestival = async () => {
      const { month, day } = indiaDateParts();
      let enabledRows = null;
      try {
        const { data, error } = await supabase
          .from("festival_schedule")
          .select("name_hi,name_en,title_hi,title_en,month,day,enabled")
          .eq("enabled", true);
        if (!error && Array.isArray(data)) enabledRows = data;
      } catch (error) {
        console.warn("Festival schedule unavailable; using built-in dates.", error);
      }

      const scheduled = enabledRows
        ? enabledRows.find(row => Number(row.month) === month && Number(row.day) === day && getThemeKey(row.name_en))
        : null;
      const fallback = FESTIVAL_THEMES.find(item => item.month === month && item.day === day);
      const themeKey = scheduled ? getThemeKey(scheduled.name_en) : (enabledRows ? "" : fallback?.key);
      const theme = FESTIVAL_THEMES.find(item => item.key === themeKey) || null;
      if (active) setFestival(theme);
    };

    checkFestival();
    timer = window.setInterval(checkFestival, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const theme = festival?.key || "";
    if (theme) {
      document.body.dataset.studyhubFestival = theme;
      document.documentElement.dataset.studyhubFestival = theme;
    } else {
      delete document.body.dataset.studyhubFestival;
      delete document.documentElement.dataset.studyhubFestival;
    }
    return () => {
      delete document.body.dataset.studyhubFestival;
      delete document.documentElement.dataset.studyhubFestival;
    };
  }, [festival]);

  if (!festival) return null;
  const hindi = language === "hi";
  return (
    <div className={`sh-festival-banner sh-festival-${festival.key}`} role="status" aria-live="polite">
      <span className="sh-festival-orbit sh-festival-orbit-one" aria-hidden="true">{festival.emoji}</span>
      <span className="sh-festival-orbit sh-festival-orbit-two" aria-hidden="true">✦</span>
      <div className="sh-festival-banner-copy">
        <span className="sh-festival-eyebrow">✦ STUDY HUB • FESTIVE EDITION ✦</span>
        <strong>{hindi ? festival.hi : festival.en} {festival.emoji}</strong>
        <small>{hindi ? festival.subtitleHi : festival.subtitleEn}</small>
      </div>
      <span className="sh-festival-stamp" aria-hidden="true">✦</span>
    </div>
  );
}
