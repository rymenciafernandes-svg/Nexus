import '../styles/globals.css';
import Head from 'next/head';
import {useEffect} from 'react';
export default function App({Component,pageProps}) {
 useEffect(()=>{if(process.env.NODE_ENV==='production'&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(console.error);},[]);
 return <><Head><title>HYDRA — Plataforma de Gestão Integrada</title><meta name="apple-mobile-web-app-title" content="HYDRA"/><link rel="icon" href="/hydra-icon.svg" type="image/svg+xml"/><link rel="manifest" href="/manifest.webmanifest?v=hydra"/><link rel="apple-touch-icon" href="/api/pwa-icon?v=hydra&size=180"/><meta name="theme-color" content="#081710"/><meta name="apple-mobile-web-app-capable" content="yes"/></Head><Component {...pageProps}/></>;
}
