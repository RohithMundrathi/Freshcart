/** Copy for the delivery partner screen and the location-sharing notification. */
export const RIDER_COPY = {
  title: 'Deliveries',
  sharing: {
    title: 'Share live location',
    on: 'Customers can see you on the map while you deliver.',
    off: 'Turn on so customers can follow their order.',
    idle: 'Sharing is on. It starts when you have an order out for delivery.',
    limited: 'Location only works while the app is open. Set location to “Always” in Settings for the best results.',
  },
  permission: {
    title: 'Allow location',
    message: 'FreshKart needs your location to show customers where their order is. It is shared only while you are delivering.',
    action: 'Allow location',
    deniedMessage: 'Location is turned off for FreshKart. Open Settings and allow it to share your delivery progress.',
    settings: 'Open Settings',
  },
  empty: { title: 'No active deliveries', message: 'Orders you pick up will show up here.' },
  callFailed: 'Couldn’t start the call',
  collect: (amount: string) => `Collect ${amount} in cash`,
  paid: 'Already paid',
  call: 'Call customer',
  delivered: {
    action: 'Mark delivered',
    title: 'Mark as delivered?',
    message: (id: string, collect: string) => (collect ? `Confirm you handed over ${id} and collected ${collect}.` : `Confirm you handed over ${id}.`),
    confirm: 'Mark delivered',
    ok: (id: string) => `${id} marked delivered`,
  },
  loadFailed: 'Couldn’t load your deliveries',
  logout: 'Log out',
  /** Shown in the Android foreground-service notification while sharing. */
  notification: { title: 'FreshKart delivery', body: 'Sharing your live location with the customer' },
} as const;
