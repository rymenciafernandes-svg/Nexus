import {Html, Head, Main, NextScript} from 'next/document';
import {themeBootstrap} from '../lib/appearance';

export default function Document() {
  return <Html lang="pt-BR"><Head><script dangerouslySetInnerHTML={{__html:themeBootstrap}}/></Head>
    <body><Main/><NextScript/></body></Html>;
}
