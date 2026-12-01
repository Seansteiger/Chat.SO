import {
  buildTelegramAnimatedUrl,
  getNotoAnimatedFallbackUrl,
  getEmojiCdnFallback,
} from './emojiSets.js';

export interface StickerItem {
  id: string;
  packId: string;
  emoji: string;
  label: string;
  keywords: string;
  url: string;
  fallbackUrl: string;
}

export interface StickerPack {
  id: string;
  name: string;
  iconUrl: string;
  stickers: StickerItem[];
}

export const STICKER_MIME = 'image/x-chatso-sticker';
const RECENT_STICKERS_KEY = 'chatso_recent_stickers_v1';
const MAX_RECENT_STICKERS = 16;

function createSticker(
  packId: string,
  slug: string,
  emoji: string,
  label: string,
  keywords: string,
  relativePath: string
): StickerItem {
  return {
    id: `${packId}:${slug}`,
    packId,
    emoji,
    label,
    keywords,
    url: buildTelegramAnimatedUrl(relativePath),
    fallbackUrl:
      getNotoAnimatedFallbackUrl(emoji) ||
      getEmojiCdnFallback(emoji, 'apple') ||
      '',
  };
}

export const DEFAULT_STICKER_PACKS: StickerPack[] = [
  {
    id: 'telegram_vibes',
    name: 'Telegram Vibes',
    iconUrl: buildTelegramAnimatedUrl('Smileys/Partying Face.webp'),
    stickers: [
      createSticker('telegram_vibes', 'rofl', '🤣', 'ROFL', 'laugh funny lol haha rofl', 'Smileys/Rolling On The Floor Laughing.webp'),
      createSticker('telegram_vibes', 'joy', '😂', 'Tears of Joy', 'laugh cry lol funny haha', 'Smileys/Face With Tears Of Joy.webp'),
      createSticker('telegram_vibes', 'party', '🥳', 'Partying', 'party celebrate birthday woo', 'Smileys/Partying Face.webp'),
      createSticker('telegram_vibes', 'star_struck', '🤩', 'Star Struck', 'wow amazed excited stars', 'Smileys/Star Struck.webp'),
      createSticker('telegram_vibes', 'hearts_face', '🥰', 'In Love', 'love adore sweet warm hearts', 'Smileys/Smiling Face With Hearts.webp'),
      createSticker('telegram_vibes', 'cool', '😎', 'Cool Shades', 'cool sunglasses chill vibe', 'Smileys/Smiling Face With Sunglasses.webp'),
      createSticker('telegram_vibes', 'mind_blown', '🤯', 'Mind Blown', 'exploding head shocked boom', 'Smileys/Exploding Head.webp'),
      createSticker('telegram_vibes', 'melting', '🫠', 'Melting', 'melt hot awkward shy', 'Smileys/Melting Face.webp'),
      createSticker('telegram_vibes', 'pleading', '🥺', 'Please', 'puppy eyes cute please sad', 'Smileys/Pleading Face.webp'),
      createSticker('telegram_vibes', 'thinking', '🤔', 'Thinking', 'hmm think wonder ponder', 'Smileys/Thinking Face.webp'),
      createSticker('telegram_vibes', 'ghost', '👻', 'Boo', 'ghost spooky halloween fun', 'Smileys/Ghost.webp'),
      createSticker('telegram_vibes', 'skull', '💀', 'Dead', 'skull dead lol bruh', 'Smileys/Skull.webp'),
    ],
  },
  {
    id: 'wild_critters',
    name: 'Wild Critters',
    iconUrl: buildTelegramAnimatedUrl('Animals and Nature/Duck.webp'),
    stickers: [
      createSticker('wild_critters', 'duck', '🦆', 'Duck', 'duck quack bird telegram', 'Animals and Nature/Duck.webp'),
      createSticker('wild_critters', 'cat', '🐱', 'Cat', 'cat kitty meow pet', 'Animals and Nature/Cat Face.webp'),
      createSticker('wild_critters', 'dog', '🐶', 'Dog', 'dog puppy woof pet', 'Animals and Nature/Dog Face.webp'),
      createSticker('wild_critters', 'frog', '🐸', 'Frog', 'frog ribbit pepe toad', 'Animals and Nature/Frog.webp'),
      createSticker('wild_critters', 'bear', '🐻', 'Bear', 'bear teddy hug cub', 'Animals and Nature/Bear.webp'),
      createSticker('wild_critters', 'fox', '🦊', 'Fox', 'fox clever sly orange', 'Animals and Nature/Fox.webp'),
      createSticker('wild_critters', 'penguin', '🐧', 'Penguin', 'penguin cold bird waddle', 'Animals and Nature/Penguin.webp'),
      createSticker('wild_critters', 'monkey', '🐵', 'Monkey', 'monkey ape cheeky', 'Animals and Nature/Monkey Face.webp'),
      createSticker('wild_critters', 'unicorn', '🦄', 'Unicorn', 'unicorn magic fantasy horse', 'Animals and Nature/Unicorn.webp'),
      createSticker('wild_critters', 'octopus', '🐙', 'Octopus', 'octopus sea ocean tentacles', 'Animals and Nature/Octopus.webp'),
      createSticker('wild_critters', 'owl', '🦉', 'Owl', 'owl night wise hoot', 'Animals and Nature/Owl.webp'),
      createSticker('wild_critters', 'panda', '🐼', 'Panda', 'panda cute bear bamboo', 'Animals and Nature/Panda.webp'),
    ],
  },
  {
    id: 'love_hype',
    name: 'Love & Hype',
    iconUrl: buildTelegramAnimatedUrl('Animals and Nature/Fire.webp'),
    stickers: [
      createSticker('love_hype', 'red_heart', '❤️', 'Red Heart', 'love heart romance', 'Symbols/Red Heart.webp'),
      createSticker('love_hype', 'heart_fire', '❤️‍🔥', 'Heart on Fire', 'passion love fire hype', 'Symbols/Heart On Fire.webp'),
      createSticker('love_hype', 'sparkling_heart', '💖', 'Sparkling Heart', 'love pink shine heart', 'Symbols/Sparkling Heart.webp'),
      createSticker('love_hype', 'cupid', '💘', 'Cupid Arrow', 'cupid love arrow heart', 'Symbols/Heart With Arrow.webp'),
      createSticker('love_hype', 'fire', '🔥', 'Fire', 'fire lit hot hype', 'Animals and Nature/Fire.webp'),
      createSticker('love_hype', 'hundred', '💯', '100', '100 hundred perfect facts', 'Symbols/Hundred Points.webp'),
      createSticker('love_hype', 'rocket', '🚀', 'Rocket', 'rocket launch moon ship', 'Travel and Places/Rocket.webp'),
      createSticker('love_hype', 'crown', '👑', 'Crown', 'crown king queen royalty', 'Objects/Crown.webp'),
      createSticker('love_hype', 'trophy', '🏆', 'Trophy', 'trophy win champion award', 'Activity/Trophy.webp'),
      createSticker('love_hype', 'popper', '🎉', 'Party Popper', 'party confetti celebrate', 'Activity/Party Popper.webp'),
      createSticker('love_hype', 'gem', '💎', 'Gem Stone', 'diamond gem crystal flex', 'Objects/Gem Stone.webp'),
      createSticker('love_hype', 'voltage', '⚡', 'High Voltage', 'lightning bolt energy fast', 'Animals and Nature/High Voltage.webp'),
    ],
  },
  {
    id: 'hands_reactions',
    name: 'Hands & Reactions',
    iconUrl: buildTelegramAnimatedUrl('People/Thumbs Up.webp'),
    stickers: [
      createSticker('hands_reactions', 'thumbs_up', '👍', 'Thumbs Up', 'thumbs up yes ok like', 'People/Thumbs Up.webp'),
      createSticker('hands_reactions', 'clap', '👏', 'Clap', 'clap applause bravo congrats', 'People/Clapping Hands.webp'),
      createSticker('hands_reactions', 'pray', '🙏', 'Pray', 'pray please thanks grateful', 'People/Folded Hands.webp'),
      createSticker('hands_reactions', 'flex', '💪', 'Flex', 'flex strong muscle gym', 'People/Flexed Biceps.webp'),
      createSticker('hands_reactions', 'peace', '✌️', 'Peace', 'peace victory two chill', 'People/Victory Hand.webp'),
      createSticker('hands_reactions', 'salute', '🫡', 'Salute', 'salute respect yes sir', 'Smileys/Saluting Face.webp'),
      createSticker('hands_reactions', 'eyes', '👀', 'Eyes', 'eyes look watching tea', 'People/Eyes.webp'),
      createSticker('hands_reactions', 'heart_hands', '🫶', 'Heart Hands', 'heart hands love care', 'People/Heart Hands.webp'),
      createSticker('hands_reactions', 'raising_hands', '🙌', 'Hooray', 'raising hands praise hooray', 'People/Raising Hands.webp'),
      createSticker('hands_reactions', 'handshake', '🤝', 'Deal', 'handshake deal agree team', 'People/Handshake.webp'),
      createSticker('hands_reactions', 'crossed_fingers', '🤞', 'Good Luck', 'crossed fingers luck hope', 'People/Crossed Fingers.webp'),
      createSticker('hands_reactions', 'wave', '👋', 'Wave', 'wave hello hi bye', 'People/Waving Hand.webp'),
    ],
  },
  {
    id: 'food_chill',
    name: 'Food & Chill',
    iconUrl: buildTelegramAnimatedUrl('Food and Drink/Pizza.webp'),
    stickers: [
      createSticker('food_chill', 'pizza', '🍕', 'Pizza', 'pizza slice cheese party', 'Food and Drink/Pizza.webp'),
      createSticker('food_chill', 'coffee', '☕', 'Coffee', 'coffee espresso tea morning', 'Food and Drink/Hot Beverage.webp'),
      createSticker('food_chill', 'burger', '🍔', 'Burger', 'burger cheeseburger food', 'Food and Drink/Hamburger.webp'),
      createSticker('food_chill', 'cake', '🎂', 'Birthday Cake', 'cake birthday dessert celebrate', 'Food and Drink/Birthday Cake.webp'),
      createSticker('food_chill', 'popcorn', '🍿', 'Popcorn', 'popcorn movie drama snack', 'Food and Drink/Popcorn.webp'),
      createSticker('food_chill', 'taco', '🌮', 'Taco', 'taco mexican snack food', 'Food and Drink/Taco.webp'),
      createSticker('food_chill', 'sushi', '🍣', 'Sushi', 'sushi japanese roll food', 'Food and Drink/Sushi.webp'),
      createSticker('food_chill', 'boba', '🧋', 'Bubble Tea', 'boba bubble tea drink', 'Food and Drink/Bubble Tea.webp'),
      createSticker('food_chill', 'cheers', '🥂', 'Cheers', 'cheers glasses champagne toast', 'Food and Drink/Clinking Glasses.webp'),
      createSticker('food_chill', 'fries', '🍟', 'Fries', 'fries french fries snack', 'Food and Drink/French Fries.webp'),
      createSticker('food_chill', 'donut', '🍩', 'Donut', 'donut doughnut sweet glaze', 'Food and Drink/Doughnut.webp'),
      createSticker('food_chill', 'ice_cream', '🍦', 'Ice Cream', 'ice cream cone dessert chill', 'Food and Drink/Soft Ice Cream.webp'),
    ],
  },
];

export function isStickerMessage(msg: {
  attachmentMime?: string | null;
  attachmentUrl?: string | null;
}): boolean {
  if (!msg) return false;
  if (msg.attachmentMime === STICKER_MIME) return true;
  return false;
}

export function getRecentStickers(): StickerItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_STICKERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StickerItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.url === 'string')
    );
  } catch {
    return [];
  }
}

export function addRecentSticker(sticker: StickerItem): StickerItem[] {
  const existing = getRecentStickers().filter((item) => item.id !== sticker.id);
  const next = [sticker, ...existing].slice(0, MAX_RECENT_STICKERS);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
