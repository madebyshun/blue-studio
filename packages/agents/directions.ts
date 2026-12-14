export const collection=[
  {id:'drink',name:'Yuzu sparkling',image:'/editions/drink.webp',medium:'Food & beverage',tags:'food beverage sparkling citrus soda ice drink can yellow launch fruit lemon summer',color:'#fff5a4',alt:'Yellow can of Yuzu sparkling soda with ice and citrus',prompt:'Center a chilled citrus can on a saturated orange sweep. Keep the label front-facing and clear. Use hard side light, frozen splashes, fresh citrus and melting ice around the base.'},
  {id:'audio',name:'Over-ear headphones',image:'/editions/audio.webp',medium:'Consumer tech',tags:'tech technology sound electronics music headphones audio product black metallic silver hardware',color:'#0b1a23',alt:'Floating silver headphones with an orange dial',prompt:'Suspend over-ear headphones at an angle against a petrol-blue studio background. Trace the earcups with cool rim light and keep the orange dial in focus.'},
  {id:'bag',name:'Cherry shoulder bag',image:'/editions/bag.webp',medium:'Fashion',tags:'fashion accessories leather handbag bag luxury red pink shoulder cherry collection retail',color:'#ffdcda',alt:'A red leather shoulder bag on a pink plinth',prompt:'Frame the full handle and clasp against pale pink. Match cherry leather to two pieces of fruit. Direct afternoon light across the grain and keep the edges crisp.'},
  {id:'pace',name:'Split second',image:'/editions/pace.webp',medium:'Sport',tags:'sport running athlete fitness movement sneakers shoes motion speed track race dynamic performance',color:'#ff5825',alt:'Orange running shoes in motion on a blue track',prompt:'Freeze the shoe against lateral motion blur. Keep the track cobalt and the footwear vermilion. Shoot low in late afternoon light, with lane markings across the bottom.'},
  {id:'dew',name:'Liquid light',image:'/editions/dew.webp',medium:'Beauty',tags:'skincare beauty cosmetics product bottle green botanical fragrance luxury perfume serum clean',color:'#eaf0d6',alt:'Jade glass and silver sphere in refracted light',prompt:'Center a luminous translucent bottle on wet green marble. Refract hard sunlight through the glass, with a leaf shadow to one side. Reflect a canopy in the polished spherical cap.'},
  {id:'arch',name:'Cut in earth',image:'/editions/arch.webp',medium:'Architecture',tags:'architecture building gallery minimalist museum wall space orange desert exhibition design',color:'#f5e5cb',alt:'Visitor at the threshold of a terracotta museum',prompt:'Frame a curved ochre wall as an abstract plane. Place the vertical doorway on the right third, contrasting it with a black diagonal shadow. Keep one small figure for scale.'}
] as const;
export type Ref=typeof collection[number]['id'];
export const dna={
 pace:['Tight lateral crop','Mesh, rubber, track','Warm rim light'],
 dew:['Central axis, open margins','Glass, marble, water','Refracted sun'],
 drink:['Frontal pack shot','Aluminum, ice, citrus peel','Hard flash'],
 audio:['Floating three-quarter view','Anodized metal, soft cushions','Cool rim light'],
 bag:['Centered silhouette','Leather, silver, cherries','Hard diagonal sun'],
 arch:['Right third, diagonal shadow','Rammed earth, sand','Hard midday sun']
};
import palettes from './palettes.json';
export function styleDNA(id:Ref){
 const [composition,materials,light]=dna[id];
 return {palette:palettes[id],composition,materials,light};
}
function normalize(s:string){
 return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
 .replace(/my pham|duong da|lam dep/g,' skincare ').replace(/chay bo|the thao|giay/g,' running ')
 .replace(/kien truc|bao tang/g,' architecture ').replace(/tui xach|thoi trang|tui da/g,' handbag ')
 .replace(/nuoc ngot|do uong|nuoc giai khat/g,' citrus ').replace(/tai nghe|am thanh/g,' headphones ')
 .replace(/thuy tinh/g,' glass ').replace(/da cam/g,' orange ').replace(/xanh la/g,' green ')
 .replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(w=>w.length>2&&!['the','and','with','for','mot','cho','toi','can','campaign','about','like','this'].includes(w));
}
export function searchDirections(q:string){
 const words=normalize(q);
 return collection.map(item=>{
 const tags=new Set(normalize([item.id,item.name,item.medium,item.tags,...dna[item.id]].join(' ')));
 return {item,score:words.reduce((n,w)=>n+(tags.has(w)?1:0),0)};
 }).filter(r=>!q.trim()||r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.item);
}
