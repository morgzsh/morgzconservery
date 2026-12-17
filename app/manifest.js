export default function manifest() {
  return {
    name: 'MORGZ DEPT.',
    short_name: 'Morgz Dept.',
    description: 'Espace MORGZ DEPT. : pièces, partenaires et clients.',
    start_url: '/login',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
