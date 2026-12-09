import '../styles/globals.css';
import Head from 'next/head';
import {useEffect} from 'react';
export default function App({Component,pageProps}) {
 useEffect(()=>{if(process.env.NODE_ENV==='production'&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(console.error);},[]);
 return <><Head><link rel="icon" href="/nexus-icon.svg" type="image/svg+xml"/><link rel="manifest" href="/manifest.webmanifest"/><link rel="apple-touch-icon" href="/api/pwa-icon?size=180"/><meta name="theme-color" content="#081710"/><meta name="apple-mobile-web-app-capable" content="yes"/></Head><Component {...pageProps}/></>;
}
