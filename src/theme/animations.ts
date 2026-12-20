// The nine FreshKart Lottie animations (200x200, 60 fps), copied unmodified from design-system/assets/Animations.
// Never edit the JSON by hand: colours are swapped at load time (see LottieAnimation).

export const ANIMATIONS = {
  'loader-leaf': require('../../assets/animations/loader-leaf.json'),
  'basket-bounce': require('../../assets/animations/basket-bounce.json'),
  'add-to-cart': require('../../assets/animations/add-to-cart.json'),
  'order-placed': require('../../assets/animations/order-placed.json'),
  'order-packing': require('../../assets/animations/order-packing.json'),
  'delivery-scooter': require('../../assets/animations/delivery-scooter.json'),
  delivered: require('../../assets/animations/delivered.json'),
  'rain-cloud': require('../../assets/animations/rain-cloud.json'),
  'empty-cart': require('../../assets/animations/empty-cart.json'),
} as const;

export type AnimationName = keyof typeof ANIMATIONS;

export interface AnimationMeta {
  /** Plays on a loop. One-shots play once and hold their last frame. */
  loop: boolean;
  /** Screen-reader label. */
  label: string;
}

export const META: Record<AnimationName, AnimationMeta> = {
  'loader-leaf': { loop: true, label: 'Loading' },
  'basket-bounce': { loop: true, label: 'Basket of fresh vegetables' },
  'add-to-cart': { loop: false, label: 'Added to cart' },
  'order-placed': { loop: false, label: 'Order placed' },
  'order-packing': { loop: true, label: 'Packing your order' },
  'delivery-scooter': { loop: true, label: 'Out for delivery' },
  delivered: { loop: false, label: 'Delivered' },
  'rain-cloud': { loop: true, label: 'Raining' },
  'empty-cart': { loop: true, label: 'Your cart is empty' },
};

export const ANIMATION_NAMES = Object.keys(ANIMATIONS) as AnimationName[];
