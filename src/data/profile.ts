// Copy for the Profile screen (account.jsx · ProfileScreen).

/** Mock-mode wallet balance (paise), as if a ₹50 signup credit had been granted. */
export const WALLET_SAMPLE_PAISE = 5000;

export const PROFILE = {
  title: 'Profile',
  skeletons: 3,
  /** Demo figure from the reference; there is no savings ledger yet. */
  saved: '₹1,240',
  stats: { orders: 'Orders', wishlist: 'Wishlist', saved: 'Saved' },
  shopping: 'Shopping',
  rows: {
    orders: { label: 'My orders', sub: 'Track, reorder, invoices' },
    wishlist: { label: 'Wishlist', sub: (n: number) => `${n} saved items` },
    addresses: { label: 'Manage addresses', sub: (n: number) => `${n} saved` },
    wallet: { label: 'FreshKart wallet', sub: (amount: string) => `${amount} balance` },
    payments: { label: 'Payment methods', sub: 'UPI, cards, wallets' },
    notifications: { label: 'Notifications', sub: (n: number) => `${n} unread` },
    dark: { label: 'Dark mode', on: 'On', off: 'Off' },
    help: { label: 'Contact support', sub: 'Chat with us, FAQs' },
    about: { label: 'About FreshKart', sub: 'Our farms and our story' },
    logout: { label: 'Log out' },
  },
  groups: { account: 'Account', orders: 'Orders & payments', preferences: 'Preferences', support: 'Help & support' },
  editLabel: 'Edit profile',
  memberSince: (year: string) => `Member since ${year}`,
  walletCard: { title: 'FreshKart wallet', caption: 'Available balance' },
  version: 'FreshKart · Version 1.0.0',
  edit: {
    title: 'Edit profile', save: 'Save changes', name: 'Full name', nameRequired: 'Name is required', phone: 'Mobile number', email: 'Email', emailHelp: 'We’ll send invoices here',
    saved: 'Profile updated', failed: 'Couldn’t update your profile', retry: 'Try again',
  },
  addresses: { title: 'Saved addresses', add: 'Add new address', added: 'Address added', makeDefault: (tag: string) => `${tag} set as default` },
  payments: { title: 'Payment methods', makeDefault: (label: string) => `${label} is now your default` },
  about: {
    title: 'About FreshKart', tagline: 'Freshness Delivered to Your Doorstep.',
    body: 'FreshKart partners with 1,200+ farms to bring hand-picked vegetables and fruits to your door within hours of harvest. Version 1.0.0.',
  },
  logout: { title: 'Log out?', message: 'You’ll need to verify your mobile number again to sign in.', confirm: 'Log out' },
} as const;
