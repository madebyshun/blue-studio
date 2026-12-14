import {createHash} from 'node:crypto';
const xml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const clean=(s='')=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d');
const palettes=[
 ['red|do|hong|pink|cam|orange|nau|brown','#fbece6','#941e21'],
 ['green|xanh|luc','#e1eee6','#123f34'],
 ['blue|xanh|lam','#e4eaff','#1737ab'],
 ['purple|tim|hong|pink','#f1e8fa','#522268'],
 ['black|den|gray|grey|xam|white|trang','#f4f4f4','#191919']
];
export function identity(a:Record<string,string|undefined>,name:string,vi:boolean){
 const business=clean([a.business,a.products].join(' ')),use=clean(a.use);
 const bread=/banh|baker|bread|pastry/.test(business);
 const finance=/ke toan|account|finance|tai chinh/.test(business);
 const bag=/tui|bag|bao bi|packag/.test(use);
 const app=/ung dung|app|phone|dien thoai/.test(use);
 const warm=/am ap|than|warm|friendly/.test(clean(a.personality));
 const seed=createHash('sha256').update(JSON.stringify([business,name,a.personality,a.difference,a.customer,a.keywords])).digest().readUInt32BE();
 const avoid=clean(a.constraints);
 const options=palettes.filter(([words,paper,ink])=>!new RegExp('\\b('+words+')\\b').test(avoid)&&!avoid.includes(paper)&&!avoid.includes(ink));
 if(!options.length)return [];
 const hours=clean(a.difference).match(/\b(\d{1,2})\s*(gio|giờ|hours?|h)\b/i)?.[1];
 const spokes=hours&&Number(hours)>=6&&Number(hours)<=48?Number(hours):12;
 const repeat=(n:number,fn:(k:number)=>string)=>Array.from({length:n},(_,k)=>fn(k)).join('');
 return [0,1,2].map(i=>{
 const id='ABC'[i], [,paper,ink]=options[(i+(warm?0:seed%options.length))%options.length];
 const font=['Georgia,serif','Helvetica,Arial,sans-serif','Georgia,serif'][i];
 const path=(d:string,w=0)=>'<path d="'+d+'" '+(w?'fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="'+w+'"':'fill="currentColor"')+'/>';
 const rotate=(n:number,shape:string)=>repeat(n,k=>'<g transform="rotate('+360*k/n+')">'+shape+'</g>');
 const dial=rotate(spokes,path('M0 -85v-10',4));
 const loaf=path('M-74 31C-74 -31 -35 -57 0 -57S74 -31 74 31Q74 52 52 52H-52Q-74 52 -74 31Z')+
 '<g stroke-width="9" stroke-linecap="round" fill="none" stroke="var(--cut)">'+repeat(3,k=>'<path d="M'+(-32+32*k)+' -26q-21 23 -10 50"/>')+'</g>';
 const bakery=[
 dial+'<g transform="scale(.88)">'+loaf+'</g>',
 repeat(4,k=>path('M'+(-86+13*k)+' 50v-30a'+(86-13*k)+' '+(86-13*k)+' 0 0 1 '+(172-26*k)+' 0v30',8))+path('M-86 69H86',8),
 rotate(6,path('M0 -5C-41 -36 -17 -78 0 -93C22 -71 38 -40 0 -5Z'))];
 const ledger=[repeat(3,k=>path('M'+(-77+k*55)+' 75v-'+(78+k*35)+'h42V75Z')),rotate(4,path('M6 6h72v28H34v44H6Z')),path('M-84 0L-25 60 84 -55M-82 -45L-25 13 34 -49',16)];
 const petals=4+seed%7;
 const abstract=[rotate(petals,path('M-8 -30L-16 -89H16L8 -30Z')),rotate(3+seed%4,path('M0 -18Q-80 -90 0 -90Q66 -90 0 -18Z',7)),rotate(8+seed%9,path('M0 -23L20 -85',6))];
 const symbol=(bread?bakery:finance?ledger:abstract)[i];
 const icon=(x:number,y:number,scale:number,c=ink,cut=paper)=>'<g transform="translate('+x+' '+y+') scale('+scale+')" color="'+c+'">'+symbol.replaceAll('var(--cut)',cut)+'</g>';
 const label=(x:number,y:number,size:number,c=ink)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-family="'+font+'" font-size="'+Math.min(size,size*6.8/Array.from(name).length)+'" font-weight="'+(i===1?700:400)+'" letter-spacing="-0.035em">'+xml(name)+'</text>';
 const svg=(body:string,w:number,h:number)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>';
 const rect=(x:number,y:number,w:number,h:number,c:string,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
 const logo=svg(icon(500,155,1.35)+label(500,440,142),1000,540);
 const mock=bag?'<path d="M753 235L783 192H1080L1110 235Z" fill="'+paper+'" opacity=".72"/>'+rect(753,235,357,445,paper)+icon(931,415,.68)+label(931,542,54)+repeat(3,k=>rect(753,635+k*9,357,4,ink)):
 app?rect(788,230,290,290,paper,68)+icon(933,375,1.08)+label(933,604,50,paper):
 rect(712,286,440,268,paper)+icon(932,386,.59)+label(932,487,55);
 const board=svg(rect(0,0,1200,840,paper)+rect(660,0,540,840,ink)+icon(330,293,1.25)+label(330,522,110)+rect(44,709,572,2,ink)+icon(80,769,.24)+label(328,782,37)+rect(571,750,39,39,ink,20)+mock,1200,840);
 const concept=bread?(vi?[hours&&spokes===Number(hours)?'Vòng '+hours+' vạch gợi thời gian ủ bột.':'Mặt đồng hồ ôm ổ bánh.', 'Các lớp vòm gợi cửa lò và đường nở của bánh.', 'Sáu hạt lúa ghép thành hoa.'] : ['A loaf within a fermentation clock.','Oven arches echo the rising dough.','Six grains form a flower.']):finance?(vi?['Cột số liệu','Bốn góc sổ cái','Dấu đối soát']:['Ledger columns','Ledger corners','Reconciliation mark']):(vi?['Nhịp tỏa tròn','Các vòng kết nối','Chuyển động xoay']:['Radial rhythm','Linked loops','Rotating strokes']);
 return {id,font,bg:paper,ink,reason:concept[i],svg:logo,board};
 });
}
