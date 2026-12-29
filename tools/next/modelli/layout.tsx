import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';

/**
 * Layout della pagina «Roots» di CLAUD-IA.
 *
 * È un layout radice separato da quello del Backoffice (route group):
 * qui NON si caricano Bootstrap, il tema e gli script del Backoffice,
 * così la grafica resta identica a quella approvata.
 */
export const metadata: Metadata = {
    title: 'CLAUD-IA · Evergreen Life',
    robots: { index: false, follow: false },
    referrer: 'no-referrer'
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    interactiveWidget: 'resizes-visual',
    themeColor: '#F3ECDD'
};

export default function RootsLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="it">
            <body style={{ margin: 0, background: '#F3ECDD' }}>{children}</body>
        </html>
    );
}
