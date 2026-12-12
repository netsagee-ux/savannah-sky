import {shopDatabase} from './shop-schema';

export const originalPhotos = [
  {src:'/savannah-sky-nail-equipment.jpg',alt:'Savannah Sky nail lamp, e-file and dust collector',width:1541,height:1020},
  {src:'/savannah-sky-nail-lamp.jpg',alt:'Savannah Sky nail lamp with its lights on',width:1112,height:1415},
  {src:'/savannah-sky-e-file.jpg',alt:'Savannah Sky electric nail file and handpiece',width:1091,height:1442},
  {src:'/savannah-sky-dust-collector.jpg',alt:'Savannah Sky nail dust collector',width:1312,height:1199},
].map(photo=>({...photo,version:''}));

export type FrontPhoto = typeof originalPhotos[number];
type Row = Omit<FrontPhoto, 'src'> & {slot:number};

// Fetch only public descriptions and dimensions. The binary data is served separately.
export async function frontPhotos(): Promise<FrontPhoto[]> {
  const d=await shopDatabase();
  const {results}=await d.prepare('SELECT slot,alt,width,height,version FROM shop_front_photos').all<Row>();
  return originalPhotos.map((original, slot)=>{
    const photo=results.find(item=>item.slot===slot);
    if(!photo)return original;
    const {alt,width,height,version}=photo;
    return {alt,width,height,version,src:'/api/shop/front?slot='+slot+'&v='+version};
  });
}
