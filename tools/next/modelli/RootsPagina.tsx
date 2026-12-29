'use client';
import dynamic from 'next/dynamic';

const RootsApp = dynamic(() => import('./RootsApp'), { ssr: false });

export default function RootsPagina() {
  return <RootsApp />;
}
