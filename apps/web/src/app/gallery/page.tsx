import {redirect} from 'next/navigation';
// The gallery became two places: real posts on the home page, and the brand kit.
export default function Page(){redirect('/kit');}
