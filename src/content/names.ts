import type { Language } from './languages';
import type { AgeSet } from './problems';

/** The longest pet name that is kept, counted like the `maxLength` of an input. */
export const NAME_LENGTH = 24;

/**
 * Words for suggested pet names, one of each. All are kind, and none has a number that could be read
 * as a birth year. The Marathi and Hindi describing words keep one form, whatever comes after them.
 */
const WORDS: Record<Language, Record<AgeSet, [string, string]>> = {
  en: {
    '8-12': [
      'Curious Happy Brave Bouncy Jolly Clever Sunny Giggly Cosy Speedy Kind Dancing Sparkly Cheerful Gentle Lucky Zippy Merry Fluffy Smiling',
      'Mango Puppy Panda Laddoo Kitten Parrot Rocket Squirrel Jalebi Bunny Koala Peacock Penguin Turtle Guava Elephant Kite Dolphin Firefly Cub',
    ],
    '13-17': [
      'Chill Cosmic Neon Witty Bold Electric Quiet Epic Curious Turbo Lunar Pixel Clever Stellar Breezy Mighty Swift Mellow Groovy Fearless',
      'Falcon Comet Panther Samosa Nova Tiger Remix Gecko Phoenix Otter Echo Wolf Skater Yeti Meteor Cobra Rider Vada Raven Orbit',
    ],
    '18-40': [
      'Steady Bright Wandering Calm Curious Bold Mindful Breezy Clever Grounded Sunny Nimble Easygoing Thoughtful Quiet Cheerful Daring Mellow Fresh Hopeful',
      'Chai Monsoon Compass Kingfisher Trekker Banyan Mango Lantern Sparrow Horizon Filter Cardamom Sailor Tide Leopard Cedar Voyager Marigold Nomad River',
    ],
    '41-75': [
      'Calm Wise Gentle Golden Steady Warm Serene Cheerful Graceful Patient Sunny Peaceful Kind Quiet Radiant Hearty Mellow Thoughtful Noble Bright',
      'Banyan Lotus River Sandalwood Jasmine Tulsi Sunrise Garden Peepal Marigold Koel Veena Mountain Lamp Tabla Neem Saffron Peacock Sitar Breeze',
    ],
  },
  mr: {
    '8-12': [
      'हुशार चपळ आनंदी जिज्ञासू खेळकर शूर गोड मस्त प्रेमळ धमाल उत्साही गमतीदार चमकदार गुणी झटपट मायाळू',
      'आंबा ससा पोपट मोर वाघोबा हत्ती पांडा पतंग जिलेबी खारुताई कासव मनीमाऊ रॉकेट डॉल्फिन पेरू काजवा मासोळी फुलपाखरू चांदोबा पेंग्विन',
    ],
    '13-17': [
      'बिनधास्त मस्त हुशार निडर कूल सुपर टर्बो चपळ धमाल भन्नाट शांत जबरदस्त जिज्ञासू धाडसी निऑन कॉस्मिक',
      'गरुड धूमकेतू चित्ता वडापाव वाघ रॉकेट बिबट्या उल्का फिनिक्स लांडगा मिसळ रायडर तारा वादळ पँथर ससाणा रोबो पिक्सेल स्केटर गेमर',
    ],
    '18-40': [
      'शांत बिनधास्त उत्साही जिज्ञासू हुशार आनंदी कल्पक धाडसी दिलदार निवांत आशावादी प्रेमळ खंबीर हसतमुख सजग सुंदर',
      'चहा पाऊस सह्याद्री वारा प्रवास डोंगर क्षितिज कंदील आंबा गड वेलदोडा समुद्र पहाट चाफा खंड्या सूर दिवा मोगरा बहर किनारा',
    ],
    '41-75': [
      'शांत प्रेमळ निवांत प्रसन्न समाधानी आनंदी सुंदर उत्साही हसतमुख कृपाळू तेजस्वी मायाळू स्थिर सुरेल दिलदार गुणी',
      'वटवृक्ष कमळ चंदन तुळस मोगरा नदी सूर्योदय बाग पिंपळ झेंडू कोकिळा वीणा डोंगर समई तबला केशर मोर सतार पहाट चाफा',
    ],
  },
  hi: {
    '8-12': [
      'होशियार ख़ुश जिज्ञासु बहादुर तेज़ मस्त चंचल मिलनसार नटखट गुणी हँसमुख चमकदार उत्साही झटपट दयालु समझदार',
      'आम ख़रगोश तोता मोर शेरू हाथी पांडा पतंग जलेबी गिलहरी कछुआ लड्डू रॉकेट डॉल्फ़िन अमरूद जुगनू मछली तितली चंदा पेंगुइन',
    ],
    '13-17': [
      'बिंदास मस्त होशियार निडर कूल सुपर टर्बो तेज़ धमाल शांत ज़बरदस्त जिज्ञासु बहादुर निऑन कॉस्मिक धाकड़',
      'बाज़ धूमकेतु चीता समोसा बाघ रॉकेट तेंदुआ उल्का फ़ीनिक्स भेड़िया मोमो राइडर सितारा तूफ़ान पैंथर रोबो पिक्सेल स्केटर गेमर रीमिक्स',
    ],
    '18-40': [
      'शांत बेफ़िक्र उत्साही जिज्ञासु होशियार ख़ुश दिलदार साहसी ख़ुशमिज़ाज आशावादी सजग हँसमुख समझदार बिंदास ज़िंदादिल सुंदर',
      'चाय बारिश हिमालय मुसाफ़िर पहाड़ क्षितिज लालटेन आम इलायची समंदर सवेरा चंपा दीया मोगरा किनारा बरगद नदी गौरैया सफ़र बादल',
    ],
    '41-75': [
      'शांत दयालु प्रसन्न संतुष्ट ख़ुश सुंदर उत्साही हँसमुख कृपालु तेजस्वी स्थिर दिलदार समझदार मिलनसार कोमल गुणी',
      'बरगद कमल चंदन तुलसी मोगरा नदी सूर्योदय बग़ीचा पीपल गेंदा कोयल वीणा पहाड़ दीपक तबला केसर मोर सितार सवेरा चंपा',
    ],
  },
};

/** Every name that can be suggested. */
export function petNames(age: AgeSet, language: Language): string[] {
  const [first, second] = WORDS[language][age].map((words) => words.split(' '));
  return first.flatMap((a) => second.map((b) => (language === 'en' ? a + b : `${a} ${b}`)));
}

/** A name picked at random, and never the one that was just turned down. */
export function suggestName(age: AgeSet, language: Language, not = ''): string {
  const names = petNames(age, language).filter((name) => name !== not);
  return names[Math.floor(Math.random() * names.length)];
}

/** A typed name without extra spaces, and no longer than there is room for. */
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim();
