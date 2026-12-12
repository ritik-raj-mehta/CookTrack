import { useId } from 'react';
import type { RecipeMatch } from '../types/RecipeTypes';

const tones = {
  chickpea: ['#f6e5d4', '#e6c89f'], skillet: ['#fff0d8', '#ffe4b3'], pasta: ['#fae9df', '#f6d4be'],
  bowl: ['#e6f0dd', '#cfe2bf'], oats: ['#f5eddf', '#ead8bb'],
  paneer: ['#fff0d4', '#f3d7a6'], salad: ['#e2f1e8', '#bfe0cb'],
};

export default function RecipeArt({ kind, className = '' }: { kind: RecipeMatch['kind']; className?: string }) {
  const gradient = useId();
  const [start, end] = tones[kind];
  return <svg viewBox="0 0 320 180" aria-hidden="true" className={className}>
    <defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor={start} /><stop offset="1" stopColor={end} /></linearGradient></defs>
    <rect width="320" height="180" fill={`url(#${gradient})`} />
    <circle cx="275" cy="18" r="65" fill="white" opacity=".16" />
    <path d="M25 143c18-18 26-10 37-26M265 60c12-18 14-20 24-18" stroke="#688c61" strokeWidth="2" opacity=".4" fill="none" />
    <ellipse cx="160" cy="157" rx="72" ry="10" fill="#665437" opacity=".12" />
    <ellipse cx="160" cy="92" rx="79" ry="65" fill="#fffdf5" />
    <ellipse cx="160" cy="92" rx="65" ry="52" fill={kind === 'skillet' ? '#334741' : kind === 'oats' ? '#d5b17c' : '#dfcba1'} />
    {kind === 'skillet' ? <>
      <path d="M221 120l36 28" stroke="#334741" strokeWidth="13" strokeLinecap="round" />
      <path d="M114 84c-5-22 32-33 42-13 16-12 41 5 29 23-5 27-38 23-46 8-19 8-30-6-25-18" fill="#fff7dc" />
      <circle cx="147" cy="81" r="15" fill="#f1b637" />
      <circle cx="190" cy="64" r="9" fill="#d66a4a" /><circle cx="112" cy="112" r="8" fill="#d66a4a" />
    </> : kind === 'chickpea' ? <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(index => <circle key={index} cx={123 + (index % 4) * 23} cy={65 + Math.floor(index / 4) * 22} r="10" fill={index % 2 ? '#e1b665' : '#f1d290'} />)}
      <circle cx="133" cy="86" r="8" fill="#cf6247" /><circle cx="179" cy="105" r="8" fill="#cf6247" />
    </> : kind === 'pasta' ? <>
      {[0, 1, 2, 3, 4, 5].map(index => <path key={index} d={`M${117 + index * 6} ${62 + index * 4}c75-25 88 37 22 35s-4 29 39 8`} stroke="#d5a23d" strokeWidth="6" strokeLinecap="round" fill="none" />)}
      <circle cx="126" cy="103" r="11" fill="#cf6247" /><circle cx="194" cy="84" r="10" fill="#cf6247" />
    </> : kind === 'oats' ? <>
      {[0, 1, 2, 3, 4].map(index => <g key={index}><circle cx={132 + index * 10} cy={70 + index * 9} r="14" fill="#f9df91" /><circle cx={132 + index * 10} cy={70 + index * 9} r="6" fill="#dcbf72" /></g>)}
      {[0, 1, 2, 3, 4, 5].map(index => <ellipse key={index} cx={118 + (index % 3) * 15} cy={100 + Math.floor(index / 3) * 12} rx="5" ry="2" fill="#f3dfb9" transform={`rotate(-25 ${118 + (index % 3) * 15} ${100 + Math.floor(index / 3) * 12})`} />)}
    </> : kind === 'paneer' ? <>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(index => <rect key={index} x={122 + (index % 3) * 24} y={62 + Math.floor(index / 3) * 22} width="19" height="16" rx="3" fill={index % 2 ? '#fff4cd' : '#eec67d'} transform={`rotate(${index % 2 ? 12 : -12} ${132 + (index % 3) * 24} ${70 + Math.floor(index / 3) * 22})`} />)}
    </> : <>
      {[0, 1, 2, 3, 4, 5, 6].map(index => <ellipse key={index} cx={125 + (index % 3) * 27} cy={70 + Math.floor(index / 3) * 20} rx="17" ry="8" fill={index % 2 ? '#6c9a55' : '#94b66b'} transform={`rotate(${index * 35} ${125 + (index % 3) * 27} ${70 + Math.floor(index / 3) * 20})`} />)}
      <circle cx="140" cy="96" r="10" fill="#d56b4b" /><circle cx="185" cy="78" r="9" fill="#d56b4b" />
      {kind === 'bowl' && [0, 1, 2, 3, 4].map(index => <ellipse key={index} cx={137 + index * 10} cy={120 - index % 2 * 7} rx="5" ry="2" fill="#fff3ce" />)}
    </>}
    {kind !== 'oats' && <><ellipse cx="179" cy="111" rx="13" ry="6" transform="rotate(-35 179 111)" fill="#4f854f" /><ellipse cx="185" cy="104" rx="12" ry="5" transform="rotate(35 185 104)" fill="#78a45c" /></>}
    <circle cx="50" cy="53" r="3" fill="#688c61" opacity=".45" /><circle cx="266" cy="132" r="2" fill="#688c61" opacity=".45" />
  </svg>;
}
