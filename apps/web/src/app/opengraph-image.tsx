import {WIDE,WordsCard,print} from '../components/card';

// What a shared link to Blew shows, for every page that has no picture of its own.
export const alt='Blew. Make posts like the teams you follow.',size=WIDE,contentType='image/png';
export default function Image(){return print(<WordsCard kicker="Real posts, and AI creative tools run on Venice" line="Make posts like the teams you follow." foot="useblew.xyz" color="#0d47ff"/>,WIDE);}
