export type EmojiSetId = 'hybrid' | 'whatsapp' | 'telegram' | 'apple' | 'twemoji';

export interface EmojiSetDefinition {
  id: EmojiSetId;
  name: string;
  badge: string;
  description: string;
  cdnSource: 'apple' | 'google' | 'twemoji';
  emojis: string[];
}

export const EMOJI_HEX_MAP: Record<string, { appleGoogle: string; twemoji: string }> = {
  // Top Reactions
  '👍': { appleGoogle: '1f44d', twemoji: '1f44d' },
  '❤️': { appleGoogle: '2764-fe0f', twemoji: '2764' },
  '🔥': { appleGoogle: '1f525', twemoji: '1f525' },
  '😂': { appleGoogle: '1f602', twemoji: '1f602' },
  '🎉': { appleGoogle: '1f389', twemoji: '1f389' },
  '😮': { appleGoogle: '1f62e', twemoji: '1f62e' },
  '😢': { appleGoogle: '1f622', twemoji: '1f622' },
  '🙏': { appleGoogle: '1f64f', twemoji: '1f64f' },
  '💡': { appleGoogle: '1f4a1', twemoji: '1f4a1' },
  '✅': { appleGoogle: '2705', twemoji: '2705' },
  '👏': { appleGoogle: '1f44f', twemoji: '1f44f' },
  '🤔': { appleGoogle: '1f914', twemoji: '1f914' },
  '🤯': { appleGoogle: '1f92f', twemoji: '1f92f' },
  '😱': { appleGoogle: '1f631', twemoji: '1f631' },
  '👎': { appleGoogle: '1f44e', twemoji: '1f44e' },
  '‼️': { appleGoogle: '203c-fe0f', twemoji: '203c' },
  '❓': { appleGoogle: '2753', twemoji: '2753' },
  '✨': { appleGoogle: '2728', twemoji: '2728' },
  '🚀': { appleGoogle: '1f680', twemoji: '1f680' },
  '😍': { appleGoogle: '1f60d', twemoji: '1f60d' },
  '😁': { appleGoogle: '1f601', twemoji: '1f601' },

  // Smileys & Emotion
  '🤣': { appleGoogle: '1f923', twemoji: '1f923' },
  '😊': { appleGoogle: '1f60a', twemoji: '1f60a' },
  '🥰': { appleGoogle: '1f970', twemoji: '1f970' },
  '🥳': { appleGoogle: '1f973', twemoji: '1f973' },
  '🤩': { appleGoogle: '1f929', twemoji: '1f929' },
  '😎': { appleGoogle: '1f60e', twemoji: '1f60e' },
  '😘': { appleGoogle: '1f618', twemoji: '1f618' },
  '🥺': { appleGoogle: '1f97a', twemoji: '1f97a' },
  '😭': { appleGoogle: '1f62d', twemoji: '1f62d' },
  '🫠': { appleGoogle: '1fae0', twemoji: '1fae0' },
  '🫡': { appleGoogle: '1fae1', twemoji: '1fae1' },
  '🤫': { appleGoogle: '1f92b', twemoji: '1f92b' },
  '😉': { appleGoogle: '1f609', twemoji: '1f609' },
  '🤗': { appleGoogle: '1f917', twemoji: '1f917' },
  '😏': { appleGoogle: '1f60f', twemoji: '1f60f' },
  '🤓': { appleGoogle: '1f913', twemoji: '1f913' },
  '🤪': { appleGoogle: '1f92a', twemoji: '1f92a' },
  '😈': { appleGoogle: '1f608', twemoji: '1f608' },
  '😴': { appleGoogle: '1f634', twemoji: '1f634' },
  '🤡': { appleGoogle: '1f921', twemoji: '1f921' },
  '💀': { appleGoogle: '1f480', twemoji: '1f480' },
  '👻': { appleGoogle: '1f47b', twemoji: '1f47b' },
  '💩': { appleGoogle: '1f4a9', twemoji: '1f4a9' },

  // Gestures & People
  '🤝': { appleGoogle: '1f91d', twemoji: '1f91d' },
  '🙌': { appleGoogle: '1f64c', twemoji: '1f64c' },
  '✌️': { appleGoogle: '270c-fe0f', twemoji: '270c' },
  '🤞': { appleGoogle: '1f91e', twemoji: '1f91e' },
  '🫶': { appleGoogle: '1faf6', twemoji: '1faf6' },
  '💪': { appleGoogle: '1f4aa', twemoji: '1f4aa' },
  '👋': { appleGoogle: '1f44b', twemoji: '1f44b' },
  '👌': { appleGoogle: '1f44c', twemoji: '1f44c' },
  '🤘': { appleGoogle: '1f918', twemoji: '1f918' },
  '👊': { appleGoogle: '1f44a', twemoji: '1f44a' },
  '👀': { appleGoogle: '1f440', twemoji: '1f440' },
  '🫂': { appleGoogle: '1fac2', twemoji: '1fac2' },

  // Hearts & Vibes
  '❤️‍🔥': { appleGoogle: '2764-fe0f-200d-1f525', twemoji: '2764-200d-1f525' },
  '💖': { appleGoogle: '1f496', twemoji: '1f496' },
  '💘': { appleGoogle: '1f498', twemoji: '1f498' },
  '💓': { appleGoogle: '1f493', twemoji: '1f493' },
  '💜': { appleGoogle: '1f49c', twemoji: '1f49c' },
  '💙': { appleGoogle: '1f499', twemoji: '1f499' },
  '🤍': { appleGoogle: '1f90d', twemoji: '1f90d' },
  '🖤': { appleGoogle: '1f5a4', twemoji: '1f5a4' },
  '💔': { appleGoogle: '1f494', twemoji: '1f494' },
  '💯': { appleGoogle: '1f4af', twemoji: '1f4af' },
  '⚡': { appleGoogle: '26a1', twemoji: '26a1' },
  '🌟': { appleGoogle: '1f31f', twemoji: '1f31f' },
  '💥': { appleGoogle: '1f4a5', twemoji: '1f4a5' },

  // Animals
  '🦆': { appleGoogle: '1f986', twemoji: '1f986' },
  '🐱': { appleGoogle: '1f431', twemoji: '1f431' },
  '🐶': { appleGoogle: '1f436', twemoji: '1f436' },
  '🐸': { appleGoogle: '1f438', twemoji: '1f438' },
  '🐻': { appleGoogle: '1f43b', twemoji: '1f43b' },
  '🦊': { appleGoogle: '1f98a', twemoji: '1f98a' },
  '🐧': { appleGoogle: '1f427', twemoji: '1f427' },
  '🐵': { appleGoogle: '1f435', twemoji: '1f435' },
  '🦄': { appleGoogle: '1f984', twemoji: '1f984' },
  '🐙': { appleGoogle: '1f419', twemoji: '1f419' },
  '🦉': { appleGoogle: '1f989', twemoji: '1f989' },
  '🐼': { appleGoogle: '1f43c', twemoji: '1f43c' },
  '🦋': { appleGoogle: '1f98b', twemoji: '1f98b' },
  '🐰': { appleGoogle: '1f430', twemoji: '1f430' },
  '🦁': { appleGoogle: '1f981', twemoji: '1f981' },

  // Fun & Food
  '👑': { appleGoogle: '1f451', twemoji: '1f451' },
  '💎': { appleGoogle: '1f48e', twemoji: '1f48e' },
  '🎯': { appleGoogle: '1f3af', twemoji: '1f3af' },
  '🏆': { appleGoogle: '1f3c6', twemoji: '1f3c6' },
  '🎈': { appleGoogle: '1f388', twemoji: '1f388' },
  '🎁': { appleGoogle: '1f381', twemoji: '1f381' },
  '🎵': { appleGoogle: '1f3b5', twemoji: '1f3b5' },
  '🌈': { appleGoogle: '1f308', twemoji: '1f308' },
  '☕': { appleGoogle: '2615', twemoji: '2615' },
  '🍕': { appleGoogle: '1f355', twemoji: '1f355' },
  '🍔': { appleGoogle: '1f354', twemoji: '1f354' },
  '🌮': { appleGoogle: '1f32e', twemoji: '1f32e' },
  '🍣': { appleGoogle: '1f363', twemoji: '1f363' },
  '🧋': { appleGoogle: '1f9cb', twemoji: '1f9cb' },
  '🥂': { appleGoogle: '1f942', twemoji: '1f942' },
  '🍿': { appleGoogle: '1f37f', twemoji: '1f37f' },
  '🎂': { appleGoogle: '1f382', twemoji: '1f382' },
  '🍟': { appleGoogle: '1f35f', twemoji: '1f35f' },
  '🍩': { appleGoogle: '1f369', twemoji: '1f369' },
  '🍦': { appleGoogle: '1f366', twemoji: '1f366' },
  '🍺': { appleGoogle: '1f37a', twemoji: '1f37a' },
};

/**
 * Verified relative paths from Tarikul-Islam-Anik/Telegram-Animated-Emojis@main
 */
export const TELEGRAM_ANIMATED_MAP: Record<string, string> = {
  // Top Reactions
  '👍': 'People/Thumbs Up.webp',
  '❤️': 'Symbols/Red Heart.webp',
  '🔥': 'Animals and Nature/Fire.webp',
  '😂': 'Smileys/Face With Tears Of Joy.webp',
  '🎉': 'Activity/Party Popper.webp',
  '😮': 'Smileys/Face With Open Mouth.webp',
  '😢': 'Smileys/Crying Face.webp',
  '🙏': 'People/Folded Hands.webp',
  '💡': 'Objects/Light Bulb.webp',
  '✅': 'Symbols/Check Mark Button.webp',
  '👏': 'People/Clapping Hands.webp',
  '🤔': 'Smileys/Thinking Face.webp',
  '🤯': 'Smileys/Exploding Head.webp',
  '😱': 'Smileys/Face Screaming In Fear.webp',
  '👎': 'People/Thumbs Down.webp',
  '‼️': 'Symbols/Double Exclamation Mark.webp',
  '❓': 'Symbols/Question Mark.webp',
  '✨': 'Activity/Sparkles.webp',
  '🚀': 'Travel and Places/Rocket.webp',
  '😁': 'Smileys/Beaming Face With Smiling Eyes.webp',

  // Smileys
  '🤣': 'Smileys/Rolling On The Floor Laughing.webp',
  '😊': 'Smileys/Smiling Face With Smiling Eyes.webp',
  '🥰': 'Smileys/Smiling Face With Hearts.webp',
  '🥳': 'Smileys/Partying Face.webp',
  '🤩': 'Smileys/Star Struck.webp',
  '😎': 'Smileys/Smiling Face With Sunglasses.webp',
  '😘': 'Smileys/Face Blowing A Kiss.webp',
  '🥺': 'Smileys/Pleading Face.webp',
  '😭': 'Smileys/Loudly Crying Face.webp',
  '🫠': 'Smileys/Melting Face.webp',
  '🫡': 'Smileys/Saluting Face.webp',
  '🤫': 'Smileys/Shushing Face.webp',
  '😉': 'Smileys/Winking Face.webp',
  '🤗': 'Smileys/Hugging Face.webp',
  '😏': 'Smileys/Smirking Face.webp',
  '🤓': 'Smileys/Nerd Face.webp',
  '🤪': 'Smileys/Zany Face.webp',
  '😈': 'Smileys/Smiling Face With Horns.webp',
  '😴': 'Smileys/Sleeping Face.webp',
  '🤡': 'Smileys/Clown Face.webp',
  '💀': 'Smileys/Skull.webp',
  '👻': 'Smileys/Ghost.webp',
  '💩': 'Smileys/Pile Of Poo.webp',

  // Gestures
  '🤝': 'People/Handshake.webp',
  '🙌': 'People/Raising Hands.webp',
  '✌️': 'People/Victory Hand.webp',
  '🤞': 'People/Crossed Fingers.webp',
  '🫶': 'People/Heart Hands.webp',
  '💪': 'People/Flexed Biceps.webp',
  '👋': 'People/Waving Hand.webp',
  '👌': 'People/Ok Hand.webp',
  '🤘': 'People/Sign Of The Horns.webp',
  '👊': 'People/Oncoming Fist.webp',
  '👀': 'People/Eyes.webp',
  '🫂': 'People/People Hugging.webp',

  // Hearts & Vibes
  '❤️‍🔥': 'Symbols/Heart On Fire.webp',
  '💖': 'Symbols/Sparkling Heart.webp',
  '💘': 'Symbols/Heart With Arrow.webp',
  '💓': 'Symbols/Beating Heart.webp',
  '💜': 'Symbols/Purple Heart.webp',
  '💙': 'Symbols/Blue Heart.webp',
  '🤍': 'Symbols/White Heart.webp',
  '🖤': 'Symbols/Black Heart.webp',
  '💔': 'Symbols/Broken Heart.webp',
  '💯': 'Symbols/Hundred Points.webp',
  '⚡': 'Animals and Nature/High Voltage.webp',
  '🌟': 'Animals and Nature/Glowing Star.webp',
  '💥': 'Symbols/Collision.webp',

  // Animals
  '🦆': 'Animals and Nature/Duck.webp',
  '🐱': 'Animals and Nature/Cat Face.webp',
  '🐶': 'Animals and Nature/Dog Face.webp',
  '🐸': 'Animals and Nature/Frog.webp',
  '🐻': 'Animals and Nature/Bear.webp',
  '🦊': 'Animals and Nature/Fox.webp',
  '🐧': 'Animals and Nature/Penguin.webp',
  '🐵': 'Animals and Nature/Monkey Face.webp',
  '🦄': 'Animals and Nature/Unicorn.webp',
  '🐙': 'Animals and Nature/Octopus.webp',
  '🦉': 'Animals and Nature/Owl.webp',
  '🐼': 'Animals and Nature/Panda.webp',
  '🦋': 'Animals and Nature/Butterfly.webp',
  '🐰': 'Animals and Nature/Rabbit Face.webp',
  '🦁': 'Animals and Nature/Lion.webp',

  // Fun & Food
  '👑': 'Objects/Crown.webp',
  '💎': 'Objects/Gem Stone.webp',
  '🏆': 'Activity/Trophy.webp',
  '🎈': 'Activity/Balloon.webp',
  '🎵': 'Objects/Musical Note.webp',
  '🌈': 'Animals and Nature/Rainbow.webp',
  '☕': 'Food and Drink/Hot Beverage.webp',
  '🍕': 'Food and Drink/Pizza.webp',
  '🍔': 'Food and Drink/Hamburger.webp',
  '🌮': 'Food and Drink/Taco.webp',
  '🍣': 'Food and Drink/Sushi.webp',
  '🧋': 'Food and Drink/Bubble Tea.webp',
  '🥂': 'Food and Drink/Clinking Glasses.webp',
  '🍿': 'Food and Drink/Popcorn.webp',
  '🎂': 'Food and Drink/Birthday Cake.webp',
  '🍟': 'Food and Drink/French Fries.webp',
  '🍩': 'Food and Drink/Doughnut.webp',
  '🍦': 'Food and Drink/Soft Ice Cream.webp',
};

export const EMOJI_KEYWORDS: Record<string, string> = {
  '👍': 'thumbs up like approve yes good cool ok',
  '❤️': 'red heart love romance like',
  '🔥': 'fire flame hot lit burn hype',
  '😂': 'laugh tears joy funny lol haha',
  '🎉': 'party popper celebrate confetti congrats',
  '😮': 'open mouth surprised shocked wow omg',
  '😢': 'crying sad tear upset',
  '🙏': 'pray folded hands please thanks thank you',
  '💡': 'light bulb idea smart bright',
  '✅': 'check mark done verify yes success',
  '👏': 'clap applause bravo congrats',
  '🤔': 'thinking hmm wonder ponder',
  '🤯': 'exploding head mind blown shocked',
  '😱': 'screaming fear shocked omg',
  '👎': 'thumbs down dislike no bad',
  '‼️': 'double exclamation bang alert',
  '❓': 'question mark what help',
  '✨': 'sparkles magic shine stars',
  '🚀': 'rocket launch space moon fast',
  '😍': 'heart eyes love adore crush',
  '😁': 'beaming grin smile happy teeth',
  '🤣': 'rofl rolling floor laugh hilarious lol',
  '😊': 'smile blush happy warm',
  '🥰': 'smiling hearts love adore sweet',
  '🥳': 'partying face birthday celebrate hat',
  '🤩': 'star struck amazed excited eyes',
  '😎': 'sunglasses cool chill shades',
  '😘': 'kiss blowing heart love',
  '🥺': 'pleading puppy eyes cute please',
  '😭': 'loudly crying sob sad tears',
  '🫠': 'melting face hot awkward',
  '🫡': 'salute respect yes sir',
  '🤫': 'shushing quiet secret shh',
  '😉': 'wink flirt playful',
  '🤗': 'hugging hug warm care',
  '😏': 'smirk sly cool',
  '🤓': 'nerd glasses geek smart',
  '🤪': 'zany crazy silly goofy',
  '😈': 'devil horns mischievous evil',
  '😴': 'sleeping tired zzz nap',
  '🤡': 'clown funny silly circus',
  '💀': 'skull dead skeleton lol',
  '👻': 'ghost boo halloween spooky',
  '💩': 'poop poo funny',
  '🤝': 'handshake deal agree',
  '🙌': 'raising hands hooray celebrate praise',
  '✌️': 'peace victory two fingers',
  '🤞': 'crossed fingers luck hope',
  '🫶': 'heart hands love',
  '💪': 'flexed biceps strong muscle gym',
  '👋': 'wave hello hi bye',
  '👌': 'ok hand perfect nice',
  '🤘': 'rock horns metal',
  '👊': 'fist bump punch',
  '👀': 'eyes look watching',
  '🫂': 'people hugging hug comfort',
  '❤️‍🔥': 'heart on fire passion love lit',
  '💖': 'sparkling heart love pink',
  '💘': 'heart arrow cupid love',
  '💓': 'beating heart pulse love',
  '💜': 'purple heart love',
  '💙': 'blue heart love',
  '🤍': 'white heart love pure',
  '🖤': 'black heart dark love',
  '💔': 'broken heart sad breakup',
  '💯': 'hundred points 100 perfect',
  '⚡': 'high voltage lightning bolt energy fast',
  '🌟': 'glowing star shine bright',
  '💥': 'collision boom bang explosion',
  '🦆': 'duck bird quack animal',
  '🐱': 'cat kitty meow animal pet',
  '🐶': 'dog puppy woof animal pet',
  '🐸': 'frog ribbit toad animal',
  '🐻': 'bear teddy animal',
  '🦊': 'fox animal',
  '🐧': 'penguin bird cold animal',
  '🐵': 'monkey ape animal',
  '🦄': 'unicorn horse magic animal',
  '🐙': 'octopus sea ocean animal',
  '🦉': 'owl bird night wise animal',
  '🐼': 'panda bear bamboo animal',
  '🦋': 'butterfly bug insect pretty',
  '🐰': 'rabbit bunny cute animal',
  '🦁': 'lion king roar animal',
  '👑': 'crown king queen royal',
  '💎': 'gem diamond crystal',
  '🎯': 'target bullseye goal dart',
  '🏆': 'trophy win winner cup',
  '🎈': 'balloon party birthday',
  '🎁': 'gift present box birthday',
  '🎵': 'musical note music song',
  '🌈': 'rainbow colors pride sky',
  '☕': 'coffee hot beverage tea cafe',
  '🍕': 'pizza slice food cheese',
  '🍔': 'burger hamburger food',
  '🌮': 'taco mexican food',
  '🍣': 'sushi japanese food',
  '🧋': 'bubble tea boba drink',
  '🥂': 'clinking glasses cheers champagne celebrate',
  '🍿': 'popcorn movie snack',
  '🎂': 'birthday cake dessert party',
  '🍟': 'french fries snack food',
  '🍩': 'doughnut donut sweet dessert',
  '🍦': 'ice cream cone dessert',
  '🍺': 'beer mug drink cheers',
};

export const EMOJI_SETS: Record<EmojiSetId, EmojiSetDefinition> = {
  telegram: {
    id: 'telegram',
    name: 'Telegram Animated',
    badge: 'Telegram Style',
    description: 'Telegram-style animated emojis with jumbo bubble-less pop & particle effects',
    cdnSource: 'apple',
    emojis: ['👍', '❤️', '🔥', '🎉', '👏', '😁', '🤔', '🤯', '😱', '🙏'],
  },
  hybrid: {
    id: 'hybrid',
    name: 'Modern Duo',
    badge: 'WhatsApp + Telegram',
    description: 'High-gloss Apple/WhatsApp 3D graphics with the curated top reactions from both apps',
    cdnSource: 'apple',
    emojis: ['👍', '❤️', '🔥', '😂', '🎉', '😮', '🙏', '💡', '✅'],
  },
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp Signature',
    badge: 'WhatsApp Style',
    description: 'The iconic 6-reaction quick bar from WhatsApp with authentic glossy 3D artwork',
    cdnSource: 'apple',
    emojis: ['👍', '❤️', '😂', '😮', '😢', '🙏'],
  },
  apple: {
    id: 'apple',
    name: 'Apple / iOS Tapback',
    badge: 'iMessage Style',
    description: 'Crisp, minimalist iOS tapback set with heart, thumbs, and punctuation',
    cdnSource: 'apple',
    emojis: ['❤️', '👍', '👎', '😂', '‼️', '❓'],
  },
  twemoji: {
    id: 'twemoji',
    name: 'Twemoji Vector',
    badge: 'Twitter / X Style',
    description: 'Clean, flat vector aesthetic with vibrant colors and sharp geometric balance',
    cdnSource: 'twemoji',
    emojis: ['👍', '❤️', '🔥', '✨', '🚀', '🙏', '💡', '✅'],
  },
};

export const EMOJI_PICKER_CATEGORIES = [
  {
    name: 'Top Reactions',
    id: 'reactions',
    emojis: ['👍', '❤️', '🔥', '😂', '🎉', '😮', '😢', '🙏', '💡', '✅', '👏', '🤔', '🤯', '😱'],
  },
  {
    name: 'Smileys',
    id: 'smileys',
    emojis: [
      '🤣', '😊', '🥰', '🥳', '🤩', '😎', '😁', '😘', '🥺', '😭',
      '🫠', '🫡', '🤫', '😉', '🤗', '😏', '🤓', '🤪', '😈', '😴',
      '🤡', '💀', '👻', '💩',
    ],
  },
  {
    name: 'Gestures',
    id: 'gestures',
    emojis: ['👍', '👎', '👏', '🙏', '🤝', '🙌', '🫶', '✌️', '🤞', '💪', '👋', '👌', '🤘', '👊', '👀', '🫂'],
  },
  {
    name: 'Hearts & Vibes',
    id: 'hearts',
    emojis: [
      '❤️', '❤️‍🔥', '💖', '💘', '💓', '💜', '💙', '🤍', '🖤', '💔',
      '💯', '🔥', '⚡', '✨', '🌟', '💥', '‼️', '❓',
    ],
  },
  {
    name: 'Animals',
    id: 'animals',
    emojis: ['🦆', '🐱', '🐶', '🐸', '🐻', '🦊', '🐧', '🐵', '🦄', '🐙', '🦉', '🐼', '🦋', '🐰', '🦁'],
  },
  {
    name: 'Fun & Food',
    id: 'fun_food',
    emojis: [
      '🚀', '👑', '💎', '🏆', '🎈', '🎵', '🌈', '☕', '🍕', '🍔',
      '🌮', '🍣', '🧋', '🥂', '🍿', '🎂', '🍟', '🍩', '🍦', '🍺',
    ],
  },
];

const TELEGRAM_ANIMATED_CDN_BASE =
  'https://cdn.jsdelivr.net/gh/Tarikul-Islam-Anik/Telegram-Animated-Emojis@main';

export function buildTelegramAnimatedUrl(relativePath: string): string {
  const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/');
  return `${TELEGRAM_ANIMATED_CDN_BASE}/${encodedPath}`;
}

export function getTelegramAnimatedEmojiUrl(emoji: string): string | null {
  const relativePath = TELEGRAM_ANIMATED_MAP[emoji];
  if (!relativePath) return null;
  return buildTelegramAnimatedUrl(relativePath);
}

export function getNotoAnimatedFallbackUrl(emoji: string): string | null {
  const map = EMOJI_HEX_MAP[emoji];
  if (!map) return null;
  const codepoint = map.twemoji.replace(/-/g, '_');
  return `https://fonts.gstatic.com/s/e/notoemoji/latest/${codepoint}/512.webp`;
}

/**
 * Returns the URL for an emoji.
 * Resolves to local self-hosted assets first for instant, zero-latency, offline rendering.
 */
export function getEmojiUrl(emoji: string, cdnSource: 'apple' | 'google' | 'twemoji'): string | null {
  const map = EMOJI_HEX_MAP[emoji];
  if (!map) return null;

  switch (cdnSource) {
    case 'apple':
      return `/emojis/apple/${map.appleGoogle}.png`;
    case 'google':
      return `/emojis/google/${map.appleGoogle}.png`;
    case 'twemoji':
      return `/emojis/twemoji/${map.twemoji}.svg`;
    default:
      return `/emojis/apple/${map.appleGoogle}.png`;
  }
}

/**
 * Fallback CDN URL if needed
 */
export function getEmojiCdnFallback(emoji: string, cdnSource: 'apple' | 'google' | 'twemoji'): string | null {
  const map = EMOJI_HEX_MAP[emoji];
  if (!map) return null;

  switch (cdnSource) {
    case 'apple':
      return `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.0.1/img/apple/64/${map.appleGoogle}.png`;
    case 'google':
      return `https://cdn.jsdelivr.net/npm/emoji-datasource-google@15.0.1/img/google/64/${map.appleGoogle}.png`;
    case 'twemoji':
      return `https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/${map.twemoji}.svg`;
    default:
      return `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.0.1/img/apple/64/${map.appleGoogle}.png`;
  }
}
