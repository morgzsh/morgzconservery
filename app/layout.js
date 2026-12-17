import './globals.css';

export const metadata = {
  title: 'MORGZ DEPT. — Partner',
  description: 'Espace partenaires MORGZ DEPT.',
  icons: { icon: '/icon.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Morgz Dept.', statusBarStyle: 'default' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
