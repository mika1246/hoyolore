import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'HoyoLore — Lore Research Archives',description:'Independent bilingual research encyclopedias for Genshin Impact, Honkai: Star Rail and Honkai Impact 3rd.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
